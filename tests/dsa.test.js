// The hybrid data structures: the fast scan finds exactly the library's rules, every answer matches a
// plain count, and adding values one at a time gives the same answers as building the column again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MultiOmni, OmniArray } from 'multiomniandrometocs';
import { OmniColumn, findRules } from '../src/core/dsa.js';

const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const FAMILIES = { families: ['AP', 'GP'] };
const pick = (r, list) => list[Math.floor(r() * list.length)];

/** Columns of every kind: runs that climb, fall, double or stay, odd values, zeros, signs, very large numbers. */
function column(r) {
  const n = Math.floor(r() * 140), out = [];
  const big = r() < 0.1 ? 2 ** 50 : r() < 0.2 ? 1e9 : 1000;
  while (out.length < n) {
    const len = 1 + Math.floor(r() * 30), kind = pick(r, ['ap', 'ap', 'gp', 'flat', 'noise', 'zero']);
    let a = Math.floor((r() * 2 - 1) * big), h = Math.floor((r() * 2 - 1) * 20);
    if (kind === 'gp') { a = pick(r, [1, 2, 3, -3, 5, 8, -1]); h = pick(r, [2, 3, -2, 1, -1]); }
    for (let k = 0; k < len && out.length < n; k++) {
      let x = kind === 'ap' ? a + h * k : kind === 'gp' ? a * h ** Math.min(k, 30) : kind === 'flat' ? a : kind === 'zero' ? 0 : Math.floor((r() * 2 - 1) * big);
      if (r() < 0.04) x += 1 + Math.floor(r() * 9); // an odd value
      if (!Number.isSafeInteger(x) || Math.abs(x) > 2 ** 52) x = 7;
      out.push(x);
    }
  }
  return out;
}
const oracle = (v) => {
  const whole = v.length >= 8 && v.every((x) => Number.isSafeInteger(x));
  const m = whole ? MultiOmni.fromValues(v, FAMILIES) : null;
  return { rules: !!m && m.numSegments * 4 + m.numExceptions * 2 < v.length, m };
};
const exactTotal = (v, i, j) => { let t = 0n; for (let k = i; k < j; k++) t += BigInt(v[k]); return t >= -9007199254740991n && t <= 9007199254740991n ? Number(t) : t; };

test('the fast scan finds exactly the rules the library finds, on 4000 columns', () => {
  const r = rng(42);
  for (let c = 0; c < 4000; c++) {
    const v = column(r), found = findRules(v);
    const fast = JSON.stringify(new OmniArray(found.segments, found.exceptions).toDict()), slow = JSON.stringify(MultiOmni.fromValues(v, FAMILIES).toDict());
    assert.equal(fast, slow, `column ${c}: ${JSON.stringify(v)}`);
  }
});
test('a column is kept as rules exactly when the library would keep it as rules', () => {
  const r = rng(7);
  for (let c = 0; c < 1500; c++) { const v = column(r); assert.equal(new OmniColumn(v).kind, oracle(v).rules ? 'rules' : 'plain', JSON.stringify(v)); }
});
test('every answer matches a plain count, kept as rules or plain', () => {
  const r = rng(99);
  for (let c = 0; c < 1200; c++) {
    const v = column(r), col = new OmniColumn(v), sorted = v.slice().sort((a, b) => a - b), n = v.length;
    for (let q = 0; q < 6 && n; q++) {
      const i = Math.floor(r() * n), j = Math.floor(r() * (n + 1)), k = 1 + Math.floor(r() * n), x = v[Math.floor(r() * n)] + pick(r, [-1, 0, 1]);
      assert.equal(col.value(i), v[i]);
      assert.equal(col.total(Math.min(i, j), Math.max(i, j)), exactTotal(v, Math.min(i, j), Math.max(i, j)));
      assert.equal(col.kthSmallest(k), sorted[k - 1], `k-th smallest, k=${k}, ${col.kind}`);
      assert.equal(col.countUpTo(x), v.filter((y) => y <= x).length, `count up to ${x}, ${col.kind}`);
    }
    assert.equal(col.total(), exactTotal(v, 0, n));
    assert.deepEqual(col.list(), v);
  }
});
test('k-th smallest counts from 1, kept as rules too', () => {
  const v = Array.from({ length: 10 }, (_, i) => 5 + 3 * i), rules = new OmniColumn(v);
  assert.equal(rules.kind, 'rules');
  assert.deepEqual([1, 2, 10].map((k) => rules.kthSmallest(k)), [5, 8, 32]);
  assert.throws(() => rules.kthSmallest(11), /no such place/); assert.throws(() => rules.kthSmallest(0), /no such place/);
});
test('adding values one at a time gives the same answers as a new column', () => {
  const r = rng(5);
  for (let c = 0; c < 300; c++) {
    const v = column(r); if (r() < 0.2 && v.length) v.splice(Math.floor(r() * v.length), 0, 2.5); // a decimal makes it plain
    if (r() < 0.1) v.push(9007199254740000, 9007199254740000); // totals beyond safe numbers become BigInt
    const start = Math.floor(r() * v.length), col = new OmniColumn(v.slice(0, start));
    for (let k = start; k < v.length; k++) {
      col.append(v[k]);
      if (r() < 0.3 || k === v.length - 1) {
        const fresh = new OmniColumn(v.slice(0, k + 1)), n = k + 1, i = Math.floor(r() * n), j = Math.floor(r() * (n + 1));
        assert.equal(col.length, n); assert.equal(col.total(), fresh.total()); assert.equal(col.total(Math.min(i, j), Math.max(i, j)), fresh.total(Math.min(i, j), Math.max(i, j)));
        assert.equal(col.value(i), fresh.value(i)); const q = 1 + Math.floor(r() * n); assert.equal(col.kthSmallest(q), fresh.kthSmallest(q)); assert.equal(col.countUpTo(v[i]), fresh.countUpTo(v[i]));
      }
    }
  }
});
test('a column that follows rules stays small while values that continue the rule come in', () => {
  const col = new OmniColumn(Array.from({ length: 1000 }, (_, i) => 100 + 2 * i));
  for (let i = 1000; i < 100000; i++) col.append(100 + 2 * i);
  assert.equal(col.kind, 'rules'); assert.deepEqual(col.footprint(), { kind: 'rules', segments: 1, exceptions: 0, numbers: 4 });
  assert.equal(col.total(), 100 * 100000 + 2 * (99999 * 100000) / 2);
  const noise = new OmniColumn([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); const r = rng(1); for (let i = 0; i < 200; i++) noise.append(Math.floor(r() * 1e6));
  assert.equal(noise.kind, 'plain', 'random values turn a rules column plain once the rules are no longer shorter');
});
test('decimals are added from left to right, so totals match a plain loop to the last digit', () => {
  const v = [0.1, 0.2, 0.3, 1e16, -1e16, 0.7], col = new OmniColumn(v); let t = 0; for (const x of v) t += x;
  assert.equal(col.total(), t); col.append(0.05); assert.equal(col.total(), t + 0.05);
});

/** Columns made only of evenly spaced runs: climbing, falling and flat, with odd values, near 2^52 too. */
function runs(r) {
  const n = 8 + Math.floor(r() * 300), out = [], big = pick(r, [50, 1e6, 2 ** 52 - 5000]);
  while (out.length < n) {
    const len = 1 + Math.floor(r() * 60), h = pick(r, [0, 1, -1, 2, -3, 7, 25, -40, Math.floor((r() * 2 - 1) * 1000)]);
    let a = Math.floor((r() * 2 - 1) * big); if (Math.abs(a + h * len) > 2 ** 52) a = 0;
    for (let k = 0; k < len && out.length < n; k++) out.push(r() < 0.05 ? a + h * k + pick(r, [-9, 3, 1000, -(2 ** 40)]) : a + h * k);
  }
  return out.map((x) => (Math.abs(x) > 2 ** 52 ? 11 : x));
}
const asked = (v, r) => { const xs = [Infinity, -Infinity, NaN, 0.5, -0.5, 2 ** 53, -(2 ** 53)]; for (let q = 0; q < 12; q++) { const y = v[Math.floor(r() * v.length)]; xs.push(y, y - 1, y + 1, y - 0.5, y + 0.25); } return xs; };
test('order questions on evenly spaced runs are answered from the runs and match a sorted list', () => {
  const r = rng(2026); let fromRuns = 0;
  for (let c = 0; c < 600; c++) {
    const v = runs(r), col = new OmniColumn(v), sorted = v.slice().sort((a, b) => a - b), n = v.length;
    if (col.kind === 'rules' && col._runs()) fromRuns++;
    const ks = n <= 120 ? Array.from({ length: n }, (_, i) => i + 1) : Array.from({ length: 40 }, () => 1 + Math.floor(r() * n)).concat([1, n]);
    for (const k of ks) assert.equal(col.kthSmallest(k), sorted[k - 1], `k=${k} of ${JSON.stringify(v)}`);
    for (const x of asked(v, r)) assert.equal(col.countUpTo(x), v.filter((y) => y <= x).length, `x=${x} of ${JSON.stringify(v)}`);
    if (col.m && col._runs()) { // the same answers as the library's general routine
      for (let q = 0; q < 5; q++) { const k = 1 + Math.floor(r() * n), x = v[Math.floor(r() * n)]; assert.equal(col.kthSmallest(k), Number(col.m.kthSmallest(k - 1))); assert.equal(col.countUpTo(x), Number(col.m.countLe(x))); }
    }
  }
  assert.ok(fromRuns > 550, `nearly all of these columns are answered from the runs (${fromRuns} of 600)`);
});
test('adding values keeps the runs in step: continuing a run, starting new runs, going plain', () => {
  const r = rng(77);
  for (let c = 0; c < 400; c++) {
    const v = runs(r), cut = 8 + Math.floor(r() * (v.length - 8)), col = new OmniColumn(v.slice(0, cut));
    col.kthSmallest(1); // builds the runs before the values come in
    const more = v.slice(cut); if (r() < 0.3) for (let i = 0; i < 40; i++) more.push(Math.floor(r() * 1e6)); // noise: rules stop paying
    const seen = v.slice(0, cut);
    for (const x of more) {
      col.append(x); seen.push(x);
      if (r() < 0.15) {
        const sorted = seen.slice().sort((a, b) => a - b), k = 1 + Math.floor(r() * seen.length), y = seen[Math.floor(r() * seen.length)];
        assert.equal(col.kthSmallest(k), sorted[k - 1]); assert.equal(col.countUpTo(y), seen.filter((z) => z <= y).length);
        assert.equal(col.countUpTo(y + 0.5), seen.filter((z) => z <= y + 0.5).length);
      }
    }
    const fresh = new OmniColumn(seen), sorted = seen.slice().sort((a, b) => a - b);
    assert.equal(col.kthSmallest(seen.length), sorted[seen.length - 1]); assert.equal(col.countUpTo(sorted[0]), fresh.countUpTo(sorted[0]));
  }
});
test('a column of one run answers k-th smallest by arithmetic, climbing or falling', () => {
  const up = new OmniColumn(Array.from({ length: 1e5 }, (_, i) => 250 + 5 * i)), down = new OmniColumn(Array.from({ length: 1e5 }, (_, i) => 9e6 - 7 * i));
  assert.equal(up.kthSmallest(1), 250); assert.equal(up.kthSmallest(1e5), 250 + 5 * 99999); assert.equal(up.countUpTo(260), 3); assert.equal(up.countUpTo(259.9), 2);
  assert.equal(down.kthSmallest(1), 9e6 - 7 * 99999); assert.equal(down.kthSmallest(1e5), 9e6); assert.equal(down.countUpTo(9e6 - 7), 99999);
  assert.ok(up._runs() && down._runs(), 'both are answered from the run');
});
test('the total of a column kept as rules is kept, and stays exact as values come in, past 2^53 too', () => {
  const start = 2 ** 52 - 5000, v = Array.from({ length: 3000 }, (_, i) => start + i), col = new OmniColumn(v);
  assert.equal(col.kind, 'rules');
  const exact = (xs) => xs.reduce((t, x) => t + BigInt(x), 0n);
  assert.equal(col.total(), exact(v)); // a BigInt: no ordinary number holds it exactly
  for (let i = 3000; i < 4000; i++) { v.push(start + i); col.append(start + i); if (i % 97 === 0) assert.equal(col.total(), exact(v)); }
  v.push(7); col.append(7); v.push(-3); col.append(-3); // a new run starts
  assert.equal(col.total(), exact(v)); assert.equal(col.total(), new OmniColumn(v).total());
  assert.equal(col.total(10, 20), exact(v.slice(10, 20)) <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(exact(v.slice(10, 20))) : exact(v.slice(10, 20)));
  const gp = new OmniColumn(Array.from({ length: 40 }, (_, i) => 3 * 2 ** (i % 20))); gp.total(); gp.append(3); gp.append(6);
  assert.equal(gp.total(), [...Array.from({ length: 40 }, (_, i) => 3 * 2 ** (i % 20)), 3, 6].reduce((t, x) => t + x, 0));
});
test('a column asked very often gets a sorted copy, and the runs answer again after a new value', () => {
  const v = Array.from({ length: 20000 }, (_, i) => i % 500), col = new OmniColumn(v), sorted = v.slice().sort((a, b) => a - b);
  assert.equal(col.kind, 'rules'); assert.ok(col._runs(), 'forty runs, each a climb, answered by arithmetic');
  for (let q = 0; q < 400; q++) { const k = 1 + ((q * 7919) % v.length); assert.equal(col.kthSmallest(k), sorted[k - 1]); assert.equal(col.countUpTo(q % 600 - 50), v.filter((y) => y <= q % 600 - 50).length); }
  assert.ok(col._sorted, 'after many questions it keeps a sorted copy');
  col.append(500); v.push(500); sorted.push(500);
  assert.equal(col._sorted, null); assert.equal(col.kthSmallest(v.length), 500); assert.equal(col.countUpTo(499), v.length - 1);
  assert.equal(col._sorted, null, 'the next questions come from the runs again, without sorting');
});
