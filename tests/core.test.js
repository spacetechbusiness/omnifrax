// The JSON layout, the Omnifrax text form, the logic engine and the approval.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { validate, schema } from '../src/core/validate.js';
import { toOmni, fromOmni } from '../src/core/omni.js';
import { approve, isApproved, blockers } from '../src/core/approve.js';
import { checkRules } from '../src/core/rules.js';
import { createLogic } from '../src/core/logic.js';
import * as studio from '../src/omnifrax_studio.js';

const json = (p) => JSON.parse(readFileSync(new URL(`../examples/${p}`, import.meta.url), 'utf8'));
const tiny = (more = {}) => ({ omnifrax: '0.1', app: { name: 'x', title: 'X' }, targets: ['web'], screens: [{ id: 'home', title: 'Home', show: [{ kind: 'text', text: 'Hello' }] }], ...more });
const plain = (x) => JSON.parse(JSON.stringify(x));

test('the example files fit the layout, by our own check and by ajv, and are approved', async () => {
  const ajv = new Ajv({ strict: false }).compile(schema);
  for (const f of ['clinic.omnifrax.json', 'expenses.omnifrax.json']) { const d = json(f); assert.deepEqual(validate(d), []); assert.ok(ajv(d), JSON.stringify(ajv.errors)); assert.ok(await isApproved(d), f); }
});
test('our check and ajv refuse the same broken documents', () => {
  const ajv = new Ajv({ strict: false }).compile(schema);
  const broken = [tiny({ extra: 1 }), tiny({ targets: ['tv'] }), tiny({ screens: [] }), tiny({ screens: [{ id: 'home', title: 'H', show: [{ kind: 'link', text: 'x', to: 'javascript:alert(1)' }] }] }), tiny({ data: { a: { fields: { b: { type: 'secret' } } } } }), tiny({ logic: { start: [{ set: { name: '__proto__' }, to: { value: 1 } }] } }), tiny({ logic: { start: [{ show: [{ do: '%', left: { value: 1 }, right: { value: 2 } }] }] } })];
  for (const d of broken) { assert.equal(ajv(d), false); assert.ok(validate(d).length, JSON.stringify(d)); }
  assert.deepEqual(validate(tiny()), []);
});
test('forms that point at data that isn\'t there are refused', () => {
  assert.ok(validate(tiny({ screens: [{ id: 'home', title: 'H', show: [{ kind: 'form', data: 'nothing', ask: ['a'] }] }] })).length);
});
test('examples keep their meaning as Omnifrax code and back', () => {
  for (const f of ['clinic.omnifrax.json', 'expenses.omnifrax.json']) { const { origin, approval, ...d } = json(f); const { origin: o, approval: a, ...back } = fromOmni(toOmni(json(f))); assert.deepEqual(plain(back), d); }
});
test('3000 random programs keep their meaning as Omnifrax code and back', () => {
  let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  const pick=(a)=>a[rnd(a.length)];
  const names=['a','total','end','is','my','x1','line','as','show'];
  const ex=(d)=>{ if(d<=0||rnd(4)==0) return pick([()=>({value:pick([0,1,-3,2.5,-0.001,1e21,1e-9,'hi "x" # \n ñ','',true,false,null])}),()=>({name:pick(names)}),()=>({big:'-123456789012345678901'})])();
   return pick([()=>({list:[ex(d-1),ex(d-1)]}),()=>({record:[{key:ex(d-1),value:ex(d-1)},{key:{value:'end'},value:ex(0)}]}),()=>({do:pick(['+','-','*','/','^','is','is not','<','<=','>','>=','and','or','in']),left:ex(d-1),right:ex(d-1)}),()=>({do:pick(['+','-','*','/','^','is','is not','and','or']),left:ex(d-1),right:ex(d-1)}),()=>({not:ex(d-1)}),()=>({minus:ex(d-1)}),()=>({call:pick(names),with:[ex(d-1)]}),()=>({method:pick(names),on:ex(d-1),with:[]}),()=>({new:'Acc',with:[ex(d-1)]}),()=>({item:ex(d-1),at:ex(d-1)}),()=>({field:pick(names),of:ex(d-1)}),()=>({when:ex(d-1),then:ex(d-1),else:ex(d-1)}),()=>({given:['q','end'],give:ex(d-1)}),()=>({given:[],give:ex(d-1)}),()=>({todo:'zz(',line:3}),()=>({todo:'zz('})])()};
  const st=(d)=>pick([()=>({set:{name:pick(names)},to:ex(3)}),()=>({set:{item:{name:'end'},at:ex(1)},to:ex(3)}),()=>({set:{list:[{name:'a'},{field:'end',of:{name:'my'}}]},to:ex(2)}),()=>({show:[ex(2),ex(2)]}),()=>({write:[ex(2)]}),()=>({show:[]}),()=>d<1?{stop:pick(['loop','turn','function','program'])}:({if:[{when:ex(2),do:ss(d-1)},{when:ex(1),do:[]}],otherwise:ss(d-1)}),()=>({if:[{when:ex(1),do:[]}]}),()=>({while:ex(1),do:d>0?ss(d-1):[],each:[{run:ex(1)}],first:true}),()=>({while:ex(1),do:[]}),()=>({for:'end',in:ex(2),do:d>0?ss(d-1):[]}),()=>({give:ex(2)}),()=>({try:d>0?ss(d-1):[],as:'end',failed:[]}),()=>({fail:ex(1)}),()=>({share:['a','end']}),()=>({todo:'x\ny',line:2})])();
  const ss=(d)=>Array.from({length:rnd(4)},()=>st(d));
  for (let i = 0; i < 3000; i++) { const logic = { functions: { f: { takes: ['end', 'b'], defaults: { b: ex(1) }, do: ss(1) } }, start: ss(2) }, d = tiny({ logic }); assert.deepEqual(plain(fromOmni(toOmni(d)).logic), plain(logic)); if (i % 200 === 0) assert.deepEqual(validate(d), []); }
});
test('a mistake in Omnifrax code names its line', () => { assert.throws(() => fromOmni('app "X"\n\nwhen started\n  set to 5\nend\n'), /Line 4/); });

test('logic: whole numbers stay exact, however large', () => {
  const d = fromOmni('app "X"\n\nto fact with n\n  if n < 2\n    give back 1\n  end\n  give back n * fact(n - 1)\nend\n\nwhen started\n  show fact(30)\nend\n');
  assert.equal(studio.runProgram(d).output, '265252859812191058636308480000000\n');
});
test('logic: endless loops, deep calls and huge texts are stopped', () => {
  const run = (code) => studio.runProgram(fromOmni(`app "X"\n\n${code}`), { milliseconds: 500 });
  assert.ok(run('when started\n  repeat while true\n  end\nend\n').error);
  assert.ok(run('to f with n\n  give back f(n + 1)\nend\n\nwhen started\n  do f(1)\nend\n').error);
  assert.ok(run('when started\n  set a to "xxxxxxxxxx"\n  repeat while true\n    set a to a + a\n  end\nend\n').error);
  assert.ok(run('when started\n  set a to fill(0, 100000000000)\nend\n').error);
  assert.ok(run('when started\n  set a to 10 ^ (10 ^ 9)\nend\n').error);
});
test('logic can\'t reach JavaScript', () => {
  for (const name of ['constructor', 'process', 'globalThis', 'eval', 'toString']) {
    const r = createLogic({ start: [{ show: [{ call: name, with: [{ value: 'return 1' }] }] }] }).run(); assert.ok(r.error, name); assert.equal(r.output, '');
  }
  const r = createLogic({ start: [{ set: { name: 'a' }, to: { record: [] } }, { show: [{ field: 'constructor', of: { name: 'a' } }] }] }).run(); assert.ok(r.error);
});

test('nothing becomes code or an app before a person approves', async () => {
  const d = tiny();
  await assert.rejects(studio.toOmni(d), /approve/); await assert.rejects(studio.toLanguage(d, 'python'), /approve/); await assert.rejects(studio.buildProject(d), /approve/);
  await assert.rejects(approve(d, { by: ' ' }), /name/);
  const ok = await approve(d, { by: 'Asha' }); assert.ok(await isApproved(ok)); assert.match(await studio.toOmni(ok), /app "X"/);
  ok.app.title = 'Y'; assert.equal(await isApproved(ok), false); await assert.rejects(studio.toOmni(ok), /changed after it was approved/);
});
test('the order of keys doesn\'t cancel an approval', async () => {
  const ok = await approve(tiny(), { by: 'Asha' }); assert.ok(await isApproved(Object.fromEntries(Object.entries(ok).reverse())));
});
test('gaps have to be accepted, and a forged approval doesn\'t count', async () => {
  const d = tiny({ origin: { from: 'python', notes: [{ level: 'gap', text: 'Not converted' }] } });
  await assert.rejects(approve(d, { by: 'Asha' }), /wasn't understood/);
  const ok = await approve(d, { by: 'Asha', acceptGaps: true }); assert.ok(await isApproved(ok));
  assert.equal(await isApproved({ ...ok, approval: { ...ok.approval, fingerprint: 'a'.repeat(64) } }), false);
});
test('the rules stop unfair and unsafe apps', () => {
  const stops = (d) => checkRules(d).filter((r) => r.level === 'stop').length;
  assert.equal(stops(tiny()), 0);
  assert.ok(stops(tiny({ data: { users: { fields: { password: { type: 'text' } } } } })));
  assert.ok(stops(tiny({ data: { people: { fields: { phone: { type: 'phone' } }, can: { see: ['anyone'] } } } })));
  assert.ok(stops(tiny({ origin: { from: 'sentence', words: ['An app to secretly watch what my staff do'] } })));
  assert.ok(stops(tiny({ data: { loans: { fields: { amount: { type: 'money' } } } }, ai: [{ id: 'judge', does: 'suggest', over: 'loans', for: ['staff'], decides_about_people: true }] })));
  assert.ok(blockers(tiny({ data: { users: { fields: { password: { type: 'text' } } } } })).length);
});
test('the plain words cover who can see what', () => {
  const t = studio.describe(json('clinic.omnifrax.json')).flatMap((s) => s.lines).join(' ');
  assert.match(t, /Only staff can see phone/); assert.match(t, /Anyone can add/); assert.match(t, /deleted after 90 days/);
});
