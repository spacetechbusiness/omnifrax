// Omnifrax benchmarks.
//   node bench/run.js                                this copy; writes bench/results/current.json
//   node bench/run.js --before ../omnifrax-0.1.0     an older copy against this one; writes bench/results/compare.json
//   node bench/run.js --quick                        smaller sizes, for a fast look
//   node bench/run.js --only dsa,store               some suites; the rest of the results file is kept
// Every number is the median of several timed runs after a warm-up. With --before, both copies are loaded in
// one process and take turns run by run (A B B A ...), so a laptop that heats up and slows down slows both
// alike. Measuring one copy and then the other, minutes apart, is not fair: the second runs on a hotter chip.
// The data comes from a seeded generator, so every run and every copy measures the same values.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import * as fsp from 'node:fs/promises';
import { cpus, totalmem, platform, release, arch, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { gzipSync, brotliCompressSync, constants as Z } from 'node:zlib';
import { SHAPES, rng } from './shapes.js';

const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
const here = fileURLToPath(new URL('..', import.meta.url));
const before = flag('before', ''), quick = args.includes('--quick');
const label = flag('label', before ? 'compare' : 'current'), only = flag('only', '').split(',').filter(Boolean);
const roots = before ? { before: resolve(before), after: resolve(flag('root', here)) } : { current: resolve(flag('root', here)) };
const main = roots.after ?? roots.current; // inputs (old code, the clinic app) come from this copy, the same for both

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const [S, dsa, nosql, backend, logic] = await Promise.all(['src/omnifrax_studio.js', 'src/core/dsa.js', 'src/omnifrax_nosql.js', 'src/omnifrax_backend.js', 'src/core/logic.js'].map(imp));
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  return { root, version, S, OmniColumn: dsa.OmniColumn, createStore: nosql.createStore, memoryAdapter: nosql.memoryAdapter, fileAdapter: nosql.fileAdapter, createBackend: backend.createBackend, createLogic: logic.createLogic };
}
const copies = {}; for (const [k, r] of Object.entries(roots)) copies[k] = await load(r);
const names = Object.keys(copies);
const turns = (r, keys = names) => (r % 2 ? keys.slice().reverse() : keys);
/** One thing for each copy: { before: make(lib), after: make(lib) }. */
const each = (make) => Object.fromEntries(names.map((k) => [k, make(copies[k], k)]));
const eachAsync = async (make) => { const out = {}; for (const k of names) out[k] = await make(copies[k], k); return out; };

const results = [], clock = () => performance.now();
const fmt = (x) => x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(2) : x >= 0.01 ? x.toFixed(4) : x.toExponential(2);
const stats = (xs) => { xs = xs.slice().sort((a, b) => a - b); return { median: xs[xs.length >> 1], min: xs[0], max: xs.at(-1), runs: xs.length }; };
function record(info, res) {
  const row = { ...info, ...res };
  if (res.before && res.after && info.unit === 'ms') row.gain = res.before.median / res.after.median;
  results.push(row);
  const show = (k) => `${k} ${fmt(res[k].median)} ${info.unit}`;
  console.log(`  ${info.suite.padEnd(8)} ${info.case.padEnd(46)} ${Object.keys(res).map(show).join('   ')}${row.gain ? `   x${fmt(row.gain)}` : ''}`);
}

/**
 * How many calls of fn take at least minTime ms. This is also the warm-up. The first call is not counted:
 * it can build something once (the library makes its index of sums at the first total), and timing it
 * would set one call per run, which only measures the noise of a single call.
 */
async function calibrate(fn, minTime, isAsync) {
  await fn(0);
  let iters = 1;
  for (let guard = 0; guard < 40; guard++) {
    const t0 = clock();
    if (isAsync) for (let i = 0; i < iters; i++) await fn(i); else for (let i = 0; i < iters; i++) fn(i);
    const dt = clock() - t0; if (dt >= minTime) break;
    iters = Math.min(1e7, Math.max(iters * 2, Math.ceil(iters * minTime / Math.max(dt, 0.05))));
  }
  return iters;
}
/** Time per call in ms, for each copy: prepare(lib, key) gives the function to call. The copies take turns. */
async function micro(info, prepare, { minTime = quick ? 25 : 60, runs = quick ? 3 : 7, async: isAsync = false, shared = false, quiet = false } = {}) {
  const keys = shared ? ['plain'] : names, fns = {};
  for (const k of keys) fns[k] = await (shared ? prepare() : prepare(copies[k], k));
  const iters = {}, per = {};
  for (const k of keys) { iters[k] = await calibrate(fns[k], minTime, isAsync); per[k] = []; }
  for (let r = 0; r < runs; r++) for (const k of turns(r, keys)) {
    const f = fns[k], n = iters[k], t0 = clock();
    if (isAsync) for (let i = 0; i < n; i++) await f(i); else for (let i = 0; i < n; i++) f(i);
    per[k].push((clock() - t0) / n);
  }
  if (!quiet) record({ unit: 'ms', ...info }, Object.fromEntries(keys.map((k) => [k, { ...stats(per[k]), iters: iters[k] }])));
}
/** Whole-workload time in ms for each copy: setup(lib, key) is not timed, work(state, lib, key) is. */
async function workload(info, setup, work, { runs = quick ? 2 : 5 } = {}) {
  const per = Object.fromEntries(names.map((k) => [k, []]));
  for (const k of names) await work(await setup(copies[k], k), copies[k], k); // warm-up
  for (let r = 0; r < runs; r++) for (const k of turns(r)) { const s = await setup(copies[k], k); const t0 = clock(); await work(s, copies[k], k); per[k].push(clock() - t0); }
  record({ unit: 'ms', ...info }, Object.fromEntries(names.map((k) => [k, stats(per[k])])));
}
/** A number that is not a time (numbers kept, kilobytes), for each copy: get(lib, key) gives it, or null. */
function value(info, get) {
  const res = {};
  for (const k of names) { const v = get(copies[k], k); if (v !== null && v !== undefined) res[k] = typeof v === 'object' ? v : { median: v }; }
  if (Object.keys(res).length) record(info, res);
}

// ---------- 1. hybrid data structures ----------
// How many numbers a column keeps: 4 per rule and 2 per odd value, or one per value when kept plain.
const kept = (c) => typeof c.footprint === 'function' ? c.footprint() : c.m ? { kind: 'rules', segments: c.m.numSegments, exceptions: c.m.numExceptions, numbers: c.m.numSegments * 4 + c.m.numExceptions * 2 } : { kind: 'plain', numbers: c.length };
async function dsa() {
  console.log('Hybrid DSA (OmniColumn)');
  const sizes = quick ? [1e4, 1e5] : [1e3, 1e4, 1e5, 1e6];
  for (const [shape, make] of Object.entries(SHAPES)) for (const n of sizes) {
    const values = make(n), r = rng(7), at = Array.from({ length: 1024 }, () => Math.floor(r() * n));
    const ranges = at.map((a) => { const b = Math.floor(r() * (n + 1)); return a <= b ? [a, b] : [b, a]; });
    const sorted = Float64Array.from(values).sort(), xs = at.map((i) => sorted[i]);
    const base = { suite: 'dsa', shape, n }, big = n >= 1e6;
    await micro({ ...base, case: `${shape} n=${n} build`, op: 'build' }, (L) => () => new L.OmniColumn(values), { runs: big ? 3 : undefined, minTime: big ? 1 : undefined });
    const col = each((L) => new L.OmniColumn(values));
    await micro({ ...base, case: `${shape} n=${n} total`, op: 'total' }, (L, k) => () => col[k].total());
    await micro({ ...base, case: `${shape} n=${n} range total`, op: 'range' }, (L, k) => (i) => { const [a, b] = ranges[i & 1023]; return col[k].total(a, b); });
    await micro({ ...base, case: `${shape} n=${n} value(i)`, op: 'value' }, (L, k) => (i) => col[k].value(at[i & 1023]));
    await micro({ ...base, case: `${shape} n=${n} count up to`, op: 'count' }, (L, k) => (i) => col[k].countUpTo(xs[i & 1023]), { minTime: big ? 5 : undefined });
    // k stays below n: 0.1.0 counted k from 0 by mistake, so it gave the (k+1)-th and failed for the largest.
    await micro({ ...base, case: `${shape} n=${n} k-th smallest`, op: 'kth' }, (L, k) => (i) => col[k].kthSmallest(1 + (at[i & 1023] % (n - 1))), { minTime: big ? 5 : undefined, runs: big ? 3 : undefined });
    // An append-heavy column, as a live dashboard sees it: add one value, then ask for the total.
    // 0.1.0 had no append, so its column is made again from all the values each time.
    if (n <= 1e4) await workload({ ...base, case: `${shape} n=${n} add+total x200`, op: 'append' }, (L) => ({ L, c: new L.OmniColumn(values.slice(0, n - 200)), k: n - 200 }), (s) => {
      for (let i = 0; i < 200; i++) { s.k++; s.c = typeof s.c.append === 'function' ? (s.c.append(values[s.k - 1]), s.c) : new s.L.OmniColumn(values.slice(0, s.k)); s.c.total(); }
    });
    value({ ...base, case: `${shape} n=${n} numbers kept`, op: 'kept', unit: 'numbers' }, (L, k) => { const f = kept(col[k]); return { median: f.numbers, kind: f.kind, kept: f }; });
  }
  // Plain JavaScript, for comparison. These don't depend on the copy, so they are measured once.
  console.log('Plain JavaScript, for comparison');
  for (const n of quick ? [1e5] : [1e4, 1e5, 1e6]) {
    const values = SHAPES.steps(n), r = rng(7), at = Array.from({ length: 1024 }, () => Math.floor(r() * n));
    const base = { suite: 'plainjs', shape: 'any', n };
    await micro({ ...base, case: `array loop total n=${n}`, op: 'total' }, () => () => { let t = 0; for (let i = 0; i < values.length; i++) t += values[i]; return t; }, { shared: true });
    const prefix = new Float64Array(n + 1); for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];
    await micro({ ...base, case: `prefix-sum range total n=${n}`, op: 'range' }, () => (i) => { const a = at[i & 1023], b = at[(i * 7) & 1023]; return a < b ? prefix[b] - prefix[a] : prefix[a] - prefix[b]; }, { shared: true });
    await micro({ ...base, case: `sort copy, then k-th n=${n}`, op: 'kth' }, () => () => Float64Array.from(values).sort()[n >> 1], { shared: true, runs: 3, minTime: 5 });
    await micro({ ...base, case: `filter count up to n=${n}`, op: 'count' }, () => () => values.filter((v) => v <= values[n >> 1]).length, { shared: true, runs: 3, minTime: 5 });
  }
}

// The first order questions on a new column, where a sorted copy is made if one is needed. The cases above
// show the questions after that; this shows what the first ones cost.
async function first() {
  console.log('First questions on a new column');
  const n = quick ? 1e5 : 1e6;
  for (const [shape, make] of Object.entries(SHAPES)) {
    const values = make(n); // k stays below n, as above
    await workload({ suite: 'first', shape, n, case: `${shape} n=${n}: a new column, its first 3 k-th questions`, op: 'kth3' }, (L) => new L.OmniColumn(values), (c) => { c.kthSmallest(1 + (n >> 1)); c.kthSmallest(n >> 2); c.kthSmallest(n - 1); }, { runs: 3 });
  }
}

// ---------- 2. the data store ----------
const layout = { title: 'Spend', fields: { item: { type: 'text', required: true }, ref: { type: 'text' }, amount: { type: 'money', min: 0 }, units: { type: 'whole' } }, one_per: [['ref']] };
const row = (i, r) => ({ item: `Item ${i}`, ref: `R${i}`, amount: Math.round(r() * 100000) / 100, units: 1 + (i % 9) });
async function store() {
  console.log('Data store (omnifrax_nosql)');
  for (const n of quick ? [1000] : [1000, 3000]) {
    await workload({ suite: 'store', n, case: `insert ${n} (memory)`, op: 'insert' }, async (L) => ({ s: await L.createStore({ data: { spend: layout } }), r: rng(1) }), async ({ s, r }) => { const c = s.collection('spend'); for (let i = 0; i < n; i++) await c.insert(row(i, r)); }, { runs: n > 2000 ? 2 : undefined });
  }
  // 0.1.0 slows down with the square of n here, so the sizes stay small enough to measure it at all.
  for (const n of quick ? [500] : [500, 1000]) {
    await workload({ suite: 'store', n, case: `dashboard: insert + total x${n}`, op: 'dashboard' }, async (L) => ({ s: await L.createStore({ data: { spend: layout } }), r: rng(2) }), async ({ s, r }) => { const c = s.collection('spend'); for (let i = 0; i < n; i++) { await c.insert(row(i, r)); c.total('amount'); } }, { runs: 2 });
  }
  const dir = mkdtempSync(join(tmpdir(), 'omnifrax-bench-'));
  let f = 0;
  for (const n of quick ? [300] : [500]) {
    await workload({ suite: 'store', n, case: `insert ${n} (file on disk)`, op: 'file-insert' }, async (L) => ({ s: await L.createStore({ data: { spend: layout }, adapter: L.fileAdapter(fsp, join(dir, `f${f++}.json`)) }), r: rng(3) }), async ({ s, r }) => { const c = s.collection('spend'); for (let i = 0; i < n; i++) await c.insert(row(i, r)); }, { runs: 2 });
  }
  rmSync(dir, { recursive: true, force: true });
  // A store with n records already saved, loaded the way a server loads it at a restart.
  const n = quick ? 2000 : 10000, r = rng(4), ids = Array.from({ length: n }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  const saved = { omnifrax: '0.1', collections: { spend: ids.map((id, i) => ({ id, created: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(), ...row(i, r) })) }, meta: {} };
  const c = await eachAsync(async (L) => (await L.createStore({ data: { spend: layout }, adapter: L.memoryAdapter(structuredClone(saved)) })).collection('spend'));
  await micro({ suite: 'store', n, case: `find amount >= x, 50 rows (n=${n})`, op: 'find' }, (L, k) => (i) => c[k].find({ amount: { $gte: (i % 100) * 10 } }, { limit: 50 }));
  await micro({ suite: 'store', n, case: `get by id (n=${n})`, op: 'get' }, (L, k) => (i) => c[k].get(ids[(i * 7919) % n]));
  await micro({ suite: 'store', n, case: `count with filter (n=${n})`, op: 'count' }, (L, k) => (i) => c[k].count({ units: (i % 9) + 1 }));
  const turn = each(() => ({ t: 0 }));
  await workload({ suite: 'store', n, case: `total, first after a change (n=${n})`, op: 'total-cold' }, async (L, k) => { const t = turn[k]; await c[k].update(ids[(t.t++ * 31) % n], { amount: (t.t % 500) + 0.25 }); return c[k]; }, async (cc) => { cc.total('amount'); }, { runs: quick ? 3 : 9 });
  await micro({ suite: 'store', n, case: `total, asked again (n=${n})`, op: 'total-warm' }, (L, k) => () => c[k].total('amount'));
}

// ---------- 3. the logic engine: the same code in 0.1.0 and 0.2.0, so it also shows how fair the turns are ----------
const PROGRAMS = {
  'loop 300k turns': 'app "Bench"\n\nwhen started\n  set total to 0\n  set i to 0\n  repeat while i < 300000\n    set total to total + i\n    set i to i + 1\n  end\n  show total\nend\n',
  'recursion fib(22)': 'app "Bench"\n\nto fib with n\n  if n < 2\n    give back n\n  end\n  give back fib(n - 1) + fib(n - 2)\nend\n\nwhen started\n  show fib(22)\nend\n',
  'lists and text': 'app "Bench"\n\nwhen started\n  set items to range(0, 50000)\n  set doubled to map(items, (given x: x * 2))\n  set evens to filter(doubled, (given x: remainder(x, 4) is 0))\n  show length(evens), sum(evens)\n  set words to []\n  for each n in range(0, 20000)\n    do add(words, to_text(n))\n  end\n  show length(join(words, ","))\nend\n',
  'hybrid words over 20k numbers': 'app "Bench"\n\nwhen started\n  set list to range(5, 60005, 3)\n  set t to 0\n  for each k in range(1, 41)\n    set t to t + omni_kth(list, k * 100) + omni_count_up_to(list, k * 1000) + omni_total(list, 0, k * 10)\n  end\n  show t\nend\n',
};
async function logic() {
  console.log('Logic engine');
  for (const [name, code] of Object.entries(PROGRAMS)) {
    const docs = each((L) => L.S.fromOmni(code)), output = {};
    for (const k of names) { const first = copies[k].createLogic(docs[k].logic, { milliseconds: 60000 }).run(); if (first.error) throw new Error(`${name} (${k}): ${first.error}`); output[k] = first.output.trim().slice(0, 60); }
    await micro({ suite: 'logic', case: name, op: name, output }, (L, k) => () => L.createLogic(docs[k].logic, { milliseconds: 60000 }).run(), { minTime: quick ? 100 : 400, runs: quick ? 3 : 9 });
  }
}

// ---------- 4. old code in, code out ----------
async function convert() {
  console.log('Moving old code, and writing code out');
  const folder = join(main, 'examples/old-code');
  for (const file of readdirSync(folder).filter((f) => f !== 'outputs.json')) {
    const src = readFileSync(join(folder, file), 'utf8'), lines = src.split('\n').length;
    await micro({ suite: 'migrate', case: `${file} (${lines} lines)`, op: file, lines }, (L) => () => L.S.migrate(src, { file }));
  }
  // 0.2.0 renamed examples/clinic.omnifrax.json to examples/clinic.omnifrax. Both copies get the same app.
  const clinic = JSON.parse(readFileSync(['examples/clinic.omnifrax', 'examples/clinic.omnifrax.json'].map((f) => join(main, f)).find((f) => existsSync(f)), 'utf8'));
  const app = each(() => structuredClone(clinic)), py = readFileSync(join(folder, 'library.py'), 'utf8');
  const prog = await eachAsync((L) => L.S.approve(L.S.migrate(py, { file: 'library.py' }).doc, { by: 'Bench' }));
  for (const language of ['javascript', 'python', 'java']) await micro({ suite: 'codegen', case: `library.py as ${language}`, op: language }, (L, k) => () => L.S.toLanguage(prog[k], language), { async: true });
  await micro({ suite: 'codegen', case: 'clinic as html', op: 'html' }, (L, k) => () => L.S.toLanguage(app[k], 'html'), { async: true });
  await micro({ suite: 'codegen', case: 'clinic as sql', op: 'sql' }, (L, k) => () => L.S.toLanguage(app[k], 'sql'), { async: true });
  await micro({ suite: 'codegen', case: 'clinic as Omnifrax code and back', op: 'roundtrip' }, (L, k) => async () => L.S.fromOmni(await L.S.toOmni(app[k])), { async: true });
  await micro({ suite: 'approve', case: 'fingerprint of the clinic app', op: 'fingerprint' }, (L, k) => () => L.S.fingerprint(app[k]), { async: true });
  const sentences = ['Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.', 'I want to track my expenses with item, amount and date.', 'Build an RSVP page for a wedding. Guests say if they are coming, how many people and their food allergies. Only the host can see allergies. Also on my smart glasses.', 'Create a complaints app for our apartment building with title, description and priority. Ask AI to summarise them for staff.'];
  await micro({ suite: 'words', case: 'a sentence to JSON (average of 4)', op: 'understand' }, (L) => (i) => L.S.understand(sentences[i & 3]));
}

// ---------- 5. the backend ----------
const benchApp = { omnifrax: '0.1', app: { name: 'bench', title: 'Bench' }, targets: ['web'], roles: ['staff'],
  data: { notes: { title: 'Notes', fields: { text: { type: 'text', required: true }, amount: { type: 'money', min: 0 } }, can: { add: ['anyone'], see: ['anyone'], change: ['staff'], remove: ['staff'] } } },
  screens: [{ id: 'home', title: 'Home', show: [{ kind: 'form', data: 'notes', ask: ['text', 'amount'] }, { kind: 'list', data: 'notes', shows: ['text', 'amount'] }, { kind: 'total', data: 'notes', field: 'amount' }] }] };
async function backend() {
  console.log('Backend (in-process, no network)');
  const doc = await eachAsync((L) => L.S.approve(structuredClone(benchApp), { by: 'Bench' }));
  const opts = () => ({ codes: { staff: 'a-long-bench-code-123' }, limits: { minute: 1e9, signIn: 1e9 } });
  await workload({ suite: 'backend', case: 'start (checks approval, hashes codes)', op: 'start' }, () => null, (s, L, k) => L.createBackend(doc[k], opts()));
  const b = await eachAsync((L, k) => L.createBackend(doc[k], opts())), r = each(() => rng(5));
  const ask = (k, method, path, body) => b[k].handle({ method, path: `/api${path}`, body, address: 'bench' });
  await micro({ suite: 'backend', case: 'GET /api/app', op: 'app' }, (L, k) => () => ask(k, 'GET', '/app'), { async: true });
  const n = quick ? 500 : 1000;
  await workload({ suite: 'backend', n, case: `POST /api/data x${n} (new backend each run)`, op: 'post' }, (L, k) => L.createBackend(doc[k], opts()), async (bb, L, k) => {
    for (let i = 0; i < n; i++) await bb.handle({ method: 'POST', path: '/api/data/notes', body: { record: { text: `n${i}`, amount: Math.round(r[k]() * 10000) / 100 } }, address: 'bench' });
  }, { runs: 2 });
  for (const k of names) for (let i = 0; i < 1000; i++) await ask(k, 'POST', '/data/notes', { record: { text: `n${i}`, amount: Math.round(r[k]() * 10000) / 100 } });
  await micro({ suite: 'backend', case: 'GET /api/total (1000 records)', op: 'total' }, (L, k) => () => ask(k, 'GET', '/total/notes/amount'), { async: true });
  await micro({ suite: 'backend', case: 'GET /api/data list (1000 records)', op: 'list' }, (L, k) => () => ask(k, 'GET', '/data/notes'), { async: true });
  const m = quick ? 200 : 500;
  await workload({ suite: 'backend', n: m, case: `live dashboard: POST then GET total x${m}`, op: 'dashboard' }, (L, k) => L.createBackend(doc[k], opts()), async (bb) => {
    for (let i = 0; i < m; i++) { await bb.handle({ method: 'POST', path: '/api/data/notes', body: { record: { text: `n${i}`, amount: 1.25 } }, address: 'bench' }); await bb.handle({ method: 'GET', path: '/api/total/notes/amount', address: 'bench' }); }
  }, { runs: 2 });
}

// ---------- 6. the size of the libraries ----------
function sizes() {
  console.log('Library sizes');
  const read = (L, f) => { const p = join(L.root, 'docs', f); return existsSync(p) ? readFileSync(p) : null; };
  for (const f of ['omnifrax_frontend.js', 'omnifrax_backend.js', 'omnifrax_nosql.js', 'omnifrax_studio.js', 'studio.js', 'glasses.js', 'holo.js']) {
    value({ suite: 'size', case: `${f} raw`, op: `${f} raw`, unit: 'KB' }, (L) => { const b = read(L, f); return b && b.length / 1024; });
    value({ suite: 'size', case: `${f} gzip`, op: `${f} gzip`, unit: 'KB' }, (L) => { const b = read(L, f); return b && gzipSync(b, { level: 9 }).length / 1024; });
    value({ suite: 'size', case: `${f} brotli`, op: `${f} brotli`, unit: 'KB' }, (L) => { const b = read(L, f); return b && brotliCompressSync(b, { params: { [Z.BROTLI_PARAM_QUALITY]: 11 } }).length / 1024; });
  }
}

const SUITES = { dsa, first, store, logic, convert, backend, sizes };
const t0 = clock();
console.log(`Omnifrax benchmarks: ${names.map((k) => `${k} ${copies[k].version} (${copies[k].root})`).join(' against ')}${quick ? ', quick' : ''}`);
// The timing loops warm up first, so the first case measured isn't also the one that warms them up.
for (let w = 0; w < 3; w++) { const a = new Float64Array(64); await micro({}, () => (i) => { a[i & 63] += i; }, { shared: true, quiet: true, runs: 3, minTime: 20 }); await micro({}, () => async (i) => a[i & 63], { shared: true, quiet: true, runs: 3, minTime: 20, async: true }); }
for (const [name, run] of Object.entries(SUITES)) if (!only.length || only.includes(name)) await run();
const env = { node: process.version, v8: process.versions.v8, os: `${platform()} ${release()} ${arch()}`, cpu: cpus()[0]?.model?.trim(), cores: cpus().length, ramGB: Math.round(totalmem() / 2 ** 30 * 10) / 10, date: new Date().toISOString(), quick, seconds: Math.round((clock() - t0) / 1000) };
const versions = Object.fromEntries(names.map((k) => [k, copies[k].version]));
mkdirSync(join(here, 'bench/results'), { recursive: true });
const out = join(here, 'bench/results', `${label}.json`);
const suiteOf = (r) => r.suite === 'plainjs' ? 'dsa' : ['migrate', 'codegen', 'approve', 'words'].includes(r.suite) ? 'convert' : r.suite === 'size' ? 'sizes' : r.suite;
const keep = only.length && existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')).results.filter((r) => !only.includes(suiteOf(r))) : [];
writeFileSync(out, JSON.stringify({ label, versions, env, results: [...keep, ...results] }, null, 1) + '\n');
console.log(`Wrote ${out} in ${env.seconds} s`);
