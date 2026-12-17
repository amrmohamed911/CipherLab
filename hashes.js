/*! Offline @noble/hashes 2.5.0 (bundled with esbuild 0.28.2)
The MIT License (MIT)

Copyright (c) 2022 Paul Miller (https://paulmillr.com)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the “Software”), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.*/
var LocalHashes = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // entry.mjs
  var entry_exports = {};
  __export(entry_exports, {
    blake2b: () => blake2b,
    blake2s: () => blake2s,
    md5: () => md5,
    ripemd160: () => ripemd160,
    sha224: () => sha224,
    sha3_224: () => sha3_224,
    sha3_256: () => sha3_256,
    sha3_384: () => sha3_384,
    sha3_512: () => sha3_512
  });

  // node_modules/@noble/hashes/_u64.js
  var fromNumH = (n) => n / 2 ** 32 | 0;
  var fromNumL = (n) => n >>> 0;
  function setU64FromNum(view, byteOffset, n, isLE2) {
    const h = fromNumH(n);
    const l = fromNumL(n);
    view.setUint32(byteOffset, isLE2 ? l : h, isLE2);
    view.setUint32(byteOffset + 4, isLE2 ? h : l, isLE2);
  }

  // node_modules/@noble/hashes/utils.js
  function isBytes(a) {
    return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
  }
  var atitle = (title) => title ? `"${title}" ` : "";
  var hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function anumber(n, title = "") {
    if (typeof n !== "number")
      throw new TypeError(atitle(title) + "expected number, got " + typeof n);
    if (!Number.isSafeInteger(n) || n < 0)
      throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
    return n;
  }
  function abool(value, title = "") {
    if (typeof value !== "boolean")
      throw new TypeError(atitle(title) + "expected boolean, got type=" + typeof value);
    return value;
  }
  function abytes(value, length, title = "") {
    if (isBytes(value) && (length === void 0 || value.length === length))
      return value;
    if (length !== void 0)
      anumber(length, "length");
    const bytes = isBytes(value);
    const ofLen = length !== void 0 ? ` of length ${length}` : "";
    const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
    const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
    if (!bytes)
      throw new TypeError(message);
    throw new RangeError(message);
  }
  function copyBytes(bytes) {
    return Uint8Array.from(abytes(bytes));
  }
  var aobject = (value, label) => {
    if (value === null || typeof value !== "object" || Array.isArray(value) || Object.prototype.toString.call(value) !== "[object Object]")
      throw new TypeError(atitle(label === "object" ? "" : label) + "expected object, got type=" + typeof value);
  };
  var aopts = (value, label) => {
    aobject(value, label);
    if (ArrayBuffer.isView(value))
      throw new TypeError(`"${label}" expected object, got ArrayBuffer view`);
    if (hasOwn(value, "__proto__"))
      throw new TypeError(`"${label}.__proto__" is not allowed`);
  };
  function aexists(instance, checkFinished = true) {
    if (checkFinished !== true && checkFinished !== false)
      throw new TypeError('"checkFinished" expected boolean, got type=' + typeof checkFinished);
    if (instance.destroyed)
      throw new Error("hash was destroyed");
    if (checkFinished && instance.finished)
      throw new Error("digest() was already called");
  }
  function aoutput(out, instance) {
    abytes(out, void 0, "output");
    const min = instance.outputLen;
    if (!(out.length >= min)) {
      throw new RangeError('"output" expected length >= ' + min);
    }
  }
  function u32(arr) {
    return new Uint32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
  }
  function _i32(arr) {
    return new Int32Array(arr.buffer, arr.byteOffset, Math.floor(arr.byteLength / 4));
  }
  function clean(...arrays) {
    for (let i = 0; i < arrays.length; i++) {
      arrays[i].fill(0);
    }
  }
  function createView(arr) {
    return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
  }
  var isLE = /* @__PURE__ */ (() => new Uint8Array(new Uint32Array([287454020]).buffer)[0] === 68)();
  function byteSwap(word) {
    return word << 24 & 4278190080 | word << 8 & 16711680 | word >>> 8 & 65280 | word >>> 24 & 255;
  }
  var swap8IfBE = isLE ? (n) => n : (n) => byteSwap(n) >>> 0;
  function byteSwap32(arr) {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = byteSwap(arr[i]);
    }
    return arr;
  }
  var swap32IfBE = isLE ? (u) => u : byteSwap32;
  function checkOpts(defaults, opts, title = "opts", keys = []) {
    aopts(defaults, "defaults");
    if (opts !== void 0)
      aopts(opts, title);
    const merged = Object.assign(/* @__PURE__ */ Object.create(null), defaults, opts);
    if (opts === void 0)
      return merged;
    const proto = Object.getPrototypeOf(opts);
    if ((proto === Object.prototype || proto === null) && Object.getOwnPropertyNames(opts).length === Object.keys(opts).length)
      return merged;
    for (const k of keys.concat(Object.keys(defaults))) {
      if (hasOwn(opts, k)) {
        if (!Object.prototype.propertyIsEnumerable.call(opts, k))
          merged[k] = opts[k];
      } else if (k in opts) {
        for (let p = proto; p !== null; p = Object.getPrototypeOf(p)) {
          if (!hasOwn(p, k))
            continue;
          if (p === Object.prototype)
            break;
          throw new TypeError(`"${k}" option must be an own property`);
        }
      }
    }
    return merged;
  }
  function _wrapShortHash(stateful, maxLen, direct, onlyDefaultOpts = false) {
    const U8_PROTOTYPE = Uint8Array.prototype;
    const GET_PROTOTYPE = Object.getPrototypeOf;
    const IS_VIEW = ArrayBuffer.isView;
    const HAS_OWN = Object.prototype.hasOwnProperty;
    const GET_TAG = Object.getOwnPropertyDescriptor(GET_PROTOTYPE(U8_PROTOTYPE), Symbol.toStringTag).get;
    const oneShot = (msg, opts) => (
      // These intrinsic checks cannot invoke input-controlled code: Proxies fail isView before
      // getPrototypeOf, while subclasses, Buffer, cross-realm views, and forged metadata stay on the
      // stateful path. Passing all checks guarantees a plain Uint8Array, so abytes(msg) is skipped.
      onlyDefaultOpts && opts !== void 0 || !IS_VIEW(msg) || GET_PROTOTYPE(msg) !== U8_PROTOTYPE || GET_TAG.call(msg) !== "Uint8Array" || HAS_OWN.call(msg, "length") || HAS_OWN.call(msg, "buffer") || HAS_OWN.call(msg, "byteOffset") || HAS_OWN.call(msg, "byteLength") || msg.length > maxLen ? stateful(msg, opts) : direct(msg, msg.length)
    );
    return Object.freeze(Object.assign(oneShot, stateful));
  }
  function _initHasher(hashC, hashCons, info) {
    const tmp = hashCons(void 0);
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.canXOF = tmp.canXOF;
    hashC.create = (opts) => hashCons(opts);
    if (info)
      Object.assign(hashC, info);
    return Object.freeze(hashC);
  }
  function _createHasher(hashCons, info) {
    const hashC = (msg, opts) => {
      const h = hashCons(opts);
      try {
        return h.update(msg).digest();
      } catch (error) {
        h.destroy();
        throw error;
      }
    };
    return _initHasher(hashC, hashCons, info);
  }
  var oidNist = (suffix) => ({
    // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
    // Larger suffix values would need base-128 OID encoding and a different length byte.
    oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
  });

  // node_modules/@noble/hashes/_md.js
  var HashMD = class {
    blockLen;
    outputLen;
    canXOF = false;
    padOffset;
    isLE;
    // For partial updates less than block size
    buffer;
    view;
    finished = false;
    length = 0;
    pos = 0;
    destroyed = false;
    constructor(blockLen, outputLen, padOffset, isLE2) {
      anumber(blockLen, "blockLen");
      anumber(outputLen, "outputLen");
      anumber(padOffset, "padOffset");
      abool(isLE2, "isLE");
      this.blockLen = blockLen;
      this.outputLen = outputLen;
      this.padOffset = padOffset;
      this.isLE = isLE2;
      this.buffer = new Uint8Array(blockLen);
      this.view = createView(this.buffer);
    }
    update(data) {
      aexists(this);
      abytes(data);
      const { view, buffer, blockLen } = this;
      const len = data.length;
      let processed = false;
      for (let pos = 0; pos < len; ) {
        const take = Math.min(blockLen - this.pos, len - pos);
        if (take === blockLen) {
          if (len - pos < 2 * blockLen && data.byteLength - pos >= blockLen) {
            buffer.set(len === blockLen ? data : data.subarray(pos, pos + blockLen));
            this.process(view, 0);
            buffer.fill(0);
            pos += blockLen;
            processed = true;
            continue;
          }
          const dataView = createView(data);
          for (; blockLen <= len - pos; pos += blockLen)
            this.process(dataView, pos);
          processed = true;
          continue;
        }
        buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
        this.pos += take;
        pos += take;
        if (this.pos === blockLen) {
          this.process(view, 0);
          this.pos = 0;
          processed = true;
        }
      }
      this.length += data.length;
      if (processed)
        this.roundClean();
      return this;
    }
    digestInto(out) {
      aexists(this);
      aoutput(out, this);
      this.finished = true;
      const { buffer, view, blockLen, isLE: isLE2 } = this;
      let { pos } = this;
      buffer[pos++] = 128;
      buffer.fill(0, pos);
      if (this.padOffset > blockLen - pos) {
        this.process(view, 0);
        buffer.fill(0);
      }
      setU64FromNum(view, blockLen - 8, this.length * 8, isLE2);
      this.process(view, 0);
      this.roundClean();
      const len = this.outputLen;
      const outLen = len / 4;
      const state = this.get();
      if (len % 4 || outLen > state.length)
        throw new Error("invalid outputLen");
      for (let i = 0, p = 0; i < outLen; i++, p += 4) {
        const w = state[i];
        if (isLE2) {
          out[p] = w;
          out[p + 1] = w >>> 8;
          out[p + 2] = w >>> 16;
          out[p + 3] = w >>> 24;
        } else {
          out[p] = w >>> 24;
          out[p + 1] = w >>> 16;
          out[p + 2] = w >>> 8;
          out[p + 3] = w;
        }
      }
    }
    digest() {
      const { buffer, outputLen } = this;
      this.digestInto(buffer);
      const res = buffer.slice(0, outputLen);
      this.destroy();
      return res;
    }
    _cloneIntoMeta(to) {
      const { buffer, length, finished, destroyed, pos } = this;
      to.destroyed = destroyed;
      to.finished = finished;
      to.length = length;
      to.pos = pos;
      if (pos)
        to.buffer.set(buffer);
      return to;
    }
    clone() {
      return this._cloneInto();
    }
  };
  function _primeRoots(out, fn, check) {
    let h = 0;
    for (let p = 2, i = 0; i < out.length; p++) {
      let d = 2;
      while (p % d)
        d++;
      if (d === p) {
        const w = fn(p) % 1 * 2 ** 32 | 0;
        out[i++] = w;
        h = (h << 5) - h + w | 0;
      }
    }
    if (h !== check)
      throw new Error("invalid SHA2 constants");
    return out;
  }
  var SHA256_IV = /* @__PURE__ */ _primeRoots(
    /* @__PURE__ */ new Uint32Array(8),
    Math.sqrt,
    -1516613119
  );
  var SHA224_IV = /* @__PURE__ */ Uint32Array.from([
    3238371032,
    914150663,
    812702999,
    4144912697,
    4290775857,
    1750603025,
    1694076839,
    3204075428
  ]);

  // node_modules/@noble/hashes/legacy.js
  var SHA1_IV = /* @__PURE__ */ Uint32Array.from([
    1732584193,
    4023233417,
    2562383102,
    271733878,
    3285377520
  ]);
  var p32 = /* @__PURE__ */ Math.pow(2, 32);
  var K = /* @__PURE__ */ Int32Array.from({ length: 64 }, (_, i) => Math.floor(p32 * Math.abs(Math.sin(i + 1))));
  var md5F = (a, b, c, d, x, s) => {
    const F = (a + x | 0) + (d ^ b & (c ^ d)) | 0;
    return b + (F << s | F >>> 32 - s) | 0;
  };
  var md5G = (a, b, c, d, x, s) => {
    const F = (a + x | 0) + (b & d ^ c & ~d) | 0;
    return b + (F << s | F >>> 32 - s) | 0;
  };
  var md5H = (a, b, c, d, x, s) => {
    const F = (a + x | 0) + (b ^ (c ^ d)) | 0;
    return b + (F << s | F >>> 32 - s) | 0;
  };
  var md5I = (a, b, c, d, x, s) => {
    const F = (a + x | 0) + (c ^ (b | ~d)) | 0;
    return b + (F << s | F >>> 32 - s) | 0;
  };
  var MD5_IV = /* @__PURE__ */ SHA1_IV.slice(0, 4);
  var MD5_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
  var _MD5 = class extends HashMD {
    A = MD5_IV[0] | 0;
    B = MD5_IV[1] | 0;
    C = MD5_IV[2] | 0;
    D = MD5_IV[3] | 0;
    constructor() {
      super(64, 16, 8, true);
    }
    get() {
      const { A, B, C, D } = this;
      return [A, B, C, D];
    }
    set(A, B, C, D) {
      this.A = A | 0;
      this.B = B | 0;
      this.C = C | 0;
      this.D = D | 0;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).set(...this.get());
      return this._cloneIntoMeta(to);
    }
    // BEGIN generated MD5 compression
    // Generated by test/misc/unrolled-legacy.js from RFC 1321. Do not edit by hand.
    // prettier-ignore
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        MD5_W[i] = view.getInt32(offset, true);
      let { A, B, C, D } = this;
      for (let i = 0; i < 16; i += 4) {
        A = md5F(A, B, C, D, K[i] + MD5_W[i] | 0, 7);
        D = md5F(D, A, B, C, K[i + 1] + MD5_W[i + 1] | 0, 12);
        C = md5F(C, D, A, B, K[i + 2] + MD5_W[i + 2] | 0, 17);
        B = md5F(B, C, D, A, K[i + 3] + MD5_W[i + 3] | 0, 22);
      }
      for (let i = 16; i < 32; i += 4) {
        A = md5G(A, B, C, D, K[i] + MD5_W[5 * i + 1 & 15] | 0, 5);
        D = md5G(D, A, B, C, K[i + 1] + MD5_W[5 * (i + 1) + 1 & 15] | 0, 9);
        C = md5G(C, D, A, B, K[i + 2] + MD5_W[5 * (i + 2) + 1 & 15] | 0, 14);
        B = md5G(B, C, D, A, K[i + 3] + MD5_W[5 * (i + 3) + 1 & 15] | 0, 20);
      }
      for (let i = 32; i < 48; i += 4) {
        A = md5H(A, B, C, D, K[i] + MD5_W[3 * i + 5 & 15] | 0, 4);
        D = md5H(D, A, B, C, K[i + 1] + MD5_W[3 * (i + 1) + 5 & 15] | 0, 11);
        C = md5H(C, D, A, B, K[i + 2] + MD5_W[3 * (i + 2) + 5 & 15] | 0, 16);
        B = md5H(B, C, D, A, K[i + 3] + MD5_W[3 * (i + 3) + 5 & 15] | 0, 23);
      }
      for (let i = 48; i < 64; i += 4) {
        A = md5I(A, B, C, D, K[i] + MD5_W[7 * i & 15] | 0, 6);
        D = md5I(D, A, B, C, K[i + 1] + MD5_W[7 * (i + 1) & 15] | 0, 10);
        C = md5I(C, D, A, B, K[i + 2] + MD5_W[7 * (i + 2) & 15] | 0, 15);
        B = md5I(B, C, D, A, K[i + 3] + MD5_W[7 * (i + 3) & 15] | 0, 21);
      }
      this.set(A + this.A | 0, B + this.B | 0, C + this.C | 0, D + this.D | 0);
    }
    // END generated MD5 compression
    roundClean() {
      for (let i = 0; i < 16; i++)
        MD5_W[i] = 0;
    }
    destroy() {
      this.destroyed = true;
      this.set(0, 0, 0, 0);
      this.buffer.fill(0);
    }
  };
  var md5 = /* @__PURE__ */ _createHasher(() => new _MD5());
  var BUF_160 = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
  var RIPEMD160_ONE_SHOT_W = /* @__PURE__ */ new Int32Array(32);
  var RIPEMD160_ONE_SHOT_S = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(20));
  var RIPEMD160_IV = /* @__PURE__ */ Int32Array.from([
    1732584193,
    4023233417,
    2562383102,
    271733878,
    3285377520
  ]);
  function setLittle32(out, pos, word) {
    out[pos] = word;
    out[pos + 1] = word >>> 8;
    out[pos + 2] = word >>> 16;
    out[pos + 3] = word >>> 24;
  }
  function ripemd160Compress(S, W) {
    let al = S[0], ar = al, bl = S[1], br = bl, cl = S[2], cr = cl, dl = S[3], dr = dl, el = S[4], er = el, x, t;
    x = (al + W[0] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[5] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[1] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[14] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[2] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[7] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[3] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[0] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[4] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[9] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[5] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[2] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[6] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[11] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[7] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[4] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[8] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[13] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[9] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[6] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[10] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[15] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[11] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[8] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[12] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[1] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[13] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[10] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[14] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[3] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = (al + W[15] | 0) + (bl ^ (cl ^ dl)) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1352829926 | 0) + W[12] | 0) + (br ^ (cr | ~dr)) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[7] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[6] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[4] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[11] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[13] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[3] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[1] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[7] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[10] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[0] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[6] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[13] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[15] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[5] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[3] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[10] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[12] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[14] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[0] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[15] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[9] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[8] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[5] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[12] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[2] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[4] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[14] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[9] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[11] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[1] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1518500249 | 0) + W[8] | 0) + (dl ^ bl & (cl ^ dl)) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1548603684 | 0) + W[2] | 0) + (br & dr | cr & ~dr) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[3] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[15] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[10] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[5] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[14] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[1] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[4] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[3] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[9] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[7] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[15] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[14] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[8] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[6] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[1] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[9] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[2] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[11] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[7] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[8] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[0] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[12] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[6] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[2] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[13] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[10] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[11] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[0] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[5] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 7 | x >>> 25) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[4] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 7 | x >>> 25) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + 1859775393 | 0) + W[12] | 0) + ((bl | ~cl) ^ dl) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 1836072691 | 0) + W[13] | 0) + ((br | ~cr) ^ dr) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[1] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[8] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[9] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[6] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[11] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[4] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[10] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[1] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[0] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[3] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[8] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[11] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[12] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[15] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[4] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[0] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[13] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[5] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[3] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[12] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[7] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[2] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[15] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[13] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[14] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[9] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[5] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[7] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[6] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[10] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2400959708 | 0) | 0) + W[2] | 0) + (bl & dl | cl & ~dl) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = ((ar + 2053994217 | 0) + W[14] | 0) + (dr ^ br & (cr ^ dr)) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[4] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 9 | x >>> 23) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[12] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[0] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 15 | x >>> 17) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[15] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[5] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[10] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[9] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[4] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 9 | x >>> 23) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[7] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[1] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 12 | x >>> 20) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[12] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[5] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[2] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[8] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 14 | x >>> 18) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[10] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[7] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[14] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[6] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 8 | x >>> 24) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[1] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 12 | x >>> 20) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[2] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[3] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 13 | x >>> 19) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[13] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 6 | x >>> 26) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[8] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 14 | x >>> 18) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[14] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 5 | x >>> 27) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[11] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 11 | x >>> 21) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[0] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 15 | x >>> 17) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[6] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 8 | x >>> 24) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[3] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 13 | x >>> 19) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[15] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 5 | x >>> 27) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[9] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    x = ((al + (2840853838 | 0) | 0) + W[13] | 0) + (bl ^ (cl | ~dl)) | 0;
    t = (x << 6 | x >>> 26) + el | 0;
    al = el;
    el = dl;
    dl = cl << 10 | cl >>> 22;
    cl = bl;
    bl = t;
    x = (ar + W[11] | 0) + (br ^ (cr ^ dr)) | 0;
    t = (x << 11 | x >>> 21) + er | 0;
    ar = er;
    er = dr;
    dr = cr << 10 | cr >>> 22;
    cr = br;
    br = t;
    t = (S[1] + cl | 0) + dr | 0;
    S[1] = (S[2] + dl | 0) + er | 0;
    S[2] = (S[3] + el | 0) + ar | 0;
    S[3] = (S[4] + al | 0) + br | 0;
    S[4] = (S[0] + bl | 0) + cr | 0;
    S[0] = t;
  }
  function ripemd160OneShotCore(input, len, W, S) {
    let pos = 0;
    for (; pos + 4 <= len; pos += 4)
      W[pos >>> 2] = input[pos] | input[pos + 1] << 8 | input[pos + 2] << 16 | input[pos + 3] << 24;
    let word = 0, shift = 0;
    for (; pos < len; pos++, shift += 8)
      word |= input[pos] << shift;
    W[pos >>> 2] = word | 128 << shift;
    const two = len > 55;
    W[two ? 30 : 14] = len * 8;
    S.set(RIPEMD160_IV);
    ripemd160Compress(S, W);
    if (two) {
      for (let i = 0; i < 16; i++)
        W[i] = W[i + 16];
      ripemd160Compress(S, W);
    }
    const out = new Uint8Array(20);
    for (let i = 0; i < 5; i++)
      setLittle32(out, 4 * i, S[i]);
    return out;
  }
  function ripemd160HashOneShot(input, len) {
    try {
      return ripemd160OneShotCore(input, len, RIPEMD160_ONE_SHOT_W, RIPEMD160_ONE_SHOT_S);
    } finally {
      const used = len > 55 ? 32 : 16;
      for (let i = 0; i < used; i++)
        RIPEMD160_ONE_SHOT_W[i] = 0;
      for (let i = 0; i < 5; i++)
        RIPEMD160_ONE_SHOT_S[i] = 0;
    }
  }
  var _RIPEMD160 = class extends HashMD {
    S = RIPEMD160_IV.slice();
    constructor() {
      super(64, 20, 8, true);
    }
    get() {
      return this.S;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).S.set(this.S);
      return this._cloneIntoMeta(to);
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        BUF_160[i] = view.getInt32(offset, true);
      ripemd160Compress(this.S, BUF_160);
    }
    roundClean() {
      for (let i = 0; i < 16; i++)
        BUF_160[i] = 0;
    }
    destroy() {
      this.destroyed = true;
      this.buffer.fill(0);
      for (let i = 0; i < 5; i++)
        this.S[i] = 0;
    }
  };
  var ripemd160Stateful = /* @__PURE__ */ _createHasher(() => new _RIPEMD160());
  function ripemd160Wrap(stateful) {
    return _wrapShortHash(stateful, 119, ripemd160HashOneShot);
  }
  var ripemd160 = /* @__PURE__ */ ripemd160Wrap(ripemd160Stateful);

  // node_modules/@noble/hashes/sha2.js
  var SHA256_K = /* @__PURE__ */ _primeRoots(
    /* @__PURE__ */ new Int32Array(64),
    Math.cbrt,
    -366505483
  );
  var SHA256_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
  var sha256OneShotBusy = false;
  function setBig32(out, pos, word) {
    out[pos] = word >>> 24;
    out[pos + 1] = word >>> 16;
    out[pos + 2] = word >>> 8;
    out[pos + 3] = word;
  }
  var SHA256_S = /* @__PURE__ */ new Int32Array(8);
  function sha256Compress(S, W) {
    let A = S[0], B = S[1], C = S[2], D = S[3], E = S[4], F = S[5], G = S[6], H = S[7];
    let T1 = 0, T2 = 0;
    for (let i = 0; i < 64; i += 2) {
      const j = i & 15;
      let w0 = W[j];
      if (i >= 16) {
        const W15 = W[j + 1 & 15], W2 = W[j + 14 & 15];
        w0 = (w0 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
        W[j] = w0;
      }
      T1 = ((H + SHA256_K[i] | 0) + w0 | 0) + (G ^ E & (F ^ G)) | 0;
      T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
      const j1 = i + 1 & 15;
      let w1 = W[j1];
      if (i >= 16) {
        const W15 = W[j1 + 1 & 15], W2 = W[j1 + 14 & 15];
        w1 = (w1 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j1 + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
        W[j1] = w1;
      }
      T1 = ((H + SHA256_K[i + 1] | 0) + w1 | 0) + (G ^ E & (F ^ G)) | 0;
      T1 = T1 + ((E >>> 6 | E << 26) ^ (E >>> 11 | E << 21) ^ (E >>> 25 | E << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    S[0] = A + S[0] | 0;
    S[1] = B + S[1] | 0;
    S[2] = C + S[2] | 0;
    S[3] = D + S[3] | 0;
    S[4] = E + S[4] | 0;
    S[5] = F + S[5] | 0;
    S[6] = G + S[6] | 0;
    S[7] = H + S[7] | 0;
  }
  function sha256OneShotCore(input, len, IV, outputLen, W, S) {
    S.set(IV);
    for (let start = 0; ; start += 64) {
      const blockLen = Math.min(64, Math.max(0, len - start));
      let pos = 0;
      for (; pos + 4 <= blockLen; pos += 4) {
        const offset = start + pos;
        W[pos >>> 2] = input[offset] << 24 | input[offset + 1] << 16 | input[offset + 2] << 8 | input[offset + 3];
      }
      for (let i = pos >>> 2; i < 16; i++)
        W[i] = 0;
      let word = 0;
      let shift = 24;
      for (; pos < blockLen; pos++, shift -= 8)
        word |= input[start + pos] << shift;
      if (len >= start && blockLen < 64)
        W[pos >>> 2] = word | 128 << shift;
      const last = len - start < 56;
      if (last)
        W[15] = len * 8;
      sha256Compress(S, W);
      if (last)
        break;
    }
    const out = new Uint8Array(outputLen);
    for (let pos = 0; pos < outputLen; pos += 4)
      setBig32(out, pos, S[pos >>> 2]);
    return out;
  }
  function sha256HashOneShot(input, len, IV, outputLen) {
    const shared = !sha256OneShotBusy;
    const W = shared ? SHA256_W : new Int32Array(16);
    const S = shared ? SHA256_S : new Int32Array(8);
    if (shared)
      sha256OneShotBusy = true;
    try {
      return sha256OneShotCore(input, len, IV, outputLen, W, S);
    } finally {
      for (let i = 0; i < 16; i++)
        W[i] = 0;
      for (let i = 0; i < 8; i++)
        S[i] = 0;
      if (shared)
        sha256OneShotBusy = false;
    }
  }
  function sha256Wrap(stateful, IV) {
    const outputLen = stateful.outputLen;
    return _wrapShortHash(stateful, 119, (input, len) => sha256HashOneShot(input, len, IV, outputLen));
  }
  var SHA2_32B = class extends HashMD {
    // Chaining value in one Int32Array(8), updated in place by the shared sha256Compress().
    S;
    constructor(outputLen, IV) {
      super(64, outputLen, 8, false);
      const S = new Int32Array(8);
      S.set(IV);
      this.S = S;
    }
    get() {
      return this.S;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).S.set(this.S);
      return this._cloneIntoMeta(to);
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        SHA256_W[i] = view.getInt32(offset, false);
      sha256Compress(this.S, SHA256_W);
    }
    roundClean() {
      for (let i = 0; i < 16; i++)
        SHA256_W[i] = 0;
    }
    destroy() {
      this.destroyed = true;
      this.buffer.fill(0);
      for (let i = 0; i < 8; i++)
        this.S[i] = 0;
    }
  };
  var _SHA224 = class extends SHA2_32B {
    constructor() {
      super(28, SHA224_IV);
    }
  };
  var sha224 = /* @__PURE__ */ sha256Wrap(
    /* @__PURE__ */ _createHasher(() => new _SHA224(), /* @__PURE__ */ oidNist(4)),
    SHA224_IV
  );

  // node_modules/@noble/hashes/sha3.js
  var SHA3_IOTA = /* @__PURE__ */ (() => {
    const t = new Int32Array(48);
    for (let round = 0, R = 1; round < 24; round++) {
      for (let j = 0; j < 7; j++) {
        R = (R << 1 ^ (R >> 7) * 113) & 255;
        if (R & 2) {
          if (j === 0)
            t[round] ^= 1;
          else
            t[round + 24] ^= 1 << (1 << j - 1) - 1;
        }
      }
    }
    return t;
  })();
  var SHA3_SCRATCH = /* @__PURE__ */ new Int32Array(50);
  var rotl = (x, s) => x << s | x >>> 32 - s;
  function keccakP1600BI(s, rounds) {
    const t = SHA3_SCRATCH;
    let v;
    let c0, c1, c2, c3, c4;
    let c5, c6, c7, c8, c9;
    let d0, d1, d2, d3, d4;
    let d5, d6, d7, d8, d9;
    let e0, e1, e2, e3, e4;
    c0 = s[0] ^ s[10] ^ s[20] ^ s[30] ^ s[40];
    c1 = s[1] ^ s[11] ^ s[21] ^ s[31] ^ s[41];
    c2 = s[2] ^ s[12] ^ s[22] ^ s[32] ^ s[42];
    c3 = s[3] ^ s[13] ^ s[23] ^ s[33] ^ s[43];
    c4 = s[4] ^ s[14] ^ s[24] ^ s[34] ^ s[44];
    c5 = s[5] ^ s[15] ^ s[25] ^ s[35] ^ s[45];
    c6 = s[6] ^ s[16] ^ s[26] ^ s[36] ^ s[46];
    c7 = s[7] ^ s[17] ^ s[27] ^ s[37] ^ s[47];
    c8 = s[8] ^ s[18] ^ s[28] ^ s[38] ^ s[48];
    c9 = s[9] ^ s[19] ^ s[29] ^ s[39] ^ s[49];
    const start = 24 - rounds;
    for (let round = start & ~1; round < 24; round++) {
      if (round < start)
        t.set(s);
      else {
        const a = s, b = t;
        d0 = rotl(c3, 1) ^ c8;
        d1 = c2 ^ c9;
        d2 = rotl(c5, 1) ^ c0;
        d3 = c4 ^ c1;
        d4 = rotl(c7, 1) ^ c2;
        d5 = c6 ^ c3;
        d6 = rotl(c9, 1) ^ c4;
        d7 = c8 ^ c5;
        d8 = rotl(c1, 1) ^ c6;
        d9 = c0 ^ c7;
        e0 = a[0] ^ d0;
        e1 = rotl(a[12] ^ d2, 22);
        e2 = rotl(a[25] ^ d5, 22);
        e3 = rotl(a[37] ^ d7, 11);
        e4 = rotl(a[48] ^ d8, 7);
        v = e0 ^ e1 & e2 ^ SHA3_IOTA[round];
        b[0] = v;
        c0 = v;
        v = e1 ^ ~e2 & e3;
        b[2] = v;
        c2 = v;
        v = ~e2 ^ (e3 | e4);
        b[4] = v;
        c4 = v;
        v = e3 ^ e4 & e0;
        b[6] = v;
        c6 = v;
        v = e4 ^ (e0 | e1);
        b[8] = v;
        c8 = v;
        e0 = rotl(a[6] ^ d6, 14);
        e1 = rotl(a[18] ^ d8, 10);
        e2 = rotl(a[21] ^ d1, 2);
        e3 = rotl(a[33] ^ d3, 23);
        e4 = rotl(a[45] ^ d5, 31);
        v = e0 ^ e1 & e2;
        b[10] = v;
        c0 ^= v;
        v = e1 ^ (e2 | e3);
        b[12] = v;
        c2 ^= v;
        v = e2 ^ (~e3 | e4);
        b[14] = v;
        c4 ^= v;
        v = e3 ^ e4 & e0;
        b[16] = v;
        c6 ^= v;
        v = e4 ^ (e0 | e1);
        b[18] = v;
        c8 ^= v;
        e0 = rotl(a[3] ^ d3, 1);
        e1 = rotl(a[14] ^ d4, 3);
        e2 = rotl(a[27] ^ d7, 13);
        e3 = rotl(a[38] ^ d8, 4);
        e4 = rotl(a[40] ^ d0, 9);
        v = e0 ^ e1 & e2;
        b[20] = v;
        c0 ^= v;
        v = e1 ^ (e2 | e3);
        b[22] = v;
        c2 ^= v;
        v = e2 ^ e3 & e4;
        b[24] = v;
        c4 ^= v;
        v = e3 ^ (e4 | ~e0);
        b[26] = v;
        c6 ^= v;
        v = e4 ^ (e0 | e1);
        b[28] = v;
        c8 ^= v;
        e0 = rotl(a[9] ^ d9, 14);
        e1 = rotl(a[10] ^ d0, 18);
        e2 = rotl(a[22] ^ d2, 5);
        e3 = rotl(a[35] ^ d5, 8);
        e4 = rotl(a[46] ^ d6, 28);
        v = e0 ^ (e1 | e2);
        b[30] = v;
        c0 ^= v;
        v = e1 ^ e2 & ~e3;
        b[32] = v;
        c2 ^= v;
        v = e2 ^ e3 & e4;
        b[34] = v;
        c4 ^= v;
        v = e3 ^ (e4 | e0);
        b[36] = v;
        c6 ^= v;
        v = e4 ^ e0 & e1;
        b[38] = v;
        c8 ^= v;
        e0 = rotl(a[4] ^ d4, 31);
        e1 = rotl(a[17] ^ d7, 28);
        e2 = rotl(a[29] ^ d9, 20);
        e3 = rotl(a[31] ^ d1, 21);
        e4 = rotl(a[42] ^ d2, 1);
        v = e0 ^ e1 & e2;
        b[40] = v;
        c0 ^= v;
        v = e1 ^ (e2 | ~e3);
        b[42] = v;
        c2 ^= v;
        v = e2 ^ (e3 | e4);
        b[44] = v;
        c4 ^= v;
        v = e3 ^ e4 & e0;
        b[46] = v;
        c6 ^= v;
        v = e4 ^ (e0 | e1);
        b[48] = v;
        c8 ^= v;
        e0 = a[1] ^ d1;
        e1 = rotl(a[13] ^ d3, 22);
        e2 = rotl(a[24] ^ d4, 21);
        e3 = rotl(a[36] ^ d6, 10);
        e4 = rotl(a[49] ^ d9, 7);
        v = e0 ^ e1 & e2 ^ SHA3_IOTA[round + 24];
        b[1] = v;
        c1 = v;
        v = e1 ^ ~e2 & e3;
        b[3] = v;
        c3 = v;
        v = ~e2 ^ (e3 | e4);
        b[5] = v;
        c5 = v;
        v = e3 ^ e4 & e0;
        b[7] = v;
        c7 = v;
        v = e4 ^ (e0 | e1);
        b[9] = v;
        c9 = v;
        e0 = rotl(a[7] ^ d7, 14);
        e1 = rotl(a[19] ^ d9, 10);
        e2 = rotl(a[20] ^ d0, 1);
        e3 = rotl(a[32] ^ d2, 22);
        e4 = rotl(a[44] ^ d4, 30);
        v = e0 ^ e1 & e2;
        b[11] = v;
        c1 ^= v;
        v = e1 ^ (e2 | e3);
        b[13] = v;
        c3 ^= v;
        v = e2 ^ (~e3 | e4);
        b[15] = v;
        c5 ^= v;
        v = e3 ^ e4 & e0;
        b[17] = v;
        c7 ^= v;
        v = e4 ^ (e0 | e1);
        b[19] = v;
        c9 ^= v;
        e0 = a[2] ^ d2;
        e1 = rotl(a[15] ^ d5, 3);
        e2 = rotl(a[26] ^ d6, 12);
        e3 = rotl(a[39] ^ d9, 4);
        e4 = rotl(a[41] ^ d1, 9);
        v = e0 ^ e1 & e2;
        b[21] = v;
        c1 ^= v;
        v = e1 ^ (e2 | e3);
        b[23] = v;
        c3 ^= v;
        v = e2 ^ e3 & e4;
        b[25] = v;
        c5 ^= v;
        v = e3 ^ (e4 | ~e0);
        b[27] = v;
        c7 ^= v;
        v = e4 ^ (e0 | e1);
        b[29] = v;
        c9 ^= v;
        e0 = rotl(a[8] ^ d8, 13);
        e1 = rotl(a[11] ^ d1, 18);
        e2 = rotl(a[23] ^ d3, 5);
        e3 = rotl(a[34] ^ d4, 7);
        e4 = rotl(a[47] ^ d7, 28);
        v = e0 ^ (e1 | e2);
        b[31] = v;
        c1 ^= v;
        v = e1 ^ e2 & ~e3;
        b[33] = v;
        c3 ^= v;
        v = e2 ^ e3 & e4;
        b[35] = v;
        c5 ^= v;
        v = e3 ^ (e4 | e0);
        b[37] = v;
        c7 ^= v;
        v = e4 ^ e0 & e1;
        b[39] = v;
        c9 ^= v;
        e0 = rotl(a[5] ^ d5, 31);
        e1 = rotl(a[16] ^ d6, 27);
        e2 = rotl(a[28] ^ d8, 19);
        e3 = rotl(a[30] ^ d0, 20);
        e4 = rotl(a[43] ^ d3, 1);
        v = e0 ^ e1 & e2;
        b[41] = v;
        c1 ^= v;
        v = e1 ^ (e2 | ~e3);
        b[43] = v;
        c3 ^= v;
        v = e2 ^ (e3 | e4);
        b[45] = v;
        c5 ^= v;
        v = e3 ^ e4 & e0;
        b[47] = v;
        c7 ^= v;
        v = e4 ^ (e0 | e1);
        b[49] = v;
        c9 ^= v;
      }
      round++;
      {
        const a = t, b = s;
        d0 = rotl(c3, 1) ^ c8;
        d1 = c2 ^ c9;
        d2 = rotl(c5, 1) ^ c0;
        d3 = c4 ^ c1;
        d4 = rotl(c7, 1) ^ c2;
        d5 = c6 ^ c3;
        d6 = rotl(c9, 1) ^ c4;
        d7 = c8 ^ c5;
        d8 = rotl(c1, 1) ^ c6;
        d9 = c0 ^ c7;
        e0 = a[0] ^ d0;
        e1 = rotl(a[12] ^ d2, 22);
        e2 = rotl(a[25] ^ d5, 22);
        e3 = rotl(a[37] ^ d7, 11);
        e4 = rotl(a[48] ^ d8, 7);
        v = e0 ^ e1 & e2 ^ SHA3_IOTA[round];
        b[0] = v;
        c0 = v;
        v = e1 ^ ~e2 & e3;
        b[2] = v;
        c2 = v;
        v = ~e2 ^ (e3 | e4);
        b[4] = v;
        c4 = v;
        v = e3 ^ e4 & e0;
        b[6] = v;
        c6 = v;
        v = e4 ^ (e0 | e1);
        b[8] = v;
        c8 = v;
        e0 = rotl(a[6] ^ d6, 14);
        e1 = rotl(a[18] ^ d8, 10);
        e2 = rotl(a[21] ^ d1, 2);
        e3 = rotl(a[33] ^ d3, 23);
        e4 = rotl(a[45] ^ d5, 31);
        v = e0 ^ e1 & e2;
        b[10] = v;
        c0 ^= v;
        v = e1 ^ (e2 | e3);
        b[12] = v;
        c2 ^= v;
        v = e2 ^ (~e3 | e4);
        b[14] = v;
        c4 ^= v;
        v = e3 ^ e4 & e0;
        b[16] = v;
        c6 ^= v;
        v = e4 ^ (e0 | e1);
        b[18] = v;
        c8 ^= v;
        e0 = rotl(a[3] ^ d3, 1);
        e1 = rotl(a[14] ^ d4, 3);
        e2 = rotl(a[27] ^ d7, 13);
        e3 = rotl(a[38] ^ d8, 4);
        e4 = rotl(a[40] ^ d0, 9);
        v = e0 ^ e1 & e2;
        b[20] = v;
        c0 ^= v;
        v = e1 ^ (e2 | e3);
        b[22] = v;
        c2 ^= v;
        v = e2 ^ e3 & e4;
        b[24] = v;
        c4 ^= v;
        v = e3 ^ (e4 | ~e0);
        b[26] = v;
        c6 ^= v;
        v = e4 ^ (e0 | e1);
        b[28] = v;
        c8 ^= v;
        e0 = rotl(a[9] ^ d9, 14);
        e1 = rotl(a[10] ^ d0, 18);
        e2 = rotl(a[22] ^ d2, 5);
        e3 = rotl(a[35] ^ d5, 8);
        e4 = rotl(a[46] ^ d6, 28);
        v = e0 ^ (e1 | e2);
        b[30] = v;
        c0 ^= v;
        v = e1 ^ e2 & ~e3;
        b[32] = v;
        c2 ^= v;
        v = e2 ^ e3 & e4;
        b[34] = v;
        c4 ^= v;
        v = e3 ^ (e4 | e0);
        b[36] = v;
        c6 ^= v;
        v = e4 ^ e0 & e1;
        b[38] = v;
        c8 ^= v;
        e0 = rotl(a[4] ^ d4, 31);
        e1 = rotl(a[17] ^ d7, 28);
        e2 = rotl(a[29] ^ d9, 20);
        e3 = rotl(a[31] ^ d1, 21);
        e4 = rotl(a[42] ^ d2, 1);
        v = e0 ^ e1 & e2;
        b[40] = v;
        c0 ^= v;
        v = e1 ^ (e2 | ~e3);
        b[42] = v;
        c2 ^= v;
        v = e2 ^ (e3 | e4);
        b[44] = v;
        c4 ^= v;
        v = e3 ^ e4 & e0;
        b[46] = v;
        c6 ^= v;
        v = e4 ^ (e0 | e1);
        b[48] = v;
        c8 ^= v;
        e0 = a[1] ^ d1;
        e1 = rotl(a[13] ^ d3, 22);
        e2 = rotl(a[24] ^ d4, 21);
        e3 = rotl(a[36] ^ d6, 10);
        e4 = rotl(a[49] ^ d9, 7);
        v = e0 ^ e1 & e2 ^ SHA3_IOTA[round + 24];
        b[1] = v;
        c1 = v;
        v = e1 ^ ~e2 & e3;
        b[3] = v;
        c3 = v;
        v = ~e2 ^ (e3 | e4);
        b[5] = v;
        c5 = v;
        v = e3 ^ e4 & e0;
        b[7] = v;
        c7 = v;
        v = e4 ^ (e0 | e1);
        b[9] = v;
        c9 = v;
        e0 = rotl(a[7] ^ d7, 14);
        e1 = rotl(a[19] ^ d9, 10);
        e2 = rotl(a[20] ^ d0, 1);
        e3 = rotl(a[32] ^ d2, 22);
        e4 = rotl(a[44] ^ d4, 30);
        v = e0 ^ e1 & e2;
        b[11] = v;
        c1 ^= v;
        v = e1 ^ (e2 | e3);
        b[13] = v;
        c3 ^= v;
        v = e2 ^ (~e3 | e4);
        b[15] = v;
        c5 ^= v;
        v = e3 ^ e4 & e0;
        b[17] = v;
        c7 ^= v;
        v = e4 ^ (e0 | e1);
        b[19] = v;
        c9 ^= v;
        e0 = a[2] ^ d2;
        e1 = rotl(a[15] ^ d5, 3);
        e2 = rotl(a[26] ^ d6, 12);
        e3 = rotl(a[39] ^ d9, 4);
        e4 = rotl(a[41] ^ d1, 9);
        v = e0 ^ e1 & e2;
        b[21] = v;
        c1 ^= v;
        v = e1 ^ (e2 | e3);
        b[23] = v;
        c3 ^= v;
        v = e2 ^ e3 & e4;
        b[25] = v;
        c5 ^= v;
        v = e3 ^ (e4 | ~e0);
        b[27] = v;
        c7 ^= v;
        v = e4 ^ (e0 | e1);
        b[29] = v;
        c9 ^= v;
        e0 = rotl(a[8] ^ d8, 13);
        e1 = rotl(a[11] ^ d1, 18);
        e2 = rotl(a[23] ^ d3, 5);
        e3 = rotl(a[34] ^ d4, 7);
        e4 = rotl(a[47] ^ d7, 28);
        v = e0 ^ (e1 | e2);
        b[31] = v;
        c1 ^= v;
        v = e1 ^ e2 & ~e3;
        b[33] = v;
        c3 ^= v;
        v = e2 ^ e3 & e4;
        b[35] = v;
        c5 ^= v;
        v = e3 ^ (e4 | e0);
        b[37] = v;
        c7 ^= v;
        v = e4 ^ e0 & e1;
        b[39] = v;
        c9 ^= v;
        e0 = rotl(a[5] ^ d5, 31);
        e1 = rotl(a[16] ^ d6, 27);
        e2 = rotl(a[28] ^ d8, 19);
        e3 = rotl(a[30] ^ d0, 20);
        e4 = rotl(a[43] ^ d3, 1);
        v = e0 ^ e1 & e2;
        b[41] = v;
        c1 ^= v;
        v = e1 ^ (e2 | ~e3);
        b[43] = v;
        c3 ^= v;
        v = e2 ^ (e3 | e4);
        b[45] = v;
        c5 ^= v;
        v = e3 ^ e4 & e0;
        b[47] = v;
        c7 ^= v;
        v = e4 ^ (e0 | e1);
        b[49] = v;
        c9 ^= v;
      }
    }
  }
  function unshuffle32(x) {
    let t = (x ^ x >>> 1) & 572662306;
    x ^= t ^ t << 1;
    t = (x ^ x >>> 2) & 202116108;
    x ^= t ^ t << 2;
    t = (x ^ x >>> 4) & 15728880;
    x ^= t ^ t << 4;
    t = (x ^ x >>> 8) & 65280;
    return x ^ t ^ t << 8;
  }
  function shuffle32(x) {
    let t = (x ^ x >>> 8) & 65280;
    x ^= t ^ t << 8;
    t = (x ^ x >>> 4) & 15728880;
    x ^= t ^ t << 4;
    t = (x ^ x >>> 2) & 202116108;
    x ^= t ^ t << 2;
    t = (x ^ x >>> 1) & 572662306;
    return x ^ t ^ t << 1;
  }
  function toBI(s, words) {
    for (let i = 0; i < words; i += 2) {
      const lo = unshuffle32(s[i]);
      const hi = unshuffle32(s[i + 1]);
      s[i] = lo & 65535 | hi << 16;
      s[i + 1] = lo >>> 16 | hi & 4294901760;
    }
  }
  function fromBI(s, words) {
    for (let i = 0; i < words; i += 2) {
      const ev = s[i];
      const od = s[i + 1];
      s[i] = shuffle32(ev & 65535 | od << 16);
      s[i + 1] = shuffle32(ev >>> 16 | od & 4294901760);
    }
  }
  function flipLC(s) {
    s[2] = ~s[2];
    s[3] = ~s[3];
    s[14] = ~s[14];
    s[15] = ~s[15];
    s[16] = ~s[16];
    s[17] = ~s[17];
    s[28] = ~s[28];
    s[29] = ~s[29];
    s[34] = ~s[34];
    s[35] = ~s[35];
    s[44] = ~s[44];
    s[45] = ~s[45];
  }
  function wipeScratch() {
    for (let i = 0; i < 50; i++)
      SHA3_SCRATCH[i] = 0;
  }
  function keccakP1600(s, rounds) {
    toBI(s, 50);
    flipLC(s);
    keccakP1600BI(s, rounds);
    flipLC(s);
    fromBI(s, 50);
    wipeScratch();
  }
  function absorbBlocksBI(s, data, offset, blocks, rateWords, rounds) {
    toBI(s, 50);
    flipLC(s);
    for (let b = 0; b < blocks; b++, offset += rateWords) {
      for (let i = 0; i < rateWords; i += 2) {
        const lo = unshuffle32(data[offset + i]);
        const hi = unshuffle32(data[offset + i + 1]);
        s[i] ^= lo & 65535 | hi << 16;
        s[i + 1] ^= lo >>> 16 | hi & 4294901760;
      }
      keccakP1600BI(s, rounds);
    }
    flipLC(s);
    fromBI(s, 50);
    wipeScratch();
  }
  var setBytes = Uint8Array.prototype.set;
  function keccakOneShotCore(input, len, suffix, blockLen, outputLen, state, state32, stateI32) {
    for (let i = 0; i < len; i++)
      state[i] = input[i];
    state[len] ^= suffix;
    const inWords = (len >>> 3) + 1 << 1;
    const lastInTail = len >= blockLen - 8;
    if (lastInTail)
      state[blockLen - 1] ^= 128;
    swap32IfBE(state32);
    toBI(stateI32, inWords);
    if (!lastInTail)
      stateI32[(blockLen >>> 2) - 1] = -2147483648;
    flipLC(stateI32);
    keccakP1600BI(stateI32, 24);
    flipLC(stateI32);
    fromBI(stateI32, outputLen + 7 >>> 3 << 1);
    swap32IfBE(state32);
    wipeScratch();
    const out = new Uint8Array(outputLen);
    for (let i = 0; i < outputLen; i++)
      out[i] = state[i];
    return out;
  }
  var KeccakFixed = class _KeccakFixed {
    state;
    pos = 0;
    posOut = 0;
    finished = false;
    state32;
    stateI32;
    destroyed = false;
    blockLen;
    suffix;
    outputLen;
    canXOF = false;
    constructor(blockLen, suffix, outputLen) {
      this.blockLen = blockLen;
      this.suffix = suffix;
      this.outputLen = outputLen;
      const buffer = new ArrayBuffer(200);
      this.state = new Uint8Array(buffer);
      this.state32 = new Uint32Array(buffer);
      this.stateI32 = new Int32Array(buffer);
    }
    clone() {
      return this._cloneInto();
    }
    keccak() {
      const { state32 } = this;
      swap32IfBE(state32);
      keccakP1600(this.stateI32, 24);
      swap32IfBE(state32);
      this.posOut = 0;
      this.pos = 0;
    }
    update(data) {
      aexists(this);
      abytes(data);
      const { blockLen, state, stateI32 } = this;
      const len = data.length;
      const blockLen32 = blockLen >>> 2;
      const dataI32 = data.byteOffset % 4 === 0 && len >= blockLen ? _i32(data) : void 0;
      for (let pos = 0; pos < len; ) {
        if (dataI32 !== void 0 && this.pos === 0 && pos % 4 === 0 && len - pos >= blockLen) {
          const blocks = Math.floor((len - pos) / blockLen);
          if (isLE && blocks >= 2) {
            absorbBlocksBI(stateI32, dataI32, pos / 4, blocks, blockLen32, 24);
            pos += blocks * blockLen;
            this.posOut = 0;
            continue;
          }
          for (let i = 0, o = pos / 4; i < blockLen32; i++)
            stateI32[i] ^= dataI32[o + i];
          pos += blockLen;
          this.keccak();
          continue;
        }
        const take = Math.min(blockLen - this.pos, len - pos);
        for (let i = 0; i < take; i++)
          state[this.pos++] ^= data[pos++];
        if (this.pos === blockLen)
          this.keccak();
      }
      return this;
    }
    digestInto(out) {
      aexists(this);
      aoutput(out, this);
      this.finished = true;
      const { state, suffix, pos, blockLen, outputLen } = this;
      state[pos] ^= suffix;
      state[blockLen - 1] ^= 128;
      this.keccak();
      for (let i = 0; i < outputLen; i++)
        out[i] = state[i];
      this.destroy();
    }
    digest() {
      aexists(this);
      const out = new Uint8Array(this.outputLen);
      this.digestInto(out);
      return out;
    }
    destroy() {
      this.destroyed = true;
      this.state.fill(0);
    }
    _cloneInto(to) {
      const { blockLen, suffix, outputLen } = this;
      to ||= new _KeccakFixed(blockLen, suffix, outputLen);
      to.blockLen = blockLen;
      to.state32.set(this.state32);
      to.pos = this.pos;
      to.posOut = this.posOut;
      to.finished = this.finished;
      to.suffix = suffix;
      to.outputLen = outputLen;
      to.destroyed = this.destroyed;
      return to;
    }
  };
  var genKeccak = (suffix, blockLen, outputLen, info) => {
    const stateful = _createHasher(() => new KeccakFixed(blockLen, suffix, outputLen), info);
    const buf = new ArrayBuffer(200);
    const sharedState = new Uint8Array(buf);
    const sharedState32 = new Uint32Array(buf);
    const sharedStateI32 = new Int32Array(buf);
    let busy = false;
    const hashOneShot = (input, len) => {
      const shared = !busy;
      const b = shared ? buf : new ArrayBuffer(200);
      const state = shared ? sharedState : new Uint8Array(b);
      const state32 = shared ? sharedState32 : new Uint32Array(b);
      const stateI32 = shared ? sharedStateI32 : new Int32Array(b);
      if (shared)
        busy = true;
      try {
        return keccakOneShotCore(input, len, suffix, blockLen, outputLen, state, state32, stateI32);
      } finally {
        for (let i = 0; i < 50; i++)
          stateI32[i] = 0;
        if (shared)
          busy = false;
      }
    };
    return _wrapShortHash(stateful, blockLen - 1, hashOneShot);
  };
  var sha3_224 = /* @__PURE__ */ genKeccak(
    6,
    144,
    28,
    /* @__PURE__ */ oidNist(7)
  );
  var sha3_256 = /* @__PURE__ */ genKeccak(
    6,
    136,
    32,
    /* @__PURE__ */ oidNist(8)
  );
  var sha3_384 = /* @__PURE__ */ genKeccak(
    6,
    104,
    48,
    /* @__PURE__ */ oidNist(9)
  );
  var sha3_512 = /* @__PURE__ */ genKeccak(
    6,
    72,
    64,
    /* @__PURE__ */ oidNist(10)
  );

  // node_modules/@noble/hashes/_blake.js
  var BSIGMA = /* @__PURE__ */ (() => {
    const hex = "0123456789abcdefea489fd61c02b753b8c052fdae3671947931dcbe265a40f8905724afe1bc683d2c6a0b834d75fe19c51fed4a0763928bdb7ec13950f4862a6fe9b308c2d714a5a2847615fb9e3cd0";
    const t = new Uint8Array(256);
    for (let i = 0; i < 256; i++)
      t[i] = parseInt(hex[i % 160], 16);
    return t;
  })();

  // node_modules/@noble/hashes/blake2.js
  var B2_KEYS = ["dkLen", "key", "salt", "personalization"];
  var B2B_IV = /* @__PURE__ */ Int32Array.from([
    4089235720,
    1779033703,
    2227873595,
    3144134277,
    4271175723,
    1013904242,
    1595750129,
    2773480762,
    2917565137,
    1359893119,
    725511199,
    2600822924,
    4215389547,
    528734635,
    327033209,
    1541459225
  ]);
  var BSIGMA2 = /* @__PURE__ */ (() => {
    const t = new Uint8Array(192);
    for (let i = 0; i < 192; i++)
      t[i] = BSIGMA[i] << 1;
    return t;
  })();
  var swapWordsIfBE = swap32IfBE;
  function checkBlake2Opts(outputLen, opts = {}, keyLen, saltLen, persLen) {
    anumber(keyLen);
    if (outputLen <= 0 || outputLen > keyLen)
      throw new Error('"dkLen" must be 1..' + keyLen + ", got " + outputLen);
    const { key, salt, personalization } = opts;
    if (key !== void 0 && (key.length < 1 || key.length > keyLen))
      throw new Error('"key" expected to be undefined or of length=1..' + keyLen);
    if (salt !== void 0)
      abytes(salt, saltLen, "salt");
    if (personalization !== void 0)
      abytes(personalization, persLen, "personalization");
  }
  var _BLAKE2 = class {
    S;
    buffer;
    buffer32;
    words;
    finished = false;
    destroyed = false;
    length = 0;
    pos = 0;
    blockLen;
    outputLen;
    canXOF = false;
    constructor(blockLen, outputLen, words) {
      anumber(blockLen);
      anumber(outputLen);
      this.blockLen = blockLen;
      this.outputLen = outputLen;
      this.buffer = new Uint8Array(blockLen);
      this.words = words || Uint32Array;
      this.buffer32 = new this.words(this.buffer.buffer, 0, blockLen >>> 2);
    }
    update(data) {
      aexists(this);
      abytes(data);
      const { blockLen, buffer, buffer32 } = this;
      const len = data.length;
      const offset = data.byteOffset;
      const buf = data.buffer;
      for (let pos = 0; pos < len; ) {
        if (this.pos === blockLen) {
          swapWordsIfBE(buffer32);
          this.compress(buffer32, 0, false);
          swapWordsIfBE(buffer32);
          this.pos = 0;
        }
        const take = Math.min(blockLen - this.pos, len - pos);
        const dataOffset = offset + pos;
        if (take === blockLen && !(dataOffset % 4) && pos + take < len) {
          const data32 = new this.words(buf, dataOffset, Math.floor((len - pos) / 4));
          swapWordsIfBE(data32);
          for (let pos32 = 0; pos + blockLen < len; pos32 += buffer32.length, pos += blockLen) {
            this.length += blockLen;
            this.compress(data32, pos32, false);
          }
          swapWordsIfBE(data32);
          continue;
        }
        buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
        this.pos += take;
        this.length += take;
        pos += take;
      }
      return this;
    }
    digestInto(out) {
      aexists(this);
      aoutput(out, this);
      if (out.byteOffset & 3)
        throw new RangeError('"output" expected 4-byte aligned byteOffset, got ' + out.byteOffset);
      const { pos, buffer32 } = this;
      this.finished = true;
      this.buffer.fill(0, pos);
      swapWordsIfBE(buffer32);
      this.compress(buffer32, 0, true);
      swapWordsIfBE(buffer32);
      const state = this.get();
      const out32 = out === this.buffer ? buffer32 : u32(out);
      const full = Math.floor(this.outputLen / 4);
      for (let i = 0; i < full; i++)
        out32[i] = swap8IfBE(state[i]);
      const tail = this.outputLen % 4;
      if (!tail)
        return;
      const off = full * 4;
      const word = state[full];
      for (let i = 0; i < tail; i++)
        out[off + i] = word >>> 8 * i;
    }
    digest() {
      const { buffer, outputLen } = this;
      this.digestInto(buffer);
      const res = buffer.slice(0, outputLen);
      this.destroy();
      return res;
    }
    _cloneInto(to) {
      const { buffer, length, finished, destroyed, outputLen, pos } = this;
      to ||= new this.constructor({ dkLen: outputLen });
      if (this.S)
        to.S.set(this.S);
      to.buffer.set(buffer);
      to.destroyed = destroyed;
      to.finished = finished;
      to.length = length;
      to.pos = pos;
      to.outputLen = outputLen;
      return to;
    }
    clone() {
      return this._cloneInto();
    }
  };
  var _BLAKE2b = class extends _BLAKE2 {
    // Same IV words as SHA-512 / BLAKE2b, encoded as LE u32 low/high halves.
    S = B2B_IV.slice();
    constructor(opts = {}) {
      opts = checkOpts({}, opts, "opts", B2_KEYS);
      const olen = opts.dkLen === void 0 ? 64 : opts.dkLen;
      super(128, olen, Int32Array);
      checkBlake2Opts(olen, opts, 64, 16, 16);
      let { key, personalization, salt } = opts;
      let keyLength = 0;
      if (key !== void 0) {
        abytes(key, void 0, "key");
        keyLength = key.length;
      }
      const H = this.S;
      H[0] ^= this.outputLen | keyLength << 8 | 1 << 16 | 1 << 24;
      if (salt !== void 0) {
        const slt = u32(copyBytes(salt));
        for (let i = 0; i < 4; i++)
          H[8 + i] ^= swap8IfBE(slt[i]);
      }
      if (personalization !== void 0) {
        const pers = u32(copyBytes(personalization));
        for (let i = 0; i < 4; i++)
          H[12 + i] ^= swap8IfBE(pers[i]);
      }
      if (key !== void 0) {
        const tmp = new Uint8Array(this.blockLen);
        tmp.set(key);
        this.update(tmp);
        clean(tmp);
      }
    }
    get() {
      return this.S;
    }
    // BEGIN generated BLAKE2b compression
    // Generated by test/misc/unrolled-blake2.js from RFC 7693 SIGMA. Do not edit by hand.
    // Work vector in 32 scalar locals, one round body looped twelve times with pure int32
    // unsigned-compare carries and pre-doubled BSIGMA2 (avoids float64 carries and divisions).
    // prettier-ignore
    compress(msg, offset, isLast) {
      const length = this.length, H = this.S;
      let v0l = H[0], v0h = H[1];
      let v1l = H[2], v1h = H[3];
      let v2l = H[4], v2h = H[5];
      let v3l = H[6], v3h = H[7];
      let v4l = H[8], v4h = H[9];
      let v5l = H[10], v5h = H[11];
      let v6l = H[12], v6h = H[13];
      let v7l = H[14], v7h = H[15];
      let v8l = B2B_IV[0], v8h = B2B_IV[1];
      let v9l = B2B_IV[2], v9h = B2B_IV[3];
      let v10l = B2B_IV[4], v10h = B2B_IV[5];
      let v11l = B2B_IV[6], v11h = B2B_IV[7];
      let v12l = B2B_IV[8] ^ (length | 0), v12h = B2B_IV[9] ^ (length / 4294967296 | 0);
      let v13l = B2B_IV[10], v13h = B2B_IV[11];
      let v14l = isLast ? ~B2B_IV[12] : B2B_IV[12], v14h = isLast ? ~B2B_IV[13] : B2B_IV[13];
      let v15l = B2B_IV[14], v15h = B2B_IV[15];
      let xh = 0, xl = 0, m = 0;
      const S = BSIGMA2;
      for (let j = 0; j < 192; j += 16) {
        m = S[j];
        xl = v0l + v4l | 0;
        xh = +(xl >>> 0 < v0l >>> 0);
        v0l = xl + msg[offset + m] | 0;
        xh = xh + +(v0l >>> 0 < xl >>> 0) | 0;
        v0h = ((v0h + v4h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v12h ^ v0h;
        xl = v12l ^ v0l;
        v12h = xl;
        v12l = xh;
        xl = v8l + v12l | 0;
        v8h = (v8h + v12h | 0) + +(xl >>> 0 < v8l >>> 0) | 0;
        v8l = xl;
        xh = v4h ^ v8h;
        xl = v4l ^ v8l;
        v4h = xh >>> 24 | xl << 8;
        v4l = xh << 8 | xl >>> 24;
        m = S[j + 1];
        xl = v0l + v4l | 0;
        xh = +(xl >>> 0 < v0l >>> 0);
        v0l = xl + msg[offset + m] | 0;
        xh = xh + +(v0l >>> 0 < xl >>> 0) | 0;
        v0h = ((v0h + v4h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v12h ^ v0h;
        xl = v12l ^ v0l;
        v12h = xh >>> 16 | xl << 16;
        v12l = xh << 16 | xl >>> 16;
        xl = v8l + v12l | 0;
        v8h = (v8h + v12h | 0) + +(xl >>> 0 < v8l >>> 0) | 0;
        v8l = xl;
        xh = v4h ^ v8h;
        xl = v4l ^ v8l;
        v4h = xh << 1 | xl >>> 31;
        v4l = xh >>> 31 | xl << 1;
        m = S[j + 2];
        xl = v1l + v5l | 0;
        xh = +(xl >>> 0 < v1l >>> 0);
        v1l = xl + msg[offset + m] | 0;
        xh = xh + +(v1l >>> 0 < xl >>> 0) | 0;
        v1h = ((v1h + v5h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v13h ^ v1h;
        xl = v13l ^ v1l;
        v13h = xl;
        v13l = xh;
        xl = v9l + v13l | 0;
        v9h = (v9h + v13h | 0) + +(xl >>> 0 < v9l >>> 0) | 0;
        v9l = xl;
        xh = v5h ^ v9h;
        xl = v5l ^ v9l;
        v5h = xh >>> 24 | xl << 8;
        v5l = xh << 8 | xl >>> 24;
        m = S[j + 3];
        xl = v1l + v5l | 0;
        xh = +(xl >>> 0 < v1l >>> 0);
        v1l = xl + msg[offset + m] | 0;
        xh = xh + +(v1l >>> 0 < xl >>> 0) | 0;
        v1h = ((v1h + v5h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v13h ^ v1h;
        xl = v13l ^ v1l;
        v13h = xh >>> 16 | xl << 16;
        v13l = xh << 16 | xl >>> 16;
        xl = v9l + v13l | 0;
        v9h = (v9h + v13h | 0) + +(xl >>> 0 < v9l >>> 0) | 0;
        v9l = xl;
        xh = v5h ^ v9h;
        xl = v5l ^ v9l;
        v5h = xh << 1 | xl >>> 31;
        v5l = xh >>> 31 | xl << 1;
        m = S[j + 4];
        xl = v2l + v6l | 0;
        xh = +(xl >>> 0 < v2l >>> 0);
        v2l = xl + msg[offset + m] | 0;
        xh = xh + +(v2l >>> 0 < xl >>> 0) | 0;
        v2h = ((v2h + v6h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v14h ^ v2h;
        xl = v14l ^ v2l;
        v14h = xl;
        v14l = xh;
        xl = v10l + v14l | 0;
        v10h = (v10h + v14h | 0) + +(xl >>> 0 < v10l >>> 0) | 0;
        v10l = xl;
        xh = v6h ^ v10h;
        xl = v6l ^ v10l;
        v6h = xh >>> 24 | xl << 8;
        v6l = xh << 8 | xl >>> 24;
        m = S[j + 5];
        xl = v2l + v6l | 0;
        xh = +(xl >>> 0 < v2l >>> 0);
        v2l = xl + msg[offset + m] | 0;
        xh = xh + +(v2l >>> 0 < xl >>> 0) | 0;
        v2h = ((v2h + v6h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v14h ^ v2h;
        xl = v14l ^ v2l;
        v14h = xh >>> 16 | xl << 16;
        v14l = xh << 16 | xl >>> 16;
        xl = v10l + v14l | 0;
        v10h = (v10h + v14h | 0) + +(xl >>> 0 < v10l >>> 0) | 0;
        v10l = xl;
        xh = v6h ^ v10h;
        xl = v6l ^ v10l;
        v6h = xh << 1 | xl >>> 31;
        v6l = xh >>> 31 | xl << 1;
        m = S[j + 6];
        xl = v3l + v7l | 0;
        xh = +(xl >>> 0 < v3l >>> 0);
        v3l = xl + msg[offset + m] | 0;
        xh = xh + +(v3l >>> 0 < xl >>> 0) | 0;
        v3h = ((v3h + v7h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v15h ^ v3h;
        xl = v15l ^ v3l;
        v15h = xl;
        v15l = xh;
        xl = v11l + v15l | 0;
        v11h = (v11h + v15h | 0) + +(xl >>> 0 < v11l >>> 0) | 0;
        v11l = xl;
        xh = v7h ^ v11h;
        xl = v7l ^ v11l;
        v7h = xh >>> 24 | xl << 8;
        v7l = xh << 8 | xl >>> 24;
        m = S[j + 7];
        xl = v3l + v7l | 0;
        xh = +(xl >>> 0 < v3l >>> 0);
        v3l = xl + msg[offset + m] | 0;
        xh = xh + +(v3l >>> 0 < xl >>> 0) | 0;
        v3h = ((v3h + v7h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v15h ^ v3h;
        xl = v15l ^ v3l;
        v15h = xh >>> 16 | xl << 16;
        v15l = xh << 16 | xl >>> 16;
        xl = v11l + v15l | 0;
        v11h = (v11h + v15h | 0) + +(xl >>> 0 < v11l >>> 0) | 0;
        v11l = xl;
        xh = v7h ^ v11h;
        xl = v7l ^ v11l;
        v7h = xh << 1 | xl >>> 31;
        v7l = xh >>> 31 | xl << 1;
        m = S[j + 8];
        xl = v0l + v5l | 0;
        xh = +(xl >>> 0 < v0l >>> 0);
        v0l = xl + msg[offset + m] | 0;
        xh = xh + +(v0l >>> 0 < xl >>> 0) | 0;
        v0h = ((v0h + v5h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v15h ^ v0h;
        xl = v15l ^ v0l;
        v15h = xl;
        v15l = xh;
        xl = v10l + v15l | 0;
        v10h = (v10h + v15h | 0) + +(xl >>> 0 < v10l >>> 0) | 0;
        v10l = xl;
        xh = v5h ^ v10h;
        xl = v5l ^ v10l;
        v5h = xh >>> 24 | xl << 8;
        v5l = xh << 8 | xl >>> 24;
        m = S[j + 9];
        xl = v0l + v5l | 0;
        xh = +(xl >>> 0 < v0l >>> 0);
        v0l = xl + msg[offset + m] | 0;
        xh = xh + +(v0l >>> 0 < xl >>> 0) | 0;
        v0h = ((v0h + v5h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v15h ^ v0h;
        xl = v15l ^ v0l;
        v15h = xh >>> 16 | xl << 16;
        v15l = xh << 16 | xl >>> 16;
        xl = v10l + v15l | 0;
        v10h = (v10h + v15h | 0) + +(xl >>> 0 < v10l >>> 0) | 0;
        v10l = xl;
        xh = v5h ^ v10h;
        xl = v5l ^ v10l;
        v5h = xh << 1 | xl >>> 31;
        v5l = xh >>> 31 | xl << 1;
        m = S[j + 10];
        xl = v1l + v6l | 0;
        xh = +(xl >>> 0 < v1l >>> 0);
        v1l = xl + msg[offset + m] | 0;
        xh = xh + +(v1l >>> 0 < xl >>> 0) | 0;
        v1h = ((v1h + v6h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v12h ^ v1h;
        xl = v12l ^ v1l;
        v12h = xl;
        v12l = xh;
        xl = v11l + v12l | 0;
        v11h = (v11h + v12h | 0) + +(xl >>> 0 < v11l >>> 0) | 0;
        v11l = xl;
        xh = v6h ^ v11h;
        xl = v6l ^ v11l;
        v6h = xh >>> 24 | xl << 8;
        v6l = xh << 8 | xl >>> 24;
        m = S[j + 11];
        xl = v1l + v6l | 0;
        xh = +(xl >>> 0 < v1l >>> 0);
        v1l = xl + msg[offset + m] | 0;
        xh = xh + +(v1l >>> 0 < xl >>> 0) | 0;
        v1h = ((v1h + v6h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v12h ^ v1h;
        xl = v12l ^ v1l;
        v12h = xh >>> 16 | xl << 16;
        v12l = xh << 16 | xl >>> 16;
        xl = v11l + v12l | 0;
        v11h = (v11h + v12h | 0) + +(xl >>> 0 < v11l >>> 0) | 0;
        v11l = xl;
        xh = v6h ^ v11h;
        xl = v6l ^ v11l;
        v6h = xh << 1 | xl >>> 31;
        v6l = xh >>> 31 | xl << 1;
        m = S[j + 12];
        xl = v2l + v7l | 0;
        xh = +(xl >>> 0 < v2l >>> 0);
        v2l = xl + msg[offset + m] | 0;
        xh = xh + +(v2l >>> 0 < xl >>> 0) | 0;
        v2h = ((v2h + v7h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v13h ^ v2h;
        xl = v13l ^ v2l;
        v13h = xl;
        v13l = xh;
        xl = v8l + v13l | 0;
        v8h = (v8h + v13h | 0) + +(xl >>> 0 < v8l >>> 0) | 0;
        v8l = xl;
        xh = v7h ^ v8h;
        xl = v7l ^ v8l;
        v7h = xh >>> 24 | xl << 8;
        v7l = xh << 8 | xl >>> 24;
        m = S[j + 13];
        xl = v2l + v7l | 0;
        xh = +(xl >>> 0 < v2l >>> 0);
        v2l = xl + msg[offset + m] | 0;
        xh = xh + +(v2l >>> 0 < xl >>> 0) | 0;
        v2h = ((v2h + v7h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v13h ^ v2h;
        xl = v13l ^ v2l;
        v13h = xh >>> 16 | xl << 16;
        v13l = xh << 16 | xl >>> 16;
        xl = v8l + v13l | 0;
        v8h = (v8h + v13h | 0) + +(xl >>> 0 < v8l >>> 0) | 0;
        v8l = xl;
        xh = v7h ^ v8h;
        xl = v7l ^ v8l;
        v7h = xh << 1 | xl >>> 31;
        v7l = xh >>> 31 | xl << 1;
        m = S[j + 14];
        xl = v3l + v4l | 0;
        xh = +(xl >>> 0 < v3l >>> 0);
        v3l = xl + msg[offset + m] | 0;
        xh = xh + +(v3l >>> 0 < xl >>> 0) | 0;
        v3h = ((v3h + v4h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v14h ^ v3h;
        xl = v14l ^ v3l;
        v14h = xl;
        v14l = xh;
        xl = v9l + v14l | 0;
        v9h = (v9h + v14h | 0) + +(xl >>> 0 < v9l >>> 0) | 0;
        v9l = xl;
        xh = v4h ^ v9h;
        xl = v4l ^ v9l;
        v4h = xh >>> 24 | xl << 8;
        v4l = xh << 8 | xl >>> 24;
        m = S[j + 15];
        xl = v3l + v4l | 0;
        xh = +(xl >>> 0 < v3l >>> 0);
        v3l = xl + msg[offset + m] | 0;
        xh = xh + +(v3l >>> 0 < xl >>> 0) | 0;
        v3h = ((v3h + v4h | 0) + msg[offset + m + 1] | 0) + xh | 0;
        xh = v14h ^ v3h;
        xl = v14l ^ v3l;
        v14h = xh >>> 16 | xl << 16;
        v14l = xh << 16 | xl >>> 16;
        xl = v9l + v14l | 0;
        v9h = (v9h + v14h | 0) + +(xl >>> 0 < v9l >>> 0) | 0;
        v9l = xl;
        xh = v4h ^ v9h;
        xl = v4l ^ v9l;
        v4h = xh << 1 | xl >>> 31;
        v4l = xh >>> 31 | xl << 1;
      }
      H[0] ^= v0l ^ v8l;
      H[1] ^= v0h ^ v8h;
      H[2] ^= v1l ^ v9l;
      H[3] ^= v1h ^ v9h;
      H[4] ^= v2l ^ v10l;
      H[5] ^= v2h ^ v10h;
      H[6] ^= v3l ^ v11l;
      H[7] ^= v3h ^ v11h;
      H[8] ^= v4l ^ v12l;
      H[9] ^= v4h ^ v12h;
      H[10] ^= v5l ^ v13l;
      H[11] ^= v5h ^ v13h;
      H[12] ^= v6l ^ v14l;
      H[13] ^= v6h ^ v14h;
      H[14] ^= v7l ^ v15l;
      H[15] ^= v7h ^ v15h;
    }
    // END generated BLAKE2b compression
    destroy() {
      this.destroyed = true;
      clean(this.buffer32, this.S);
    }
  };
  var blake2b = /* @__PURE__ */ _createHasher((opts) => new _BLAKE2b(opts));
  var B2S_IV = /* @__PURE__ */ Int32Array.from(SHA256_IV);
  var _BLAKE2s = class extends _BLAKE2 {
    // Internal state, same as SHA-256
    S = B2S_IV.slice();
    constructor(opts = {}) {
      opts = checkOpts({}, opts, "opts", B2_KEYS);
      const olen = opts.dkLen === void 0 ? 32 : opts.dkLen;
      super(64, olen, Int32Array);
      checkBlake2Opts(olen, opts, 32, 8, 8);
      let { key, personalization, salt } = opts;
      let keyLength = 0;
      if (key !== void 0) {
        abytes(key, void 0, "key");
        keyLength = key.length;
      }
      const H = this.S;
      H[0] ^= this.outputLen | keyLength << 8 | 1 << 16 | 1 << 24;
      if (salt !== void 0) {
        const slt = u32(copyBytes(salt));
        H[4] ^= swap8IfBE(slt[0]);
        H[5] ^= swap8IfBE(slt[1]);
      }
      if (personalization !== void 0) {
        const pers = u32(copyBytes(personalization));
        H[6] ^= swap8IfBE(pers[0]);
        H[7] ^= swap8IfBE(pers[1]);
      }
      if (key !== void 0) {
        const tmp = new Uint8Array(this.blockLen);
        tmp.set(key);
        this.update(tmp);
        clean(tmp);
      }
    }
    get() {
      return this.S;
    }
    // BEGIN generated BLAKE2s compression
    // Generated by test/misc/unrolled-blake2.js from RFC 7693 SIGMA. Do not edit by hand.
    // Loop form with binary `| 0` additions and separate `^=` before shifts; smaller than ten
    // unrolled rounds while keeping both V8 and JSC in int32 arithmetic.
    // prettier-ignore
    compress(msg, offset, isLast) {
      const length = this.length, H = this.S;
      let v0 = H[0], v1 = H[1], v2 = H[2], v3 = H[3];
      let v4 = H[4], v5 = H[5], v6 = H[6], v7 = H[7];
      let v8 = B2S_IV[0], v9 = B2S_IV[1], v10 = B2S_IV[2], v11 = B2S_IV[3];
      let v12 = B2S_IV[4] ^ (length | 0), v13 = B2S_IV[5] ^ (length / 4294967296 | 0);
      let v14 = isLast ? ~B2S_IV[6] : B2S_IV[6], v15 = B2S_IV[7];
      const S = BSIGMA;
      for (let j = 0; j < 160; j += 16) {
        v0 = (v0 + (msg[offset + S[j]] | 0) | 0) + v4 | 0;
        v1 = (v1 + (msg[offset + S[j + 2]] | 0) | 0) + v5 | 0;
        v2 = (v2 + (msg[offset + S[j + 4]] | 0) | 0) + v6 | 0;
        v3 = (v3 + (msg[offset + S[j + 6]] | 0) | 0) + v7 | 0;
        v12 ^= v0;
        v12 = v12 >>> 16 | v12 << 16;
        v13 ^= v1;
        v13 = v13 >>> 16 | v13 << 16;
        v14 ^= v2;
        v14 = v14 >>> 16 | v14 << 16;
        v15 ^= v3;
        v15 = v15 >>> 16 | v15 << 16;
        v8 = v8 + v12 | 0;
        v9 = v9 + v13 | 0;
        v10 = v10 + v14 | 0;
        v11 = v11 + v15 | 0;
        v4 ^= v8;
        v4 = v4 >>> 12 | v4 << 20;
        v5 ^= v9;
        v5 = v5 >>> 12 | v5 << 20;
        v6 ^= v10;
        v6 = v6 >>> 12 | v6 << 20;
        v7 ^= v11;
        v7 = v7 >>> 12 | v7 << 20;
        v0 = (v0 + (msg[offset + S[j + 1]] | 0) | 0) + v4 | 0;
        v1 = (v1 + (msg[offset + S[j + 3]] | 0) | 0) + v5 | 0;
        v2 = (v2 + (msg[offset + S[j + 5]] | 0) | 0) + v6 | 0;
        v3 = (v3 + (msg[offset + S[j + 7]] | 0) | 0) + v7 | 0;
        v12 ^= v0;
        v12 = v12 >>> 8 | v12 << 24;
        v13 ^= v1;
        v13 = v13 >>> 8 | v13 << 24;
        v14 ^= v2;
        v14 = v14 >>> 8 | v14 << 24;
        v15 ^= v3;
        v15 = v15 >>> 8 | v15 << 24;
        v8 = v8 + v12 | 0;
        v9 = v9 + v13 | 0;
        v10 = v10 + v14 | 0;
        v11 = v11 + v15 | 0;
        v4 ^= v8;
        v4 = v4 >>> 7 | v4 << 25;
        v5 ^= v9;
        v5 = v5 >>> 7 | v5 << 25;
        v6 ^= v10;
        v6 = v6 >>> 7 | v6 << 25;
        v7 ^= v11;
        v7 = v7 >>> 7 | v7 << 25;
        v0 = (v0 + (msg[offset + S[j + 8]] | 0) | 0) + v5 | 0;
        v1 = (v1 + (msg[offset + S[j + 10]] | 0) | 0) + v6 | 0;
        v2 = (v2 + (msg[offset + S[j + 12]] | 0) | 0) + v7 | 0;
        v3 = (v3 + (msg[offset + S[j + 14]] | 0) | 0) + v4 | 0;
        v15 ^= v0;
        v15 = v15 >>> 16 | v15 << 16;
        v12 ^= v1;
        v12 = v12 >>> 16 | v12 << 16;
        v13 ^= v2;
        v13 = v13 >>> 16 | v13 << 16;
        v14 ^= v3;
        v14 = v14 >>> 16 | v14 << 16;
        v10 = v10 + v15 | 0;
        v11 = v11 + v12 | 0;
        v8 = v8 + v13 | 0;
        v9 = v9 + v14 | 0;
        v5 ^= v10;
        v5 = v5 >>> 12 | v5 << 20;
        v6 ^= v11;
        v6 = v6 >>> 12 | v6 << 20;
        v7 ^= v8;
        v7 = v7 >>> 12 | v7 << 20;
        v4 ^= v9;
        v4 = v4 >>> 12 | v4 << 20;
        v0 = (v0 + (msg[offset + S[j + 9]] | 0) | 0) + v5 | 0;
        v1 = (v1 + (msg[offset + S[j + 11]] | 0) | 0) + v6 | 0;
        v2 = (v2 + (msg[offset + S[j + 13]] | 0) | 0) + v7 | 0;
        v3 = (v3 + (msg[offset + S[j + 15]] | 0) | 0) + v4 | 0;
        v15 ^= v0;
        v15 = v15 >>> 8 | v15 << 24;
        v12 ^= v1;
        v12 = v12 >>> 8 | v12 << 24;
        v13 ^= v2;
        v13 = v13 >>> 8 | v13 << 24;
        v14 ^= v3;
        v14 = v14 >>> 8 | v14 << 24;
        v10 = v10 + v15 | 0;
        v11 = v11 + v12 | 0;
        v8 = v8 + v13 | 0;
        v9 = v9 + v14 | 0;
        v5 ^= v10;
        v5 = v5 >>> 7 | v5 << 25;
        v6 ^= v11;
        v6 = v6 >>> 7 | v6 << 25;
        v7 ^= v8;
        v7 = v7 >>> 7 | v7 << 25;
        v4 ^= v9;
        v4 = v4 >>> 7 | v4 << 25;
      }
      H[0] ^= v0 ^ v8;
      H[1] ^= v1 ^ v9;
      H[2] ^= v2 ^ v10;
      H[3] ^= v3 ^ v11;
      H[4] ^= v4 ^ v12;
      H[5] ^= v5 ^ v13;
      H[6] ^= v6 ^ v14;
      H[7] ^= v7 ^ v15;
    }
    // END generated BLAKE2s compression
    destroy() {
      this.destroyed = true;
      clean(this.buffer32, this.S);
    }
  };
  function blake2sWrap(stateful) {
    const sharedState = { length: 0, S: new Int32Array(8) };
    const sharedMsg = new Int32Array(new ArrayBuffer(64));
    let busy = false;
    const compress = Function.prototype.call.bind(_BLAKE2s.prototype.compress);
    function core(input, len, msg, state) {
      let pos = 0;
      for (; pos + 4 <= len; pos += 4)
        msg[pos >>> 2] = input[pos] | input[pos + 1] << 8 | input[pos + 2] << 16 | input[pos + 3] << 24;
      let word = 0;
      for (let shift = 0; pos < len; pos++, shift += 8)
        word |= input[pos] << shift;
      if (pos & 3)
        msg[pos >>> 2] = word;
      const S = state.S;
      state.length = len;
      S.set(B2S_IV);
      S[0] ^= 16842784;
      compress(state, msg, 0, true);
      const out = new Uint8Array(32);
      for (let i = 0; i < 8; i++) {
        const v = S[i];
        const off = i << 2;
        out[off] = v;
        out[off + 1] = v >>> 8;
        out[off + 2] = v >>> 16;
        out[off + 3] = v >>> 24;
      }
      return out;
    }
    const hashOneShot = (input, len) => {
      const shared = !busy;
      const state = shared ? sharedState : { length: 0, S: new Int32Array(8) };
      const words = shared ? sharedMsg : new Int32Array(16);
      if (shared)
        busy = true;
      try {
        return core(input, len, words, state);
      } finally {
        for (let i = 0; i < 16; i++)
          words[i] = 0;
        for (let i = 0; i < 8; i++)
          state.S[i] = 0;
        state.length = 0;
        if (shared)
          busy = false;
      }
    };
    return _wrapShortHash(stateful, 64, hashOneShot, true);
  }
  var blake2s = /* @__PURE__ */ blake2sWrap(
    /* @__PURE__ */ _createHasher((opts) => new _BLAKE2s(opts))
  );
  return __toCommonJS(entry_exports);
})();
