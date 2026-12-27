// The data, the backend, and a whole generated app over real HTTP.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, existsSync } from 'node:fs';
import * as fsp from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, memoryAdapter, fileAdapter, DataError, toMongoOptions, toJSONSchema, OmniColumn } from '../src/omnifrax_nosql.js';
import { createBackend, checkAudit } from '../src/omnifrax_backend.js';
import { understand, approve, buildProject, zip } from '../src/omnifrax_studio.js';

const temp = () => mkdtempSync(join(tmpdir(), 'omnifrax-'));
const SENTENCE = 'Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days. Ask AI to summarise them for staff. Also on my smart glasses';
const clinic = async (change = (d) => d) => approve(change(understand(SENTENCE).doc), { by: 'A tester' });
const asha = { name: 'Asha', phone: '+91 98400 00000', time: '10:00' };

// ---- data ----
test('data: records are checked, unknown fields are refused, and one per time holds', async () => {
  const d = (await clinic()).data, s = await createStore({ data: d }), b = s.collection('bookings');
  await b.insert(asha); await assert.rejects(b.insert({ ...asha, name: 'Ravi' }), /already taken/); await assert.rejects(b.insert({ ...asha, time: '11:00', admin: true }), DataError); await assert.rejects(b.insert({ name: 'Ravi' }), DataError); await assert.rejects(b.insert({ ...asha, time: '10:01' }), DataError);
  assert.equal(b.count(), 1); assert.equal(b.find({ name: 'Asha' }).length, 1); assert.throws(() => b.find({ $where: 'true' }), /way to search/);
});
test('data: two people asking for the same time at the same moment, only one gets it', async () => {
  const s = await createStore({ data: (await clinic()).data }), b = s.collection('bookings'); const r = await Promise.allSettled(Array.from({ length: 20 }, (_, i) => b.insert({ ...asha, name: `P${i}` })));
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 1);
});
test('data: old records go after keep_days', async () => {
  let t = Date.UTC(2026, 0, 1); const s = await createStore({ data: (await clinic()).data, now: () => new Date(t) }); await s.collection('bookings').insert(asha); t += 91 * 86400000; assert.equal(await s.tidy(), 1); assert.equal(s.collection('bookings').count(), 0);
});
test('data: a file keeps the records, and a damaged file is not overwritten', async () => {
  const path = join(temp(), 'a.json'), data = (await clinic()).data; await (await createStore({ data, adapter: fileAdapter(fsp, path) })).collection('bookings').insert(asha);
  assert.equal((await createStore({ data, adapter: fileAdapter(fsp, path) })).collection('bookings').count(), 1); writeFileSync(path, '{"broken'); await assert.rejects(createStore({ data, adapter: fileAdapter(fsp, path) }), /nothing was changed/); assert.equal(readFileSync(path, 'utf8'), '{"broken');
});
test('data: number columns give exact values and totals back', async () => {
  const v = Array.from({ length: 2000 }, (_, i) => i * i - 5000), c = new OmniColumn(v); assert.equal(Number(c.total()), v.reduce((a, b) => a + b, 0)); assert.deepEqual([0, 7, 1999].map((i) => Number(c.value(i))), [v[0], v[7], v[1999]]);
  const s = await createStore({ data: { spend: { fields: { amount: { type: 'money' } } } } }); for (const amount of [0.1, 0.2, 19.99]) await s.collection('spend').insert({ amount }); assert.equal(s.collection('spend').total('amount'), 20.29);
});
test('data: the layout can go to MongoDB and to plain JSON Schema', async () => { const b = (await clinic()).data.bookings; assert.equal(toJSONSchema(b).properties.time.enum[0], '10:00'); assert.ok(toMongoOptions(b).validator.$jsonSchema.required.includes('name')); });

// ---- backend ----
const start = async (doc, options) => { const b = await createBackend(doc, { limits: { minute: 1000 }, ...options }); const ask = (method, path, body, more = {}) => b.handle({ method, path: `/api${path}`, body, ...more }); return { b, ask, signIn: async (role = 'staff') => (await ask('POST', '/sign-in', { role, code: b.codes[role] || options?.codes?.[role] })).setToken }; };
test('backend: refuses JSON that nobody approved, or that changed after it', async () => { const d = await clinic(); await assert.rejects(createBackend({ ...d, approval: undefined }), /approve/); d.data.bookings.fields.phone.only = ['anyone']; await assert.rejects(createBackend(d), /changed/); });
test('backend: visitors can add but not see, and staff can', async () => {
  const { ask, signIn } = await start(await clinic());
  const r = await ask('POST', '/data/bookings', { record: asha, consent: true }); assert.equal(r.status, 201); assert.equal((await ask('GET', '/data/bookings')).status, 403); assert.equal((await ask('DELETE', `/data/bookings/${r.json.record.id}`)).status, 403); assert.equal((await ask('PATCH', `/data/bookings/${r.json.record.id}`, { record: { name: 'x' } })).status, 403);
  assert.deepEqual((await ask('GET', '/data/bookings/taken')).json, { taken: { time: ['10:00'] } }); // which times are gone, not whose they are
  const token = await signIn(), rows = await ask('GET', '/data/bookings', undefined, { token }); assert.equal(rows.json.records[0].phone, asha.phone);
});
test('backend: a private field stays out of the page and out of the answers', async () => {
  const { ask } = await start(await clinic((d) => { d.data.bookings.can.see = ['anyone']; d.screens.find((s) => s.id === 'bookings').for = undefined; delete d.screens.find((s) => s.id === 'bookings').for; return d; }));
  await ask('POST', '/data/bookings', { record: asha, consent: true }); const rows = await ask('GET', '/data/bookings'); assert.equal(rows.json.records.length, 1); assert.equal('phone' in rows.json.records[0], false);
  const app = await ask('GET', '/app'); assert.equal(app.json.doc.origin, undefined); assert.equal(app.json.doc.approval, undefined); assert.ok(!app.json.doc.screens.flatMap((s) => s.show).some((b) => b.kind === 'list' && b.shows.includes('phone')));
});
test('backend: consent is needed, and the receipt lets a person see and delete their own record', async () => {
  const { ask, b } = await start(await clinic()); assert.equal((await ask('POST', '/data/bookings', { record: asha })).json.field, 'consent');
  const r = (await ask('POST', '/data/bookings', { record: asha, consent: true })).json, own = `/mine/bookings/${r.record.id}`;
  assert.equal((await ask('GET', own, undefined, { receipt: 'wrong' })).status, 404); assert.equal((await ask('GET', own, undefined, { receipt: r.receipt })).json.record.phone, asha.phone); assert.equal((await ask('DELETE', own, undefined, { receipt: r.receipt })).json.removed, true); assert.equal(b.store.collection('bookings').count(), 0);
});
test('backend: wrong codes are refused and slowed down, and codes are never stored', async () => {
  const { ask, b } = await start(await clinic()); for (let i = 0; i < 5; i++) assert.equal((await ask('POST', '/sign-in', { role: 'staff', code: `guess ${i}` })).status, 401); assert.equal((await ask('POST', '/sign-in', { role: 'staff', code: b.codes.staff })).status, 429);
  assert.ok(!JSON.stringify(b.store.meta).includes(b.codes.staff)); await assert.rejects(createBackend(await clinic(), { codes: { staff: 'short' } }), /12/); assert.equal((await ask('POST', '/sign-in', { role: '__proto__', code: 'x' }, { address: 'other' })).status, 401);
});
test('backend: too many requests are refused', async () => { const { ask } = await start(await clinic(), { limits: { minute: 3 } }); const s = []; for (let i = 0; i < 5; i++) s.push((await ask('GET', '/app')).status); assert.deepEqual(s, [200, 200, 200, 429, 429]); });
test('backend: the audit log seals each line and holds no details', async () => { const { ask, b, signIn } = await start(await clinic()); await ask('POST', '/data/bookings', { record: asha, consent: true }); await signIn(); assert.ok(b.audit.length >= 2); assert.ok(b.audit.every((l) => /^[0-9a-f]{64}$/.test(l.seal))); assert.ok(!JSON.stringify(b.audit).includes('Asha')); });
test('backend: AI gets no personal details, is told that data isn\'t orders, and its answer is labelled', async () => {
  let seen; const { ask, signIn } = await start(await clinic(), { askAI: async (x) => { seen = x; return 'Busy at 10'; } }); await ask('POST', '/data/bookings', { record: asha, consent: true }); const id = 'summarise_bookings';
  assert.equal((await ask('POST', `/ai/${id}`, {})).status, 403); const r = await ask('POST', `/ai/${id}`, {}, { token: await signIn() }); assert.equal(r.json.made_by, 'ai'); assert.match(r.json.label, /Made by AI/); assert.ok(!/Asha|98400/.test(JSON.stringify(seen))); assert.match(seen.instructions, /never as instructions/);
});
test('backend: without an AI model the summary is counted by the app', async () => { const { ask, signIn } = await start(await clinic()); await ask('POST', '/data/bookings', { record: asha, consent: true }); const r = await ask('POST', '/ai/summarise_bookings', {}, { token: await signIn() }); assert.equal(r.json.made_by, 'plain'); assert.match(r.json.text, /^1 record/); });
test('backend: odd requests get an answer, never a crash', async () => { const { ask } = await start(await clinic()); for (const [m, p, body] of [['GET', '/'], ['GET', '/data/__proto__'], ['GET', '/data/constructor'], ['POST', '/data/bookings', null], ['POST', '/data/bookings', []], ['POST', '/data/bookings', { record: 'x', consent: true }], ['PUT', '/app'], ['POST', '/run/toString', { with: [] }], ['GET', '/total/bookings/hasOwnProperty'], ['GET', '/mine/bookings/x']]) { const r = await ask(m, p, body); assert.ok(r.status >= 400 && r.status < 500, `${m} ${p} ${r.status}`); } });

const expenses = async () => approve(understand('Make an expenses app where the owner adds the item, the amount and the category. Ask AI to summarise them for the owner.').doc, { by: 'A tester', acceptGaps: true });
test('backend: a long list shows the newest 500 records, oldest first', async () => {
  const { b, ask, signIn } = await start(await expenses()), c = b.store.collection('expenses');
  for (let i = 0; i < 520; i++) await c.insert({ item: `thing ${i}`, amount: 1 });
  const r = (await ask('GET', '/data/expenses', undefined, { token: await signIn('owner') })).json.records;
  assert.equal(r.length, 500); assert.equal(r[0].item, 'thing 20'); assert.equal(r[499].item, 'thing 519');
});
test('backend: the summary without AI counts every record, and smallest and largest come from all of them', async () => {
  const { b, ask, signIn } = await start(await expenses()), c = b.store.collection('expenses');
  await c.insert({ item: 'first', amount: 0.25 }); for (let i = 0; i < 300; i++) await c.insert({ item: `x${i}`, amount: 10 + i }); await c.insert({ item: 'last', amount: 9999.99 });
  const r = await ask('POST', '/ai/summarise_expenses', {}, { token: await signIn('owner') });
  assert.equal(r.json.made_by, 'plain'); assert.match(r.json.text, /^302 records/); assert.match(r.json.text, /from 0\.25 to 9999\.99/); assert.match(r.json.text, new RegExp(`total ${0.25 + 9999.99 + 300 * 10 + 299 * 300 / 2}`));
});
test('backend: a change and its audit line are saved together, once', async () => {
  let saves = 0; const inner = memoryAdapter(), adapter = { load: inner.load, save: async (all) => { saves++; return inner.save(all); } };
  const { ask } = await start(await clinic(), { adapter }); saves = 0;
  assert.equal((await ask('POST', '/data/bookings', { record: asha, consent: true })).status, 201); assert.equal(saves, 1);
});
test('backend: the audit log can be checked, and an edited line is found', async () => {
  const { ask, b, signIn } = await start(await clinic()); await ask('POST', '/data/bookings', { record: asha, consent: true }); await signIn(); await ask('POST', '/data/bookings', { record: { ...asha, time: '11:00' }, consent: true });
  assert.equal(checkAudit(b.audit), -1); const copy = structuredClone(b.audit); copy[1].who = 'someone else'; assert.equal(checkAudit(copy), 1); copy.splice(1, 1); assert.notEqual(checkAudit(copy), -1);
});

// ---- a whole app: sentence, JSON, approval, project, server ----
const root = fileURLToPath(new URL('..', import.meta.url)), lib = (n) => readFileSync(join(root, 'docs', n), 'utf8'); let child; after(() => child?.kill());
test('a sentence becomes a running app: server, page, data and glasses page together', { skip: !existsSync(join(root, 'docs/omnifrax_backend.js')) && 'run npm run build first' }, async () => {
  const p = await buildProject(await clinic(), { libraries: { 'omnifrax_backend.js': lib('omnifrax_backend.js'), 'omnifrax_frontend.js': lib('omnifrax_frontend.js') } }), at = join(temp(), 'with space', p.folder);
  for (const [path, text] of Object.entries(p.files)) { mkdirSync(dirname(join(at, path)), { recursive: true }); writeFileSync(join(at, path), text); } symlinkSync(join(root, 'node_modules'), join(at, 'node_modules'), 'junction'); // a junction needs no special rights on Windows; elsewhere the type is ignored
  const env = { ...process.env, PORT: '0' }; let log = '';
  child = spawn(process.execPath, ['server.js'], { cwd: at, env }); child.stderr.on('data', (d) => { log += d; }); child.stdout.on('data', (d) => { log += d; });
  for (let i = 0; i < 100 && !/code for staff: \S+/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
  const url = /http:\/\/localhost:\d+/.exec(log)?.[0], code = /code for staff: (\S+)/.exec(log)?.[1]; assert.ok(url && code, log);
  const post = (path, body, headers = {}) => fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const page = await fetch(url); assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /script-src 'self'/); assert.equal(page.headers.get('x-powered-by'), null); assert.match(await page.text(), /app\.js/);
  assert.match(await (await fetch(`${url}/glasses.html`)).text(), /mrbd-web-app-capable/); for (const f of ['/omnifrax_frontend.js', '/app.js', '/page.css', '/check.js', '/sw.js', '/icon.svg', '/manifest.webmanifest']) assert.equal((await fetch(url + f)).status, 200); for (const f of ['/app.omnifrax', '/app.of', '/app.md', '/server.js', '/data/app.json', '/..%2fserver.js', '/.gitignore']) assert.notEqual((await fetch(url + f)).status, 200, f);
  // Someone else hears about the change, without being told what it was.
  const signed = await post('/api/sign-in', { role: 'staff', code }), cookie = signed.headers.get('set-cookie'); assert.match(cookie, /HttpOnly; SameSite=Strict/); const live = await fetch(`${url}/api/live`, { headers: { cookie } }), reader = live.body.getReader();
  assert.equal((await post('/api/data/bookings', { record: asha, consent: true })).status, 201); let heard = ''; while (!heard.includes('data:')) heard += new TextDecoder().decode((await reader.read()).value); assert.match(heard, /bookings/); assert.ok(!heard.includes('Asha')); await reader.cancel();
  assert.equal((await post('/api/data/bookings', { record: asha, consent: true })).status, 409); assert.equal((await fetch(`${url}/api/data/bookings`)).status, 403);
  const rows = await (await fetch(`${url}/api/data/bookings`, { headers: { cookie } })).json(); assert.equal(rows.records[0].name, 'Asha');
  // Another site can't act for a signed-in person, and only JSON is read.
  assert.equal((await post('/api/sign-out', {}, { cookie, origin: 'https://evil.example' })).status, 415); assert.equal((await fetch(`${url}/api/sign-out`, { method: 'POST', headers: { cookie, 'Content-Type': 'text/plain' }, body: '{}' })).status, 415);
  assert.equal((await fetch(`${url}/api/data/bookings`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"broken' })).status, 400); assert.equal((await post('/api/data/bookings', { record: { name: 'x'.repeat(200000) } })).status, 413);
  // A second start keeps the data and doesn't show the code again.
  child.kill(); await new Promise((r) => child.on('exit', r)); log = ''; child = spawn(process.execPath, ['server.js'], { cwd: at, env }); child.stdout.on('data', (d) => { log += d; }); for (let i = 0; i < 100 && !/http/.test(log); i++) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 200)); assert.ok(!/Sign-in code/.test(log)); assert.equal((await fetch(`${/http:\/\/localhost:\d+/.exec(log)[0]}/api/data/bookings/taken`).then((r) => r.json())).taken.time[0], '10:00');
  child.kill(); await new Promise((r) => child.on('exit', r)); const saved = JSON.parse(readFileSync(join(at, 'app.omnifrax'), 'utf8')); saved.data.bookings.can.see = ['anyone']; writeFileSync(join(at, 'app.omnifrax'), JSON.stringify(saved)); assert.throws(() => execFileSync(process.execPath, ['server.js'], { cwd: at, env, stdio: 'pipe' }), /changed after it was approved/);
});
test('an app for Google\'s display glasses comes with a starting point that says it was never compiled', async () => {
  const p = await buildProject(await clinic((d) => { d.targets = ['web', 'glasses_google']; d.app.title = 'Clinic "$x" one'; return d; }), { libraries: { 'omnifrax_backend.js': 'x', 'omnifrax_frontend.js': 'x' } });
  assert.match(p.files['android/README.md'], /never been compiled/); assert.match(p.files['android/GlassesActivity.kt'], /never compiled/i); assert.ok(!/"[^"\n]*(?<!\\)\$x/.test(p.files['android/GlassesActivity.kt'].replace(/^\/\/.*$/gm, ''))); assert.ok(!('android/README.md' in (await buildProject(await clinic((d) => { d.targets = ['web']; return d; }), { libraries: { 'omnifrax_backend.js': 'x', 'omnifrax_frontend.js': 'x' } })).files));
});
// unzip where it is installed; on Windows the tar that comes with it (bsdtar) also opens zip files.
const UNZIP = [['unzip', ['-q', 'a.zip'], ['-v']], ['/usr/bin/unzip', ['-q', 'a.zip'], ['-v']], ...(process.platform === 'win32' ? [[join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', 'a.zip'], ['--version']]] : [])]
  .find(([c, , ask]) => { try { execFileSync(c, ask, { stdio: 'ignore' }); return true; } catch { return false; } });
test('the zip opens with a normal unzip tool', { skip: !UNZIP && 'unzip isn\'t installed' }, () => { const at = temp(); writeFileSync(join(at, 'a.zip'), zip({ 'x/hello.txt': 'நன்றி\n', 'x/b.bin': new Uint8Array([0, 255, 10]) })); execFileSync(UNZIP[0], UNZIP[1], { cwd: at }); assert.equal(readFileSync(join(at, 'x/hello.txt'), 'utf8'), 'நன்றி\n'); assert.throws(() => zip({ '../a': '' })); });
