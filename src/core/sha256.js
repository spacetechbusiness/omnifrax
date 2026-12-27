// SHA-256, HMAC-SHA-256 and PBKDF2-HMAC-SHA-256 in plain JavaScript (FIPS 180-4, RFC 2104, RFC 8018).
// Browsers give crypto.subtle only to secure pages (https, or localhost). A phone or a pair of glasses that opens
// http://192.168.1.5:4000 gets none, so Omnifrax uses these there. They give the same bytes as crypto.subtle:
// tests/sha256.test.js compares them with Node's own crypto on thousands of inputs.
const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const IV = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
const W = new Int32Array(64);

/** One round of the compression, on the 16 words already in W[0..15]. */
function compress(H) {
  for (let i = 16; i < 64; i++) {
    const x = W[i - 15], y = W[i - 2];
    W[i] = (W[i - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[i - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) | 0;
  }
  let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
  for (let i = 0; i < 64; i++) {
    const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
    const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
  H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
}
function block(H, bytes, at) {
  for (let i = 0; i < 16; i++, at += 4) W[i] = (bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3];
  compress(H);
}
/** Hashes `bytes` on from state H, where `done` bytes (a multiple of 64) were hashed into H already. */
function finish(H, done, bytes) {
  const n = bytes.length; let at = 0;
  for (; at + 64 <= n; at += 64) block(H, bytes, at);
  const rest = n - at, tail = new Uint8Array(rest < 56 ? 64 : 128), L = tail.length, total = done + n;
  tail.set(bytes.subarray(at)); tail[rest] = 0x80;
  const hi = Math.floor(total / 0x20000000), lo = (total << 3) >>> 0; // the length in bits, as two 32-bit halves
  tail[L - 8] = hi >>> 24; tail[L - 7] = (hi >>> 16) & 255; tail[L - 6] = (hi >>> 8) & 255; tail[L - 5] = hi & 255;
  tail[L - 4] = lo >>> 24; tail[L - 3] = (lo >>> 16) & 255; tail[L - 2] = (lo >>> 8) & 255; tail[L - 1] = lo & 255;
  block(H, tail, 0); if (L === 128) block(H, tail, 64);
  return H;
}
const out = (H, into = new Uint8Array(32), at = 0) => { for (let i = 0; i < 8; i++) { const v = H[i]; into[at++] = v >>> 24; into[at++] = (v >>> 16) & 255; into[at++] = (v >>> 8) & 255; into[at++] = v & 255; } return into; };
const encoder = new TextEncoder();
/** Text is read as UTF-8, like TextEncoder does. Bytes can be a Uint8Array, another typed array or an ArrayBuffer. */
export const bytesOf = (v) => typeof v === 'string' ? encoder.encode(v) : v instanceof Uint8Array ? v : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint8Array(v);
const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
export const toHex = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i++) s += HEX[bytes[i]]; return s; };

/** SHA-256 of text or bytes, as 32 bytes. */
export const sha256 = (data) => out(finish(IV.slice(), 0, bytesOf(data)));
/** SHA-256 as 64 hexadecimal letters. */
export const sha256Hex = (data) => toHex(sha256(data));

/** The two states HMAC starts from, after the key block. Worked out once per key. */
function keyed(key) {
  let k = bytesOf(key); if (k.length > 64) k = sha256(k);
  const pad = new Uint8Array(64), inner = IV.slice(), outer = IV.slice();
  for (let i = 0; i < 64; i++) pad[i] = (k[i] || 0) ^ 0x36; block(inner, pad, 0);
  for (let i = 0; i < 64; i++) pad[i] = (k[i] || 0) ^ 0x5c; block(outer, pad, 0);
  return { inner, outer };
}
const hmacWith = ({ inner, outer }, data) => out(finish(outer.slice(), 64, out(finish(inner.slice(), 64, bytesOf(data)))));
/** HMAC-SHA-256, as 32 bytes. */
export const hmacSha256 = (key, data) => hmacWith(keyed(key), data);

/** PBKDF2 with HMAC-SHA-256, as `length` bytes. Each round is two compressions, with no new arrays. */
export function pbkdf2Sha256(password, salt, iterations, length = 32) {
  if (!Number.isSafeInteger(iterations) || iterations < 1) throw new Error('PBKDF2 needs at least one round');
  const key = keyed(password), s = bytesOf(salt), result = new Uint8Array(length), first = new Uint8Array(s.length + 4), U = new Int32Array(8), T = new Int32Array(8), H = new Int32Array(8);
  first.set(s);
  for (let n = 1, at = 0; at < length; n++, at += 32) {
    first[s.length] = n >>> 24; first[s.length + 1] = (n >>> 16) & 255; first[s.length + 2] = (n >>> 8) & 255; first[s.length + 3] = n & 255;
    const u1 = hmacWith(key, first);
    for (let i = 0; i < 8; i++) U[i] = T[i] = (u1[4 * i] << 24) | (u1[4 * i + 1] << 16) | (u1[4 * i + 2] << 8) | u1[4 * i + 3];
    for (let r = 1; r < iterations; r++) {
      // inner hash of the 32 bytes of U after the 64-byte key block: one block, 96 bytes long in all
      H.set(key.inner); W.set(U); W[8] = 0x80000000; W.fill(0, 9, 15); W[15] = 768; compress(H);
      U.set(key.outer); W.set(H); W[8] = 0x80000000; W.fill(0, 9, 15); W[15] = 768; compress(U);
      for (let i = 0; i < 8; i++) T[i] ^= U[i];
    }
    const piece = out(T); result.set(piece.subarray(0, Math.min(32, length - at)), at);
  }
  return result;
}

// ---- the browser's own, where the page may use it ----
const subtle = () => globalThis.crypto?.subtle;
/** SHA-256 as hexadecimal: crypto.subtle where the page has it, this file's version where it doesn't. */
export async function digestHex(data) {
  const s = subtle(), bytes = bytesOf(data);
  if (s) { try { return toHex(new Uint8Array(await s.digest('SHA-256', bytes))); } catch { /* a browser that has the name but refuses */ } }
  return toHex(sha256(bytes));
}
/** PBKDF2-HMAC-SHA-256 as hexadecimal, the same way: the browser's own when it can, or this file's. */
export async function pbkdf2Hex(password, salt, iterations, length = 32) {
  const s = subtle();
  if (s) {
    try {
      const key = await s.importKey('raw', bytesOf(password), 'PBKDF2', false, ['deriveBits']);
      return toHex(new Uint8Array(await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytesOf(salt), iterations }, key, length * 8)));
    } catch { /* fall through */ }
  }
  return toHex(pbkdf2Sha256(password, salt, iterations, length));
}
