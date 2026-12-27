// Every business starter is a working app: it fits the layout, passes the rules, can be approved, and its customer,
// staff and owner sides all work on one backend. Each also goes to Omnifrax code and back, to plain words and to SQL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from './sqlite.js';
import { STARTERS, starter, validate, checkRules, approve, createLogic, toOmni, fromOmni, toLanguage, explain, buildProject, writeDocument, readDocument } from '../src/omnifrax_studio.js';
import { createBackend } from '../src/omnifrax_backend.js';

const sample = (k, f) => ({ text: 'Test value', long_text: 'A longer test value', number: 3.5, whole: Math.max(f.min ?? 1, 1), money: 12.5, yes_no: true, date: '2027-01-15', time: '10:00', date_time: '2027-01-15T10:00',
  email: 'test@example.com', phone: '+44 20 7946 0000', link: 'https://example.com', choice: f.options?.[0], rating: 4 })[f.type];
const recordFor = (c, ask) => Object.fromEntries(ask.map((k) => [k, sample(k, c.fields[k])]));

test('there are starters for many kinds of business, each with a name people know', () => {
  assert.ok(Object.keys(STARTERS).length >= 12); for (const s of Object.values(STARTERS)) { assert.ok(s.kind && s.for && s.title && s.about); assert.equal(typeof s.make, 'function'); }
  assert.throws(() => starter('spaceport'), /no starter called spaceport. There are: clinic/);
  const a = starter('salon'), b = starter('salon'); a.app.title = 'Changed'; assert.notEqual(b.app.title, 'Changed'); // each copy is new
});

for (const [id, s] of Object.entries(STARTERS)) test(`${s.kind}: customers, staff and the owner each get their part of one live app`, async () => {
  const doc = starter(id); assert.deepEqual(validate(doc), []); assert.deepEqual(checkRules(doc).filter((r) => r.level === 'stop'), []);
  assert.ok(doc.targets.includes('holographic') && doc.targets.includes('glasses_meta')); assert.ok(doc.views.some((v) => v.for === 'owner' && v.on === 'holographic'));
  for (const c of Object.values(doc.data)) for (const [k, f] of Object.entries(c.fields)) if (f.type === 'choice' && f.default !== undefined) assert.ok(f.options.includes(f.default), `${k} starts as one of its options`);
  for (const sc of doc.screens) for (const b of sc.show) if (b.kind === 'total') assert.ok(['number', 'whole', 'money', 'rating'].includes(doc.data[b.data].fields[b.field].type), `${b.data}.${b.field} can be totalled`);
  const ok = await approve(doc, { by: 'A business owner' }), b = await createBackend(ok, { limits: { minute: 5000, signIn: 50 } });
  const ask = (method, path, body, token) => b.handle({ method, path: `/api${path}`, body, token });
  const signIn = async (role) => (await ask('POST', '/sign-in', { role, code: b.codes[role] })).setToken;
  // A customer, on the web
  const home = ok.screens.find((x) => x.id === 'home'), forms = home.show.filter((x) => x.kind === 'form');
  assert.ok(forms.length, 'the home screen has a form');
  for (const f of forms) { const r = await ask('POST', `/data/${f.data}`, { record: recordFor(ok.data[f.data], f.ask), consent: true }); assert.equal(r.status, 201, JSON.stringify(r.json)); assert.ok(r.json.receipt); }
  const visitor = (await ask('GET', '/app')).json.doc; assert.deepEqual(visitor.screens.map((x) => x.id), ['home']);
  for (const c of Object.values(visitor.data)) for (const [k, f] of Object.entries(c.fields)) assert.ok(!f.only || f.only.includes('anyone') || forms.some((x) => x.ask.includes(k)), `a visitor isn't told about ${k}`);
  // Staff, at the desk
  const staff = await signIn('staff'), desk = (await ask('GET', '/app', undefined, staff)).json.doc;
  assert.ok(desk.screens.some((x) => x.id === 'desk')); assert.ok(!desk.screens.some((x) => x.id === 'dashboard'));
  for (const l of ok.screens.find((x) => x.id === 'desk').show.filter((x) => x.kind === 'list')) assert.equal((await ask('GET', `/data/${l.data}`, undefined, staff)).status, 200);
  for (const f of ok.screens.find((x) => x.id === 'desk').show.filter((x) => x.kind === 'form')) assert.equal((await ask('POST', `/data/${f.data}`, { record: recordFor(ok.data[f.data], f.ask), consent: true }, staff)).status, 201, `staff add to ${f.data}`);
  // The owner, on glasses or a holographic display
  const owner = await signIn('owner'), mine = (await ask('GET', '/app', undefined, owner)).json.doc;
  assert.ok(mine.views.some((v) => v.on === 'holographic' && v.screens.includes('dashboard')));
  for (const t of ok.screens.find((x) => x.id === 'dashboard').show.filter((x) => x.kind === 'total')) { const r = await ask('GET', `/total/${t.data}/${t.field}`, undefined, owner); assert.equal(r.status, 200); assert.equal(typeof r.json.total, 'number'); }
  const ai = await ask('POST', `/ai/${ok.ai[0].id}`, {}, owner); assert.equal(ai.status, 200); assert.equal(ai.json.made_by, 'plain'); assert.equal(ai.json.person_checks, true);
  assert.equal((await ask('POST', `/ai/${ok.ai[0].id}`, {}, staff)).status, 403);
  // The same app as Omnifrax code, in plain words, and as SQL
  const code = await toOmni(ok), { origin, approval, ...want } = ok, { origin: o2, approval: a2, ...back } = fromOmni(code); assert.deepEqual(back, want);
  assert.deepEqual(readDocument(await writeDocument(ok, 'of'), `${id}.of`).app, ok.app);
  const md = explain(ok); assert.match(md, new RegExp(`^# ${s.title}`)); assert.match(md, /\| Field \| Kind \| Needed \| Who can see it \|/);
  if (DatabaseSync) { const db = new DatabaseSync(':memory:'); db.exec((await toLanguage(ok, 'sql')).code); }
  const p = await buildProject(ok, { libraries: { 'omnifrax_backend.js': 'x', 'omnifrax_frontend.js': 'x' } }); assert.ok(p.files['app.omnifrax'] && p.files['app.of'] && p.files['app.md']);
  assert.ok(createLogic(ok.logic || {}));
});
