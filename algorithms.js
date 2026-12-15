/* CipherLab · Python client, display formats and interface checks. */
const CL = (() => {
  'use strict';

  const pythonMode = typeof document !== 'undefined' &&
    document.documentElement.dataset.engine === 'python' &&
    ['127.0.0.1','localhost'].includes(location.hostname);
  const fail = code => { throw new Error(code); };

  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});
  const utf8 = str => encoder.encode(str);
  function text(bytes) {
    try { return decoder.decode(bytes); } catch { fail('invalid'); }
  }
  function concat(...parts) {
    const all = new Uint8Array(parts.reduce((total, bytes) => total + bytes.length, 0));
    let offset = 0;
    for (const part of parts) {
      all.set(part, offset);
      offset += part.length;
    }
    return all;
  }
  const hexTable = Array.from({length: 256}, (_, i) => i.toString(16).padStart(2, '0').toUpperCase());
  const bitTable = Array.from({length: 256}, (_, i) => i.toString(2).padStart(8, '0'));
  const hex = bytes => Array.from(bytes, x => hexTable[x]).join('');
  const bits = bytes => Array.from(bytes, x => bitTable[x]).join('');
  const unhex = s => decode(s, 'hex');
  function encode(bytes, format = 'hex') {
    if (format === 'hex') return hex(bytes);
    if (format === 'binary') return bits(bytes);
    if (format !== 'base64') fail('invalid');
    let str = '';
    for (let i = 0; i < bytes.length; i += 16384) {
      str += String.fromCharCode(...bytes.subarray(i, i + 16384));
    }
    return btoa(str);
  }
  function decode(value, format = 'hex') {
    const s = String(value).replace(/\s/g, '');
    if (format === 'base64') {
      try {
        const raw = atob(s);
        if (btoa(raw).replace(/=+$/, '') !== s.replace(/=+$/, '')) fail('base64');
        return Uint8Array.from(raw, c => c.charCodeAt(0));
      } catch { fail('base64'); }
    }
    const binary = format === 'binary';
    const w = binary ? 8 : 2;
    if (s.length % w || (binary ? /[^01]/ : /[^0-9a-f]/i).test(s)) fail(binary ? 'binary' : 'hex');
    const out = new Uint8Array(s.length / w);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(w*i, w*i+w), binary ? 2 : 16);
    return out;
  }

  // Each request stays on the local Python server that opened this page.
  async function request(path, fields, data) {
    if (!pythonMode) fail('engine');
    const binary = data !== undefined;
    const json = JSON.stringify(fields);
    let result;
    try {
      const response = await fetch('/api/' + path, {
        method:'POST', credentials:'omit', mode:'same-origin', redirect:'error',
        headers:{'Content-Type':binary ? 'application/octet-stream' : 'application/json'},
        body:binary ? new Blob([json, '\n', data]) : json
      });
      if (!response.ok) fail('engine');
      if (response.headers.get('Content-Type') === 'application/octet-stream') {
        return new Uint8Array(await response.arrayBuffer());
      }
      result = await response.json();
    } catch {
      fail('engine');
    }
    if (result.error) fail(result.error);
    return result;
  }

  // Only pass fields needed by the current operation.
  async function run(algorithm, input, settings = {}, decrypt = false, trace = true) {
    if (input == null || (!input.length && algorithm !== 'hashing')) fail('empty');
    const {key, shift, p, q, e, mode, hash, encoding = 'hex'} = settings;
    const options = {key, shift, p, q, e, mode, hash};
    if (mode === 'oaep') options.key = decrypt ? settings.privateKey : settings.publicKey;
    const binary = ['aes','des','hashing'].includes(algorithm) || mode === 'oaep';
    const fields = {algorithm, options, decrypt, trace};
    let data;
    if (typeof input === 'string') {
      fields.message = binary && decrypt ? hex(decode(input, encoding)) : input;
    } else {
      if (algorithm !== 'hashing') fail('invalid');
      data = input;
    }
    const result = await request('run', fields, data);
    if (binary && !decrypt && encoding !== 'hex') {
      result.output = encode(unhex(result.output), encoding);
    }
    return result;
  }

  function generate(algorithm, settings = {}) {
    const {mode, bits, key, size} = settings;
    return request('generate', {algorithm, mode, bits, size:size ?? key?.length});
  }
  const readRSA = (pem, privateKey) => request('validate', {pem, private:privateKey});
  const playfairMatrix = async key => (await request('square', {key})).matrix;

  async function digest(data, hash = 'SHA-256') {
    const result = await run('hashing', data, {hash}, false, false);
    return unhex(result.output);
  }

  // Select the states needed for the avalanche charts.
  async function rounds(id, bytes, key) {
    if (id.startsWith('SHA-')) return [await digest(bytes, id)];
    const {output,steps} = await run(id,hex(bytes),{key:hex(key),mode:'block'});
    if (id === 'des') {
      return [unhex(steps[0].input), ...steps.map(step => unhex(step.output)), unhex(output)];
    }
    return steps.filter(step => step.op === 'AddRoundKey').map(step => unhex(step.output));
  }

  async function imageAsync(bytes, key, iv = null, decrypt = false, progress) {
    const result = await request('image', {key:hex(key), iv:iv && hex(iv), decrypt}, bytes);
    if (progress) await progress(1);
    return result;
  }

  async function encryptFile(file, password) {
    const fields = {name:file.name, type:file.type, password, decrypt:false};
    return request('file', fields, file instanceof Blob ? file : await file.arrayBuffer());
  }

  async function decryptFile(file, password) {
    const data = await request('file', {password, decrypt:true}, file);
    const end = data.indexOf(10);
    const {name,type} = JSON.parse(text(data.subarray(0,end)));
    return {name, type, bytes:data.subarray(end+1)};
  }

  // Most-significant bit first, as in the binary strings shown by the lab.
  function flipBit(bytes, index) {
    if (!Number.isInteger(index) || index < 0 || index >= bytes.length*8) fail('invalid');
    const out = bytes.slice();
    out[index >> 3] ^= 128 >> (index % 8);
    return out;
  }
  function differences(left, right) {
    if (left.length !== right.length) fail('invalid');
    const aa = bits(left), bb = bits(right);
    const changed = Array.from(aa, (c, i) => c !== bb[i]);
    const count = changed.filter(Boolean).length;
    return {aa, bb, changed, count, ratio: aa.length ? 100*count/aa.length : 0};
  }

  // Learning Center checks run through the same client as the workspaces.

  async function selfTest() {
    const results = [];

    async function check(name, test) {
      try {
        await test();
        results.push({name, pass:true});
      } catch (error) {
        results.push({name, pass:false, error:error.message});
      }
    }

    function equal(actual, expected) {
      if (actual !== expected) throw new Error('Mismatch: ' + actual + ' ≠ ' + expected);
    }

    async function rejects(expected, test) {
      try {
        await test();
      } catch (error) {
        equal(error.message, expected);
        return;
      }
      throw new Error('Missing error: ' + expected);
    }

    async function cycle(id, plain, options, expected, recovered = plain) {
      const encrypted = await run(id, plain, options);
      if (expected !== undefined) equal(encrypted.output, expected);
      const decrypted = await run(id, encrypted.output, options, true);
      equal(decrypted.output, recovered);
      return encrypted;
    }

    const sample = 'Hello, 123! مرحبًا بالعالم 🌍';
    const rsa = {p:'61', q:'53', e:'17', mode:'number'};
    const aesKey = '000102030405060708090A0B0C0D0E0F';
    const aesInput = '00112233445566778899AABBCCDDEEFF';
    const desKey = '133457799BBCDFF1';

    await check('Caesar', () => cycle('caesar', 'HELLO', {shift:3}, 'KHOOR'));
    await check('Caesar · −3', () => cycle('caesar', 'Abz! 3', {shift:-3}, 'Xyw! 3'));
    await check('Playfair', () => cycle('playfair', 'HIDE THE GOLD IN THE TREE STUMP',
      {key:'PLAYFAIR EXAMPLE'}, 'BMODZBXDNABEKUDMUIXMMOUVIF', 'HIDETHEGOLDINTHETREXESTUMP'));
    await check('Playfair · I/J + X/Q', () => cycle('playfair', 'JJXX', {key:'test'}, undefined, 'IXIXXQ'));
    await check('Hill · 2×2', () => cycle('hill', 'HELP', {key:[[3,3],[2,5]]}, 'HIAT'));
    await check('Hill · 3×3', () => cycle('hill', 'ACT', {key:[[6,24,1],[13,16,10],[20,17,15]]}, 'POH'));
    await check('DES', async () => {
      const enc = await cycle('des', '0123456789ABCDEF', {key:desKey, mode:'block'}, '85E813540F0AB405');
      equal(enc.steps.length, 16);
      equal(enc.steps[0].subkey, '1B02EFFC7072');
    });
    await check('DES · PKCS#7', () => cycle('des', sample, {key:desKey, mode:'text', encoding:'base64'}));
    await check('RSA · 61 × 53', async () => {
      const enc = await cycle('rsa', '65', rsa, '2790');
      equal(enc.steps[0].n, '3233');
      equal(enc.steps[0].d, '2753');
    });
    await check('RSA · UTF-8', () => cycle('rsa', sample, {...rsa, mode:'text'}));
    await check('RSA-OAEP · 2048', async () => {
      const keys = await generate('rsa', {mode:'oaep'});
      const params = {mode:'oaep', encoding:'base64', ...keys};
      await cycle('rsa', sample, params);
      await rejects('long', () => run('rsa', 'a'.repeat(191), params));
    });

    const vectors = [
      [aesKey, '69C4E0D86A7B0430D8CDB78070B4C55A'],
      [aesKey + '1011121314151617', 'DDA97CA4864CDFE06EAF70A0EC0D7191'],
      [aesKey + '101112131415161718191A1B1C1D1E1F', '8EA2B7CA516745BFEAFC49904B496089']
    ];
    for (const [key, expected] of vectors) {
      const bits = key.length * 4;
      await check('AES-' + bits, async () => {
        const enc = await cycle('aes', aesInput, {key, mode:'block'}, expected);
        equal(enc.steps.at(-1).round, bits / 32 + 6);
        equal(enc.steps.at(-1).output, expected);
      });
      await check('AES-' + bits + '-GCM', async () => {
        const params = {key, mode:'gcm', encoding:'hex'};
        const enc = await cycle('aes', sample, params);
        const data = unhex(enc.output);
        equal(data.length, 12 + utf8(sample).length + 16);
        equal(enc.steps.at(-1).round, bits / 32 + 6);
        data[12] ^= 1;
        await rejects('auth', () => run('aes', hex(data), params, true));
        if (bits === 192) {
          const vector = '00'.repeat(12) + '98E7247C07F0FE411C267E4384B0F6002FF58D80033927AB8EF4D4587514F0FB';
          const result = await run('aes', vector, {...params, key:'00'.repeat(24)}, true);
          equal(result.output, '\0'.repeat(16));
          equal(result.steps.at(-1).output, '98E7247C07F0FE411C267E4384B0F600');
        }
      });
    }

    await check('SHA-256 · abc', async () => {
      const hash = await run('hashing', 'abc', {hash:'SHA-256'});
      equal(hash.output, 'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD');
    });
    await check('SHA-256 · ∅', async () => {
      equal(hex(await digest('')), 'E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855');
      await rejects('empty', () => run('caesar', '', {shift:3}));
    });
    await check('SHA-1 / SHA-384 / SHA-512', async () => {
      for (const [name, length] of [['SHA-1',20], ['SHA-384',48], ['SHA-512',64]]) {
        equal((await digest(sample, name)).length, length);
      }
    });
    await check('Hex / Base64 / Binary', () => {
      for (const format of ['hex', 'base64', 'binary']) {
        equal(text(decode(encode(utf8(sample), format), format)), sample);
      }
    });
    await check('Hill · det = 0', () => rejects('inverse', () => run('hill', 'ABC', {key:[[1,2],[2,4]]})));
    await check('RSA · p = q', () => rejects('primes', () => run('rsa', '65', {...rsa, p:rsa.q})));
    await check('RSA · gcd(e, φ) ≠ 1', () => rejects('exponent', () => run('rsa', '65', {...rsa, e:12})));
    await check('RGBA · ECB / CBC', async () => {
      const block = unhex(aesInput);
      const pixels = concat(block, block, block, block);
      for (const iv of [null, block]) {
        const encrypted = await imageAsync(pixels, unhex(aesKey), iv);
        equal(hex(encrypted.slice(0,16)) === hex(encrypted.slice(16,32)), !iv);
        const recovered = await imageAsync(encrypted, unhex(aesKey), iv, true);
        equal(hex(recovered), hex(pixels));
      }
    });
    await check('CLAB v1 · PBKDF2 / AES-GCM', async () => {
      const bytes = concat(new Uint8Array(33), utf8(sample));
      const file = {name:'اختبار.bin', type:'application/octet-stream', arrayBuffer:() => bytes.buffer};
      const encrypted = await encryptFile(file, 'sample');
      const recovered = await decryptFile(encrypted, 'sample');
      equal(recovered.name, file.name);
      equal(recovered.type, file.type);
      equal(hex(recovered.bytes), hex(bytes));
      await rejects('auth', () => decryptFile(encrypted, 'different'));
      encrypted[encrypted.length-1] ^= 1;
      await rejects('auth', () => decryptFile(encrypted, 'sample'));
      await rejects('file', () => decryptFile(bytes, 'sample'));
    });
    return results;
  }

  return Object.freeze({
    pythonMode, run, generate, readRSA, playfairMatrix, digest, rounds, imageAsync,
    encryptFile, decryptFile, flipBit, differences, utf8, text, hex, unhex, encode, decode, selfTest
  });
})();
