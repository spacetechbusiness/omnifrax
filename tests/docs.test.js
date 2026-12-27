// The code people copy from the front page and the guides must work. Each sample that can run on its own is run here
// against the source, with its imports pointed at src/.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SAMPLES } from '../scripts/landing.js';

const dir = mkdtempSync(join(tmpdir(), 'omnifrax-docs-')); after(() => rmSync(dir, { recursive: true, force: true }));
let n = 0;
/** Runs a sample as a module. `more` is added at the end, to hand back what the sample made. */
async function run(code, more = '') {
  const src = (f) => new URL(`../src/${f}`, import.meta.url).href;
  const fixed = code.replace(/from '\.\/(omnifrax_\w+\.js)'/g, (_, f) => `from '${src(f)}'`);
  const file = join(dir, `sample${n++}.mjs`); writeFileSync(file, `${fixed}\n${more}\n`);
  return import(pathToFileURL(file).href);
}

test('the data store sample on the front page works, and gives what its comments say', async () => {
  const m = await run(SAMPLES.nosql, "export const total = orders.total('amount'), kept = orders.column('amount').footprint();");
  assert.equal(m.total, 3.5); assert.ok(m.kept.numbers >= 1);
});

test('the studio sample on the front page works: words, an approval, Omnifrax code and plain words', async () => {
  const m = await run(SAMPLES.studio, 'export { doc, approved, code, words };');
  assert.match(m.code, /^(# .*\n)*app "/); assert.match(m.words, /^# /); assert.ok(m.approved.approval.fingerprint);
});

test('the samples for the browser and the server use only names the libraries give', async () => {
  for (const [lib, code] of [['frontend', SAMPLES.frontend], ['backend', SAMPLES.backend]]) {
    const names = /import \{([^}]+)\} from '\.\/omnifrax_(\w+)\.js'/.exec(code), exported = await import(`../src/omnifrax_${names[2]}.js`);
    for (const name of names[1].split(',').map((x) => x.trim())) assert.equal(typeof exported[name], 'function', `${lib}: ${name}`);
  }
});

test('every JavaScript sample in the libraries guide runs', async () => {
  const guide = readFileSync(new URL('../guides/libraries.md', import.meta.url), 'utf8');
  const blocks = [...guide.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]).filter((b) => !/express|listen\(|document\.|https:\/\//.test(b));
  assert.ok(blocks.length >= 2);
  for (const b of blocks) await run(b.replace(/fileAdapter\(fs, '([^']+)'\)/g, (_, f) => `fileAdapter(fs, ${JSON.stringify(join(dir, f.replace(/\//g, '-')))})`));
});

test('the samples in the Hybrid DSA guide give what their comments say', async () => {
  const guide = readFileSync(new URL('../guides/hybrid-dsa.md', import.meta.url), 'utf8');
  // JavaScript: each line `c.something(...); // answer, words` must give that answer, at that point in the sample.
  const js = /```js\n([\s\S]*?)```/.exec(guide)[1], want = [];
  const code = js.replace(/^(c\.\w+\([^)]*\));(\s*\/\/ )(.*)$/gm, (line, call, gap, said) => {
    const v = /^(\{.*\}|\[.*\]|-?\d+)/.exec(said); if (!v) return line;
    want.push(Function(`return (${v[1]})`)()); return `got.push(${call});${gap}${said}`;
  });
  assert.ok(want.length >= 6);
  assert.deepEqual((await run(`const got = [];\n${code}`, 'export { got };')).got, want);
  // The language: the program runs, and its answers match a plain list.
  const { fromOmni, createLogic } = await import('../src/omnifrax_studio.js');
  const program = /```\n(app "Rules in numbers"[\s\S]*?)```/.exec(guide)[1], r = createLogic(fromOmni(program).logic).run();
  const list = Array.from({ length: 1000 }, (_, i) => 5 + 3 * i);
  assert.ok(!r.error, r.error);
  assert.equal(r.output, `["start at 5, add 3, 1000 values"]\n${list.reduce((a, b) => a + b)} ${list[9]} ${list.filter((v) => v <= 100).length}\n`);
});
