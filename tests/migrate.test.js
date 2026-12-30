// Old code to JSON to Omnifrax, and out again to other languages. Outputs are compared line by line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from './sqlite.js';
import { migrate, runProgram, compareOutput, approve, toOmni, fromOmni, toLanguage, addLanguage, LANGUAGES, detectLanguage } from '../src/omnifrax_studio.js';
import { validate } from '../src/core/validate.js';
import { folder, outputs, RUNNERS, WRITTEN } from './old-programs.js';
import more from './more-old-code.js';

const read = (f) => readFileSync(join(folder, f), 'utf8'), old = outputs();
const approved = async (f) => approve(migrate(read(f), { file: f }).doc, { by: 'A tester' });
const sameAs = (want, got, f) => { const c = compareOutput(want, got); assert.ok(c.result === 'same' || f === 'tables.bas' && c.result === 'written differently', JSON.stringify(c.lines.slice(0, 5))); };

for (const f of Object.keys(RUNNERS)) {
  test(`${f}: the Omnifrax version writes what the old program wrote`, async () => {
    const r = migrate(read(f), { file: f }); assert.equal(r.gaps, 0); assert.deepEqual(validate(r.doc), []); assert.equal(r.doc.approval, undefined);
    const doc = await approve(r.doc, { by: 'A tester' }), back = fromOmni(await toOmni(doc)), out = runProgram(back); // through Omnifrax code, not only JSON
    assert.equal(out.error, null); sameAs(old[f], out.output, f);
  });
  test(`${f}: the stored old output is what the real language writes`, { skip: !RUNNERS[f].ready && `${RUNNERS[f].needs} isn't installed` }, () => { assert.equal(RUNNERS[f].run(join(folder, f)), old[f]); });
}
/** Writes the approved JSON in a language and runs what was written. */
const runWritten = async (doc, language) => { const r = await toLanguage(doc, language), at = join(mkdtempSync(join(tmpdir(), 'omnifrax-')), r.file); writeFileSync(at, r.code); return WRITTEN[language].run(at); };
const skipUnless = (language) => !WRITTEN[language].ready && `${WRITTEN[language].needs} isn't installed`;
for (const language of Object.keys(WRITTEN)) test(`all seven programs run the same after they are written in ${language}`, { skip: skipUnless(language) }, async () => {
  for (const f of Object.keys(RUNNERS)) { const doc = await approved(f); assert.equal(await runWritten(doc, language), runProgram(doc).output, `${f} in ${language}`); }
});
for (const [file, code, want] of more) test(`${file}: converted with nothing left out, with the same output, also in the languages it is written to`, async (t) => {
  const r = migrate(code, { file }); assert.equal(r.gaps, 0); const doc = await approve(r.doc, { by: 'A tester' }); assert.equal(runProgram(fromOmni(await toOmni(doc))).output, want);
  for (const language of ['javascript', 'python']) await t.test(`written in ${language}`, { skip: skipUnless(language) }, async () => assert.equal(await runWritten(doc, language), want, language));
});
test('every built-in word gives the same answer in JavaScript, Python and Java', async (t) => {
  const doc = await approve(fromOmni(readFileSync(new URL('./words.of', import.meta.url), 'utf8')), { by: 'A tester' }), want = runProgram(doc); assert.equal(want.error, null); assert.equal(want.output.split('\n').length, 41);
  for (const language of Object.keys(WRITTEN)) await t.test(`in ${language}`, { skip: skipUnless(language) }, async () => assert.equal(await runWritten(doc, language), want.output, language));
});
test('a page: HTML becomes screens and data, and goes back to HTML', async () => {
  const r = migrate(read('clinic.html'), { file: 'clinic.html' }); assert.deepEqual(validate(r.doc), []); assert.ok(Object.keys(r.doc.data).length); assert.ok(r.doc.screens.some((s) => s.show.some((b) => b.kind === 'form')));
  const out = await toLanguage(await approve(r.doc, { by: 'A tester', acceptGaps: true }), 'html'); const again = migrate(out.code, { file: 'again.html' });
  assert.deepEqual(Object.values(again.doc.data).map((c) => Object.keys(c.fields)), Object.values(r.doc.data).map((c) => Object.keys(c.fields)));
});
test('scripts inside a page are reported, never kept as they are', () => {
  const r = migrate('<h1>Hi</h1><p onclick="steal()">x</p><a href="javascript:alert(1)">y</a><script>document.cookie</script>', { file: 'a.html' });
  assert.ok(r.gaps > 0); assert.ok(!/javascript:|steal|onclick|<script/i.test(JSON.stringify(r.doc.screens)));
});
test('SQL tables become data, and go back to SQL that a database accepts', { skip: !DatabaseSync && 'this Node has no sqlite' }, async () => {
  const doc = await approved('shop.sql'), r = await toLanguage(doc, 'sql'), db = new DatabaseSync(':memory:'); db.exec(r.code);
  const rows = db.prepare('select * from products').all(); assert.ok(rows.length > 0); assert.equal(rows.length, doc.data.products.start_with.length); assert.throws(() => db.exec('insert into products (name) values (null)'));
});
test('what can\'t be converted becomes a gap with its line, and stops the approval', async () => {
  const r = migrate('import os\nprint("a")\nwith open("x") as f:\n    print(f.read())\n', { file: 'a.py' }); assert.ok(r.gaps > 0); assert.ok(r.notes.find((n) => n.level === 'gap').line);
  await assert.rejects(approve(r.doc, { by: 'A tester' }), /weren't|wasn't/);
  const out = runProgram(r.doc); assert.equal(out.output, 'a\n'); assert.ok(out.error); // it stops at the gap instead of guessing
});
test('a Flask app converts, with a gap where it uses what the web server gives it', () => {
  // From three Flask apps on GitHub: request.form made the whole file fail the layout check, so none of it came over.
  const r = migrate('from flask import Flask, request\napp = Flask(__name__)\ntasks = []\n\ndef add_task():\n    if request.form[\'title\'] == \'\':\n        return \'no\'\n    tasks.append(request.form[\'title\'])\n    return \'ok\'\n\ndef count():\n    return len(tasks)\n', { file: 'app.py' });
  assert.deepEqual(validate(r.doc), []); assert.deepEqual(Object.keys(r.doc.logic.functions), ['add_task', 'count']);
  assert.ok(r.notes.some((n) => n.level === 'gap' && n.line === 6 && /flask\.request\.form, which isn't supported/.test(n.text)), JSON.stringify(r.notes));
});
test('converting never runs the old code', () => { migrate('globalThis.hacked = true; process.exit(1);', { file: 'a.js' }); assert.equal(globalThis.hacked, undefined); });
test('a difference is found', () => {
  assert.equal(compareOutput('a\n1.0\n', 'a\n1\n').result, 'written differently'); assert.equal(compareOutput('a\n', 'b\n').result, 'different'); assert.equal(compareOutput('a\r\n', 'a\n').result, 'same'); assert.equal(compareOutput('a\nb\n', 'a\n').result, 'different');
});
test('languages are recognised without a file name', () => { for (const [f, l] of Object.entries({ 'shop.js': 'javascript', 'library.py': 'python', 'Bank.java': 'java', 'readings.c': 'c', 'invoice.php': 'php', 'tables.bas': 'basic', 'payroll.cob': 'cobol', 'clinic.html': 'html', 'shop.sql': 'sql' })) assert.equal(detectLanguage(read(f)), l, f); });
test('a new old language can be added in a few lines', () => {
  addLanguage('shout', { title: 'Shout', files: ['shout'], read: (src) => ({ logic: { start: src.trim().split('\n').map((l) => ({ show: [{ value: l.toUpperCase() }] })) } }) });
  const r = migrate('hello\nworld', { file: 'a.shout' }); assert.equal(runProgram(r.doc).output, 'HELLO\nWORLD\n'); delete LANGUAGES.shout;
});
test('names in old code can\'t break out of the languages written', async (t) => {
  const doc = await approve(migrate('print("""a\n"; import os; os.system("echo hacked") #""")\nx = "${1+1} `b` </script> \\\\"\nprint(x)\n', { file: 'a.py' }).doc, { by: 'A tester' });
  for (const l of Object.keys(WRITTEN)) await t.test(`in ${l}`, { skip: skipUnless(l) }, async () => assert.equal(await runWritten(doc, l), runProgram(doc).output, l));
});
