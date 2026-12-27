// The editor support in editors/vscode-omnifrax: it must know the same file endings as Omnifrax, check .omnifrax files
// against the same schema, and colour .of code with patterns that work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FORMATS } from '../src/core/formats.js';

const at = (p) => new URL(`../editors/vscode-omnifrax/${p}`, import.meta.url), json = (p) => JSON.parse(readFileSync(at(p), 'utf8'));
const pkg = json('package.json');

test('the editor opens the same file endings as Omnifrax', () => {
  const langs = pkg.contributes.languages, code = langs.find((l) => l.id === 'omnifrax'), doc = langs.find((l) => l.id === 'json');
  assert.deepEqual(code.extensions.sort(), FORMATS.of.extensions.slice().sort());
  assert.ok(doc.extensions.includes('.omnifrax'));
  assert.deepEqual(pkg.contributes.jsonValidation[0].fileMatch.sort(), FORMATS.omnifrax.extensions.filter((e) => e !== '.json').map((e) => `*${e}`).sort());
  assert.equal(pkg.version, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
});

test('the editor checks .omnifrax files against the same schema', () => {
  assert.equal(readFileSync(at(pkg.contributes.jsonValidation[0].url), 'utf8'), readFileSync(new URL('../schema/omnifrax.schema.json', import.meta.url), 'utf8'));
});

test('every colouring pattern compiles, and the words of an app and a program get colours', () => {
  const g = json(pkg.contributes.grammars[0].path), all = [];
  const walk = (o) => { if (o && typeof o === 'object') { for (const k of ['match', 'begin', 'end']) if (typeof o[k] === 'string') all.push(new RegExp(o[k], 'm')); Object.values(o).forEach(walk); } }; walk(g);
  assert.ok(all.length >= 15);
  const code = readFileSync(new URL('../docs/examples/clinic.of', import.meta.url), 'utf8') + '\nto grade with mark\n  if mark >= 80\n    give back "very good"\n  end\nend\n';
  for (const word of ['app', 'data', 'field', 'screen', 'form', 'end', 'to', 'if', 'give back']) assert.ok(all.some((r) => code.split('\n').some((line) => { const m = r.exec(line); return m && m[0].includes(word); })), word);
});
