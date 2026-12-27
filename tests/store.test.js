// The store keeps indexes and number columns up to date as records change. These tests run long random
// sequences of changes and compare every answer with a plain list worked out the slow, obvious way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryAdapter, fileAdapter, DataError } from '../src/omnifrax_nosql.js';

const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
const layout = {
  fields: { name: { type: 'text', required: true }, slot: { type: 'choice', options: SLOTS }, amount: { type: 'money' }, n: { type: 'whole' }, score: { type: 'number' }, paid: { type: 'yes_no' } },
  one_per: [['slot'], ['name', 'n']],
};
const NUMBERS = ['amount', 'n', 'score'];

/** The slow, obvious version of every answer, kept beside the store. */
function model() {
  const rows = [];
  const clash = (r, self) => layout.one_per.some((keys) => keys.every((k) => r[k] !== undefined && r[k] !== null) && rows.some((x) => x !== self && keys.every((k) => x[k] === r[k])));
  const compare = (a, b) => typeof a === typeof b && a !== null && b !== null ? (a < b ? -1 : a > b ? 1 : 0) : NaN;
  return {
    rows, clash,
    total: (k) => { let t = 0; for (const r of rows) if (typeof r[k] === 'number') t += k === 'amount' ? Math.round(r[k] * 100) : r[k]; return k === 'amount' ? t / 100 : t; },
    sorted: (k, down) => rows.slice().sort((a, b) => (compare(a[k], b[k]) || 0) * (down ? -1 : 1)),
  };
}
const pickRecord = (r) => {
  const rec = { name: ['Asha', 'Ravi', 'Mei', 'Tom', 'Ana'][Math.floor(r() * 5)] };
  if (r() < 0.8) rec.slot = SLOTS[Math.floor(r() * SLOTS.length)];
  if (r() < 0.9) rec.amount = Math.round(r() * 100000) / 100;
  if (r() < 0.9) rec.n = r() < 0.7 ? Math.floor(r() * 50) : Math.floor(r() * 1e6) - 5e5;
  if (r() < 0.6) rec.score = r() < 0.5 ? Math.floor(r() * 10) : Math.round(r() * 1000) / 7;
  if (r() < 0.5) rec.paid = r() < 0.5;
  return rec;
};

test('store: after thousands of random changes, every answer matches a plain list', async () => {
  for (const seed of [1, 2, 3]) {
    const r = rng(seed), m = model(); let t = Date.UTC(2026, 0, 1);
    const s = await createStore({ data: { x: layout }, now: () => new Date(t += Math.floor(r() * 3)) }), c = s.collection('x');
    for (let step = 0; step < 1500; step++) {
      const op = r();
      if (op < 0.55 || !m.rows.length) {
        const rec = pickRecord(r), want = !m.clash(rec);
        try { const got = await c.insert(rec); assert.ok(want, 'a clash should have been refused'); m.rows.push(got); } catch (e) { assert.ok(e instanceof DataError); assert.ok(!want, `refused: ${e.message}`); }
      } else if (op < 0.8) {
        const old = m.rows[Math.floor(r() * m.rows.length)], change = {};
        for (const k of ['slot', 'amount', 'n', 'score']) if (r() < 0.4) change[k] = r() < 0.2 ? null : pickRecord(r)[k] ?? null;
        const next = { ...old, ...change }; for (const k of Object.keys(change)) if (change[k] === null) delete next[k];
        const want = !m.clash(next, old);
        try { const got = await c.update(old.id, change); assert.ok(want); m.rows[m.rows.indexOf(old)] = got; } catch (e) { assert.ok(e instanceof DataError); assert.ok(!want, `refused: ${e.message}`); }
      } else {
        const i = Math.floor(r() * m.rows.length); assert.equal(await c.remove(m.rows[i].id), true); m.rows.splice(i, 1);
      }
      if (step % 50 === 0 || step > 1450) {
        assert.equal(c.count(), m.rows.length);
        for (const k of NUMBERS) assert.equal(c.total(k), m.total(k), `${k} total at step ${step}`);
        const col = c.column('n'), ns = m.rows.map((x) => x.n).filter((v) => typeof v === 'number'), sorted = ns.slice().sort((a, b) => a - b);
        assert.equal(col.length, ns.length);
        if (ns.length) { assert.equal(Number(col.kthSmallest(1)), sorted[0]); assert.equal(Number(col.kthSmallest(ns.length)), sorted.at(-1)); assert.equal(col.countUpTo(10), sorted.filter((v) => v <= 10).length); }
        for (const [k, down] of [['created', false], ['created', true], ['n', false], ['amount', true], ['name', false]]) assert.deepEqual(c.find({}, { sort: k, down, limit: 10000 }), m.sorted(k, down), `sorted by ${k}${down ? ' down' : ''}`);
        assert.deepEqual(c.find({ paid: true }), m.rows.filter((x) => x.paid === true));
        assert.deepEqual(c.values('slot'), m.rows.map((x) => x.slot).filter((v) => v !== undefined));
        const some = m.rows[Math.floor(r() * m.rows.length)]; if (some) assert.deepEqual(c.get(some.id), some);
      }
    }
  }
});

test('store: records with the same time keep their order when sorted either way', async () => {
  const s = await createStore({ data: { x: layout }, now: () => new Date(Date.UTC(2026, 0, 1)) }), c = s.collection('x');
  for (let i = 0; i < 5; i++) await c.insert({ name: `P${i}` });
  const up = c.find({}, { sort: 'created' }).map((r) => r.name), down = c.find({}, { sort: 'created', down: true }).map((r) => r.name);
  assert.deepEqual(up, ['P0', 'P1', 'P2', 'P3', 'P4']); assert.deepEqual(down, ['P0', 'P1', 'P2', 'P3', 'P4']); // a stable sort keeps ties as they were
});

test('store: a hidden value is kept, but no answer shows it and no filter can find it', async () => {
  const s = await createStore({ data: { x: layout } }), c = s.collection('x'), r = await c.insert({ name: 'Asha' }, { receipt: 'secret' });
  assert.equal(c.hidden(r.id, 'receipt'), 'secret'); assert.equal('_receipt' in c.get(r.id), false); assert.equal(c.find({ _receipt: 'secret' }).length, 0); assert.deepEqual(c.values('_receipt'), []);
});

/** A pretend disk: each write takes a moment, and the next writes can be made to fail. */
function fakeDisk() {
  const files = new Map(), d = { files, writes: 0, fail: 0 };
  d.fs = {
    async readFile(p) { if (!files.has(p)) throw Object.assign(new Error('not there'), { code: 'ENOENT' }); return files.get(p); },
    async writeFile(p, text) { d.writes++; await new Promise((r) => setTimeout(r, 3)); if (d.fail > 0) { d.fail--; throw Object.assign(new Error('the disk is full'), { code: 'ENOSPC' }); } files.set(p, text); },
    async rename(a, b) { files.set(b, files.get(a)); files.delete(a); },
    async mkdir() {},
  };
  d.saved = (p) => JSON.parse(files.get(p)).collections.x.map((r) => r.name);
  return d;
}

test('file: changes that come while a save is being written are written together, once', async () => {
  const d = fakeDisk(), s = await createStore({ data: { x: layout }, adapter: fileAdapter(d.fs, 'data/a.json') }), c = s.collection('x');
  await Promise.all(Array.from({ length: 50 }, (_, i) => c.insert({ name: `P${i}` })));
  assert.ok(d.writes <= 3, `${d.writes} writes for 50 changes`); assert.equal(d.saved('data/a.json').length, 50);
  const again = await createStore({ data: { x: layout }, adapter: fileAdapter(d.fs, 'data/a.json') }); assert.equal(again.collection('x').count(), 50);
});

test('file: a change whose save failed is taken back, and is not written by the save after it', async () => {
  const d = fakeDisk(), s = await createStore({ data: { x: layout }, adapter: fileAdapter(d.fs, 'b.json') }), c = s.collection('x');
  d.fail = 1;
  const [a, b] = await Promise.allSettled([c.insert({ name: 'A' }), c.insert({ name: 'B' })]);
  assert.equal(a.status, 'rejected'); assert.match(a.reason.message, /full/); assert.equal(b.status, 'fulfilled');
  assert.deepEqual(c.find().map((r) => r.name), ['B']); assert.deepEqual(d.saved('b.json'), ['B']);
  assert.equal(c.total('n'), 0); await c.insert({ name: 'C', n: 5 }); assert.equal(c.total('n'), 5); assert.deepEqual(d.saved('b.json'), ['B', 'C']);
});

test('file: a failed update or remove is taken back too, with the one-per check and the totals', async () => {
  const d = fakeDisk(), s = await createStore({ data: { x: layout }, adapter: fileAdapter(d.fs, 'c.json') }), c = s.collection('x');
  const a = await c.insert({ name: 'A', slot: '09:00', n: 1 }); assert.equal(c.total('n'), 1);
  d.fail = 1; await assert.rejects(c.update(a.id, { slot: '09:30', n: 7 }), /full/);
  assert.equal(c.get(a.id).slot, '09:00'); assert.equal(c.total('n'), 1); await assert.rejects(c.insert({ name: 'B', slot: '09:00' }), /already taken/); await c.insert({ name: 'B', slot: '09:30' });
  d.fail = 1; await assert.rejects(c.remove(a.id), /full/); assert.equal(c.count(), 2); assert.equal(c.total('n'), 1); await assert.rejects(c.insert({ name: 'C', slot: '09:00' }), /already taken/);
});

test('memory: two stores opened on the same saved data don\'t change each other', async () => {
  const adapter = memoryAdapter(), one = await createStore({ data: { x: layout }, adapter }); await one.collection('x').insert({ name: 'A' });
  const two = await createStore({ data: { x: layout }, adapter }); await two.collection('x').insert({ name: 'B' });
  assert.equal(one.collection('x').count(), 1); assert.equal(two.collection('x').count(), 2);
});
