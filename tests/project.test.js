// A whole project into Omnifrax: the lexicon of languages and the words layer it gives each file, templates read as
// pages, how each file is sorted, the project brought from memory, a .zip and a git host, project.json, the report,
// the Omni layers it is drawn with, and the omnifrax tree and migrate commands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from '../src/core/validate.js';
import { lexicon, lexiconSchema, projectSchema } from '../src/migrate/lexicon-data.js';
import { lexicalLayer, languageOf, pageOf, templateOf, LEXICAL_LANGUAGES } from '../src/migrate/lexical.js';
import { bringProject, projectTree, projectFiles, projectReport, treeText, sortPath, packageRoots, isPiece, skipFolder, LEFT_OUT, AS_WORDS } from '../src/migrate/project.js';
import { migrate } from '../src/migrate/index.js';
import { fromMemory, fromZip } from '../src/migrate/sources.js';
import { fromGitHost, parseAddress } from '../src/migrate/hosts.js';
import { zip, zipEntries } from '../src/build/zip.js';
import { validate } from '../src/core/validate.js';
import { OmniScene, squarify, camera, SIZE } from '../src/site/omni-scene.js';

const root = fileURLToPath(new URL('../', import.meta.url)), cli = join(root, 'bin/omnifrax.js');
const layer = (text, language) => lexicalLayer(text, language);
const names = (l) => l.defines.map((d) => d.name);

test('the lexicon fits its own layout, and every pattern in it works in every browser', () => {
  // The JSON file is the whole lexicon. The code reads the same, without the writing about each language.
  const full = JSON.parse(readFileSync(new URL('../schema/omnifrax-lexicon.json', import.meta.url), 'utf8'));
  assert.deepEqual(check(full, lexiconSchema), []);
  assert.deepEqual(lexicon.languages.map((l) => [l.name, l.words, l.symbols, l.logic]), full.languages.map((l) => [l.name, l.words, l.symbols, l.logic]));
  assert.ok(LEXICAL_LANGUAGES.length >= 100, `${LEXICAL_LANGUAGES.length} languages`);
  assert.equal(new Set(LEXICAL_LANGUAGES).size, LEXICAL_LANGUAGES.length, 'each language once');
  // Lookbehind fails to compile in Safari before 16.4, so a single one would stop the studio on older iPhones.
  const text = JSON.stringify(lexicon);
  assert.doesNotMatch(text, /\(\?<[=!]/);
  for (const l of lexicon.languages) for (const d of [...(l.defines || []), ...(l.uses || [])]) assert.doesNotThrow(() => new RegExp(d.pattern), `${l.name}: ${d.pattern}`);
  // Every language's lists come from its own sources, over https, with the date they were compared with them.
  for (const l of full.languages) {
    assert.ok(l.sources.length, l.name); for (const s of l.sources) assert.match(s.url, /^https:\/\/\S+$/, l.name);
    assert.match(l.checked, /^\d{4}-\d{2}-\d{2}$/, l.name);
    for (const b of [...(l.base || []), ...(l.code ? [l.code] : [])]) assert.ok(LEXICAL_LANGUAGES.includes(b), `${l.name} builds on ${b}`);
  }
  const words = lexicon.languages.reduce((n, l) => n + Object.values(l.words || {}).reduce((m, x) => m + x.length, 0), 0);
  assert.ok(words > 12_000, `${words} words`);
  assert.equal(lexicon.languages.filter((l) => !l.words && !l.base && !l.code).map((l) => l.name).join(), 'HTML', 'only markup has no words, of its own or of a language it builds on');
  for (const [k, s] of Object.entries(lexicon.shapes)) for (const e of s.examples) assert.match(e, new RegExp(`^(?:${s.pattern})$`, 'u'), `${k}: ${e}`);
});

test('words are read as each language writes them, and each decision, loop and error counts once', () => {
  const js = layer('#!/usr/bin/env node\nif (a === b && c !== d) { x ??= 1e-5; }\n', 'JavaScript');
  assert.equal(js.lines.comments, 1, 'the #! line'); assert.equal(js.tokens.numbers, 1, '1e-5 is one number');
  assert.equal(js.tokens.symbols, 9, '( === && !== ) { ??= ; }: === and the others of several marks count once');
  assert.equal(layer('#![allow(dead_code)]\nfn main() {}\n', 'Rust').lines.comments, 0, 'an attribute, not #!');
  const ts = layer('let n: number = 0; const ok: boolean = true;\n', 'TypeScript');
  assert.deepEqual([ts.tokens.keywords, ts.tokens.types, ts.tokens.literals], [2, 2, 1]);
  const cobol = layer('       100-MAIN.\n           IF WS-COUNT-1 > 0\n              PERFORM 200-LOOP UNTIL WS-DONE\n           END-IF.\n', 'COBOL');
  assert.deepEqual([cobol.tokens.keywords, cobol.tokens.names, cobol.logic.branches, cobol.logic.loops], [4, 4, 1, 1], 'END-IF is one word, and PERFORM a call');
  const fortran = layer('do i = 1, 10\n  if (x .and. y) then\n  end if\nend do\ndo while (z)\nend do\n', 'Fortran');
  assert.deepEqual(fortran.logic, { branches: 1, loops: 2, errors: 0 }, 'END IF and END DO close what was counted');
  assert.deepEqual(layer('for I in 1 .. 10 loop\n  case X is\n    when 1 => null;\n    when others => null;\n  end case;\nend loop;\n', 'Ada').logic, { branches: 2, loops: 1, errors: 0 });
  assert.deepEqual(layer('CREATE TABLE IF NOT EXISTS t (id SERIAL);\nDROP VIEW IF EXISTS v;\nSELECT CASE WHEN a THEN 1 WHEN b THEN 2 END FROM t;\n', 'SQL').logic.branches, 2, 'IF NOT EXISTS decides nothing');
  assert.deepEqual(layer('For Each x In xs\n  If x Then Exit For\nNext\nTry\nCatch e As Exception\nEnd Try\n', 'Visual Basic').logic, { branches: 1, loops: 1, errors: 2 });
  const ps = layer('if ($a -eq $b) { Get-ChildItem | ForEach-Object { $_ } }\n', 'PowerShell');
  assert.deepEqual([ps.logic.loops, ps.tokens.keywords], [0, 2], 'ForEach-Object is a name, -eq a word');
  assert.deepEqual(layer('(defun f (x &optional y)\n  (let* ((z 1)) (when (null x) (error "no"))))\n', 'Common Lisp').logic, { branches: 1, loops: 0, errors: 1 });
  assert.equal(layer('##[ a doc\nover lines ]##\nproc f() = discard\n', 'Nim').lines.comments, 2);
  const ejs = layer('<% if (user) { %><p><%= user.name %></p><% } %>\n<%# a note %>\n<% for (const t of tasks) { %><li></li><% } %>\n', 'EJS');
  assert.deepEqual([ejs.lines.comments, ejs.logic.branches, ejs.logic.loops], [1, 1, 1], 'a template\'s tags hold JavaScript');
  assert.deepEqual(names(layer('def match(x):\n    match x:\n        case 1: pass\n', 'Python')), ['match'], 'a soft keyword can name a function');
  // A page that starts an app written in TypeScript: the app is read as words, a known part, and the page says so.
  const tsx = migrate('<div id="root"></div><script type="module" src="/src/main.tsx"></script>', { language: 'html', scripts: () => ({ words: 'TypeScript' }) });
  assert.deepEqual(tsx.notes.map((n) => n.level), ['check']); assert.match(tsx.notes[0].text, /starts its code from \/src\/main\.tsx, written in TypeScript/);
  // What else a page loads is known: another site's library, a script its framework serves, and one the project leaves
  // out. A Flask or Django page finds its own scripts under /static/.
  const cdn = migrate('<script src="https://cdn.example.com/lib/jquery.min.js"></script><script src="_framework/blazor.web.js"></script><script src="vendor/sortable.min.js"></script><script src="missing.js"></script>', { language: 'html', scripts: (src) => (src.startsWith('vendor') ? { left: 'folders' } : null) });
  assert.deepEqual(cdn.notes.map((n) => n.level), ['check', 'check', 'check', 'gap']);
  assert.match(cdn.notes[0].text, /another site's code \(cdn\.example\.com\)/); assert.match(cdn.notes[1].text, /Blazor serves/); assert.match(cdn.notes[2].text, /a folder of other people's code/);
  assert.match(pageOf('<script src="{{ url_for(\'static\', filename=\'js/app.js\') }}"></script><link href="{% static \'site.css\' %}">', 'Jinja').html, /src="\/static\/js\/app\.js".*href="\/static\/site\.css"/);
  // The examples the guides give still hold.
  assert.deepEqual(layer('func main() {\n\tfor i := 0; i < 3; i++ {}\n}', 'Go').logic, { branches: 0, loops: 1, errors: 0 });
  assert.deepEqual(layer('let n: number = 1;', 'TypeScript').tokens, { keywords: 1, types: 1, literals: 0, names: 1, numbers: 1, texts: 0, symbols: 3 });
});

test('each file is read as words in its own language: comments, texts and logic apart from code', () => {
  const js = layer('// add them\nconst re = /a\\/b/g, x = a / b / c;\nfunction add(a, b) {\n  if (a) { for (;;) break; }\n  return a + b;\n}\nclass Box {}\nimport y from "y";\n', 'JavaScript');
  assert.deepEqual(js.lines, { code: 7, comments: 1, blank: 0 });
  assert.equal(js.tokens.texts, 2, 'the regex and the import, not the division');
  assert.deepEqual(names(js), ['add', 'Box']); assert.deepEqual(js.uses, ['y']);
  assert.equal(js.logic.branches, 1); assert.equal(js.logic.loops, 1);

  const py = layer('def total(xs):\n    """Adds them.\n    All of them."""\n    try:\n        return sum(xs)\n    except ValueError:\n        raise\n', 'Python');
  assert.equal(py.lines.comments, 2, 'a docstring is a comment'); assert.equal(py.logic.errors, 3); assert.deepEqual(names(py), ['total']);

  const rust = layer('/* outer /* inner */ still */\nfn main() {\n    let s = r#"a "quoted" */ word"#;\n}\n', 'Rust');
  assert.deepEqual(rust.lines, { code: 3, comments: 1, blank: 0 }, 'block comments nest in Rust, and raw strings hold anything');
  const go = layer('package main\n\nimport (\n\t"fmt"\n)\n\ntype User struct{}\n\nfunc (u *User) Hello() {}\n\nfunc main() { fmt.Println("hi") }\n', 'Go');
  assert.deepEqual(names(go), ['main', 'User', 'Hello', 'main']); assert.ok(go.uses.includes('fmt'));
  const cpp = layer('class Stack {\n public:\n  int size() const { return n; }\n};\n', 'C++');
  assert.ok(names(cpp).includes('size'), 'an inline method');
  const rb = layer('x = <<~TEXT\n  end of it\nTEXT\n=begin\nnot code\n=end\nputs x\n__END__\ndata here\n', 'Ruby');
  assert.deepEqual(rb.lines, { code: 4, comments: 5, blank: 0 }, 'the heredoc is text in the code; =begin to =end, and __END__ on, are not code');
  const ex = layer('defmodule Shop do\n  @moduledoc """\n  The shop.\n  """\n  def open, do: :ok\nend\n', 'Elixir');
  assert.deepEqual(ex.lines, { code: 4, comments: 2, blank: 0 }, 'the @moduledoc line is code; the doc under it is not'); assert.deepEqual(names(ex), ['Shop', 'open']);
  const sql = layer("CREATE TABLE task (title TEXT DEFAULT 'it''s');\n-- note\nCREATE VIEW open_tasks AS SELECT * FROM task;\n", 'SQL');
  assert.deepEqual(names(sql), ['task', 'open_tasks']); assert.equal(sql.lines.comments, 1);
  const cobol = layer('       IDENTIFICATION DIVISION.\n      * a comment in column 7\n       PROGRAM-ID. HELLO.\n', 'COBOL');
  assert.equal(cobol.lines.comments, 1); assert.deepEqual(names(cobol), ['HELLO']);
  const nb = layer(JSON.stringify({ cells: [{ cell_type: 'markdown', source: ['# Notes'] }, { cell_type: 'code', source: ['import pandas\n', 'def load():\n', '    pass\n'] }] }), 'Jupyter notebooks');
  assert.deepEqual(names(nb), ['load']); assert.deepEqual(nb.uses, ['pandas']);
  // Every layer fits the layout project.json gives it.
  for (const l of [js, py, rust, go, cpp, rb, ex, sql, cobol, nb]) assert.deepEqual(check(l, projectSchema.$defs.node.properties.lexical), [], l.language);
});

test('a file\'s language comes from its name, and from its first lines when two languages share an ending', () => {
  assert.equal(languageOf('lib/a.m', '#import <Foundation/Foundation.h>\n@interface A : NSObject\n@end\n'), 'Objective-C');
  assert.equal(languageOf('lib/a.m', 'x = 1:10;\nplot(x, x.^2);\n'), 'MATLAB');
  assert.equal(languageOf('lib/a.m'), 'MATLAB', 'with nothing to go on, the one that needs no sniffing');
  assert.equal(languageOf('force-app/Task.cls', 'public with sharing class Task {\n}\n'), 'Apex');
  assert.equal(languageOf('resources/views/home.blade.php'), 'Blade');
  assert.equal(languageOf('views/index.html.erb'), 'ERB');
  assert.equal(languageOf('Rakefile'), 'Ruby'); assert.equal(languageOf('ci/Jenkinsfile'), 'Groovy');
  assert.equal(languageOf('src/App.tsx'), 'TypeScript');
  assert.equal(languageOf('notes.unknown'), null);
});

test('a page written as a template keeps its HTML, with the name of each value its tags wrote', () => {
  assert.equal(templateOf('{% extends "base.html" %}{% block x %}{{ title }}{% endblock %}'), 'Jinja');
  assert.equal(templateOf('---\nlayout: post\n---\n<h1>{{ page.title }}</h1>{% include nav.html %}'), 'Liquid');
  assert.equal(templateOf('<ul>{{#each tasks}}<li>{{this}}</li>{{/each}}</ul>'), 'Handlebars');
  assert.equal(templateOf('<li><%= task.title %></li>'), 'EJS');
  assert.equal(templateOf('<div id="app"><p v-if="ok">{{ message }}</p></div>'), null, 'a page Vue fills in, in the browser');
  assert.equal(templateOf('<h1>Plain</h1>'), null);
  const ejs = pageOf('<h1>Tasks</h1>\n<% tasks.forEach((t) => { %><li><%= t.title %></li><% }) %>', 'EJS');
  assert.match(ejs.html, /<li>Title<\/li>/); assert.equal(ejs.tags, 3); assert.equal(ejs.fills, 1); assert.deepEqual(ejs.filled, ['Title']);
  const blade = pageOf('<h1>{{ $title }}</h1> <a href="mailto:me@example.com">Mail</a> @if($x) yes @endif', 'Blade');
  assert.match(blade.html, /<h1>Title<\/h1>/); assert.match(blade.html, /me@example\.com/, 'an address is not a directive');
  const php = pageOf('<h1><?php echo $name; ?></h1><p>Hello</p>', 'PHP');
  assert.equal(php.html, '<h1>Name</h1><p>Hello</p>');
  // Razor (from davidfowl/TodoApi): the C# in @code goes whole, past the braces in it and in its texts, and so do
  // Blazor's own attributes and the else between two blocks. @UserName writes a value.
  const razor = pageOf('@page "/"\n@if (User != null)\n{\n  <p>Hi <b>@UserName</b></p>\n  <button class="btn" @onclick="@Save">Save</button>\n}\nelse\n{\n  <p>Log in</p>\n}\n\n@code {\n  string UserName = "{";\n  void Save() { if (ok) { Send(); } }\n}\n', 'Razor');
  assert.doesNotMatch(razor.html, /else|string|void|Send|@|=""/); assert.match(razor.html, /<b>User name<\/b>/); assert.match(razor.html, /<button class="btn">Save<\/button>/); assert.match(razor.html, /<p>Log in<\/p>/);
});

test('no pattern of the lexicon or of the converters takes long on text made to slow it down', () => {
  // Patterns that can match the same text in many ways take minutes on the wrong line (it happened: see the test
  // below). Every language and every converter gets lines made for that; each must be done within a second or so.
  const n = 800, lines = {
    words: 'ab '.repeat(n) + '(', spaces: ' '.repeat(n * 2) + 'x(', dots: 'a.'.repeat(n) + '!', quotes: '"'.repeat(n) + 'x', braces: '{'.repeat(n) + 'x',
    names: '<a ' + 'bcdefghij '.repeat(n / 10) + '=">', ats: '@a'.repeat(n) + '(', mixed: 'x = "a" + \'b\' + `c` + /d/ + (e) + [f] + {g} + <h> + @i + $j + #k\n'.repeat(n / 20),
  };
  // Each takes under 0.1 s. One that takes longer is timed again, so that a computer busy with other work doesn't fail
  // it: a pattern that is really slow is slow both times.
  const once = (fn) => { const t0 = performance.now(); try { fn(); } catch { /* only the time counts */ } return performance.now() - t0; };
  const slow = [], time = (what, fn) => { if (once(fn) > 1500) { const ms = once(fn); if (ms > 1500) slow.push(`${what}: ${Math.round(ms)} ms`); } };
  for (const [k, t] of Object.entries(lines)) {
    for (const name of LEXICAL_LANGUAGES) { time(`${name} words, ${k}`, () => lexicalLayer(t, name)); time(`${name} page, ${k}`, () => pageOf(t, name)); }
    for (const language of ['javascript', 'python', 'java', 'c', 'php', 'html', 'sql', 'basic', 'cobol', 'omnifrax']) time(`${language} converted, ${k}`, () => migrate(t, { language }));
    time(`template, ${k}`, () => templateOf(t));
  }
  assert.deepEqual(slow, []);
});

test('a tag that doesn\'t close as it should is read at once, and the page around it still comes over', () => {
  // The old tag pattern tried every way to split the names before ="", which took minutes for this one line.
  const t0 = performance.now(), r = migrate(`<main><h1>Tasks</h1><TodoApp ${'CurrentUserNameHere="" '.repeat(12)}="" /><p>After it</p></main>`, { language: 'html' });
  assert.ok(performance.now() - t0 < 2000, `took ${Math.round(performance.now() - t0)} ms`);
  assert.equal(r.doc.screens[0].title, 'Tasks'); assert.ok(JSON.stringify(r.doc.screens[0].show).includes('After it'));
});

test('each file of a project is sorted by its path: converted, read as words, read for the description, or left out', () => {
  const use = (p, size) => { const s = sortPath(p, size); return [s.use, s.group || s.language, s.template].filter(Boolean).join(' '); };
  assert.equal(use('src/app.js'), 'code javascript');
  assert.equal(use('views/list.ejs'), 'code html EJS');
  assert.equal(use('views/partials/header.ejs'), 'words EJS');
  assert.equal(use('app/views/tasks/_form.html.erb'), 'words ERB');
  assert.equal(use('resources/views/home.blade.php'), 'code html Blade');
  assert.equal(use('legacy/lib.php'), 'code php', 'PHP is converted; a PHP page is found once it is read');
  assert.equal(use('include/util.h'), 'words C'); assert.equal(use('copy/REC.cpy'), 'words COBOL');
  assert.equal(use('server/main.go'), 'words Go'); assert.equal(use('web/App.vue'), 'code html Vue');
  assert.equal(use('README.md'), 'about'); assert.equal(use('docs/README.md'), 'skip writing');
  assert.equal(use('node_modules/x/index.js'), 'skip folders'); assert.equal(use('src/node_modules/x.js'), 'skip folders');
  assert.equal(use('build/out.js'), 'skip folders'); assert.equal(use('src/build/out.js'), 'code javascript', 'build is left out only at the top');
  assert.equal(use('config/.env.production'), 'skip secrets'); assert.equal(use('keys/server.pem'), 'skip secrets');
  assert.equal(use('requirements.txt'), 'skip settings'); assert.equal(use('Makefile'), 'skip settings');
  assert.equal(use('gradlew'), 'skip settings'); assert.equal(use('gradlew.bat'), 'skip settings', 'not read as Batch'); assert.equal(use('mvnw.cmd'), 'skip settings');
  assert.equal(use('public/app.min.js'), 'skip made'); assert.equal(use('img/logo.png'), 'skip pictures');
  assert.equal(use('big/data.js', 3_000_000), 'skip large'); assert.equal(sortPath('big/data.js', 3_000_000).language, 'javascript', 'its language is still known');
  assert.equal(use('bin/run'), 'look');
  assert.ok(isPiece('templates/base.html') && isPiece('src/routes/+layout.svelte') && !isPiece('templates/done.html'));
  // Inside the folder a site serves, other people's code: wwwroot/lib as ASP.NET keeps it, public/vendor, bootstrap/dist.
  assert.equal(use('Todo.Web/wwwroot/bootstrap/dist/js/bootstrap.js'), 'skip folders'); assert.equal(sortPath('Todo.Web/wwwroot/bootstrap/dist/js/bootstrap.js').folder, 'Todo.Web/wwwroot/bootstrap/dist/');
  assert.equal(use('wwwroot/lib/jquery/jquery.js'), 'skip folders'); assert.equal(use('public/vendor/chart.js'), 'skip folders');
  assert.equal(use('src/lib/tasks.js'), 'code javascript', 'a lib folder of the project\'s own'); assert.equal(use('static/js/app.js'), 'code javascript');
  assert.ok(skipFolder('site/wwwroot/lib') && skipFolder('public/vendor') && !skipFolder('src/lib') && !skipFolder('public/js') && !skipFolder('public'));
});

test('tests, tools, settings, offline workers, generated code and test reports are known for what they are', async () => {
  const use = (p, roots) => { const s = sortPath(p, 0, roots); return [s.use, s.group || s.language, s.tool && 'tool'].filter(Boolean).join(' '); };
  assert.equal(use('test-results/run-1.html'), 'skip folders'); assert.equal(use('web/playwright-report/index.html'), 'skip folders');
  assert.equal(use('scripts/e2e.mjs'), 'code javascript tool'); assert.equal(use('src/scripts/app.js'), 'code javascript', 'scripts holds tools only at the top of a package');
  assert.equal(use('test/unit/specs/Hello.spec.js'), 'code javascript tool'); assert.equal(use('src/board.test.ts'), 'words TypeScript tool');
  assert.equal(use('src/test/java/shop/TaskTests.java'), 'code java tool'); assert.equal(use('src/main/java/shop/Latest.java'), 'code java', 'Latest isn\'t a test class');
  assert.equal(use('tests/test_app.py'), 'code python tool'); assert.equal(use('server/main_test.go'), 'words Go tool'); assert.equal(use('manage.py'), 'code python tool');
  assert.equal(use('vite.config.ts'), 'skip settings'); assert.equal(use('webpack.prod.conf.js'), 'skip settings'); assert.equal(use('src/config.js'), 'code javascript', 'config.js alone may be the app\'s own');
  assert.equal(use('config/database.php'), 'skip settings'); assert.equal(use('src/config/routes.js'), 'code javascript', 'config is settings only at the top of a package');
  assert.equal(use('public/sw.js'), 'skip worker'); assert.equal(use('api/user.pb.go'), 'skip made'); assert.equal(use('app/models_pb2.py'), 'skip made'); assert.equal(use('Form1.Designer.cs'), 'skip made');
  // A package inside the project has a top of its own, as a Vue app in a folder of a larger project does.
  const roots = packageRoots(['README.md', 'vue-app/package.json', 'vue-app/build/build.js', 'api/pom.xml']);
  assert.deepEqual([...roots].sort(), ['', 'api', 'vue-app']);
  assert.equal(use('vue-app/build/build.js', roots), 'skip folders'); assert.equal(use('api/target/App.class', roots), 'skip folders');
  assert.equal(use('vue-app/config/index.js', roots), 'skip settings'); assert.equal(use('vue-app/scripts/release.js', roots), 'code javascript tool');
  assert.equal(use('vue-app/build/build.js'), 'code javascript', 'without its package.json, build is a folder like any other');

  const r = await bringProject(fromMemory([
    { path: 'package.json', text: '{"name":"air-board","scripts":{"test:e2e":"node scripts/e2e.mjs"}}' },
    { path: 'index.html', text: '<!doctype html><title>Board</title><h1>Board</h1><script src="scripts/board.js"></script>' },
    { path: 'scripts/board.js', text: 'function area(w, h) { return w * h; }\nconsole.log(area(2, 3));\n' },
    { path: 'scripts/e2e.mjs', text: 'import { chromium } from "playwright";\nconst b = await chromium.launch();\nawait b.close();\n' },
    { path: 'src/board.test.js', text: 'test("adds", () => { expect(1 + 1).toBe(2); });\n' },
    { path: 'vite.config.js', text: 'export default { server: { port: 3000 } };\n' },
    { path: 'public/sw.js', text: "self.addEventListener('install', (e) => e.waitUntil(caches.open('v1')));\n" },
    { path: 'public/offline.js', text: "self.addEventListener('fetch', (e) => e.respondWith(caches.match(e.request)));\n" },
    { path: 'public/wasm/vision.js', text: 'var Module = typeof Module != "undefined" ? Module : {};\n' },
    { path: 'public/wasm/vision.wasm', bytes: new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0]) },
    { path: 'src/glue.js', text: 'var ENVIRONMENT_IS_WEB = typeof window == "object";\nvar HEAPU8;\n' },
    { path: 'src/queries.js', text: '// Code generated by sqlc. DO NOT EDIT.\nexport const all = "SELECT 1";\n' },
    { path: 'src/helper.js', text: '// This file was generated by Claude, and read by hand.\nfunction twice(x) { return x * 2; }\nconsole.log(twice(2));\n' },
    { path: 'src/id.js', text: '// The id is auto-generated by the database.\nfunction id(x) { return x; }\nconsole.log(id(1));\n' },
    { path: 'test-results/run-1.html', text: '<h1>Passed</h1>' },
  ], { name: 'air-board' }));
  const f = (p) => r.files.find((x) => x.path === p);
  assert.equal(f('scripts/board.js').use, 'done', 'a script the page loads comes with it, even in a folder called scripts');
  assert.equal(f('scripts/board.js').into, r.main.file); assert.ok(!f('scripts/board.js').tool);
  assert.deepEqual([f('scripts/e2e.mjs').use, f('scripts/e2e.mjs').language, f('scripts/e2e.mjs').tool], ['words', 'JavaScript', true]);
  assert.equal(f('src/board.test.js').use, 'words'); assert.ok(f('scripts/e2e.mjs').lexical, 'a tool still has its words layer');
  for (const [p, group] of [['vite.config.js', 'settings'], ['public/sw.js', 'worker'], ['public/offline.js', 'worker'], ['public/wasm/vision.js', 'made'], ['src/glue.js', 'made'], ['src/queries.js', 'made']]) assert.equal(f(p).group, group, p);
  assert.equal(f('src/helper.js').use, 'done', 'code an AI assistant helped write is the project\'s own'); assert.equal(f('src/id.js').use, 'done', 'a comment about an id says nothing of the file');
  assert.ok(!r.files.some((x) => x.path.startsWith('test-results/') && x.use !== 'skip'));
  assert.ok(!r.main.from.some((p) => p.startsWith('test-results/')), 'a test report isn\'t a page of the app');
  assert.equal(r.words.find((g) => g.key === 'tool:JavaScript').why, AS_WORDS.tool);
  assert.ok(r.left.some((g) => g.group === 'worker' && g.title === LEFT_OUT.worker[0]));
  assert.match(projectReport(r), /Offline workers/);
  // A project that is nothing but scripts is converted all the same: they are what it is.
  const only = await bringProject(fromMemory([{ path: 'README.md', text: '# Backups\n' }, { path: 'scripts/backup.py', text: 'print("backed up")\n' }], { name: 'backups' }));
  assert.equal(only.main?.from[0], 'scripts/backup.py');
});

test('a library copied into a project, such as Bootstrap, is left out; the project\'s own scripts are converted', async () => {
  const banner = '/*!\n  * Bootstrap v5.1.0 (https://getbootstrap.com/)\n  * Copyright 2011-2021 The Bootstrap Authors\n  * Licensed under MIT\n  */\n(function () { var a = 1; })();\n';
  const react = '/** @license React v17.0.2\n * react.development.js\n *\n * Copyright (c) Facebook, Inc. and its affiliates.\n */\nvar x = 1;\n';
  const own = '/**\n * Adds two numbers. Version 1.2.3 of the shop.\n */\nfunction add(a, b) { return a + b; }\nconsole.log(add(1, 2));\n';
  const r = await bringProject(fromMemory([{ path: 'js/bootstrap.js', text: banner }, { path: 'js/react.js', text: react }, { path: 'js/add.js', text: own }], { name: 'shop' }));
  const f = (p) => r.files.find((x) => x.path === p);
  assert.equal(f('js/bootstrap.js').group, 'library'); assert.equal(f('js/react.js').group, 'library');
  assert.equal(f('js/add.js').use, 'done', 'a comment with a version in it isn\'t a banner');
  assert.equal(r.left[0].title, LEFT_OUT.library[0]);
});

test('a page finds the scripts it loads in another part of the project, and says what each one is', async () => {
  // Vite serves client/index.html from its own folder; a Blazor page's <base href="/"> serves the client's wwwroot.
  const r = await bringProject(fromMemory([
    { path: 'client/index.html', text: '<div id="root"></div><script type="module" src="/src/main.ts"></script>' },
    { path: 'client/src/main.ts', text: 'const n: number = 1;\nconsole.log(n);\n' },
    { path: 'Web.Server/App.razor', text: '<h1>Todos</h1>\n<script src="bootstrap/dist/js/bootstrap.bundle.min.js"></script>\n' },
    { path: 'Web.Client/wwwroot/bootstrap/dist/js/bootstrap.bundle.min.js', text: '(function () {})();\n' },
  ], { name: 'todos' }));
  const said = (doc) => [doc.main, ...doc.parts].flatMap((d) => d.doc.origin.notes).filter((n) => n.level !== 'info');
  assert.deepEqual([r.counts.gaps, r.counts.checks], [0, 2]);
  const texts = said(r).map((n) => n.text).join('\n');
  assert.match(texts, /client\/index\.html: The page starts its code from \/src\/main\.ts, written in TypeScript/);
  assert.match(texts, /Web\.Server\/App\.razor: The page loads bootstrap\/dist\/js\/bootstrap\.bundle\.min\.js from a folder of other people's code/);
  // Two files that end the same way: the page can't tell which it means, so it says so.
  const two = await bringProject(fromMemory([
    { path: 'site/index.html', text: '<h1>Shop</h1><script src="js/cart.js"></script>' },
    { path: 'one/js/cart.js', text: 'console.log(1);\n' }, { path: 'two/js/cart.js', text: 'console.log(2);\n' },
  ], { name: 'shop' }));
  assert.ok(said(two).some((n) => n.level === 'gap' && /site\/index\.html: The page loads other code \(js\/cart\.js\)/.test(n.text)));
});

/** A project with a little of everything: pages and templates, SQL, programs, other languages, and files to leave out. */
const PROJECT = [
  ['README.md', '# Corner Tasks\n\nA small app to keep the tasks of a corner shop, with the staff who do them.\n'],
  ['package.json', '{"name":"corner-tasks","description":"Tasks for a corner shop"}'],
  ['index.html', '<!doctype html><html><head><title>Tasks</title><script src="/js/app.js"></script></head><body><h1>Tasks</h1><a href="about.html">About</a><form id="task"><input name="title" required><button>Add</button></form></body></html>'],
  ['about.html', '<html><body><h1>About us</h1><p>We keep the shop tidy.</p></body></html>'],
  ['public/js/app.js', 'function add(a, b) { return a + b; }\nconsole.log(add(2, 3));\n'],
  ['views/list.ejs', '<h1>Your tasks</h1>\n<ul><% tasks.forEach(function (t) { %><li><%= t.title %></li><% }) %></ul>\n'],
  ['views/partials/header.ejs', '<header><%= title %></header>\n'],
  ['templates/base.html', '<html>{% block content %}{% endblock %}</html>'],
  ['templates/done.html', '{% extends "base.html" %}{% block content %}<h1>{{ title }}</h1><ul>{% for t in tasks %}<li>{{ t.name }}</li>{% endfor %}</ul>{% endblock %}'],
  ['db/schema.sql', 'CREATE TABLE task (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done BOOLEAN DEFAULT 0);\n'],
  ['report.py', 'def total(xs):\n    """Sum them."""\n    return sum(xs)\n\nprint(total([1, 2, 3]))\n'],
  ['server/main.go', 'package main\n\nimport "fmt"\n\nfunc main() {\n\tfor i := 0; i < 3; i++ {\n\t\tif i > 1 { fmt.Println(i) }\n\t}\n}\n'],
  ['native/util.h', 'int twice(int x);\n'],
  ['legacy/page.php', '<html><body><h1><?php echo $title; ?></h1><p>Welcome back to the shop.</p><ul><?php foreach ($tasks as $t): ?><li><?= $t["title"] ?></li><?php endforeach; ?></ul></body></html>'],
  ['scripts/deploy', '#!/usr/bin/env bash\ndeploy() { echo "deploying"; }\ndeploy\n'],
  ['scripts/seed', '#!/usr/bin/env node\nconsole.log("seeded");\n'],
  ['styles/site.css', 'body { color: red }'],
  ['.env', 'SECRET=1'],
  ['node_modules/left-pad/index.js', 'module.exports = 1'],
];
const memory = () => fromMemory(PROJECT.map(([path, text]) => ({ path, text })), { name: 'corner-tasks' });

test('a whole project goes up through the layers: its pages, templates and tables become one app, and the rest is read as words', async () => {
  const steps = {};
  const r = await bringProject(memory(), { at: new Date('2026-12-29T10:00:00Z'), onProgress: (p) => { steps[p.step] = (steps[p.step] || 0) + 1; if (p.step === 'list') assert.equal(p.files.length, PROJECT.length); } });
  assert.deepEqual(Object.keys(steps), ['list', 'read', 'words', 'convert']);
  assert.equal(r.title, 'Corner Tasks'); assert.equal(r.about, 'Tasks for a corner shop');
  assert.equal(r.main.kind, 'app'); assert.equal(validate(r.main.doc).length, 0);
  for (const p of ['index.html', 'about.html', 'public/js/app.js', 'views/list.ejs', 'templates/done.html', 'legacy/page.php', 'db/schema.sql']) assert.ok(r.main.from.includes(p), p);
  assert.deepEqual(r.parts.map((d) => d.from[0]).sort(), ['report.py'], 'the scripts are tools: read as words');
  const file = (p) => r.files.find((f) => f.path === p);
  assert.equal(file('templates/done.html').template, 'Jinja'); assert.equal(file('legacy/page.php').template, 'PHP');
  assert.equal(file('views/partials/header.ejs').use, 'words'); assert.equal(file('templates/base.html').use, 'words');
  assert.equal(file('scripts/deploy').language, 'Shell'); assert.deepEqual(file('scripts/deploy').lexical.defines.map((d) => d.name), ['deploy']);
  assert.equal(file('server/main.go').lexical.logic.loops, 1);
  assert.deepEqual(r.words.map((g) => g.key).sort(), ['Go', 'included:C', 'piece:EJS', 'piece:Jinja', 'tool:JavaScript', 'tool:Shell']);
  assert.equal(file('scripts/seed').language, 'JavaScript'); assert.equal(r.words.find((g) => g.key === 'tool:Shell').why, AS_WORDS.tool);
  assert.deepEqual(r.counts, { files: 19, brought: 8, words: 6, about: 2, failed: 0, left: 3, gaps: r.counts.gaps, checks: r.counts.checks });
  // A template page tells what was taken out of it, and the screen it became isn't named after a value it wrote.
  const notes = r.main.doc.origin.notes.map((n) => n.text);
  assert.ok(notes.some((t) => /views\/list\.ejs: This page is an EJS template/.test(t)));
  assert.ok(notes.some((t) => /legacy\/page\.php: The PHP in this page runs on the server/.test(t)));
  const titles = r.main.doc.screens.map((s) => s.title);
  assert.ok(titles.includes('Your tasks') && titles.includes('Done') && !titles.includes('Title'), titles.join(', '));

  // project.json: the tree, every file's layer, and the languages.
  const p = projectTree(r);
  assert.deepEqual(check(p, projectSchema), []);
  assert.deepEqual(p.layers.map((l) => l.files), [19, 16, 8, 7]);
  assert.equal(p.tree.children.find((n) => n.name === 'node_modules').files, 1, 'a folder left out is counted, not listed');
  const go = p.languages.find((l) => l.language === 'Go'); assert.equal(go.words, 1); assert.ok(go.code >= 7);
  const text = treeText(p);
  assert.match(text, /├── db\/\n│   └── schema\.sql {2}→ corner_tasks\.omnifrax/);
  assert.match(text, /main\.go {2}\(read as words: Go, defines 2\)/, 'package main and func main');
  assert.match(text, /\.env {2}\(left out: Keys, certificates and passwords\)/);
  assert.match(treeText(p, 5), /… and \d+ more files and folders\. Every one is in project\.json\./);
  // The report, and the files that are written.
  const report = projectReport(r);
  for (const head of ['## In short', '## The app', '## Parts', '## Languages', '## Read as words', '## Left out', '## Next steps', '## Every file']) assert.ok(report.includes(head), head);
  const out = await projectFiles(r);
  assert.deepEqual(Object.keys(out).sort(), ['MIGRATION.md', 'corner_tasks.md', 'corner_tasks.omnifrax', 'parts/report.omnifrax', 'project.json'].sort());
  assert.deepEqual(JSON.parse(out['project.json']), JSON.parse(JSON.stringify(p)));
});

test('a .zip brings the same project, without its top folder, and a file that climbs out of it is left out', async () => {
  const bytes = zip(Object.fromEntries(PROJECT.map(([p, t]) => [`corner-tasks-main/${p}`, t])));
  const a = await bringProject(fromZip(bytes, { name: 'corner-tasks-main' })), b = await bringProject(memory());
  assert.deepEqual(a.files.map((f) => [f.path, f.use]), b.files.map((f) => [f.path, f.use]));
  assert.throws(() => zip({ '../x.txt': 'no' }), /can't go in a zip/, 'Omnifrax never writes one');
  // A zip made elsewhere: the same name, twice in it (in the entry and in the list at its end), changed to one that climbs out.
  const evil = new Uint8Array(zip({ 'ok.txt': 'fine', 'kept.txt': 'kept' }));
  for (let i = Buffer.from(evil).indexOf('ok.txt'); i >= 0; i = Buffer.from(evil).indexOf('ok.txt', i + 1)) evil.set(Buffer.from('../bad'), i);
  assert.ok(zipEntries(evil).some((e) => e.path === '../bad'));
  const source = fromZip(evil);
  assert.deepEqual(source.list().map((f) => f.path), ['kept.txt']);
  assert.match(source.notes[0].text, /1 file in the \.zip pointed outside it, so it was left out/);
});

test('the address of a project on each host is understood', () => {
  const p = (x) => { const a = parseAddress(x, { bare: true }); return a && [a.kind, a.parts?.join('/'), a.ref || '', a.folder || ''].join(' '); };
  assert.equal(p('https://github.com/owner/project'), 'github owner/project  ');
  assert.equal(p('https://github.com/owner/project/tree/main/web'), 'github owner/project main web');
  assert.equal(p('owner/project'), 'github owner/project  ');
  assert.equal(p('https://gitlab.com/group/sub/project/-/tree/dev/src'), 'gitlab group/sub/project dev src');
  assert.equal(p('https://bitbucket.org/team/project/src/main/app'), 'bitbucket team/project main app');
  assert.equal(p('https://codeberg.org/owner/project/src/branch/main/docs'), 'gitea owner/project main docs');
  assert.equal(p('git@github.com:owner/project.git'), 'github owner/project  ');
  assert.equal(parseAddress('./local/folder', { bare: true }), null);
});

test('a project on GitHub is read with two questions and one request a file, and nothing is sent anywhere else', async () => {
  const asked = [], files = Object.fromEntries(PROJECT.map(([p, t]) => [p, t]));
  const fake = async (url) => {
    asked.push(url); const u = new URL(url);
    if (u.host === 'api.github.com' && u.pathname === '/repos/owner/corner') return Response.json({ name: 'corner', description: 'Tasks for a corner shop', default_branch: 'main' });
    if (u.host === 'api.github.com' && u.pathname === '/repos/owner/corner/git/trees/main') return Response.json({ truncated: false, tree: PROJECT.map(([path, t]) => ({ path, type: 'blob', size: t.length })) });
    const raw = u.host === 'raw.githubusercontent.com' && decodeURIComponent(u.pathname.replace('/owner/corner/main/', ''));
    return raw && Object.hasOwn(files, raw) ? new Response(files[raw]) : new Response('no', { status: 404 });
  };
  const r = await bringProject(await fromGitHost('https://github.com/owner/corner', { fetch: fake }));
  assert.equal(r.host, 'GitHub'); assert.equal(r.address, 'https://github.com/owner/corner'); assert.equal(r.main.kind, 'app');
  assert.ok(asked.every((u) => /^https:\/\/(api\.github\.com|raw\.githubusercontent\.com)\//.test(u)));
  assert.ok(!asked.some((u) => /\.env|node_modules|site\.css/.test(u)), 'secrets, dependencies and styles are never asked for');
  await assert.rejects(fromGitHost('https://github.com/owner/missing', { fetch: fake }), /no public project there/);
});

test('GitLab and Codeberg give a project as one .zip, two questions in all, and each file is asked for when they can\'t', async () => {
  // Since 2026, GitLab.com answers 60 questions an hour without signing in. One for each file would use them up at once.
  const archive = zip(Object.fromEntries(PROJECT.map(([p, t]) => [`corner-main-1a2b/${p}`, t]))), files = Object.fromEntries(PROJECT);
  const host = (zipAnswer, { limited = false } = {}) => {
    const asked = [], modes = [];
    const fake = async (url, init = {}) => {
      asked.push(url); const u = new URL(url), path = decodeURIComponent(u.pathname);
      if (path === '/api/v4/projects/shop/corner' || path === '/api/v1/repos/shop/corner') return Response.json({ name: 'corner', description: 'Tasks', default_branch: 'main' });
      if (limited) return new Response('slow down', { status: 429, headers: { 'ratelimit-name': 'unauthenticated_traffic_per_ip', 'retry-after': '3600' } });
      if (path.endsWith('/repository/archive.zip') || path === '/api/v1/repos/shop/corner/archive/main.zip') { modes.push(init.mode || 'cors'); return zipAnswer(); }
      if (path === '/api/v4/projects/shop/corner/repository/tree') return Response.json(u.searchParams.get('page') === '1' ? PROJECT.map(([p]) => ({ path: p, type: 'blob' })) : []);
      const one = /\/repository\/files\/(.+)\/raw$/.exec(path)?.[1];
      return one && Object.hasOwn(files, one) ? new Response(files[one]) : new Response('no', { status: 404 });
    };
    return { asked, modes, fake };
  };
  for (const [address, mode] of [['https://gitlab.com/shop/corner', 'same-origin'], ['https://codeberg.org/shop/corner', 'cors']]) {
    const { asked, modes, fake } = host(() => new Response(archive, { headers: { 'content-length': String(archive.length) } }));
    const r = await bringProject(await fromGitHost(address, { fetch: fake }));
    assert.equal(asked.length, 2, `${address}: ${asked.join(', ')}`); assert.equal(r.main.kind, 'app'); assert.equal(r.counts.files, PROJECT.length);
    assert.ok(r.files.find((f) => f.path === 'server/main.go').size > 0, 'the .zip says how large each file is');
    // GitLab refuses a .zip to a script on another site, so the request says it isn't one. Codeberg gives it to any.
    assert.deepEqual(modes, [mode]);
  }
  // A web page that isn't let to fetch the .zip, or one too large: each file is asked for, and the project still comes.
  const { asked, fake } = host(() => { throw new TypeError('Failed to fetch'); });
  const r = await bringProject(await fromGitHost('https://gitlab.com/shop/corner', { fetch: fake }));
  assert.equal(r.main.kind, 'app'); assert.ok(asked.length > 4 && asked.some((u) => u.includes('/repository/files/')));
  // The .zip alone asked for too often, or refused (GitLab answers 406): each file is asked for instead.
  for (const answer of [429, 406]) {
    const once = host(() => new Response('{"message":"no"}', { status: answer }));
    assert.equal((await bringProject(await fromGitHost('https://gitlab.com/shop/corner', { fetch: once.fake }))).main.kind, 'app', `${answer}`);
  }
  // Asking anything too often stops it at the next question, with the reason.
  const limited = host(null, { limited: true });
  await assert.rejects(fromGitHost('https://gitlab.com/shop/corner', { fetch: limited.fake }), /only so many times/); assert.equal(limited.asked.length, 3);
  // On a company's own server, too, the reason is given, and no other kind of host is tried.
  const own = host(null, { limited: true });
  await assert.rejects(fromGitHost('https://git.example.com/shop/corner', { fetch: own.fake }), /only so many times/); assert.equal(own.asked.length, 3);
});

test('the Omni layers lay out every file, follow it up the layers, and play it again', async () => {
  const scene = new OmniScene(), seen = [];
  scene.on(() => seen.push(scene.version));
  const r = await bringProject(memory(), { onProgress: (p) => scene.event(p) });
  assert.ok(seen.length > PROJECT.length, 'it changes as each file is read');
  const p = projectTree(r); scene.finish(p, { leftOut: LEFT_OUT });
  assert.ok(scene.done);
  // Every tile lies on the plane, in the old project and in the new one, and no two of them overlap.
  for (const key of ['old', 'neu']) {
    const rects = scene.tiles.map((t) => t[key]);
    for (const q of rects) assert.ok(q.x >= -1e-6 && q.y >= -1e-6 && q.x + q.w <= SIZE + 1e-6 && q.y + q.h <= SIZE + 1e-6 && q.w > 0 && q.h > 0, key);
    for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i], b = rects[j], overlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1e-6 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1e-6;
      assert.ok(!overlap, `${key}: ${scene.tiles[i].path} and ${scene.tiles[j].path}`);
    }
  }
  // Played to the end, the replay is where the project ended; it starts with every file waiting; the layers agree with project.json.
  for (const t of scene.tiles) { assert.deepEqual([OmniScene.stateAt(t, 1).use, OmniScene.stateAt(t, 1).top], [t.use, t.final], t.path); assert.equal(OmniScene.stateAt(t, 0).use, 'waiting'); }
  assert.deepEqual(scene.reached((t) => OmniScene.stateAt(t, 1)), p.layers.map((l) => l.files));
  assert.deepEqual(scene.reached((t) => t.live), p.layers.map((l) => l.files));
  const middle = scene.reached((t) => OmniScene.stateAt(t, 0.5)); assert.ok(middle[1] > 0 && middle[2] === 0, `halfway: ${middle}`);
  assert.ok(scene.groups.some((g) => g.title === 'corner_tasks.omnifrax') && scene.groups.some((g) => g.title === 'Go, read as words'));
});

test('treemap rectangles keep the sizes they were given, and the camera finds again what it drew', () => {
  const w = [6, 6, 4, 3, 2, 2, 1], rects = squarify(w, { x: 0, y: 0, w: 600, h: 400 }), total = w.reduce((a, b) => a + b, 0);
  rects.forEach((q, i) => assert.ok(Math.abs((q.w * q.h) / (600 * 400) - w[i] / total) < 1e-9));
  for (const flat of [false, true]) for (const yaw of [-0.62, 0.4, 2.5]) {
    const cam = camera({ yaw, tilt: 0.55, width: 640, height: 500, flat, left: 90 });
    for (const [x, y, z] of [[0, 0, 0], [SIZE, 300, 250], [512, 999, 750]]) {
      const [sx, sy] = cam.project(x, y, flat ? 0 : z), [bx, by] = cam.unproject(sx, sy, flat ? 0 : z);
      assert.ok(Math.abs(bx - x) < 1e-6 && Math.abs(by - y) < 1e-6);
      assert.ok(sx >= 0 && sx <= 640 && sy >= 0 && sy <= 500, `${sx}, ${sy} on the canvas`);
      const [a, b, c, d, e, f] = cam.plane(flat ? 0 : z), px = a * x + c * y + e, py = b * x + d * y + f;
      assert.ok(Math.abs(px - sx) < 1e-6 && Math.abs(py - sy) < 1e-6, 'the plane draws where project puts it');
    }
  }
});

test('omnifrax tree shows a project, and omnifrax migrate writes it with project.json', () => {
  const dir = mkdtempSync(join(tmpdir(), 'omnifrax-project-'));
  try {
    const src = join(dir, 'corner-tasks');
    for (const [p, t] of PROJECT) { mkdirSync(dirname(join(src, p)), { recursive: true }); writeFileSync(join(src, p), t); }
    const tree = execFileSync(process.execPath, [cli, 'tree', src], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    assert.match(tree, /^corner-tasks\//); assert.match(tree, /index\.html {2}→ corner_tasks\.omnifrax/); assert.match(tree, /\nLanguage +Files +Converted/); assert.match(tree, /Layers: files \d+, words \d+, meaning \d+, app \d+/);
    const json = JSON.parse(execFileSync(process.execPath, [cli, 'tree', src, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
    assert.deepEqual(check(json, projectSchema), []);
    const out = join(dir, 'out');
    execFileSync(process.execPath, [cli, 'migrate', src, '-o', out], { stdio: 'ignore' });
    for (const f of ['MIGRATION.md', 'project.json', 'corner_tasks.omnifrax', 'corner_tasks.md']) assert.ok(existsSync(join(out, f)), f);
    assert.deepEqual(check(JSON.parse(readFileSync(join(out, 'project.json'), 'utf8')), projectSchema), []);
    assert.throws(() => execFileSync(process.execPath, [cli, 'tree', join(src, 'README.md')], { stdio: 'pipe' }), /is one file/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
