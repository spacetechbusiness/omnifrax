// The plain-JavaScript SHA-256, HMAC and PBKDF2 give the same bytes as Node's own crypto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, pbkdf2Sync, randomBytes } from 'node:crypto';
import { sha256Hex, hmacSha256, pbkdf2Sha256, toHex, digestHex, pbkdf2Hex } from '../src/core/sha256.js';

const node = (b) => createHash('sha256').update(b).digest('hex');

test('sha256: the standard examples', () => {
  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'), '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  assert.equal(sha256Hex('a'.repeat(1000000)), 'cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
});
test('sha256: every length from 0 to 300 bytes, and random ones up to 20 kB, match Node', () => {
  for (let n = 0; n <= 300; n++) { const b = randomBytes(n); assert.equal(sha256Hex(b), node(b), `${n} bytes`); }
  for (let i = 0; i < 300; i++) { const b = randomBytes(Math.floor(Math.random() * 20000)); assert.equal(sha256Hex(b), node(b)); }
});
test('sha256: text is read as UTF-8', () => {
  for (const s of ['நன்றி', 'naïve café', '🙂 emoji', 'a\u0000b', '\uD83D\uDE00'.repeat(40)]) assert.equal(sha256Hex(s), node(Buffer.from(s, 'utf8')));
});
test('hmac: short, 64-byte and long keys match Node', () => {
  for (const n of [0, 1, 20, 63, 64, 65, 100, 200]) {
    const key = randomBytes(n), msg = randomBytes(Math.floor(Math.random() * 500));
    assert.equal(toHex(hmacSha256(key, msg)), createHmac('sha256', key).update(msg).digest('hex'), `${n}-byte key`);
  }
});
test('pbkdf2: lengths and rounds match Node', () => {
  for (const [rounds, length] of [[1, 32], [2, 32], [1000, 32], [10, 16], [10, 64], [7, 100]]) {
    const p = randomBytes(1 + Math.floor(Math.random() * 90)), s = randomBytes(16);
    assert.equal(toHex(pbkdf2Sha256(p, s, rounds, length)), pbkdf2Sync(p, s, rounds, length, 'sha256').toString('hex'), `${rounds} rounds, ${length} bytes`);
  }
  assert.throws(() => pbkdf2Sha256('a', 'b', 0), /round/);
});
test('pbkdf2: the 210 000 rounds a sign-in code gets, the same with and without the browser\'s crypto', async () => {
  const want = pbkdf2Sync('ABCD-EFGH-JKMN-PQRS', 'a salt', 210000, 32, 'sha256').toString('hex');
  assert.equal(toHex(pbkdf2Sha256('ABCD-EFGH-JKMN-PQRS', 'a salt', 210000)), want);
  assert.equal(await pbkdf2Hex('ABCD-EFGH-JKMN-PQRS', 'a salt', 210000), want);
  Object.defineProperty(globalThis.crypto, 'subtle', { value: undefined, configurable: true }); // as on an http:// page
  try { assert.equal(await pbkdf2Hex('ABCD-EFGH-JKMN-PQRS', 'a salt', 1000), pbkdf2Sync('ABCD-EFGH-JKMN-PQRS', 'a salt', 1000, 32, 'sha256').toString('hex')); assert.equal(await digestHex('abc'), node('abc')); }
  finally { delete globalThis.crypto.subtle; }
  assert.ok(globalThis.crypto.subtle, 'crypto.subtle is back');
});
