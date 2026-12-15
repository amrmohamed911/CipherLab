/* CipherLab • The local Python app runs the seven teaching algorithms.
 * The standalone HTML page retains an offline JavaScript implementation.
 * Web Crypto, file handling and key generation always stay in the browser.
 * run(id, input, options, decrypt?, trace?) returns {output, steps, metadata}.
 * Binary operations use Uint8Array internally. Encodings are presentation formats.
 * The hand-written ciphers are for studying transformations, not protecting secrets.
 */
const CL = (() => {
  'use strict';
  const pythonMode = typeof document !== 'undefined' &&
    document.documentElement.dataset.engine === 'python' &&
    ['127.0.0.1','localhost'].includes(location.hostname);
  const fail = code => { throw new Error(code); };
  const subtle = () => globalThis.crypto?.subtle || fail('webcrypto');
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  function randomBelow(n) {
    // Reject the incomplete interval to avoid bias when n does not divide 2^32.
    const limit = 2 ** 32 - (2 ** 32 % n);
    let x;
    do { x = crypto.getRandomValues(new Uint32Array(1))[0]; } while (x >= limit);
    return x % n;
  }
  const mod = (x, n = 26) => (x % n + n) % n;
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

  // Classical ciphers. A = 0, B = 1, …, Z = 25.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const letters = value => String(value ?? '').replace(/[^A-Za-z]/g, '').toUpperCase();
  const maxSteps = 512;

  // قيصر — نُزيح الحروف بعدد ثابت ونعكس اتجاه الإزاحة لفك التشفير.
  function caesar(input, options, decrypt, log) {
    const amount = Number(options.shift);
    if (!String(options.shift ?? '').trim() || !Number.isSafeInteger(amount)) fail('shift');
    const shift = mod(amount);
    let result = '';
    for (const c of input) {
      const x = /[A-Za-z]/.test(c) ? alphabet.indexOf(c.toUpperCase()) : -1;
      const y = x < 0 ? -1 : mod(x + (decrypt ? -shift : shift));
      const output = x < 0 ? c : c === alphabet[x] ? alphabet[y] : alphabet[y].toLowerCase();
      if (log && log.length <= maxSteps) log.push({input: c, output, shift, x, y});
      result += output;
    }
    return {output: result};
  }
  // بلايفير — نبني مربع المفتاح ثم نعالج كل حرفين معًا.
  function playfairMatrix(key) {
    const keyword = letters(key);
    if (!keyword) fail('playkey');
    return [...new Set((keyword + alphabet).replace(/J/g, 'I'))].join('');
  }
  function playfair(input, options, decrypt, log) {
    const matrix = playfairMatrix(options.key);
    const clean = letters(input).replace(/J/g, 'I');
    if (!clean) fail('letters');
    if (decrypt && (clean.length % 2 || /[^a-z\s]/i.test(input))) fail('pair');
    const d = decrypt ? -1 : 1;
    let result = '', prepared = '';
    for (let i = 0; i < clean.length;) {
      const a = clean[i++];
      // Inserting Q between repeated Xs avoids an artificial XX pair.
      const b = !decrypt && (!clean[i] || clean[i] === a) ? (a === 'X' ? 'Q' : 'X') : clean[i++];
      const p = matrix.indexOf(a), q = matrix.indexOf(b);
      const row1 = Math.floor(p / 5), row2 = Math.floor(q / 5);
      const col1 = p % 5, col2 = q % 5;
      let rule, to;
      if (row1 === row2) {
        rule = 'row';
        to = [5 * row1 + mod(col1 + d, 5), 5 * row2 + mod(col2 + d, 5)];
      } else if (col1 === col2) {
        rule = 'column';
        to = [mod(p + 5*d, 25), mod(q + 5*d, 25)];
      } else {
        rule = 'rectangle';
        to = [5*row1 + col2, 5*row2 + col1];
      }
      const output = matrix[to[0]] + matrix[to[1]];
      if (log && log.length <= maxSteps) log.push({input: a+b, output, matrix, rule, from: [p,q], to});
      prepared += a+b;
      result += output;
    }
    return {output: result, prepared};
  }

  // هيل — نضرب أرقام الحروف في مصفوفة المفتاح أو معكوسها بترديد 26.
  function minor(matrix, row, col) {
    return matrix.filter((_, i) => i !== row).map(r => r.filter((_, j) => j !== col));
  }
  function determinant(matrix) {
    if (matrix.length === 1) return matrix[0][0];
    return matrix[0].reduce((sum, v, j) =>
      sum + (j % 2 ? -1 : 1) * v * determinant(minor(matrix, 0, j)), 0);
  }
  function hillKeys(matrix) {
    if (!Array.isArray(matrix) || ![2,3].includes(matrix.length) ||
        matrix.some(r => !Array.isArray(r) || r.length !== matrix.length ||
        r.some(v => !String(v ?? '').trim() || !Number.isSafeInteger(+v)))) fail('matrix');
    const original = matrix.map(row => row.map(v => mod(+v)));
    const det = determinant(original);
    if (gcd(BigInt(det), 26n) !== 1n) fail('inverse');
    const detInv = Number(inverse(BigInt(det), 26n));
    // The adjugate is the transpose of the cofactor matrix.
    const inverseKey = original.map((r, i) => r.map((_, j) =>
      mod(detInv * (-1) ** (i+j) * determinant(minor(original, j, i)))));
    return {original, det, detInv, inverseKey};
  }
  function hill(input, options, decrypt, log) {
    const details = hillKeys(options.key);
    const key = decrypt ? details.inverseKey : details.original;
    const n = key.length;
    let prepared = letters(input);
    if (!prepared || (decrypt && /[^a-z\s]/i.test(input))) fail('letters');
    if (decrypt && prepared.length % n) fail('multiple');
    prepared += 'X'.repeat(mod(-prepared.length, n));
    let result = '';
    for (let i = 0; i < prepared.length; i += n) {
      const block = prepared.slice(i, i+n);
      const vector = [...block].map(c => alphabet.indexOf(c));
      let output = '';
      const start = log?.length;
      for (let row = 0; row < n; row++) {
        const values = key[row].map((v, j) => v * vector[j]);
        const sum = values.reduce((a,b) => a+b);
        const y = mod(sum);
        output += alphabet[y];
        if (log && log.length <= maxSteps) log.push({input: block, ...details, key, row, vector, values, sum, y});
      }
      if (log) for (let j = start; j < log.length; j++) log[j].output = output;
      result += output;
    }
    return {output: result, prepared};
  }

  // Extended Euclidean algorithm for Hill and textbook RSA.
  function gcd(a, b) {
    while (b) [a, b] = [b, a % b];
    return a < 0n ? -a : a;
  }
  function inverse(a, m) {
    let r = m, s = mod(a,m), x = 0n, y = 1n;
    while (s) {
      const q = r / s;
      [r,s] = [s,r - q*s];
      [x,y] = [y,x - q*y];
    }
    if (r !== 1n) fail('inverse');
    return mod(x,m);
  }
  // RSA التعليمي — نستخدم الأس العام للتشفير والأس الخاص لفك التشفير.
  function power(base, exponent, modulus, trace) {
    let result = 1n;
    while (exponent) {
      const before = result;
      if (exponent & 1n) result = result * base % modulus;
      if (trace) trace.push({
        bit: Number(exponent & 1n), base: String(base), before: String(before), after: String(result)
      });
      exponent >>= 1n;
      base = base * base % modulus;
    }
    return result;
  }
  function isOddPrime(n) {
    if (n < 3n || n % 2n === 0n) return false;
    for (let i = 3n; i*i <= n; i += 2n) if (n % i === 0n) return false;
    return true;
  }
  function rsaKeys(options) {
    const read = (x, code) => /^\d{1,12}$/.test(String(x).trim()) ? BigInt(x) : fail(code);
    const p = read(options.p, 'primes'), q = read(options.q, 'primes');
    if (p === q || p > 999983n || q > 999983n || !isOddPrime(p) || !isOddPrime(q)) fail('primes');
    const n = p*q, phi = (p-1n)*(q-1n);
    const e = read(options.e, 'exponent');
    if (e <= 1n || e >= phi || gcd(e, phi) !== 1n) fail('exponent');
    const d = inverse(e, phi);
    return {p: String(p), q: String(q), n: String(n), phi: String(phi), e: String(e), d: String(d)};
  }
  function textbookRSA(input, options, decrypt, log) {
    const keys = rsaKeys(options);
    const exponent = decrypt ? keys.d : keys.e;
    const n = BigInt(keys.n);
    const numeric = options.mode === 'number';
    if (!numeric && n < 256n) fail('modulus');
    const blocks = numeric ? [input.trim()] : decrypt ? input.trim().split(/\s+/) : utf8(input);
    const out = [];
    for (const block of blocks) {
      if (!/^\d{1,12}$/.test(block) || BigInt(block) >= n) fail('number');
      const powers = log && numeric ? [] : null;
      const output = String(power(BigInt(block), BigInt(exponent), n, powers));
      if (!numeric && decrypt && +output > 255) fail('invalid');
      if (log && log.length <= maxSteps) {
        const point = {...keys, input: String(block), output, exponent};
        if (powers) {
          for (const phase of ['modulus','totient','keypair']) log.push({...point,phase});
          powers.forEach((calculation,i)=>log.push({...point,phase:'power',calculation,index:i}));
        }
        log.push({...point,phase:'result'});
      }
      out.push(output);
    }
    return {output: !numeric && decrypt ? text(Uint8Array.from(out)) : out.join(' ')};
  }

  const oaep = {name: 'RSA-OAEP', hash: 'SHA-256'};
  async function generateRSA() {
    const pair = await subtle().generateKey({...oaep, modulusLength: 2048,
      publicExponent: Uint8Array.of(1,0,1)}, true, ['encrypt','decrypt']);
    async function pem(key, type, format) {
      const data = new Uint8Array(await subtle().exportKey(format, key));
      const body = encode(data, 'base64').match(/.{1,64}/g).join('\n');
      return '-----BEGIN ' + type + ' KEY-----\n' + body + '\n-----END ' + type + ' KEY-----';
    }
    return {publicKey: await pem(pair.publicKey,'PUBLIC','spki'),
      privateKey: await pem(pair.privateKey,'PRIVATE','pkcs8')};
  }
  async function readRSA(pem, decrypt) {
    const api = subtle();
    const type = decrypt ? 'PRIVATE' : 'PUBLIC';
    try {
      const body = pem.trim().replace('-----BEGIN ' + type + ' KEY-----', '').replace('-----END ' + type + ' KEY-----', '');
      const key = await api.importKey(decrypt ? 'pkcs8' : 'spki', decode(body,'base64'), oaep, false,
        [decrypt ? 'decrypt' : 'encrypt']);
      if (key.algorithm.modulusLength !== 2048) fail('invalid');
      return key;
    } catch { fail(decrypt ? 'private' : 'public'); }
  }
  async function modernRSA(input, options, decrypt, log) {
    const source = decrypt ? decode(input, options.encoding) : utf8(input);
    // OAEP leaves k − 2·hLen − 2 bytes for data.
    if (!decrypt && source.length > 190) fail('long');
    if (decrypt && source.length !== 256) fail('invalid');
    const key = await readRSA(decrypt ? options.privateKey : options.publicKey, decrypt);
    const operation = decrypt ? 'decrypt' : 'encrypt';
    const result = new Uint8Array(await subtle()[operation](oaep, key, source).catch(() => fail('auth')));
    if (log) log.push({input: hex(source), output: hex(result)});
    return binaryResult(source, result, options, decrypt);
  }

  // DES — نقسم الكتلة إلى نصفين ونعالجهما في 16 جولة.
  // The standard numbers bits from 1 at the most significant end.
  // Represent permutations as bit strings to preserve leading zeros exactly.
  const IP = [
    58,50,42,34,26,18,10,2, 60,52,44,36,28,20,12,4,
    62,54,46,38,30,22,14,6, 64,56,48,40,32,24,16,8,
    57,49,41,33,25,17,9,1, 59,51,43,35,27,19,11,3,
    61,53,45,37,29,21,13,5, 63,55,47,39,31,23,15,7
  ];
  const FP = IP.map((_, i) => IP.indexOf(i + 1) + 1);
  const PC1 = [
    57,49,41,33,25,17,9,1,58,50,42,34,26,18,
    10,2,59,51,43,35,27,19,11,3,60,52,44,36,
    63,55,47,39,31,23,15,7,62,54,46,38,30,22,
    14,6,61,53,45,37,29,21,13,5,28,20,12,4
  ];
  const PC2 = [
    14,17,11,24,1,5,3,28,15,6,21,10,
    23,19,12,4,26,8,16,7,27,20,13,2,
    41,52,31,37,47,55,30,40,51,45,33,48,
    44,49,39,56,34,53,46,42,50,36,29,32
  ];
  const expand = [
    32,1,2,3,4,5, 4,5,6,7,8,9, 8,9,10,11,12,13, 12,13,14,15,16,17,
    16,17,18,19,20,21, 20,21,22,23,24,25, 24,25,26,27,28,29, 28,29,30,31,32,1
  ];
  const permP = [
    16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,
    2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25
  ];
  // Four rows per S-box. Each hexadecimal digit represents one 4-bit output.
  const desBoxes = [
    ['E4D12FB83A6C5907','0F74E2D1A6CB9538','41E8D62BFC973A50','FC8249175B3EA06D'],
    ['F18E6B34972DC05A','3D47F28EC01A69B5','0E7BA4D158C6932F','D8A13F42B67C05E9'],
    ['A09E63F51DC7B428','D709346A285ECBF1','D6498F30B12C5AE7','1AD069874FE3B52C'],
    ['7DE3069A1285BC4F','D8B56F03472C1AE9','A690CB7DF13E5284','3F06A1D8945BC72E'],
    ['2C417AB6853FD0E9','EB2C47D150FA3986','421BAD78F9C5630E','B8C71E2D6F09A453'],
    ['C1AF92680D34E75B','AF427C9561DE0B38','9EF528C3704A1DB6','432C95FABE17608D'],
    ['4B2EF08D3C975A61','D0B7491AE35C2F86','14BDC37EAF680592','6BD814A7950FE23C'],
    ['D2846FB1A93E50C7','1FD8A374C56B0E92','7B419CE206ADF358','21E74A8DFC90356B']
  ];
  function permute(s, table) {
    let result = '';
    for (const pos of table) result += s[pos - 1];
    return result;
  }
  function xorBits(a,b) {
    let result = '';
    for (let i = 0; i < a.length; i++) result += a[i] === b[i] ? '0' : '1';
    return result;
  }
  function desKeys(key) {
    if (key.length !== 8) fail('deskey');
    const selected = permute(bits(key), PC1);
    let c = selected.slice(0,28), d = selected.slice(28);
    return [1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1].map(n => {
      c = c.slice(n) + c.slice(0,n);
      d = d.slice(n) + d.slice(0,n);
      return permute(c+d, PC2);
    });
  }
  function desBlock(bytes, subkeys, log) {
    const asHex = s => hex(decode(s,'binary'));
    const initial = permute(bits(bytes), IP);
    let left = initial.slice(0,32), right = initial.slice(32);
    for (let i = 0; i < 16; i++) {
      const expanded = permute(right, expand);
      const xor = xorBits(expanded, subkeys[i]);
      let sbox = '';
      for (let j = 0; j < 8; j++) {
        const p = j * 6;
        const row = 2 * Number(xor[p]) + Number(xor[p + 5]);
        const col = parseInt(xor.slice(p + 1, p + 5), 2);
        sbox += desBoxes[j][row][col];
      }
      const permutation = permute(bits(unhex(sbox)), permP);
      const next = xorBits(left, permutation);
      if (log) log.push({round: i+1, input: asHex(left+right), output: asHex(right+next),
        left: asHex(left), right: asHex(right), subkey: asHex(subkeys[i]), expanded: asHex(expanded),
        xor: asHex(xor), sbox, permutation: asHex(permutation)});
      [left,right] = [right,next];
    }
    const result = decode(permute(right+left, FP), 'binary');
    if (log) for (const entry of log) entry.final = hex(result);
    return result;
  }
  async function des(input, options, decrypt, log) {
    const keys = desKeys(unhex(options.key));
    if (decrypt) keys.reverse();
    const block = options.mode === 'block';
    const source = decrypt ? decode(input,options.encoding) : block ? unhex(input) : utf8(input);
    if (block && source.length !== 8) fail('block');
    // Text uses independent blocks (ECB) with PKCS#7 padding for teaching only.
    const padding = 8 - source.length % 8;
    const data = block || decrypt ? source : concat(source, new Uint8Array(padding).fill(padding));
    if (!data.length || data.length % 8) fail('block');
    let result = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i += 8) {
      // Yield between large batches so that long classroom examples do not freeze navigation.
      if (i && i % 8192 === 0) await new Promise(done => setTimeout(done,0));
      result.set(desBlock(data.subarray(i, i+8), keys, !i && log), i);
    }
    if (!block && decrypt) {
      const n = result[result.length - 1];
      if (n < 1 || n > 8 || result.subarray(-n).some(v => v !== n)) fail('invalid');
      result = result.subarray(0, result.length-n);
    }
    return binaryResult(source, result, options, decrypt);
  }

  // AES — نرتّب البايتات في مصفوفة ونحوّلها على جولات باستخدام مفاتيح مشتقة.
  // AES teaching engine: column-major state, index = row + 4 * column.
  // Multiplication in GF(2^8) is reduced modulo x^8+x^4+x^3+x+1.
  function gf(a,b) {
    let product = 0;
    while (b) {
      if (b & 1) product ^= a;
      a = (a << 1) ^ ((a & 128) ? 0x11b : 0);
      b >>= 1;
    }
    return product;
  }
  const multiply = [2,3,9,11,13,14].reduce((table, c) => {
    table[c] = Uint8Array.from({length: 256}, (_, i) => gf(i,c));
    return table;
  }, {});
  const sBox = new Uint8Array(256), inverseBox = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    // For nonzero bytes, multiplicative inverse = i^254. Then apply affine map.
    let x = 1;
    for (let p = 254, base = i; p; p >>= 1, base = gf(base,base)) if (p & 1) x = gf(x,base);
    const rotate = n => (x << n) | (x >> (8-n));
    sBox[i] = x ^ rotate(1) ^ rotate(2) ^ rotate(3) ^ rotate(4) ^ 0x63;
    inverseBox[sBox[i]] = i;
  }
  function aesKeys(key) {
    const n = key.length;
    if (![16,24,32].includes(n)) fail('aeskey');
    const rounds = n/4 + 6;
    const schedule = new Uint8Array((rounds+1)*16);
    schedule.set(key);
    let rcon = 1;
    for (let i = n; i < schedule.length; i += 4) {
      let word = schedule.slice(i-4,i);
      if (i % n === 0) {
        word = Uint8Array.of(sBox[word[1]] ^ rcon, sBox[word[2]], sBox[word[3]], sBox[word[0]]);
        rcon = gf(rcon,2);
      } else if (n === 32 && i%n === 16) {
        word = word.map(b => sBox[b]);
      }
      for (let j = 0; j < 4; j++) schedule[i+j] = schedule[i+j-n] ^ word[j];
    }
    return Array.from({length: rounds+1}, (_, i) => schedule.subarray(i*16,i*16+16));
  }
  function mixColumns(state, decrypt) {
    const t = multiply;
    for (let i = 0; i < 16; i += 4) {
      const a = state[i], b = state[i+1], c = state[i+2], d = state[i+3];
      if (decrypt) {
        state[i]   = t[14][a] ^ t[11][b] ^ t[13][c] ^ t[9][d];
        state[i+1] = t[9][a] ^ t[14][b] ^ t[11][c] ^ t[13][d];
        state[i+2] = t[13][a] ^ t[9][b] ^ t[14][c] ^ t[11][d];
        state[i+3] = t[11][a] ^ t[13][b] ^ t[9][c] ^ t[14][d];
      } else {
        state[i]   = t[2][a] ^ t[3][b] ^ c ^ d;
        state[i+1] = a ^ t[2][b] ^ t[3][c] ^ d;
        state[i+2] = a ^ b ^ t[2][c] ^ t[3][d];
        state[i+3] = t[3][a] ^ b ^ c ^ t[2][d];
      }
    }
  }
  function aesBlock(bytes, keys, decrypt, log) {
    const state = new Uint8Array(bytes);
    const temp = new Uint8Array(16);
    const box = decrypt ? inverseBox : sBox;
    const last = keys.length - 1;
    let before = log && hex(state);
    function record(op, round) {
      const output = hex(state);
      log.push({op, round, input: before, output, roundKey: hex(keys[round])});
      before = output;
    }
    function addKey(r) {
      for (let i = 0; i < 16; i++) state[i] ^= keys[r][i];
      if (log) record('AddRoundKey',r);
    }
    function substitute(r) {
      for (let i = 0; i < 16; i++) state[i] = box[state[i]];
      if (log) record(decrypt ? 'InvSubBytes' : 'SubBytes',r);
    }
    function shift(r) {
      temp.set(state);
      for (let i = 0; i < 16; i++) state[i] = temp[(i + (decrypt ? -4 : 4) * (i & 3)) & 15];
      if (log) record(decrypt ? 'InvShiftRows' : 'ShiftRows',r);
    }
    if (!decrypt) {
      addKey(0);
      for (let r = 1; r <= last; r++) {
        substitute(r);
        shift(r);
        if (r < last) {
          mixColumns(state,false);
          if (log) record('MixColumns',r);
        }
        addKey(r);
      }
    } else {
      addKey(last);
      for (let r = last-1; r >= 0; r--) {
        shift(r);
        substitute(r);
        addKey(r);
        if (r > 0) {
          mixColumns(state,true);
          if (log) record('InvMixColumns',r);
        }
      }
    }
    return state;
  }
  // Raw RGBA experiment. No padding or file headers, no alpha-channel substitution.
  // CBC passes each ciphertext block forward, ECB has no chaining value.
  function image(bytes, key, iv = null, decrypt = false) {
    if (bytes.length % 16 || (iv && iv.length !== 16)) fail('block');
    const keys = aesKeys(key);
    const result = new Uint8Array(bytes.length);
    let previous = iv;
    for (let i = 0; i < bytes.length; i += 16) {
      const block = bytes.subarray(i,i+16);
      const input = new Uint8Array(block);
      if (previous && !decrypt) for (let j = 0; j < 16; j++) input[j] ^= previous[j];
      const output = aesBlock(input,keys,decrypt);
      if (previous && decrypt) for (let j = 0; j < 16; j++) output[j] ^= previous[j];
      result.set(output,i);
      if (previous) previous = decrypt ? block : output;
    }
    return result;
  }
  // Large images use the same block operation in batches. Carry the last
  // ciphertext block to the next CBC batch, even when decrypting.
  async function imageAsync(bytes, key, iv = null, decrypt = false, progress) {
    const chunkSize = 128 * 1024;
    const result = new Uint8Array(bytes.length);
    let previous = iv;
    for (let start = 0; start < bytes.length; start += chunkSize) {
      const chunk = bytes.subarray(start, start + chunkSize);
      const transformed = image(chunk,key,previous,decrypt);
      result.set(transformed,start);
      if (previous) previous = (decrypt ? chunk : transformed).subarray(-16);
      if (progress) await progress((start + chunk.length) / bytes.length);
    }
    return result;
  }

  // Some browsers omit AES-192. This educational implementation keeps all 192
  // key bits and uses the same GCM envelope. JavaScript is not constant-time.
  // The text format uses a 96-bit IV, no additional data and a full 128-bit tag.
  function softwareGCM192(data, keyBytes, iv, decrypt) {
    if (keyBytes.length !== 24 || iv.length !== 12) fail('aeskey');
    if (decrypt && data.length < 16) fail('invalid');
    const keys = aesKeys(keyBytes);
    const j0 = concat(iv,Uint8Array.of(0,0,0,1));

    function tag(ciphertext) {
      // H = AES_K(0^128). GHASH numbers bits from the most significant end.
      const h = aesBlock(new Uint8Array(16),keys,false);
      const fromBytes = bytes => BigInt('0x' + hex(bytes));
      const reduction = 0xe1n << 120n;
      // Precompute the 128 multiples x^i H in GF(2^128), modulo
      // x^128 + x^7 + x^2 + x + 1, shared by all blocks in this message.
      const multiples = [fromBytes(h)];
      for (let i = 1; i < 128; i++) {
        const prev = multiples[i-1];
        multiples.push((prev >> 1n) ^ ((prev & 1n) ? reduction : 0n));
      }
      function multiplyH(value) {
        let product = 0n;
        for (let i = 127; i >= 0; i--, value >>= 1n) {
          if (value & 1n) product ^= multiples[i];
        }
        return product;
      }
      let state = 0n;
      for (let i = 0; i < ciphertext.length; i += 16) {
        const block = ciphertext.subarray(i,i+16);
        const padded = fromBytes(block) << BigInt(8*(16-block.length));
        state = multiplyH(state ^ padded);
      }
      // Final length block = 64 zero bits (no AAD) || ciphertext length in bits.
      state = multiplyH(state ^ (BigInt(ciphertext.length) * 8n));
      const masked = state ^ fromBytes(aesBlock(j0,keys,false));
      return unhex(masked.toString(16).padStart(32,'0'));
    }

    const source = decrypt ? data.subarray(0,-16) : data;
    if (decrypt) {
      // Compare every tag byte before recovering any plaintext.
      const expected = tag(source);
      let difference = 0;
      for (let i = 0; i < 16; i++) difference |= data[source.length+i] ^ expected[i];
      if (difference !== 0) fail('auth');
    }
    const output = new Uint8Array(source.length);
    const counter = j0.slice();
    const view = new DataView(counter.buffer);
    for (let i = 0; i < source.length; i += 16) {
      view.setUint32(12,2+i/16);
      const stream = aesBlock(counter,keys,false);
      for (let j = 0; j < 16 && i+j < source.length; j++) output[i+j] = source[i+j] ^ stream[j];
    }
    return decrypt ? output : concat(output,tag(output));
  }

  // Authenticated text envelope = 12-byte IV || ciphertext || 16-byte GCM tag.
  async function aes(input, options, decrypt, log) {
    const keyBytes = unhex(options.key);
    if (![16,24,32].includes(keyBytes.length)) fail('aeskey');
    const block = options.mode === 'block';
    const source = decrypt ? decode(input,options.encoding) : block ? unhex(input) : utf8(input);
    if (block) {
      if (source.length !== 16) fail('block');
      return binaryResult(source, aesBlock(source,aesKeys(keyBytes),decrypt,log), options, decrypt);
    }
    if (decrypt && source.length < 28) fail('invalid');
    const operation = decrypt ? 'decrypt' : 'encrypt';
    const api = subtle();
    let key;
    try {
      key = await api.importKey('raw', keyBytes, 'AES-GCM', false, [operation]);
    } catch (e) {
      if (keyBytes.length !== 24 || !['NotSupportedError','DataError','OperationError'].includes(e.name)) throw e;
    }
    const iv = decrypt ? source.subarray(0,12) : random(12);
    const data = decrypt ? source.subarray(12) : source;
    const result = key
      ? new Uint8Array(await api[operation]({name: 'AES-GCM', iv, tagLength: 128}, key, data)
        .catch(() => fail('auth')))
      : softwareGCM192(data,keyBytes,iv,decrypt);
    // GCM with a 96-bit IV starts its message keystream at IV || 2.
    // Encrypting the same counter recovers the stream during decryption.
    if (log) aesBlock(concat(iv,Uint8Array.of(0,0,0,2)),aesKeys(keyBytes),false,log);
    return {...binaryResult(source, decrypt ? result : concat(iv,result), options, decrypt), softwareAES: !key};
  }
  function binaryResult(source, result, options, decrypt) {
    const output = !decrypt ? encode(result, options.encoding) :
      options.mode === 'block' ? hex(result) : text(result);
    return {output, inputSize: source.length, outputSize: result.length};
  }

  // التجزئة — نحسب بصمة أحادية الاتجاه يمكن مقارنتها ببصمة أخرى.
  async function digest(data, hash = 'SHA-256') {
    if (!['SHA-1','SHA-256','SHA-384','SHA-512'].includes(hash)) fail('hash');
    return new Uint8Array(await subtle().digest(hash, typeof data === 'string' ? utf8(data) : data));
  }
  async function hashing(input, options, log) {
    const source = typeof input === 'string' ? utf8(input) : input;
    const result = await digest(source,options.hash);
    // The digest API exposes only the final state. Avoid duplicating large files in memory.
    if (log) log.push({input: hex(source.subarray(0,512)), output: hex(result), inputSize: source.length});
    return binaryResult(source, result, options, false);
  }

  // Avalanche experiments take raw, identical-size blocks, never a randomized IV.
  async function rounds(id, bytes, key) {
    if (id === 'SHA-256' || id === 'SHA-512') {
      if (!pythonMode) return [await digest(bytes,id)];
      const result = await runInPython('hashing', hex(bytes), {hash:id, rawHex:true}, false, false);
      return [unhex(result.output)];
    }
    if (!['des','aes'].includes(id)) fail('block');
    const {output,steps} = await run(id,hex(bytes),{key:hex(key),mode:'block',encoding:'hex'});
    if (id === 'des') {
      return [unhex(steps[0].input),...steps.map(step => unhex(step.output)),unhex(output)];
    }
    return steps.filter(step => step.op === 'AddRoundKey').map(step => unhex(step.output));
  }

  // File v1 binary layout (big-endian integer fields):
  // "CLAB" | version (1 byte) | iterations (4) | salt (16) | IV (12) |
  // AES-GCM({ metadata length (4) | UTF-8 JSON | file bytes }) | tag (16).
  // The entire 37-byte public header is authenticated as additional data.
  const fileMagic = Uint8Array.of(67,76,65,66,1);
  const workFactor = 600000;
  function uint32(n) {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setUint32(0,n);
    return bytes;
  }
  async function fileKey(password, salt, operation) {
    if (!password) fail('password');
    const api = subtle();
    const base = await api.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveKey']);
    return api.deriveKey({name: 'PBKDF2', salt, iterations: workFactor, hash: 'SHA-256'}, base,
      {name: 'AES-GCM', length: 256}, false, [operation]);
  }
  async function encryptFile(file, password) {
    if (!file?.arrayBuffer) fail('file');
    const salt = random(16), iv = random(12);
    const header = concat(fileMagic,uint32(workFactor),salt,iv);
    const key = await fileKey(password,salt,'encrypt');
    const meta = utf8(JSON.stringify({name: file.name || 'file', type: file.type || ''}));
    const payload = concat(uint32(meta.length),meta,new Uint8Array(await file.arrayBuffer()));
    const encrypted = await subtle().encrypt({name:'AES-GCM', iv, additionalData:header, tagLength:128},key,payload);
    return concat(header,new Uint8Array(encrypted));
  }
  async function decryptFile(file, password) {
    if (!file?.arrayBuffer && !(file instanceof Uint8Array)) fail('file');
    const data = file instanceof Uint8Array ? file : new Uint8Array(await file.arrayBuffer());
    if (data.length < 57 || fileMagic.some((byte,i) => data[i] !== byte)) fail('file');
    // Reject unsupported work factors before starting potentially expensive work.
    if (new DataView(data.buffer,data.byteOffset).getUint32(5) !== workFactor) fail('file');
    const key = await fileKey(password,data.subarray(9,25),'decrypt');
    const payload = await subtle().decrypt({
      name:'AES-GCM', iv:data.subarray(25,37), additionalData:data.subarray(0,37), tagLength:128
    },key,data.subarray(37)).catch(() => fail('auth'));
    try {
      const length = new DataView(payload).getUint32(0);
      const meta = JSON.parse(text(new Uint8Array(payload,4,length)));
      if (typeof meta.name !== 'string' || typeof meta.type !== 'string') fail('file');
      return {name:meta.name, type:meta.type, bytes:new Uint8Array(payload,4+length)};
    } catch { fail('file'); }
  }

  async function generate(id, options = {}) {
    switch (id) {
      case 'caesar': return {shift: 1 + randomBelow(25)};
      case 'playfair': {
        const pool = [...alphabet.replace('J','')];
        return {key: Array.from({length: 9}, () => pool.splice(randomBelow(pool.length),1)[0]).join('')};
      }
      case 'hill': {
        const n = options.key?.length === 3 || options.size === 3 ? 3 : 2;
        let key;
        do {
          key = Array.from({length:n}, () => Array.from({length:n}, () => randomBelow(26)));
        } while (gcd(BigInt(determinant(key)),26n) !== 1n);
        return {key};
      }
      case 'des': {
        // Set the low bit of each byte to give odd parity.
        const key = random(8).map(b => b ^ (bitTable[b].split('1').length % 2));
        return {key: hex(key)};
      }
      case 'aes': {
        const size = Number(options.bits || 256);
        if (![128,192,256].includes(size)) fail('aeskey');
        return {key:hex(random(size/8))};
      }
      case 'rsa': {
        if (options.mode === 'oaep') return generateRSA();
        const prime = () => {
          let n;
          do { n = 17n + BigInt(2 * randomBelow(120)); } while (!isOddPrime(n));
          return n;
        };
        const p = prime();
        let q;
        do { q = prime(); } while (q === p);
        const phi = (p-1n)*(q-1n);
        const e = [17n,5n,3n,7n,11n,13n,19n,23n].find(x => gcd(x,phi) === 1n);
        return {p:String(p), q:String(q), e:String(e)};
      }
      default: fail('invalid');
    }
  }

  // نرسل مدخلات التجربة فقط إلى بايثون على نفس الجهاز.
  async function runInPython(algorithm, message, settings, decrypt, trace) {
    const {key,shift,p,q,e,mode,hash,encoding,rawHex} = settings;
    const options = {key,shift,p,q,e,mode,hash,encoding,rawHex};
    let result;
    try {
      const response = await fetch('/api/run', {
        method:'POST', credentials:'omit', redirect:'error', mode:'same-origin',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({algorithm,message,options,decrypt,trace})
      });
      if (!response.ok) fail('engine');
      result = await response.json();
    } catch {
      fail('engine');
    }
    if (result.error) fail(result.error);
    return result;
  }

  async function run(id, input, options = {}, decrypt = false, trace = true) {
    if (input == null || (!input.length && id !== 'hashing')) fail('empty');
    if (id !== 'hashing' && typeof input !== 'string') fail('invalid');
    const useBrowser = typeof input !== 'string' ||
      (id === 'rsa' && options.mode === 'oaep') || (id === 'aes' && options.mode !== 'block');
    if (pythonMode && !useBrowser) return runInPython(id,input,options,decrypt,trace);
    const steps = trace ? [] : null;
    const begin = performance.now();
    let result;
    switch (id) {
      case 'caesar': result = caesar(input,options,decrypt,steps); break;
      case 'playfair': result = playfair(input,options,decrypt,steps); break;
      case 'hill': result = hill(input,options,decrypt,steps); break;
      case 'des': result = await des(input,options,decrypt,steps); break;
      case 'aes': result = await aes(input,options,decrypt,steps); break;
      case 'rsa':
        result = options.mode === 'oaep' ? await modernRSA(input,options,decrypt,steps)
          : textbookRSA(input,options,decrypt,steps);
        break;
      case 'hashing':
        if (decrypt) fail('hash');
        result = await hashing(input,options,steps);
        break;
      default: fail('invalid');
    }
    const metadata = {
      executionTime: performance.now() - begin,
      inputSize: result.inputSize ?? utf8(input).length,
      outputSize: result.outputSize ?? utf8(result.output).length,
      softwareAES: !!result.softwareAES,
      truncated: !!steps && (steps.length > maxSteps || (id === 'hashing' && result.inputSize > 512)),
      prepared: result.prepared
    };
    return {output: result.output, steps: steps?.slice(0,maxSteps) || [], metadata};
  }

  // In a browser console: console.table(await CL.selfTest())
  // Each result is independent so unsupported browser features remain visible.
  async function selfTest() {
    const results = [];
    async function check(name, test) {
      try {
        await test();
        results.push({name, pass:true});
      } catch (e) {
        results.push({name, pass:false, error:e.message});
      }
    }
    function equal(actual, expected) {
      if (actual !== expected) throw new Error('Mismatch: ' + actual + ' ≠ ' + expected);
    }
    async function rejects(expected, test) {
      try { await test(); }
      catch (error) { equal(error.message,expected); return; }
      throw new Error('Missing error: ' + expected);
    }
    async function cycle(id, clear, params, expected, recovered = clear) {
      const encrypted = await run(id,clear,params);
      if (expected !== undefined) equal(encrypted.output,expected);
      const decrypted = await run(id,encrypted.output,params,true);
      equal(decrypted.output,recovered);
      return encrypted;
    }
    const sample = 'Hello, 123! مرحبًا بالعالم 🌍';
    const rsa = {p:'61', q:'53', e:'17', mode:'number'};
    const aesKey = '000102030405060708090A0B0C0D0E0F';
    const aesInput = '00112233445566778899AABBCCDDEEFF';
    const desKey = '133457799BBCDFF1';
    await check('Caesar', () => cycle('caesar','HELLO',{shift:3},'KHOOR'));
    await check('Caesar · −3', () => cycle('caesar','Abz! 3',{shift:-3},'Xyw! 3'));
    await check('Playfair', () => cycle('playfair','HIDE THE GOLD IN THE TREE STUMP',
      {key:'PLAYFAIR EXAMPLE'},'BMODZBXDNABEKUDMUIXMMOUVIF','HIDETHEGOLDINTHETREXESTUMP'));
    await check('Playfair · I/J + X/Q', () => cycle('playfair','JJXX',{key:'test'},undefined,'IXIXXQ'));
    await check('Hill · 2×2', () => cycle('hill','HELP',{key:[[3,3],[2,5]]},'HIAT'));
    await check('Hill · 3×3', () => cycle('hill','ACT',{key:[[6,24,1],[13,16,10],[20,17,15]]},'POH'));
    await check('DES', async () => {
      const enc = await cycle('des','0123456789ABCDEF',{key:desKey, mode:'block'},'85E813540F0AB405');
      equal(enc.steps.length,16);
      equal(enc.steps[0].subkey,'1B02EFFC7072');
    });
    await check('DES · PKCS#7', () => cycle('des',sample,{key:desKey, mode:'text', encoding:'base64'}));
    await check('RSA · 61 × 53', async () => {
      equal(rsaKeys(rsa).n,'3233');
      equal(rsaKeys(rsa).d,'2753');
      await cycle('rsa','65',rsa,'2790');
    });
    await check('RSA · UTF-8', () => cycle('rsa',sample,{...rsa, mode:'text'}));
    await check('RSA-OAEP · 2048', async () => {
      const params = {mode:'oaep', encoding:'base64', ...await generateRSA()};
      await cycle('rsa',sample,params);
      await rejects('long', () => run('rsa','a'.repeat(191),params));
    });
    const vectors = [
      [aesKey,'69C4E0D86A7B0430D8CDB78070B4C55A'],
      [aesKey+'1011121314151617','DDA97CA4864CDFE06EAF70A0EC0D7191'],
      [aesKey+'101112131415161718191A1B1C1D1E1F','8EA2B7CA516745BFEAFC49904B496089']
    ];
    for (const [key, expected] of vectors) {
      await check('AES-' + key.length*4, async () => {
        const enc = await cycle('aes',aesInput,{key,mode:'block'},expected);
        equal(enc.steps.at(-1).round,key.length/8 + 6);
        equal(enc.steps.at(-1).output,expected);
      });
      await check('AES-' + key.length*4 + '-GCM', async () => {
        if (key.length === 48) {
          // Exercise the compatibility path even in browsers with native AES-192.
          const zeroBlock = new Uint8Array(16);
          const test = softwareGCM192(zeroBlock,new Uint8Array(24),new Uint8Array(12),false);
          equal(hex(test),'98E7247C07F0FE411C267E4384B0F6002FF58D80033927AB8EF4D4587514F0FB');
        }
        const params = {key,mode:'gcm',encoding:'hex'};
        const enc = await cycle('aes',sample,params);
        const data = unhex(enc.output);
        // Check that our displayed counter block gives the actual first keystream bytes.
        const stream = unhex(enc.steps.at(-1).output);
        const plain = utf8(sample);
        for (let i=0; i<16; i++) equal(stream[i] ^ plain[i], data[12+i]);
        data[12] ^= 1;
        await rejects('auth',() => run('aes',hex(data),params,true));
      });
    }
    await check('SHA-256 · abc', async () => {
      const hash = await run('hashing','abc',{hash:'SHA-256'});
      equal(hash.output,'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD');
    });
    await check('SHA-256 · ∅', async () => {
      equal(hex(await digest('')),'E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855');
      await rejects('empty',() => run('caesar','',{shift:3}));
    });
    await check('SHA-1 / SHA-384 / SHA-512', async () => {
      for (const [name,length] of [['SHA-1',20],['SHA-384',48],['SHA-512',64]]) {
        equal((await digest(sample,name)).length,length);
      }
    });
    await check('Hex / Base64 / Binary', () => {
      for (const format of ['hex','base64','binary']) equal(text(decode(encode(utf8(sample),format),format)),sample);
    });
    await check('Hill · det = 0', () => rejects('inverse',() => run('hill','ABC',{key:[[1,2],[2,4]]})));
    await check('RSA · p = q', () => rejects('primes',() => rsaKeys({...rsa, p:rsa.q})));
    await check('RSA · gcd(e, φ) ≠ 1', () => rejects('exponent',() => rsaKeys({...rsa, e:12})));
    await check('RGBA · ECB / CBC', () => {
      const block = unhex(aesInput), pixels = concat(block,block,block,block);
      for (const iv of [null,random(16)]) {
        const ciphertext = image(pixels,unhex(aesKey),iv);
        equal(hex(ciphertext.slice(0,16)) === hex(ciphertext.slice(16,32)), !iv);
        equal(hex(image(ciphertext,unhex(aesKey),iv,true)),hex(pixels));
      }
    });
    await check('CLAB v1 · PBKDF2 / AES-GCM', async () => {
      const bytes = concat(random(33),utf8(sample));
      const file = {name:'اختبار.bin', type:'application/octet-stream', arrayBuffer:() => bytes.buffer};
      const encrypted = await encryptFile(file,'sample');
      const recovered = await decryptFile(encrypted,'sample');
      equal(recovered.name,file.name);
      equal(recovered.type,file.type);
      equal(hex(recovered.bytes),hex(bytes));
      await rejects('auth',() => decryptFile(encrypted,'different'));
      encrypted[encrypted.length-1] ^= 1;
      await rejects('auth',() => decryptFile(encrypted,'sample'));
      await rejects('file',() => decryptFile(bytes,'sample'));
    });
    return results;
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
  return Object.freeze({
    pythonMode, flipBit, differences,
    run, selfTest, generate, playfairMatrix, hillKeys, rsaKeys, readRSA, utf8, text, random,
    hex, unhex, encode, decode, image, imageAsync, rounds, digest, encryptFile, decryptFile
  });
})();
