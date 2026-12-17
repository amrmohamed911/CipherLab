/* CipherLab · Local client and offline build. Edit the teaching algorithms in algorithms.py. */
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

  const nativeApi = () => globalThis.crypto?.subtle || fail('webcrypto');
  const nativeRandom = size => crypto.getRandomValues(new Uint8Array(size));

  const oaep = {name:'RSA-OAEP', hash:'SHA-256'};
  function oaepLimit(bits, hash) {
    if (![1024,2048,3072,4096].includes(bits)) fail('invalid');
    if (!['SHA-256','SHA-384','SHA-512'].includes(hash)) fail('hash');
    return bits/8 - 2*Number(hash.slice(4))/8 - 2;
  }
  async function generateRSA(bits=2048, hash=oaep.hash) {
    if (oaepLimit(bits,hash) < 0) fail('hash');
    const pair = await nativeApi().generateKey({...oaep, hash, modulusLength:bits,
      publicExponent: Uint8Array.of(1,0,1)}, true, ['encrypt','decrypt']);
    async function pem(key, type, format) {
      const data = new Uint8Array(await nativeApi().exportKey(format, key));
      const body = encode(data, 'base64').match(/.{1,64}/g).join('\n');
      return '-----BEGIN ' + type + ' KEY-----\n' + body + '\n-----END ' + type + ' KEY-----';
    }
    return {publicKey: await pem(pair.publicKey,'PUBLIC','spki'),
      privateKey: await pem(pair.privateKey,'PRIVATE','pkcs8')};
  }
  async function readNativeRSA(pem, decrypt, bits=2048, hash=oaep.hash) {
    const api = nativeApi();
    const type = decrypt ? 'PRIVATE' : 'PUBLIC';
    if (oaepLimit(bits,hash)<0) fail('hash');
    try {
      if (pem.length>16384) fail('invalid');
      const body = pem.trim().replace('-----BEGIN ' + type + ' KEY-----', '').replace('-----END ' + type + ' KEY-----', '');
      const key = await api.importKey(decrypt ? 'pkcs8' : 'spki', decode(body,'base64'), {...oaep,hash}, false,
        [decrypt ? 'decrypt' : 'encrypt']);
      if (key.algorithm.modulusLength !== bits) fail('invalid');
      return key;
    } catch { fail(decrypt ? 'private' : 'public'); }
  }
  async function modernRSA(input, options, decrypt, log) {
    const {bits=2048,hash=oaep.hash} = options;
    const limit=oaepLimit(bits,hash);
    if (limit<0) fail('hash');
    const source = decrypt ? decode(input, options.encoding) : utf8(input);
    if (!decrypt && source.length > limit) fail('long');
    if (decrypt && source.length !== bits/8) fail('invalid');
    const key = await readNativeRSA(decrypt ? options.privateKey : options.publicKey, decrypt, bits, hash);
    const operation = decrypt ? 'decrypt' : 'encrypt';
    const result = new Uint8Array(await nativeApi()[operation]({name:oaep.name}, key, source).catch(() => fail('auth')));
    if (log) log.push({input: hex(source), output: hex(result)});
    return binaryResult(source, result, options, decrypt);
  }


  // AES-192 compatibility uses the teaching block implementation for unsupported browsers.
  function softwareGCM192(data, keyBytes, iv, decrypt, aad = new Uint8Array()) {
    if (keyBytes.length !== 24 || iv.length !== 12) fail('aeskey');
    if (decrypt && data.length < 16) fail('invalid');
    const blockAES = bytes => pythonBlock('aes',bytes,keyBytes);
    const j0 = concat(iv,Uint8Array.of(0,0,0,1));

    function tag(ciphertext) {
      // H = AES_K(0^128). GHASH numbers bits from the most significant end.
      const h = blockAES(new Uint8Array(16));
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
      // GHASH pads AAD and ciphertext independently to whole blocks.
      for (const section of [aad, ciphertext]) {
        for (let i = 0; i < section.length; i += 16) {
          const block = section.subarray(i,i+16);
          const padded = fromBytes(block) << BigInt(8*(16-block.length));
          state = multiplyH(state ^ padded);
        }
      }
      const lengths = (BigInt(aad.length) * 8n << 64n) ^ (BigInt(ciphertext.length) * 8n);
      state = multiplyH(state ^ lengths);
      const masked = state ^ fromBytes(blockAES(j0));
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
      const stream = blockAES(counter);
      for (let j = 0; j < 16 && i+j < source.length; j++) output[i+j] = source[i+j] ^ stream[j];
    }
    return decrypt ? output : concat(output,tag(output));
  }

  // Authenticated text envelope = 12-byte IV || ciphertext || 16-byte GCM tag.
  async function aes(input, options, decrypt, log) {
    const keyBytes = unhex(options.key);
    if (![16,24,32].includes(keyBytes.length)) fail('aeskey');
    if (options.iv != null) fail('iv');
    const aad = unhex(options.aad ?? '');
    const source = decrypt ? decode(input,options.encoding) : options.raw ? unhex(input) : utf8(input);
    if (decrypt && source.length < 28) fail('invalid');
    const operation = decrypt ? 'decrypt' : 'encrypt';
    const api = nativeApi();
    let key;
    try {
      key = await api.importKey('raw', keyBytes, 'AES-GCM', false, [operation]);
    } catch (e) {
      if (keyBytes.length !== 24 || !['NotSupportedError','DataError','OperationError'].includes(e.name)) throw e;
    }
    const iv = decrypt ? source.subarray(0,12) : nativeRandom(12);
    const data = decrypt ? source.subarray(12) : source;
    const result = key
      ? new Uint8Array(await api[operation]({name: 'AES-GCM', iv, additionalData:aad, tagLength: 128}, key, data)
        .catch(() => fail('auth')))
      : softwareGCM192(data,keyBytes,iv,decrypt,aad);
    // GCM with a 96-bit IV starts its message keystream at IV || 2.
    // Encrypting the same counter recovers the stream during decryption.
    if (log) pythonBlock('aes',concat(iv,Uint8Array.of(0,0,0,2)),keyBytes,false,log);
    return {...binaryResult(source, decrypt ? result : concat(iv,result), options, decrypt), softwareAES: !key};
  }
  function binaryResult(source, result, options, decrypt) {
    const output = !decrypt ? encode(result, options.encoding) :
      options.mode === 'block' || options.raw ? hex(result) : text(result);
    return {output, inputSize: source.length, outputSize: result.length};
  }

  async function digestNative(data, hash = 'SHA-256') {
    if (!['SHA-1','SHA-256','SHA-384','SHA-512'].includes(hash)) fail('hash');
    return new Uint8Array(await nativeApi().digest(hash, typeof data === 'string' ? utf8(data) : data));
  }
  async function nativeHashing(input, options, log) {
    const source = typeof input === 'string' ? utf8(input) : input;
    const result = await digestNative(source,options.hash);
    // The digest API exposes only the final state. Avoid duplicating large files in memory.
    if (log) log.push({input: hex(source.subarray(0,512)), output: hex(result), inputSize: source.length});
    return binaryResult(source, result, options, false);
  }

  // Encrypting a zero block in CTR yields AES(counter), the raw ECB block.
  async function independentBlocks(bytes, rawKey, progress) {
    const api = nativeApi();
    const key = await api.importKey('raw',rawKey,'AES-CTR',false,['encrypt']);
    const output = new Uint8Array(bytes.length);
    const zero = new Uint8Array(16);
    const patterns = new Map();
    for (let start = 0; start < bytes.length; start += 16384) {
      const end = Math.min(start + 16384, bytes.length);
      const batch = [];
      for (let i = start; i < end; i += 16) {
        const counter = bytes.subarray(i,i+16);
        const label = String.fromCharCode(...counter);
        let block = patterns.get(label);
        if (!block) {
          block = api.encrypt({name:'AES-CTR',counter,length:128},key,zero).then(data => new Uint8Array(data));
          if (patterns.size < 4096) patterns.set(label,block);
        }
        batch.push(block.then(value => output.set(value,i)));
      }
      await Promise.all(batch);
      if (progress && (end === bytes.length || end % 131072 === 0)) await progress(end / bytes.length);
    }
    return output;
  }

  async function nativeImage(bytes, key, iv = null, decrypt = false, progress) {
    if (bytes.length % 16 || (iv && iv.length !== 16)) fail('block');
    if (![16,24,32].includes(key.length)) fail('aeskey');
    if (!bytes.length) return new Uint8Array();
    if (!iv && !decrypt) return independentBlocks(bytes,key,progress);
    const api = nativeApi();
    const aesKey = await api.importKey('raw',key,'AES-CBC',false,['encrypt','decrypt']);
    const mode = {name:'AES-CBC',iv:iv || new Uint8Array(16)};
    let output;
    if (decrypt) {
      // Append the padding block Web Crypto expects, then remove the CBC chain for ECB.
      const tail = await api.encrypt({name:'AES-CBC',iv:bytes.subarray(-16)},aesKey,new Uint8Array());
      output = new Uint8Array(await api.decrypt(mode,aesKey,concat(bytes,new Uint8Array(tail))));
      if (!iv) for (let i = 16; i < output.length; i++) output[i] ^= bytes[i-16];
    } else {
      output = new Uint8Array(await api.encrypt(mode,aesKey,bytes),0,bytes.length);
    }
    if (progress) await progress(1);
    return output;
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
    const api = nativeApi();
    const base = await api.importKey('raw', utf8(password), 'PBKDF2', false, ['deriveKey']);
    return api.deriveKey({name: 'PBKDF2', salt, iterations: workFactor, hash: 'SHA-256'}, base,
      {name: 'AES-GCM', length: 256}, false, [operation]);
  }
  function safeName(name) {
    let leaf = String(name).split(/[\\/]/).pop()
      .replace(/[\x00-\x1f\x7f-\x9f<>:"|?*\ud800-\udfff\u202a-\u202e\u2066-\u2069]/gu,'')
      .replace(/^ +| +$/g,'');
    const chars=Array.from(leaf).slice(0,120);
    while (utf8(chars.join('')).length>220) chars.pop();
    leaf=chars.join('').replace(/[ .]+$/,'');
    const device = /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[0-9¹²³])$/;
    return !leaf || device.test(leaf.split('.')[0].replace(/ +$/,'').toUpperCase()) ? 'decrypted-file.bin' : leaf;
  }
  function checkFileSize(file, archive=false) {
    const size=file?.size ?? file?.byteLength;
    if(size>(archive?63:62)*1024*1024)fail('limit');
  }
  async function encryptNativeFile(file, password) {
    checkFileSize(file);
    if (!file?.arrayBuffer) fail('file');
    const salt = nativeRandom(16), iv = nativeRandom(12);
    const header = concat(fileMagic,uint32(workFactor),salt,iv);
    const key = await fileKey(password,salt,'encrypt');
    const meta = utf8(JSON.stringify({name: file.name || 'file', type: file.type || ''}));
    const payload = concat(uint32(meta.length),meta,new Uint8Array(await file.arrayBuffer()));
    const encrypted = await nativeApi().encrypt({name:'AES-GCM', iv, additionalData:header, tagLength:128},key,payload);
    return concat(header,new Uint8Array(encrypted));
  }
  async function decryptNativeFile(file, password) {
    checkFileSize(file,true);
    if (!file?.arrayBuffer && !(file instanceof Uint8Array)) fail('file');
    const data = file instanceof Uint8Array ? file : new Uint8Array(await file.arrayBuffer());
    if (data.length < 57 || fileMagic.some((byte,i) => data[i] !== byte)) fail('file');
    // Reject unsupported work factors before starting potentially expensive work.
    if (new DataView(data.buffer,data.byteOffset).getUint32(5) !== workFactor) fail('file');
    const key = await fileKey(password,data.subarray(9,25),'decrypt');
    const payload = await nativeApi().decrypt({
      name:'AES-GCM', iv:data.subarray(25,37), additionalData:data.subarray(0,37), tagLength:128
    },key,data.subarray(37)).catch(() => fail('auth'));
    try {
      const length = new DataView(payload).getUint32(0);
      const meta = JSON.parse(text(new Uint8Array(payload,4,length)));
      if (typeof meta.name !== 'string' || typeof meta.type !== 'string') fail('file');
      return {name:safeName(meta.name), type:meta.type, bytes:new Uint8Array(payload,4+length)};
    } catch { fail('file'); }
  }

  // Python operations used by the generated teaching functions.
  const offline = (() => {
    const py = {
      truth: v => v?.length === 0 ? false : Boolean(v),
      equal(a,b) {
        if (a===b) return true;
        if (!Array.isArray(a) && !ArrayBuffer.isView(a)) return false;
        return a.length===b?.length && a.every((v,i)=>v===b[i]);
      },
      len: v => v.length,
      array: (v=[]) => Array.from(v),
      bytes: v => Uint8Array.from(v),
      extend: (items, values) => items.push(...values),
      slice: (items, start, step) => items.slice(start).filter((_,i) => i%step === 0),
      setSlice(items, start, step, values) {
        for (const value of values) { items[start]=value; start+=step; }
      },
      get: (obj, name, fallback) => obj[name] ?? fallback,
      join: (sep, items) => items[0] instanceof Uint8Array ? concat(...items) : items.join(sep),
      first: items => items[0],
      unique: items => Array.from(new Set(items)),
      enumerate: (items, start=0) => Array.from(items, (v,i)=>[i+start,v]),
      zip: (a,b) => Array.from(a, (v,i)=>[v,b[i]]),
      sum: items => items.reduce((a,b)=>a+b,0),
      *range(start, stop, step=1) {
        if (stop === undefined) [start,stop]=[0,start];
        for (let i=start; step>0 ? i<stop : i>stop; i+=step) yield i;
      },
      number: v => v == null || !String(v).trim() ? NaN : Number(v),
      is_integer: Number.isInteger,
      int: (v,base) => base===2 ? BigInt('0b'+v) : base ? parseInt(v,base) : Number(v),
      format: (v,base) => v.toString(base==='b'?2:16).toUpperCase(),
      zfill: (v,n) => v.padStart(n,'0'),
      to_bytes: (v,n) => unhex(v.toString(16).padStart(n*2,'0')),
      bit_count: n => n.toString(2).replaceAll('0','').length,
      isqrt: n => Math.floor(Math.sqrt(n)),
      add(a,b) {
        if (Array.isArray(a)) return a.concat(b);
        return a instanceof Uint8Array ? concat(a,b) : a+b;
      },
      mul(a,b) {
        if (typeof a==='string') return a.repeat(b);
        return a instanceof Uint8Array ? concat(...Array(b).fill(a)) : a*b;
      },
      mod: (a,b) => (a%b+b)%b,
      divmod: (a,b) => [Math.floor(a/b),py.mod(a,b)],
      mulMod: (a,b,n) => Number((BigInt(a)*BigInt(b)%BigInt(n)+BigInt(n))%BigInt(n)),
      gcd(a,b) {
        while (b) [a,b]=[b,a%b];
        return Math.abs(a);
      },
      pow(a,e,n) {
        if (e!==-1) return $rsa_power(a,e,n,[]);
        let x=0n, y=1n, r=BigInt(n), t=BigInt(py.mod(a,n));
        while(t) {
          [x,y]=[y,x-r/t*y];
          [r,t]=[t,r%t];
        }
        return py.mod(Number(x),n);
      },
      encode: utf8, hex,
      translate: (bytes,table) => Uint8Array.from(bytes,b=>table[b]),
      split: s => s.length ? s.split(/\s+/) : [],
      lower: s => s.toLowerCase(),
      islower: s => s!==s.toUpperCase(),
      sub: (pattern,replace,s) => s.replace(new RegExp(pattern,'g'),replace),
      search: (pattern,s) => new RegExp(pattern).test(s),
      fullmatch: (pattern,s) => new RegExp('^(?:'+pattern+')$').test(s),
      token: size => hex(nativeRandom(size)),
      below(n) {
        const limit = 2**32 - (2**32 % n);
        let x;
        do { x=crypto.getRandomValues(new Uint32Array(1))[0]; } while (x>=limit);
        return x%n;
      },
      sample(items,n) {
        const pool=Array.from(items);
        return Array.from({length:n},()=>pool.splice(py.below(pool.length),1)[0]);
      }
    };

  // BEGIN GENERATED PYTHON
    const $MAX_STEPS=512;
    const $ALPHABET="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    function $latin_letters($message){return py.sub("[^A-Za-z]","",$message).toUpperCase();}
    function $read_integer($value,$error){let $number;try{$number=py.number($value);}catch{throw new Error($error);}if(((!py.truth(py.is_integer($number)))||((Math.abs($number)>((2**53)-1))))){throw new Error($error);}return py.int($number);}
    function $caesar($message,$shift,$decrypt=false,$steps=null){let $distance,$letter,$new_position,$output,$position,$result;$shift=py.mod($read_integer($shift,"shift"),26);$distance=($decrypt?(-$shift):$shift);$result=[];for($letter of $message){$position=$new_position=(-1);$output=$letter;if(("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".includes($letter))){$position=$ALPHABET.indexOf($letter.toUpperCase());$new_position=py.mod(py.add($position,$distance),26);$output=$ALPHABET[$new_position];if(py.islower($letter)){$output=py.lower($output);}}$result.push($output);if(((($steps!==null))&&((py.len($steps)<=$MAX_STEPS)))){$steps.push({"input":$letter,"output":$output,"shift":$shift,"x":$position,"y":$new_position});}}return py.join("",$result);}
    function $substitute($message,$key,$decrypt=false,$steps=null,$affine=false){let $a,$b,$count,$inverse,$keyword,$letter,$output,$result,$shift,$x,$y;if($affine){$a=py.mod($read_integer(py.get($key,"a"),"affine"),26);$b=py.mod($read_integer(py.get($key,"b"),"affine"),26);if((!py.equal(py.gcd($a,26),1))){throw new Error("affine");}$inverse=py.pow($a,(-1),26);}else{if(((!py.truth(((1<=py.len($key))&&(py.len($key)<=128))))||py.search("[^A-Za-z]",$key))){throw new Error("keyword");}$key=$key.toUpperCase();$a=$inverse=1;}$output=[];$count=0;for($letter of $message){$result=$letter;$x=$y=(-1);$shift=0;$keyword="";if(("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ".includes($letter))){$x=$ALPHABET.indexOf($letter.toUpperCase());if($affine){$shift=$b;}else{$keyword=$key[py.mod($count,py.len($key))];$shift=$ALPHABET.indexOf($keyword);}$y=($decrypt?py.mulMod($inverse,($x-$shift),26):py.mod(py.add(py.mul($a,$x),$shift),26));$result=$ALPHABET[$y];if(py.islower($letter)){$result=py.lower($result);}$count=py.add($count,1);}$output.push($result);if(((($steps!==null))&&((py.len($steps)<=$MAX_STEPS)))){$steps.push({"input":$letter,"output":$result,"keyword":$keyword,"x":$x,"y":$y,"a":$a,"b":$shift,"inverse":$inverse});}}return py.join("",$output);}
    function $rail_fence($message,$rails,$decrypt=false,$steps=null){let $column,$columns,$index,$last,$letter,$letters,$output,$row,$tracks;$rails=$read_integer($rails,"rails");if((!py.truth(((2<=$rails)&&($rails<=32))))){throw new Error("rails");}$letters=Array.from($message).map(($letter)=>$letter);$tracks=Array.from(py.range($rails)).map(($row)=>[]);$last=($rails-1);for($column of py.range(py.len($letters))){$row=($last-Math.abs((py.mod($column,py.mul(2,$last))-$last)));$tracks[$row].push($column);}$output=$letters.slice(0);$index=0;for([$row,$columns] of py.enumerate($tracks)){for($column of $columns){if($decrypt){$output[$column]=$letters[$index];}else{$output[$index]=$letters[$column];}$index=py.add($index,1);}}if((($steps!==null))){for([$column,$letter] of py.enumerate(($decrypt?$output:$letters))){if((($column<=$MAX_STEPS))){$row=($last-Math.abs((py.mod($column,py.mul(2,$last))-$last)));$steps.push({"row":$row,"column":$column,"letter":$letter});}}}return py.join("",$output);}
    function $playfair_matrix($key){let $keyword,$letters;$keyword=$latin_letters($key);if((!py.truth($keyword))){throw new Error("playkey");}$letters=py.add($keyword,$ALPHABET).replaceAll("J","I");return py.join("",py.unique($letters));}
    function $prepare_playfair($message,$decrypt=false){let $first,$index,$letters,$pairs,$second;$letters=$latin_letters($message).replaceAll("J","I");if((!py.truth($letters))){throw new Error("letters");}if($decrypt){if((py.mod(py.len($letters),2)||py.search("[^A-Za-z\\s]",$message))){throw new Error("pair");}return $letters;}$pairs=[];$index=0;while((($index<py.len($letters)))){$first=$letters[$index];$index=py.add($index,1);if(((py.equal($index,py.len($letters)))||(py.equal($letters[$index],$first)))){$second=((py.equal($first,"X"))?"Q":"X");}else{$second=$letters[$index];$index=py.add($index,1);}$pairs.push(py.add($first,$second));}return py.join("",$pairs);}
    function $playfair($message,$key,$decrypt=false,$steps=null){let $col1,$col2,$direction,$first,$index,$matrix,$output,$pair,$result,$row1,$row2,$rule,$second,$target1,$target2,$text;$matrix=$playfair_matrix($key);$text=$prepare_playfair($message,$decrypt);$direction=($decrypt?(-1):1);$result=[];for($index of py.range(0,py.len($text),2)){$pair=$text.slice($index,py.add($index,2));$first=$matrix.indexOf($pair[0]);$second=$matrix.indexOf($pair[1]);[$row1,$col1]=py.divmod($first,5);[$row2,$col2]=py.divmod($second,5);if((py.equal($row1,$row2))){$rule="row";$col1=py.mod(py.add($col1,$direction),5);$col2=py.mod(py.add($col2,$direction),5);}else{if((py.equal($col1,$col2))){$rule="column";$row1=py.mod(py.add($row1,$direction),5);$row2=py.mod(py.add($row2,$direction),5);}else{$rule="rectangle";[$col1,$col2]=[$col2,$col1];}}$target1=py.add(py.mul(5,$row1),$col1);$target2=py.add(py.mul(5,$row2),$col2);$output=py.add($matrix[$target1],$matrix[$target2]);$result.push($output);if(((($steps!==null))&&((py.len($steps)<=$MAX_STEPS)))){$steps.push({"input":$pair,"output":$output,"matrix":$matrix,"rule":$rule,"from":[$first,$second],"to":[$target1,$target2]});}}return py.join("",$result);}
    function $minor($matrix,$row,$column){let $index,$values;return Array.from(py.enumerate($matrix)).filter(([$index,$values])=>(!py.equal($index,$row))).map(([$index,$values])=>py.add($values.slice(0,$column),$values.slice(py.add($column,1))));}
    function $determinant($matrix){let $column,$sign,$total,$value;if((py.equal(py.len($matrix),1))){return $matrix[0][0];}$total=0;for([$column,$value] of py.enumerate($matrix[0])){$sign=((-1)**$column);$total=py.add($total,py.mul(py.mul($sign,$value),$determinant($minor($matrix,0,$column))));}return $total;}
    function $hill_keys($key){let $cofactor,$column,$det,$det_inverse,$inverse_key,$original,$row,$sign,$size,$value,$values;if(((!py.truth(Array.isArray($key)))||(![2,3].includes(py.len($key))))){throw new Error("matrix");}$size=py.len($key);$original=[];for($row of $key){if(((!py.truth(Array.isArray($row)))||(!py.equal(py.len($row),$size)))){throw new Error("matrix");}$original.push(Array.from($row).map(($value)=>py.mod($read_integer($value,"matrix"),26)));}$det=$determinant($original);if((!py.equal(py.gcd($det,26),1))){throw new Error("inverse");}$det_inverse=py.pow($det,(-1),26);$inverse_key=[];for($row of py.range($size)){$values=[];for($column of py.range($size)){$sign=((-1)**py.add($row,$column));$cofactor=py.mul($sign,$determinant($minor($original,$column,$row)));$values.push(py.mulMod($det_inverse,$cofactor,26));}$inverse_key.push($values);}return [$original,$inverse_key,$det,$det_inverse];}
    function $prepare_hill($message,$size,$decrypt=false){let $letters,$padding;$letters=$latin_letters($message);if(((!py.truth($letters))||($decrypt&&py.search("[^A-Za-z\\s]",$message)))){throw new Error("letters");}if(($decrypt&&py.mod(py.len($letters),$size))){throw new Error("multiple");}$padding=py.mod((-py.len($letters)),$size);return py.add($letters,py.mul("X",$padding));}
    function $hill($message,$key,$decrypt=false,$steps=null){let $a,$b,$block,$block_steps,$coefficients,$det,$det_inverse,$index,$inverse_key,$letter,$matrix,$original,$output,$position,$products,$result,$row,$size,$step,$text,$total,$vector;[$original,$inverse_key,$det,$det_inverse]=$hill_keys($key);$matrix=($decrypt?$inverse_key:$original);$size=py.len($matrix);$text=$prepare_hill($message,$size,$decrypt);$result=[];for($index of py.range(0,py.len($text),$size)){$block=$text.slice($index,py.add($index,$size));$vector=Array.from($block).map(($letter)=>$ALPHABET.indexOf($letter));$output="";$block_steps=[];for([$row,$coefficients] of py.enumerate($matrix)){$products=Array.from(py.zip($coefficients,$vector)).map(([$a,$b])=>py.mul($a,$b));$total=py.sum($products);$position=py.mod($total,26);$output=py.add($output,$ALPHABET[$position]);if(((($steps!==null))&&((py.add(py.len($steps),py.len($block_steps))<=$MAX_STEPS)))){$block_steps.push({"input":$block,"original":$original,"inverseKey":$inverse_key,"det":$det,"detInv":$det_inverse,"key":$matrix,"row":$row,"vector":$vector,"values":$products,"sum":$total,"y":$position});}}for($step of $block_steps){$step["output"]=$output;$steps.push($step);}$result.push($output);}return py.join("",$result);}
    function $rsa_number($value,$error){let $digits;$digits=String($value).trim();if((!py.truth(py.fullmatch("[0-9]{1,12}",$digits)))){throw new Error($error);}return py.int($digits);}
    function $is_odd_prime($value){let $divisor;if(((($value<3))||(py.equal(py.mod($value,2),0)))){return false;}for($divisor of py.range(3,py.add(py.isqrt($value),1),2)){if((py.equal(py.mod($value,$divisor),0))){return false;}}return true;}
    function $rsa_keys($p,$q,$e){let $d,$n,$phi;$p=$rsa_number($p,"primes");$q=$rsa_number($q,"primes");if(((py.equal($p,$q))||((Math.max($p,$q)>999983))||(!py.truth($is_odd_prime($p)))||(!py.truth($is_odd_prime($q))))){throw new Error("primes");}$n=py.mul($p,$q);$phi=py.mul(($p-1),($q-1));$e=$rsa_number($e,"exponent");if(((!py.truth(((1<$e)&&($e<$phi))))||(!py.equal(py.gcd($e,$phi),1)))){throw new Error("exponent");}$d=py.pow($e,(-1),$phi);return [$p,$q,$n,$phi,$e,$d];}
    function $rsa_power($base,$exponent,$modulus,$calculations){let $before,$bit,$result;$result=1;while($exponent){$bit=py.mod($exponent,2);$before=$result;if((py.equal($bit,1))){$result=py.mulMod($result,$base,$modulus);}$calculations.push({"bit":$bit,"base":String($base),"before":String($before),"after":String($result)});$exponent=Math.floor($exponent/2);$base=py.mulMod($base,$base,$modulus);}return $result;}
    function $rsa($message,$p,$q,$e,$decrypt=false,$steps=null,$mode="number"){let $block,$blocks,$calculation,$calculations,$d,$exponent,$index,$n,$output,$phase,$phi,$point,$result,$value;[$p,$q,$n,$phi,$e,$d]=$rsa_keys($p,$q,$e);$exponent=($decrypt?$d:$e);if((py.equal($mode,"number"))){$blocks=[String($message).trim()];}else{if((($n<256))){throw new Error("modulus");}else{if($decrypt){$blocks=py.split($message.trim());if((!py.truth($blocks))){throw new Error("number");}}else{$blocks=py.encode($message,"utf-8");}}}$result=[];for($block of $blocks){$value=$rsa_number($block,"number");if((($value>=$n))){throw new Error("number");}$calculations=[];if(((py.equal($mode,"number"))&&(($steps!==null)))){$output=$rsa_power($value,$exponent,$n,$calculations);}else{$output=py.pow($value,$exponent,$n);}if(((py.equal($mode,"text"))&&$decrypt&&(($output>255)))){throw new Error("invalid");}$result.push($output);if(((($steps!==null))&&((py.len($steps)<=$MAX_STEPS)))){$point={"p":String($p),"q":String($q),"n":String($n),"phi":String($phi),"e":String($e),"d":String($d),"exponent":String($exponent),"input":String($block),"output":String($output)};if((py.equal($mode,"number"))){for($phase of ["modulus","totient","keypair"]){$steps.push({...$point,"phase":$phase});}for([$index,$calculation] of py.enumerate($calculations)){$steps.push({...$point,"phase":"power","index":$index,"calculation":$calculation});}}$steps.push({...$point,"phase":"result"});}}if(((py.equal($mode,"text"))&&$decrypt)){return text(py.bytes($result));}return py.join(" ",Array.from($result).map(($value)=>String($value)));}
    const $DES_INITIAL=[58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
    const $DES_FINAL=[40,8,48,16,56,24,64,32,39,7,47,15,55,23,63,31,38,6,46,14,54,22,62,30,37,5,45,13,53,21,61,29,36,4,44,12,52,20,60,28,35,3,43,11,51,19,59,27,34,2,42,10,50,18,58,26,33,1,41,9,49,17,57,25];
    const $DES_PC1=[57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4];
    const $DES_PC2=[14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32];
    const $DES_ROTATIONS=[1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];
    const $DES_EXPANSION=[32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1];
    const $DES_PERMUTATION=[16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
    const $DES_BOXES=[["E4D12FB83A6C5907","0F74E2D1A6CB9538","41E8D62BFC973A50","FC8249175B3EA06D"],["F18E6B34972DC05A","3D47F28EC01A69B5","0E7BA4D158C6932F","D8A13F42B67C05E9"],["A09E63F51DC7B428","D709346A285ECBF1","D6498F30B12C5AE7","1AD069874FE3B52C"],["7DE3069A1285BC4F","D8B56F03472C1AE9","A690CB7DF13E5284","3F06A1D8945BC72E"],["2C417AB6853FD0E9","EB2C47D150FA3986","421BAD78F9C5630E","B8C71E2D6F09A453"],["C1AF92680D34E75B","AF427C9561DE0B38","9EF528C3704A1DB6","432C95FABE17608D"],["4B2EF08D3C975A61","D0B7491AE35C2F86","14BDC37EAF680592","6BD814A7950FE23C"],["D2846FB1A93E50C7","1FD8A374C56B0E92","7B419CE206ADF358","21E74A8DFC90356B"]];
    function $des_bits($data){let $byte;return py.join("",Array.from($data).map(($byte)=>py.format($byte,'b').padStart(8,'0')));}
    function $des_hex($bits){return py.zfill(py.format(py.int($bits,2),"X"),Math.floor(py.len($bits)/4));}
    function $des_permute($bits,$positions){let $position;return py.join("",Array.from($positions).map(($position)=>$bits[($position-1)]));}
    function $des_xor($left,$right){let $result;$result=(py.int($left,2)^py.int($right,2));return py.zfill(py.format($result,"b"),py.len($left));}
    function $des_round_keys($key){let $keys,$left,$right,$selected,$shift;if((!py.equal(py.len($key),8))){throw new Error("deskey");}$selected=$des_permute($des_bits($key),$DES_PC1);[$left,$right]=[$selected.slice(0,28),$selected.slice(28)];$keys=[];for($shift of $DES_ROTATIONS){$left=py.add($left.slice($shift),$left.slice(0,$shift));$right=py.add($right.slice($shift),$right.slice(0,$shift));$keys.push($des_permute(py.add($left,$right),$DES_PC2));}return $keys;}
    function $des_substitute($bits){let $box,$column,$group,$index,$result,$row,$start,$value;$result="";for([$index,$box] of py.enumerate($DES_BOXES)){$start=py.mul($index,6);$group=$bits.slice($start,py.add($start,6));$row=py.int(py.add($group[0],$group[5]),2);$column=py.int($group.slice(1,5),2);$value=py.int($box[$row][$column],16);$result=py.add($result,py.format($value,'b').padStart(4,'0'));}return $result;}
    function $des_transform($data,$keys,$steps=null){let $expanded,$final,$initial,$left,$mixed,$new_right,$number,$permuted,$right,$step,$subkey,$substituted;if((!py.equal(py.len($data),8))){throw new Error("block");}$initial=$des_permute($des_bits($data),$DES_INITIAL);[$left,$right]=[$initial.slice(0,32),$initial.slice(32)];for([$number,$subkey] of py.enumerate($keys,1)){$expanded=$des_permute($right,$DES_EXPANSION);$mixed=$des_xor($expanded,$subkey);$substituted=$des_substitute($mixed);$permuted=$des_permute($substituted,$DES_PERMUTATION);$new_right=$des_xor($left,$permuted);if((($steps!==null))){$steps.push({"round":$number,"input":$des_hex(py.add($left,$right)),"output":$des_hex(py.add($right,$new_right)),"left":$des_hex($left),"right":$des_hex($right),"subkey":$des_hex($subkey),"expanded":$des_hex($expanded),"xor":$des_hex($mixed),"sbox":$des_hex($substituted),"permutation":$des_hex($permuted)});}[$left,$right]=[$right,$new_right];}$final=$des_permute(py.add($right,$left),$DES_FINAL);if((($steps!==null))){for($step of $steps.slice((-16))){$step["final"]=$des_hex($final);}}return py.to_bytes(py.int($final,2),8,"big");}
    function $des_block($data,$key,$decrypt=false,$steps=null){let $keys;$keys=$des_round_keys($key);if($decrypt){$keys.reverse();}return $des_transform($data,$keys,$steps);}
    function $des_text($data,$key,$decrypt=false,$steps=null){return $block_message($data,$key,"des","ecb",null,$decrypt,$steps);}
    function $sdes($message,$key,$decrypt=false,$steps=null){let $column,$expanded,$first,$keys,$left,$mixed,$number,$pair,$permuted,$right,$row,$second,$selection,$shift,$shifted,$state,$subkey,$value;if(((!py.equal(py.len($key),10))||py.search("[^01]",$key))){throw new Error("sdeskey");}if(((!py.equal(py.len($message),8))||py.search("[^01]",$message))){throw new Error("sdesdata");}function $trace($op,$source,$result,$number=0){if((($steps!==null))){$steps.push({"op":$op,"input":$source,"output":$result,"round":$number});}return $result;}$selection=$des_permute($key,[3,5,2,7,4,10,1,9,8,6]);$state=$trace("P10",$key,$selection);$keys=[];for($shift of [1,2]){[$left,$right]=[$state.slice(0,5),$state.slice(5)];$shifted=py.add(py.add(py.add($left.slice($shift),$left.slice(0,$shift)),$right.slice($shift)),$right.slice(0,$shift));$state=$trace(py.add("LS-",String($shift)),$state,$shifted);$subkey=$des_permute($state,[6,3,7,4,8,5,10,9]);$keys.push($trace(py.add("P8 \u00b7 K",String($shift)),$state,$subkey));}function $lookup($group,$box){let $column,$row;$row=py.int(py.add($group[0],$group[3]),2);$column=py.int($group.slice(1,3),2);return py.zfill(py.format($box[$row][$column],"b"),2);}if($decrypt){$keys.reverse();}$state=$trace("IP",$message,$des_permute($message,[2,6,3,1,4,8,5,7]));for([$number,$subkey] of py.enumerate($keys,1)){[$left,$right]=[$state.slice(0,4),$state.slice(4)];$expanded=$trace("EP",$right,$des_permute($right,[4,1,2,3,2,3,4,1]),$number);$mixed=$trace("XOR",py.add(py.add($expanded," \u2295 "),$subkey),$des_xor($expanded,$subkey),$number);$first=$lookup($mixed.slice(0,4),[[1,0,3,2],[3,2,1,0],[0,2,1,3],[3,1,3,2]]);$second=$lookup($mixed.slice(4),[[0,1,2,3],[2,0,1,3],[3,0,1,0],[2,1,0,3]]);$pair=$trace("S0 \u00b7 S1",$mixed,py.add($first,$second),$number);$permuted=$trace("P4",$pair,$des_permute($pair,[2,4,3,1]),$number);$value=$trace("XOR",py.add(py.add($left," \u2295 "),$permuted),$des_xor($left,$permuted),$number);$state=$trace("fK",$state,py.add($value,$right),$number);if((py.equal($number,1))){$state=$trace("SW",$state,py.add($right,$value),$number);}}return $trace("IP\u207b\u00b9",$state,$des_permute($state,[4,1,3,5,7,2,8,6]));}
    function $des_warnings($key){let $component,$count,$effective,$first,$item,$second,$start,$third,$warnings;if((![8,16,24].includes(py.len($key)))){throw new Error("deskey");}$effective=[];$warnings=[];for($start of py.range(0,py.len($key),8)){$component=$key.slice($start,py.add($start,8));$effective.push($des_permute($des_bits($component),$DES_PC1));$count=py.len(py.unique($des_round_keys($component)));if((py.equal($count,1))){$warnings.push("weak");}if((py.equal($count,2))){$warnings.push("semiweak");}}if(((py.len($effective)>1))){[$first,$second]=$effective.slice(0,2);$third=((py.equal(py.len($effective),2))?$first:$effective[2]);if(((py.equal($first,$second))||(py.equal($second,$third)))){$warnings.push("single");}else{if(((py.equal($first,$third))&&(py.equal(py.len($effective),3)))){$warnings.push("double");}}}return Array.from(py.unique($warnings)).map(($item)=>$item);}
    function $tdes_keys($key,$decrypt=false){let $first,$index,$part,$schedule,$schedules,$second,$third;if((![16,24].includes(py.len($key)))){throw new Error("tdeskey");}[$first,$second]=[$key.slice(0,8),$key.slice(8,16)];$third=((py.equal(py.len($key),16))?$first:$key.slice(16));if($decrypt){[$first,$third]=[$third,$first];}$schedules=[];for([$index,$part] of py.enumerate([$first,$second,$third])){$schedule=$des_round_keys($part);if((!py.equal((py.equal($index,1)),$decrypt))){$schedule.reverse();}$schedules.push($schedule);}return $schedules;}
    function $tdes_transform($data,$keys,$decrypt=false,$steps=null){let $schedule,$stage,$step;for([$stage,$schedule] of py.enumerate($keys,1)){$data=$des_transform($data,$schedule,$steps);if((($steps!==null))){for($step of $steps.slice((-16))){$step["stage"]=$stage;$step["direction"]=((!py.equal((py.equal($stage,2)),$decrypt))?"D":"E");}}}return $data;}
    function $tdes_block($data,$key,$decrypt=false,$steps=null){return $tdes_transform($data,$tdes_keys($key,$decrypt),$decrypt,$steps);}
    const $AES_BOX=[99,124,119,123,242,107,111,197,48,1,103,43,254,215,171,118,202,130,201,125,250,89,71,240,173,212,162,175,156,164,114,192,183,253,147,38,54,63,247,204,52,165,229,241,113,216,49,21,4,199,35,195,24,150,5,154,7,18,128,226,235,39,178,117,9,131,44,26,27,110,90,160,82,59,214,179,41,227,47,132,83,209,0,237,32,252,177,91,106,203,190,57,74,76,88,207,208,239,170,251,67,77,51,133,69,249,2,127,80,60,159,168,81,163,64,143,146,157,56,245,188,182,218,33,16,255,243,210,205,12,19,236,95,151,68,23,196,167,126,61,100,93,25,115,96,129,79,220,34,42,144,136,70,238,184,20,222,94,11,219,224,50,58,10,73,6,36,92,194,211,172,98,145,149,228,121,231,200,55,109,141,213,78,169,108,86,244,234,101,122,174,8,186,120,37,46,28,166,180,198,232,221,116,31,75,189,139,138,112,62,181,102,72,3,246,14,97,53,87,185,134,193,29,158,225,248,152,17,105,217,142,148,155,30,135,233,206,85,40,223,140,161,137,13,191,230,66,104,65,153,45,15,176,84,187,22];
    const $AES_INVERSE_BOX=[82,9,106,213,48,54,165,56,191,64,163,158,129,243,215,251,124,227,57,130,155,47,255,135,52,142,67,68,196,222,233,203,84,123,148,50,166,194,35,61,238,76,149,11,66,250,195,78,8,46,161,102,40,217,36,178,118,91,162,73,109,139,209,37,114,248,246,100,134,104,152,22,212,164,92,204,93,101,182,146,108,112,72,80,253,237,185,218,94,21,70,87,167,141,157,132,144,216,171,0,140,188,211,10,247,228,88,5,184,179,69,6,208,44,30,143,202,63,15,2,193,175,189,3,1,19,138,107,58,145,17,65,79,103,220,234,151,242,207,206,240,180,230,115,150,172,116,34,231,173,53,133,226,249,55,232,28,117,223,110,71,241,26,113,29,41,197,137,111,183,98,14,170,24,190,27,252,86,62,75,198,210,121,32,154,219,192,254,120,205,90,244,31,221,168,51,136,7,199,49,177,18,16,89,39,128,236,95,96,81,127,169,25,181,74,13,45,229,122,159,147,201,156,239,160,224,59,77,174,42,245,176,200,235,187,60,131,83,153,97,23,43,4,126,186,119,214,38,225,105,20,99,85,33,12,125];
    const $AES_MIX=[[2,3,1,1],[1,2,3,1],[1,1,2,3],[3,1,1,2]];
    const $AES_INVERSE_MIX=[[14,11,13,9],[9,14,11,13],[13,9,14,11],[11,13,9,14]];
    function $aes_multiply($value,$factor){let $product;$product=0;while($factor){if(($factor&1)){$product=($product^$value);}$value=($value<<1);if((($value>255))){$value=($value^283);}$factor=($factor>>1);}return $product;}
    const $AES_PRODUCTS={"1":[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,111,112,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,145,146,147,148,149,150,151,152,153,154,155,156,157,158,159,160,161,162,163,164,165,166,167,168,169,170,171,172,173,174,175,176,177,178,179,180,181,182,183,184,185,186,187,188,189,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,223,224,225,226,227,228,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,244,245,246,247,248,249,250,251,252,253,254,255],"2":[0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,48,50,52,54,56,58,60,62,64,66,68,70,72,74,76,78,80,82,84,86,88,90,92,94,96,98,100,102,104,106,108,110,112,114,116,118,120,122,124,126,128,130,132,134,136,138,140,142,144,146,148,150,152,154,156,158,160,162,164,166,168,170,172,174,176,178,180,182,184,186,188,190,192,194,196,198,200,202,204,206,208,210,212,214,216,218,220,222,224,226,228,230,232,234,236,238,240,242,244,246,248,250,252,254,27,25,31,29,19,17,23,21,11,9,15,13,3,1,7,5,59,57,63,61,51,49,55,53,43,41,47,45,35,33,39,37,91,89,95,93,83,81,87,85,75,73,79,77,67,65,71,69,123,121,127,125,115,113,119,117,107,105,111,109,99,97,103,101,155,153,159,157,147,145,151,149,139,137,143,141,131,129,135,133,187,185,191,189,179,177,183,181,171,169,175,173,163,161,167,165,219,217,223,221,211,209,215,213,203,201,207,205,195,193,199,197,251,249,255,253,243,241,247,245,235,233,239,237,227,225,231,229],"3":[0,3,6,5,12,15,10,9,24,27,30,29,20,23,18,17,48,51,54,53,60,63,58,57,40,43,46,45,36,39,34,33,96,99,102,101,108,111,106,105,120,123,126,125,116,119,114,113,80,83,86,85,92,95,90,89,72,75,78,77,68,71,66,65,192,195,198,197,204,207,202,201,216,219,222,221,212,215,210,209,240,243,246,245,252,255,250,249,232,235,238,237,228,231,226,225,160,163,166,165,172,175,170,169,184,187,190,189,180,183,178,177,144,147,150,149,156,159,154,153,136,139,142,141,132,135,130,129,155,152,157,158,151,148,145,146,131,128,133,134,143,140,137,138,171,168,173,174,167,164,161,162,179,176,181,182,191,188,185,186,251,248,253,254,247,244,241,242,227,224,229,230,239,236,233,234,203,200,205,206,199,196,193,194,211,208,213,214,223,220,217,218,91,88,93,94,87,84,81,82,67,64,69,70,79,76,73,74,107,104,109,110,103,100,97,98,115,112,117,118,127,124,121,122,59,56,61,62,55,52,49,50,35,32,37,38,47,44,41,42,11,8,13,14,7,4,1,2,19,16,21,22,31,28,25,26],"9":[0,9,18,27,36,45,54,63,72,65,90,83,108,101,126,119,144,153,130,139,180,189,166,175,216,209,202,195,252,245,238,231,59,50,41,32,31,22,13,4,115,122,97,104,87,94,69,76,171,162,185,176,143,134,157,148,227,234,241,248,199,206,213,220,118,127,100,109,82,91,64,73,62,55,44,37,26,19,8,1,230,239,244,253,194,203,208,217,174,167,188,181,138,131,152,145,77,68,95,86,105,96,123,114,5,12,23,30,33,40,51,58,221,212,207,198,249,240,235,226,149,156,135,142,177,184,163,170,236,229,254,247,200,193,218,211,164,173,182,191,128,137,146,155,124,117,110,103,88,81,74,67,52,61,38,47,16,25,2,11,215,222,197,204,243,250,225,232,159,150,141,132,187,178,169,160,71,78,85,92,99,106,113,120,15,6,29,20,43,34,57,48,154,147,136,129,190,183,172,165,210,219,192,201,246,255,228,237,10,3,24,17,46,39,60,53,66,75,80,89,102,111,116,125,161,168,179,186,133,140,151,158,233,224,251,242,205,196,223,214,49,56,35,42,21,28,7,14,121,112,107,98,93,84,79,70],"11":[0,11,22,29,44,39,58,49,88,83,78,69,116,127,98,105,176,187,166,173,156,151,138,129,232,227,254,245,196,207,210,217,123,112,109,102,87,92,65,74,35,40,53,62,15,4,25,18,203,192,221,214,231,236,241,250,147,152,133,142,191,180,169,162,246,253,224,235,218,209,204,199,174,165,184,179,130,137,148,159,70,77,80,91,106,97,124,119,30,21,8,3,50,57,36,47,141,134,155,144,161,170,183,188,213,222,195,200,249,242,239,228,61,54,43,32,17,26,7,12,101,110,115,120,73,66,95,84,247,252,225,234,219,208,205,198,175,164,185,178,131,136,149,158,71,76,81,90,107,96,125,118,31,20,9,2,51,56,37,46,140,135,154,145,160,171,182,189,212,223,194,201,248,243,238,229,60,55,42,33,16,27,6,13,100,111,114,121,72,67,94,85,1,10,23,28,45,38,59,48,89,82,79,68,117,126,99,104,177,186,167,172,157,150,139,128,233,226,255,244,197,206,211,216,122,113,108,103,86,93,64,75,34,41,52,63,14,5,24,19,202,193,220,215,230,237,240,251,146,153,132,143,190,181,168,163],"13":[0,13,26,23,52,57,46,35,104,101,114,127,92,81,70,75,208,221,202,199,228,233,254,243,184,181,162,175,140,129,150,155,187,182,161,172,143,130,149,152,211,222,201,196,231,234,253,240,107,102,113,124,95,82,69,72,3,14,25,20,55,58,45,32,109,96,119,122,89,84,67,78,5,8,31,18,49,60,43,38,189,176,167,170,137,132,147,158,213,216,207,194,225,236,251,246,214,219,204,193,226,239,248,245,190,179,164,169,138,135,144,157,6,11,28,17,50,63,40,37,110,99,116,121,90,87,64,77,218,215,192,205,238,227,244,249,178,191,168,165,134,139,156,145,10,7,16,29,62,51,36,41,98,111,120,117,86,91,76,65,97,108,123,118,85,88,79,66,9,4,19,30,61,48,39,42,177,188,171,166,133,136,159,146,217,212,195,206,237,224,247,250,183,186,173,160,131,142,153,148,223,210,197,200,235,230,241,252,103,106,125,112,83,94,73,68,15,2,21,24,59,54,33,44,12,1,22,27,56,53,34,47,100,105,126,115,80,93,74,71,220,209,198,203,232,229,242,255,180,185,174,163,128,141,154,151],"14":[0,14,28,18,56,54,36,42,112,126,108,98,72,70,84,90,224,238,252,242,216,214,196,202,144,158,140,130,168,166,180,186,219,213,199,201,227,237,255,241,171,165,183,185,147,157,143,129,59,53,39,41,3,13,31,17,75,69,87,89,115,125,111,97,173,163,177,191,149,155,137,135,221,211,193,207,229,235,249,247,77,67,81,95,117,123,105,103,61,51,33,47,5,11,25,23,118,120,106,100,78,64,82,92,6,8,26,20,62,48,34,44,150,152,138,132,174,160,178,188,230,232,250,244,222,208,194,204,65,79,93,83,121,119,101,107,49,63,45,35,9,7,21,27,161,175,189,179,153,151,133,139,209,223,205,195,233,231,245,251,154,148,134,136,162,172,190,176,234,228,246,248,210,220,206,192,122,116,102,104,66,76,94,80,10,4,22,24,50,60,46,32,236,226,240,254,212,218,200,198,156,146,128,142,164,170,184,182,12,2,16,30,52,58,40,38,124,114,96,110,68,74,88,86,55,57,43,37,15,1,19,29,71,73,91,85,127,113,99,109,215,217,203,197,239,225,243,253,167,169,187,181,159,145,131,141]};
    function $aes_xor($left,$right){let $a,$b;return py.bytes(Array.from(py.zip($left,$right)).map(([$a,$b])=>($a^$b)));}
    function $aes_round_keys($key){let $i,$index,$key_words,$rotated,$round_constant,$rounds,$word,$words;if((![16,24,32].includes(py.len($key)))){throw new Error("aeskey");}$key_words=Math.floor(py.len($key)/4);$rounds=py.add($key_words,6);$words=Array.from(py.range(0,py.len($key),4)).map(($i)=>$key.slice($i,py.add($i,4)));$round_constant=1;for($index of py.range($key_words,py.mul(4,py.add($rounds,1)))){$word=$words.at((-1));if((py.equal(py.mod($index,$key_words),0))){$rotated=py.add($word.slice(1),$word.slice(0,1));$word=py.translate($rotated,$AES_BOX);$word=py.add(py.bytes([($word[0]^$round_constant)]),$word.slice(1));$round_constant=$aes_multiply($round_constant,2);}else{if(((py.equal($key_words,8))&&(py.equal(py.mod($index,$key_words),4)))){$word=py.translate($word,$AES_BOX);}}$words.push($aes_xor($words[($index-$key_words)],$word));}return Array.from(py.range(0,py.len($words),4)).map(($i)=>py.join("",$words.slice($i,py.add($i,4))));}
    function $aes_shift_rows($state,$decrypt=false){let $row,$row_index,$shift,$shifted;$shifted=py.array($state);for($row_index of py.range(1,4)){$row=py.slice($state,$row_index,4);$shift=($decrypt?(-$row_index):$row_index);py.setSlice($shifted,$row_index,4,py.add($row.slice($shift),$row.slice(0,$shift)));}return py.bytes($shifted);}
    function $aes_mix_columns($state,$decrypt=false){let $byte,$column,$factor,$matrix,$result,$row,$start,$value;$matrix=($decrypt?$AES_INVERSE_MIX:$AES_MIX);$result=py.array();for($start of py.range(0,16,4)){$column=$state.slice($start,py.add($start,4));for($row of $matrix){$value=0;for([$factor,$byte] of py.zip($row,$column)){$value=($value^$AES_PRODUCTS[$factor][$byte]);}$result.push($value);}}return py.bytes($result);}
    function $aes_transform($data,$keys,$decrypt=false,$steps=null){let $last_round,$number,$state;if((!py.equal(py.len($data),16))){throw new Error("block");}$state=py.bytes($data);$last_round=(py.len($keys)-1);function $update($operation,$number,$new_state){if((($steps!==null))){$steps.push({"op":$operation,"round":$number,"input":py.hex($state).toUpperCase(),"output":py.hex($new_state).toUpperCase(),"roundKey":py.hex($keys[$number]).toUpperCase()});}$state=$new_state;}if($decrypt){$update("AddRoundKey",$last_round,$aes_xor($state,$keys[$last_round]));for($number of py.range(($last_round-1),(-1),(-1))){$update("InvShiftRows",$number,$aes_shift_rows($state,true));$update("InvSubBytes",$number,py.translate($state,$AES_INVERSE_BOX));$update("AddRoundKey",$number,$aes_xor($state,$keys[$number]));if((($number>0))){$update("InvMixColumns",$number,$aes_mix_columns($state,true));}}}else{$update("AddRoundKey",0,$aes_xor($state,$keys[0]));for($number of py.range(1,py.add($last_round,1))){$update("SubBytes",$number,py.translate($state,$AES_BOX));$update("ShiftRows",$number,$aes_shift_rows($state));if((($number<$last_round))){$update("MixColumns",$number,$aes_mix_columns($state));}$update("AddRoundKey",$number,$aes_xor($state,$keys[$number]));}}return $state;}
    function $aes_block($data,$key,$decrypt=false,$steps=null){let $keys;$keys=$aes_round_keys($key);return $aes_transform($data,$keys,$decrypt,$steps);}
    function $increment_counter($counter){let $index,$value;$value=py.array($counter);$index=(py.len($value)-1);while((($index>=0))){$value[$index]=py.mod(py.add($value[$index],1),256);if((!py.equal($value[$index],0))){return py.bytes($value);}$index=($index-1);}throw new Error("counter");}
    function $block_message($data,$key,$algorithm,$mode,$iv=null,$decrypt=false,$steps=null,$block_index=0,$padded=true){let $block,$chunk,$keys,$output,$padding,$result,$size,$source,$start,$stream,$trace;$stream=(["ctr","cfb","ofb"].includes($mode));if(((!["des","tdes","aes"].includes($algorithm))||($stream&&(!py.equal($algorithm,"aes"))))){throw new Error("mode");}if(((!["block","ecb","cbc"].includes($mode))&&(!py.truth($stream)))){throw new Error("mode");}$size=((py.equal($algorithm,"aes"))?16:8);if((["block","ecb"].includes($mode))){if((($iv!==null))){throw new Error("iv");}}else{if(((($iv===null))||(!py.equal(py.len($iv),$size)))){throw new Error("iv");}}$padded=($padded&&(["ecb","cbc"].includes($mode)));if(($padded&&(!py.truth($decrypt)))){$padding=($size-py.mod(py.len($data),$size));$data=py.add($data,py.mul(py.bytes([$padding]),$padding));}if(((!py.truth($data))||((py.equal($mode,"block"))&&(!py.equal(py.len($data),$size)))||((!py.truth($stream))&&py.mod(py.len($data),$size)))){throw new Error("block");}$block_index=$read_integer($block_index,"index");if((!py.truth(((0<=py.mul($block_index,$size))&&(py.mul($block_index,$size)<py.len($data)))))){throw new Error("index");}if((py.equal($algorithm,"des"))){$keys=$des_round_keys($key);if($decrypt){$keys.reverse();}}else{if((py.equal($algorithm,"tdes"))){$keys=$tdes_keys($key,$decrypt);}else{$keys=$aes_round_keys($key);}}$output=py.array();for($start of py.range(0,py.len($data),$size)){$trace=((py.equal($start,py.mul($block_index,$size)))?$steps:null);$chunk=$data.slice($start,py.add($start,$size));$source=$chunk;if($stream){$source=$iv;}else{if(((py.equal($mode,"cbc"))&&(!py.truth($decrypt)))){$source=$aes_xor($chunk,$iv);}}if((py.equal($algorithm,"aes"))){$block=$aes_transform($source,$keys,($decrypt&&(!py.truth($stream))),$trace);}else{if((py.equal($algorithm,"tdes"))){$block=$tdes_transform($source,$keys,$decrypt,$trace);}else{$block=$des_transform($source,$keys,$trace);}}$result=$block;if($stream){$result=$aes_xor($chunk,$block.slice(0,py.len($chunk)));}else{if(((py.equal($mode,"cbc"))&&$decrypt)){$result=$aes_xor($block,$iv);}}if(((($trace!==null))&&(($iv!==null)))){$trace[0]["mode"]=$mode;$trace[0]["iv"]=py.hex($iv).toUpperCase();$trace[0]["chunk"]=py.hex($chunk).toUpperCase();$trace.at((-1))["result"]=py.hex($result).toUpperCase();}py.extend($output,$result);if((["cbc","cfb"].includes($mode))){$iv=($decrypt?$chunk:$result);}else{if((py.equal($mode,"ofb"))){$iv=$block;}else{if(((py.equal($mode,"ctr"))&&((py.add($start,$size)<py.len($data))))){$iv=$increment_counter($iv);}}}}if(($padded&&$decrypt)){$padding=$output.at((-1));if(((!py.truth(((1<=$padding)&&($padding<=$size))))||(!py.equal($output.slice((-$padding)),py.mul(py.bytes([$padding]),$padding))))){throw new Error("invalid");}$output.splice((-$padding));}return py.bytes($output);}
    function $generate($algorithm,$options){let $_,$a,$alphabet,$bits,$e,$i,$key,$n,$p,$parts,$primes,$q,$size,$valid,$value;if((py.equal($algorithm,"image"))){return {"key":py.token(16),"iv":py.token(16)};}if((py.equal($algorithm,"caesar"))){return {"shift":py.add(py.below(25),1)};}if((py.equal($algorithm,"vigenere"))){return {"key":py.join("",py.sample($ALPHABET,8))};}if((py.equal($algorithm,"affine"))){$valid=Array.from(py.range(26)).filter(($a)=>(py.equal(py.gcd($a,26),1))).map(($a)=>$a);return {"a":$valid[py.below(py.len($valid))],"b":py.below(26)};}if((py.equal($algorithm,"rail"))){return {"rails":py.add(2,py.below(5))};}if((py.equal($algorithm,"sdes"))){return {"key":py.zfill(py.format(py.below(1024),"b"),10)};}if((py.equal($algorithm,"tdes"))){$bits=py.get($options,"bits",192);if((![128,192].includes($bits))){throw new Error("tdeskey");}while(true){$parts=Array.from(py.range(Math.floor($bits/64))).map(($i)=>$generate("des",{})["key"]);if((py.equal(py.len(py.unique($parts)),py.len($parts)))){return {"key":py.join("",$parts)};}}}if((py.equal($algorithm,"playfair"))){$alphabet=$ALPHABET.replaceAll("J","");return {"key":py.join("",py.sample($alphabet,9))};}if((py.equal($algorithm,"hill"))){$size=((py.equal(py.get($options,"size"),3))?3:2);while(true){$key=Array.from(py.range($size)).map(($_)=>Array.from(py.range($size)).map(($_)=>py.below(26)));if((py.equal(py.gcd($determinant($key),26),1))){return {"key":$key};}}}if((py.equal($algorithm,"des"))){$key=py.array(nativeRandom(8));for([$i,$value] of py.enumerate($key)){if((py.equal(py.mod(py.bit_count($value),2),0))){$key[$i]=($key[$i]^1);}}return {"key":py.hex($key).toUpperCase()};}if((py.equal($algorithm,"aes"))){$bits=py.get($options,"bits",256);if((![128,192,256].includes($bits))){throw new Error("aeskey");}return {"key":py.token(Math.floor($bits/8)).toUpperCase()};}if((py.equal($algorithm,"rsa"))){if((py.equal(py.get($options,"mode"),"oaep"))){return generateRSA();}$primes=Array.from(py.range(263,997,2)).filter(($n)=>$is_odd_prime($n)).map(($n)=>$n);[$p,$q]=py.sample($primes,2);$e=65537;return {"p":String($p),"q":String($q),"e":String($e)};}throw new Error("invalid");}
  // END GENERATED PYTHON

    return {
      pow:$rsa_power, prime:$is_odd_prime, keys:$rsa_keys,
      caesar:$caesar, playfair:$playfair, hill:$hill, rsa:$rsa, aes:$aes_block,
      des:$des_block, desText:$des_text, square:$playfair_matrix, generate:$generate,
      vigenere:$substitute, rail:$rail_fence, sdes:$sdes, tdes:$tdes_block,
      desWarnings:$des_warnings, transform:$block_message, maxSteps:$MAX_STEPS
    };
  })();

  function pythonBlock(id, bytes, key, decrypt=false, steps=null) {
    if (id==='sdes') {
      if (bytes.length!==1 || key.length!==2 || key[0]>3) fail('block');
      const result=offline.sdes(bits(bytes),bits(key).slice(-10),decrypt,steps);
      return Uint8Array.of(parseInt(result,2));
    }
    if (!['des','tdes','aes'].includes(id)) fail('invalid');
    return offline[id](bytes,key,decrypt,steps);
  }

  async function runOffline(id, input, settings, decrypt, trace) {
    const start=performance.now(), steps=trace ? [] : null;
    const {mode, key, shift, p, q, e, encoding}=settings;
    let result;
    switch(id) {
      case 'caesar': result={output:offline.caesar(input,shift,decrypt,steps)}; break;
      case 'affine': result={output:offline.vigenere(input,settings,decrypt,steps,true)}; break;
      case 'rail': result={output:offline.rail(input,settings.rails,decrypt,steps)}; break;
      case 'sdes': result={output:offline.sdes(input,key,decrypt,steps),inputSize:1,outputSize:1}; break;
      case 'vigenere': case 'playfair': case 'hill':
        result={output:offline[id](input,key,decrypt,steps)};
        break;
      case 'rsa':
        result=mode==='oaep' ? await modernRSA(input,settings,decrypt,steps)
          : {output:offline.rsa(input,p,q,e,decrypt,steps,mode || 'text')};
        break;
      case 'aes': case 'des': case 'tdes': {
        if (id==='aes' && mode==='gcm') {
          result=await aes(input,settings,decrypt,steps);
          break;
        }
        const source=decrypt ? decode(input,encoding) :
          mode==='block' || settings.raw ? unhex(input) : utf8(input);
        const iv=settings.iv == null ? null : unhex(settings.iv);
        const operation=id!=='aes' && (!mode || mode==='text') ? 'ecb' : mode;
        const output=offline.transform(source,unhex(key),id,operation,iv,decrypt,steps,
          settings.blockIndex,settings.padded);
        result=binaryResult(source,output,settings,decrypt);
        break;
      }
      case 'hashing':
        if (decrypt) fail('hash');
        result=await nativeHashing(input,settings,steps);
        break;
      default: fail('invalid');
    }
    const {output, inputSize=utf8(input).length, outputSize=utf8(output).length}=result;
    const total=id==='hashing' ? inputSize : steps?.length;
    return {output, steps:steps?.slice(0,offline.maxSteps) || [], metadata:{
      inputSize, outputSize, truncated:trace && total>offline.maxSteps,
      executionTime:performance.now()-start, softwareAES:!!result.softwareAES
    }};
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
      if (response.status===413) return fail('limit');
      if (!response.ok) fail('engine');
      if (response.headers.get('Content-Type') === 'application/octet-stream') {
        return new Uint8Array(await response.arrayBuffer());
      }
      result = await response.json();
    } catch (e) {
      if (e.message==='limit') throw e;
      fail('engine');
    }
    if (result.error) fail(result.error);
    return result;
  }

  // Only pass fields needed by the current operation.
  async function run(algorithm, input, settings = {}, decrypt = false, trace = true) {
    if (input == null || (!input.length && algorithm !== 'hashing')) fail('empty');
    if (typeof input !== 'string' && algorithm !== 'hashing') fail('invalid');
    if (!pythonMode) return runOffline(algorithm,input,settings,decrypt,trace);
    const {key, shift, p, q, e, mode, hash, encoding = 'hex'} = settings;
    const options = {key, shift, p, q, e, mode, hash};
    if (mode === 'oaep') options.key = decrypt ? settings.privateKey : settings.publicKey;
    if (algorithm==='affine') Object.assign(options,{a:settings.a, b:settings.b});
    if (algorithm==='rail') options.rails=settings.rails;
    if (['aes','des','tdes'].includes(algorithm)) {
      const {iv,aad,raw,padded,blockIndex}=settings;
      Object.assign(options,{iv,aad,raw,padded,blockIndex});
    }
    const binary = ['aes','des','tdes','hashing'].includes(algorithm) || mode === 'oaep';
    const fields = {algorithm, options, decrypt, trace};
    let data;
    if (typeof input === 'string') {
      fields.message = binary && decrypt ? hex(decode(input, encoding)) : input;
    } else {
      data = input;
    }
    const result = await request('run', fields, data);
    if (binary && !decrypt && encoding !== 'hex') {
      result.output = encode(unhex(result.output), encoding);
    }
    return result;
  }

  async function generate(algorithm, settings = {}) {
    const {mode, bits, key, size} = settings;
    const params={algorithm, mode, bits, size:size ?? key?.length};
    return pythonMode ? request('generate', params) : offline.generate(algorithm,params);
  }
  const readRSA = (pem, privateKey) => pythonMode ? request('validate', {pem, private:privateKey}) : readNativeRSA(pem,privateKey);
  const playfairMatrix = async key => pythonMode ? (await request('square', {key})).matrix : offline.square(key);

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
    if (!pythonMode) return nativeImage(bytes,key,iv,decrypt,progress);
    const result = await request('image', {key:hex(key), iv:iv && hex(iv), decrypt}, bytes);
    if (progress) await progress(1);
    return result;
  }

  async function encryptFile(file, password) {
    checkFileSize(file);
    if (!pythonMode) return encryptNativeFile(file,password);
    const fields = {name:file.name, type:file.type, password, decrypt:false};
    return request('file', fields, file instanceof Blob ? file : await file.arrayBuffer());
  }

  async function decryptFile(file, password) {
    checkFileSize(file,true);
    if (!pythonMode) return decryptNativeFile(file,password);
    const data = await request('file', {password, decrypt:true}, file);
    const end = data.indexOf(10);
    const {name,type} = JSON.parse(text(data.subarray(0,end)));
    return {name:safeName(name), type, bytes:data.subarray(end+1)};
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
      const start=performance.now();
      try {
        await test();
        results.push({name, pass:true, ms:performance.now()-start});
      } catch (error) {
        results.push({name, pass:false, error:error.message, ms:performance.now()-start});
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
    safeName, checkFileSize, encryptNativeFile, decryptNativeFile,
    block:pythonBlock, desWarnings:offline.desWarnings,
    oaep:Object.freeze({generate:generateRSA,read:readNativeRSA,run:modernRSA,limit:oaepLimit}),
    math:Object.freeze({pow:offline.pow,prime:offline.prime,keys:offline.keys}),
    pythonMode, run, generate, readRSA, playfairMatrix, digest, rounds, imageAsync,
    encryptFile, decryptFile, flipBit, differences, utf8, text, hex, unhex, encode, decode, selfTest
  });
})();
