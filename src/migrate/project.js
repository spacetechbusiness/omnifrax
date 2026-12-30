// A whole project in, with all its code and its description: from GitHub, GitLab, Bitbucket, Codeberg, a folder, a
// .zip file or files in memory. It goes up through four layers:
//   files    every folder and file, as a tree;
//   words    each code file read in its own language (lexical.js): its lines, its logic, what it defines and uses;
//   meaning  code in a language Omnifrax converts, turned into steps, data and screens;
//   app      the pages and tables, with the scripts the pages load, put together as one app.
// Out: the app, each program as a document of its own, project.json (the tree, with every file's layers), and a
// report of every file: what came over, and why the rest didn't.
// Nothing in the project is run. Programs aren't joined into one: each keeps its own names, and joining them could
// change what they do. So each one still runs and compares on its own, exactly as when it is brought alone.
import { migrate, LANGUAGES } from './index.js';
import { readDocument, writeDocument } from '../core/formats.js';
import { validate } from '../core/validate.js';
import { lexicalLayer, languageOf, lexiconLanguage, pageOf, templateOf } from './lexical.js';

export const PROJECT_LIMITS = { files: 500, bytes: 25_000_000, fileBytes: 2_000_000, look: 50, words: 1000, wordsBytes: 25_000_000 };

/** Why files are left out, in the order the report lists them: [title, why]. */
export const LEFT_OUT = {
  made: ['Made by a tool', 'Minified, bundled, compiled and generated files are made from other files, and those are read instead. So is the code a compiler writes around WebAssembly, and a file that says a tool wrote it'],
  library: ['Libraries copied in', 'Builds of other projects, such as Bootstrap or jQuery, kept in this one. They aren\'t this project\'s own code, so they aren\'t converted. An app gets its own when it is built'],
  folders: ['Dependency, build and report folders', 'Other people\'s code, files made from the source, and the reports test runs leave. The app gets its own when it is built'],
  styles: ['Styles', 'Colours, fonts and layout are left out. Omnifrax draws every app in its own style, so it also fits phones, glasses and headsets'],
  pictures: ['Pictures', 'Pictures aren\'t copied. A page that shows one keeps its address'],
  media: ['Sound, video and fonts', 'They aren\'t copied'],
  data: ['Data files', 'Records kept in files aren\'t brought over yet. Tables written in SQL are'],
  writing: ['Writing for people', 'Not converted. The README gives the app its name and description'],
  settings: ['Settings and tools', 'They set up the old project and its tools, such as vite.config.ts or a package\'s config folder. An Omnifrax app keeps what it needs in its own document'],
  worker: ['Offline workers', 'A service worker keeps a site working offline. Every Omnifrax app built for the web gets its own, so the old one isn\'t converted'],
  secrets: ['Keys, certificates and passwords', 'Never read, so they can\'t end up in an app. Keep them out of code you share'],
  documents: ['Office documents', 'Not read'],
  archives: ['Packed files', 'Archives and app packages aren\'t opened. Bring what is inside as a folder'],
  binary: ['Not text', 'These files hold no text to read'],
  large: ['Too large', 'Over 2 MB. Bring a file like this in parts'],
  limit: ['Over the limit', 'Omnifrax converts up to 500 files at a time and reads up to 1,000 more as words, 25 MB of each. Bring the rest as another folder'],
  other: ['Other files', 'Not code that Omnifrax reads'],
};
/** Why some files are read as words, rather than converted. */
export const AS_WORDS = {
  piece: 'Pieces of pages: layouts and parts that other pages include. The pages themselves are converted',
  included: 'Parts that programs include: C headers and COBOL copybooks mean something only inside those programs',
  tool: 'Tests and tools: they check, build or start the old project, and an app doesn\'t run them. So they are read as words, not converted: what each defines and uses, and its logic',
};
const wordsWhy = (f) => (f.piece ? AS_WORDS.piece : f.included ? AS_WORDS.included : f.tool ? AS_WORDS.tool : `Omnifrax reads ${f.language} as words: what each file defines and uses, and its logic. It doesn't convert ${f.language} into steps yet`);
// Folders of other people's code, of built files and of test reports: anywhere. And folders that hold them only at the
// top of a package, beside its package.json or pom.xml, where a name like build is safe to read so.
const ANYWHERE = new Set(['.git', '.hg', '.svn', 'node_modules', 'bower_components', 'jspm_packages', '__pycache__', '.venv', 'venv', '.tox', '.nox', '.mypy_cache', '.pytest_cache', '.ruff_cache', '.gradle', '.idea', '.vscode', '.vs', 'Pods', 'DerivedData', '.next', '.nuxt', '.svelte-kit', '.cache', '.parcel-cache', '.turbo', '.terraform', '.serverless', 'site-packages', 'coverage', '.nyc_output', 'htmlcov',
  'test-results', 'playwright-report', 'blob-report', 'allure-results', 'allure-report', 'lcov-report', 'mochawesome-report', 'storybook-static']);
const AT_TOP = new Set(['vendor', 'third_party', 'thirdparty', 'external', 'dist', 'build', 'out', 'target', 'deps', '_build', 'Carthage', '_site']);
// The file that starts a package. The folder it is in is the top of that package, as the project's own top is.
const MANIFEST = /^(?:package\.json|deno\.jsonc?|composer\.json|pyproject\.toml|setup\.py|setup\.cfg|pipfile|cargo\.toml|go\.mod|pom\.xml|build\.gradle(?:\.kts)?|settings\.gradle(?:\.kts)?|build\.sbt|gemfile|mix\.exs|pubspec\.yaml|package\.swift|project\.clj|deps\.edn|shard\.yml|gleam\.toml|elm\.json|stack\.yaml|dune-project|rebar\.config|cmakelists\.txt|meson\.build|[^/]+\.(?:csproj|fsproj|vbproj|cabal|nimble|gemspec))$/i;
// Tests: in a folder of tests anywhere, or named as one. Tools: in a folder of them at the top of a package.
const TESTS = /^(?:tests?|__tests__|__mocks__|__snapshots__|__fixtures__|e2e|spec|specs|cypress|playwright|testdata|androidtest|unittests?|integrationtests?)$|[._-](?:unit|integration|functional|e2e|acceptance|ui)?[._-]?tests?$/i;
const TEST_FILE = /\.(?:test|tests|spec|specs|e2e|cy|stories|story|bench)\.[a-z0-9]+$|^test_[^/]+\.py$|_test\.(?:py|go|rb|exs?|dart|c|cc|cpp|rs|js|ts|lua|php|kt|swift|zig|nim|cr|jl|r)$|_spec\.(?:rb|lua|cr)$|^(?:conftest|setup_?tests?|jest\.setup|vitest\.setup|test[-_]setup|test[-_]helper|spec[-_]helper|rails_helper)\.[a-z]+$/i;
// A test class: TaskTests.java, OrderSpec.scala, UserIT.java. Case counts: Latest.java isn't one.
const TEST_CLASS = /[a-z0-9](?:Tests?|Spec|IT)\.(?:java|kt|kts|scala|groovy|cs|fs|vb|swift|php|m|mm)$/;
const TOOLS = new Set(['scripts', 'script', 'tools', 'tooling', 'hack', 'bench', 'benchmark', 'benchmarks', 'devtools', 'dev-tools', 'build-tools', 'buildsrc']);
// Settings written as code: vite.config.ts, webpack.prod.conf.js, gulpfile.js, Django's settings.py. And the config
// folder at the top of a package. A file called just config.js is often the app's own, so it is converted.
const SETTINGS_FILE = /^(?:[\w-]+\.)+(?:config|conf)\.(?:[cm]?[jt]s|coffee|py|rb)$|^(?:gulpfile|gruntfile|jakefile|brocfile|ember-cli-build|webpack\.mix|gatsby-(?:node|browser|ssr|config)|settings|wsgi|asgi)\.(?:[cm]?[jt]s|coffee|py)$/i;
const SET_UP = new Set(['config', 'configs', 'conf']);
// The tools Django and Rails keep: manage.py and Rake's tasks run the project. They aren't part of the app.
const TOOL_FILE = /^(?:manage|fabfile|noxfile)\.py$|\.rake$/i;
// A service worker, by its usual names. One with another name is found once it is read.
const WORKER_FILE = /^(?:sw|service-?worker|serviceworker|ngsw-worker|firebase-messaging-sw|onesignalsdkworker)\.(?:[cm]?js|ts)$/i;
// Files a tool writes, by their names: foo.pb.go, foo_pb2.py, foo.g.dart, Form1.Designer.cs, api.generated.ts.
const MADE_NAME = /\.min\.(?:js|mjs|css)$|[.-]bundle\.js$|-min\.js$|\.(?:g|gen|generated|designer|freezed|pb|pb\.gw)\.[a-z]+$|_pb2(?:_grpc)?\.py$|_(?:grpc_)?pb\.(?:js|ts)$/i;
// Inside the folder a site serves its files from, these hold other people's code or built files, at any depth:
// wwwroot/lib/jquery (as ASP.NET keeps it), public/vendor, static/bootstrap/dist.
const SERVED = new Set(['public', 'static', 'assets', 'www', 'wwwroot', 'web']);
const LENT = new Set(['lib', 'libs', 'vendor', 'vendors', 'dist', 'third_party', 'thirdparty', 'plugins']);
const lentFolder = (segs) => { let served = false; for (let i = 0; i < segs.length - 1; i++) { const s = segs[i].toLowerCase(); if (served && LENT.has(s)) return `${segs.slice(0, i + 1).join('/')}/`; if (SERVED.has(s)) served = true; } return null; };
// A build of another project starts with the banner such builds keep: /*! Bootstrap v5.1.0 (https://getbootstrap.com/)
// Copyright 2011-2021 ... */, or /** @license React v17.0.2 ... */.
const LIBRARY = /^\s*\/\*(?:![\s\S]{0,400}?(?:\bv?\d+\.\d+\.\d+|https?:\/\/)|\*?[\s\S]{0,200}?@license\b)[\s\S]{0,400}?(?:copyright|\(c\)|©|licen[cs]e)/i;
const library = (t) => LIBRARY.test(t.slice(0, 1200));
const ABOUT = new Set(['package.json', 'composer.json', 'pyproject.toml', 'setup.cfg', 'setup.py', 'pom.xml', 'cargo.toml']);
const KIND = {};
for (const [group, list] of Object.entries({
  styles: 'css scss sass less styl pcss', pictures: 'png jpg jpeg gif svg webp ico icns bmp tif tiff avif heic psd ai sketch fig xcf eps',
  media: 'mp3 mp4 wav ogg oga webm mov avi mkv flac m4a aac woff woff2 ttf otf eot', writing: 'md markdown mdx rst txt adoc asciidoc org tex rtf',
  settings: 'json jsonc json5 yml yaml toml ini cfg conf config env properties xml plist lock gradle sln csproj vcxproj pbxproj iml mk cmake bazel bzl',
  data: 'csv tsv xls xlsx ods db sqlite sqlite3 parquet avro dat dbf mdb accdb ndjson jsonl', documents: 'pdf doc docx ppt pptx odt odp pages numbers',
  archives: 'zip tar gz tgz bz2 xz 7z rar jar war ear apk ipa aab dmg iso nupkg whl gem', made: 'map exe dll so dylib a lib o obj class pyc pyo wasm bin',
})) for (const e of list.split(' ')) KIND[e] = group;
const NAMED = { makefile: 'settings', dockerfile: 'settings', procfile: 'settings', gemfile: 'settings', rakefile: 'settings', vagrantfile: 'settings', jenkinsfile: 'settings',
  brewfile: 'settings', pipfile: 'settings', podfile: 'settings', guardfile: 'settings', capfile: 'settings', fastfile: 'settings', berksfile: 'settings', justfile: 'settings',
  codeowners: 'settings', 'requirements.txt': 'settings', 'constraints.txt': 'settings', 'cmakelists.txt': 'settings', 'go.mod': 'settings', 'go.sum': 'settings', 'go.work': 'settings',
  'cargo.lock': 'settings', 'gemfile.lock': 'settings', 'mix.exs': 'settings', 'build.sbt': 'settings',
  // The scripts Gradle and Maven write into a project to start themselves: tools, not its code.
  gradlew: 'settings', 'gradlew.bat': 'settings', mvnw: 'settings', 'mvnw.cmd': 'settings', license: 'writing', licence: 'writing', copying: 'writing', notice: 'writing', authors: 'writing',
  contributors: 'writing', changelog: 'writing', changes: 'writing', history: 'writing', todo: 'writing', readme: 'writing' };
// Keys, certificates and files of passwords. They are never read, wherever they are.
const SECRET = /^(\.env([.-].*)?|.*\.(pem|key|crt|cer|der|p12|pfx|jks|keystore|csr|gpg|pgp|ppk|kdbx|asc)|id_(rsa|dsa|ecdsa|ed25519)(\.pub)?|\.htpasswd|\.netrc|\.npmrc|\.pypirc|\.pgpass|credentials(\.json)?|secrets?\.(json|ya?ml|toml))$/i;
// A file with no ending may name its language on its first line: #!/usr/bin/env node. Converted, or read as words.
const SHEBANG = [[/\b(?:node|nodejs|deno|bun)\b/, 'javascript'], [/\b(?:ts-node|tsx)\b/, 'TypeScript'], [/\bpython[\d.]*\b/, 'python'], [/\bphp\b/, 'php'], [/\bpwsh\b|powershell/i, 'PowerShell'],
  [/\b(?:raku|perl6)\b/, 'Raku'], [/\bperl\b/, 'Perl'], [/\bruby\b/, 'Ruby'], [/\blua(?:jit)?\b/, 'Lua'], [/\bRscript\b/, 'R'], [/\bjulia\b/, 'Julia'], [/\belixir\b/, 'Elixir'], [/\bescript\b/, 'Erlang'],
  [/\b(?:tclsh|wish)\b/, 'Tcl'], [/\bg?awk\b/, 'AWK'], [/\bgroovy\b/, 'Groovy'], [/\bcrystal\b/, 'Crystal'], [/\bswift\b/, 'Swift'], [/\b(?:ba|z|k|da|fi|a)?sh\b/, 'Shell']];
const BANNED = new Set(['constructor', 'prototype']);
// Layouts and the parts pages include are pieces: read as words, while the pages that include them are converted.
const PIECES = new Set(['components', 'component', 'partials', 'partial', 'includes', 'include', '_includes', 'layouts', 'layout', '_layouts', 'shared', 'fragments', 'widgets', 'macros', 'lib', 'ui']);
// Where a site keeps the files it serves as they are, so /js/app.js may be public/js/app.js.
const STATIC = ['public', 'static', 'assets', 'www', 'wwwroot', 'web', 'app/static', 'src/main/resources/static', 'resources/static'];

/** A path as the project knows it: forward slashes, no ./ or / in front. */
export const cleanPath = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^[a-z]:\//i, '').replace(/^(\.\/)+/, '').replace(/^\/+/, '').replace(/\/{2,}/g, '/');
const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const idOf = (t) => { let s = String(t).normalize('NFKD').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 45) || 'app'; if (!/^[a-z]/.test(s)) s = `n${s}`.slice(0, 45); return BANNED.has(s) ? `${s}_1` : s; };
const nice = (s) => { s = String(s ?? '').replace(/^@[^/]+\//, '').replace(/\.(html?|js|py|git)$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim(); return s && s.charAt(0).toUpperCase() + s.slice(1); };
// No lookbehind in these patterns: Safari before 16.4, on older iPhones, can't read them, and the studio must open there.
const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1')
  .replace(/\*\*|__|`/g, '').replace(/(^|\s)\*(\S)/g, '$1$2').replace(/(\S)\*(\s|$)/g, '$1$2').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
const extOf = (low) => { const dot = low.lastIndexOf('.'); return dot > 0 ? low.slice(dot + 1) : ''; };
const codeLanguage = (ext) => Object.entries(LANGUAGES).find(([, l]) => l.files.includes(ext))?.[0];
const titleOf = (id) => (id === 'omnifrax' ? 'Omnifrax' : LANGUAGES[id]?.title || id || '');
/** The language a file is written in, by the lexicon's name for it: JavaScript, Go, EJS. */
const languageName = (f) => f.template || (LANGUAGES[f.language] ? titleOf(f.language) : f.language) || '';
/** A page's path without its endings, and the name a screen made from it gets. */
const pageBase = (p) => p.replace(/\.blade\.php$/i, '').replace(/(\.html?)?\.[a-z0-9]+$/i, '');
const pageName = (p) => { const segs = pageBase(p).split('/'), last = segs.at(-1); return nice(/^(\+?page|index|default)$/i.test(last) && segs.length > 1 ? segs.at(-2) : last); };
// An EJS, an ERB, an Astro; a Jinja, a JSP. A name in capitals is said letter by letter.
const an = (word) => (/^[AEFHILMNORSX][A-Z0-9.]*$/.test(word) || (/^[aeiou]/i.test(word) && !/^(uni|use|one)/i.test(word)) ? `an ${word}` : `a ${word}`);

/** True for a folder whose files are other people's code or made from the source, such as node_modules. */
export function skipFolder(path) { const segs = cleanPath(path).split('/').filter(Boolean), last = segs.at(-1); return !!last && (ANYWHERE.has(last) || (segs.length === 1 && AT_TOP.has(last)) || lentFolder([...segs, '']) === `${segs.join('/')}/`); }
/** True for a layout, or a part that pages include, such as _header.html.erb or partials/nav.ejs. */
export function isPiece(path) {
  const segs = cleanPath(path).split('/'), low = segs.at(-1).toLowerCase();
  return low.startsWith('_') || low.startsWith('+layout') || /^(base|layout|master|header|footer|nav|navbar|navigation|sidebar|head|menu|macros?)([._-]|$)/.test(low) || segs.slice(0, -1).some((s) => PIECES.has(s.toLowerCase()));
}

const TOP = new Set(['']);
/** The folders packages start in: the top, and each folder that holds a package's file, such as package.json or pom.xml. */
export function packageRoots(paths) {
  const roots = new Set(['']);
  for (const x of paths) { const p = cleanPath(x), i = p.lastIndexOf('/'); if (MANIFEST.test(p.slice(i + 1))) roots.add(i < 0 ? '' : p.slice(0, i)); }
  return roots;
}

/** What becomes of a file, from its path and size alone: { use: 'code', language } is read and converted, 'words' is
 *  read as words in its own language, 'about' is read for the name and description, 'look' is read to see if its first
 *  line names its language, and 'skip' is left out, for the reason its group gives. A test or a tool has tool: true:
 *  it is read as words, unless a page loads it or the project has nothing else. roots are the folders packages start
 *  in, as packageRoots gives them: folders such as build and scripts are known by name at the top of each. */
export function sortPath(path, size = 0, roots = TOP) {
  const p = cleanPath(path), segs = p.split('/'), name = segs.at(-1), low = name.toLowerCase(), ext = extOf(low), dirs = segs.slice(0, -1);
  const read = (what) => (size > PROJECT_LIMITS.fileBytes ? { use: 'skip', group: 'large', ...(what.language && { language: what.language }), ...(what.template && { template: what.template }) } : what);
  // True when the folder at segs[i] is straight inside the top of a package.
  const topOf = (i) => roots.has(segs.slice(0, i).join('/'));
  for (let i = 0; i < dirs.length; i++) if (ANYWHERE.has(segs[i]) || (AT_TOP.has(segs[i]) && topOf(i))) return { use: 'skip', group: 'folders', folder: `${segs.slice(0, i + 1).join('/')}/` };
  if (SECRET.test(name)) return { use: 'skip', group: 'secrets' };
  const lent = lentFolder(segs); if (lent) return { use: 'skip', group: 'folders', folder: lent };
  if (segs.length === 1 && (/^readme(\.(md|markdown|rst|txt|adoc))?$/i.test(name) || ABOUT.has(low))) return { use: 'about' };
  if (low.endsWith('.omnifrax') || low.endsWith('.omnifrax.json')) return read({ use: 'code', language: 'omnifrax' });
  if (segs.some((s) => s.startsWith('.'))) return { use: 'skip', group: 'settings' };
  if (MADE_NAME.test(low)) return { use: 'skip', group: 'made' };
  const what = sortCode(p, low, ext);
  if (what.use === 'skip') return what;
  // What the file is for: settings for the old project's tools, its offline worker, or one of its tests and tools.
  if (!what.piece && !what.included) {
    if (SETTINGS_FILE.test(name) || dirs.some((d, i) => SET_UP.has(d.toLowerCase()) && topOf(i))) return { use: 'skip', group: 'settings' };
    if (WORKER_FILE.test(low)) return { use: 'skip', group: 'worker' };
    if (TEST_FILE.test(name) || TEST_CLASS.test(name) || TOOL_FILE.test(name) || dirs.some((d) => TESTS.test(d)) || dirs.some((d, i) => TOOLS.has(d.toLowerCase()) && topOf(i))) what.tool = true;
  }
  return what.use === 'look' ? what : read(what);
}
/** The language of a file that isn't left out by its folder or name. */
function sortCode(p, low, ext) {
  const lexed = languageOf(p, undefined, { names: false }), lang = lexed && lexiconLanguage(lexed);
  // Pages written as templates (EJS, Jinja, Vue and their kin) are converted as pages. Their pieces are read as words.
  if (lang?.page && !lang.converts) return isPiece(p) ? { use: 'words', language: lexed, piece: true } : { use: 'code', language: 'html', template: lexed };
  if (ext === 'h' || ext === 'cpy') return { use: 'words', language: ext === 'h' ? 'C' : 'COBOL', included: true };
  const language = codeLanguage(ext);
  if (language) return { use: 'code', language };
  if (NAMED[low]) return { use: 'skip', group: NAMED[low] };
  if (lexed && !KIND[ext]) return { use: 'words', language: lexed };
  if (KIND[ext]) return { use: 'skip', group: KIND[ext] };
  const bare = ext ? low.slice(0, -ext.length - 1) : low;
  if (NAMED[bare]) return { use: 'skip', group: NAMED[bare] };
  const named = languageOf(p);
  if (named) return { use: 'words', language: named };
  return ext ? { use: 'skip', group: 'other' } : { use: 'look' };
}

/** A link on a page, as a path in the project, or null when it leads outside it. */
export function resolveLink(from, to) {
  let s = String(to ?? '').trim().split(/[?#]/)[0]; try { s = decodeURIComponent(s); } catch { /* kept as it is */ }
  if (!s || /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//')) return null;
  const parts = s.startsWith('/') ? [] : cleanPath(from).split('/').slice(0, -1);
  for (const x of s.split('/')) { if (!x || x === '.') continue; if (x === '..') { if (!parts.length) return null; parts.pop(); } else parts.push(x); }
  return parts.join('/');
}

/** Text from a file's bytes, or null when it isn't text. */
function asText(x) {
  if (typeof x === 'string') return x.replace(/^\uFEFF/, '');
  const b = x instanceof Uint8Array ? x : new Uint8Array(x);
  for (let i = 0, n = Math.min(b.length, 8000); i < n; i++) if (b[i] === 0) return null;
  return new TextDecoder('utf-8').decode(b).replace(/^\uFEFF/, '');
}
const minified = (t) => { if (t.length < 5000) return false; const lines = t.split('\n'); return lines.some((l) => l.length > 3000) && t.length / lines.length > 250; };
// A file a tool wrote says so in a comment near its top: "Code generated by protoc-gen-go. DO NOT EDIT.", "@generated",
// "This file is automatically generated", "Generated by Django 4.2 on 2026-01-01". A comment about something else,
// such as "id is auto-generated", doesn't count. Nor does one that names an AI assistant: a person asked for that
// code and owns it, so it is converted.
const COMMENT_LINE = /^[ \t]*(?:\/\/|\/\*|\*|#|--|;|<!--|\{-|\(\*|')[ \t!*/#-]*(.*)$/;
const TOOL_SAYS = /\bdo not (?:edit|modify)\b|@generated\b|^(?:this (?:file|code|module|source)(?: file)? (?:is|was|has been) (?:auto-?|automatically )?generated\b|(?:auto-?generated|automatically generated|machine[- ]generated)\b|(?:code )?generated (?:by|from|with|using) (?:django|the protocol buffer compiler|protoc|swagger|openapi|graphql-codegen|prisma|sqlc|cython|bison|flex|antlr|thrift|flatc|quicktype|jooq|wasm-bindgen|emscripten)\b)/i;
const ASSISTANT = /\b(?:ai|chatgpt|gpt|copilot|claude|gemini|cursor|codeium|tabnine|codex|llm|openai|anthropic|assistant)\b/i;
// The code Emscripten and wasm-bindgen write to load WebAssembly, found by the names only they use.
const WASM_GLUE = (t) => (/\bENVIRONMENT_IS_(?:WEB|NODE|WORKER|SHELL)\b/.test(t) && /\b(?:wasmBinary|wasmMemory|HEAPU8)\b/.test(t)) || /\b__wbindgen_[a-z]|\b__wbg_[a-z]/.test(t);
const generated = (t, language) => t.slice(0, 2000).split('\n', 15).some((l) => { const said = COMMENT_LINE.exec(l)?.[1]; return !!said && TOOL_SAYS.test(said) && !ASSISTANT.test(said); }) || (language === 'javascript' && WASM_GLUE(t));
// A service worker answers the browser's install and fetch events itself, and keeps files in its caches.
const worker = (t) => /\bself\.addEventListener\(\s*['"`](?:install|fetch|activate)['"`]/.test(t) && /\bcaches\.|\bskipWaiting\(|\bclients\.claim\(|\bimportScripts\([^)]*workbox|\bworkbox\./.test(t);
const shebang = (t) => { const m = /^#!([^\n]*)/.exec(t || ''); if (!m) return {}; const hit = SHEBANG.find(([re]) => re.test(m[1])); return !hit ? {} : LANGUAGES[hit[1]] ? { id: hit[1] } : { name: hit[1] }; };
/** True for a PHP file that is mostly a page: HTML with some PHP in it, rather than PHP that writes a page. */
const phpPage = (t) => { const p = pageOf(t, 'PHP'); return !!p && /<(?:html|body|main|div|form|table|ul|ol|section|nav|header|h[1-6]|p|input|button)\b/i.test(p.html) && p.html.replace(/\s+/g, '').length >= 40; };
const pageNote = (name, t) => (name === 'PHP'
  ? `The PHP in this page runs on the server, so ${t.tags === 1 ? 'its one part was' : `its ${many(t.tags, 'part')} were`} taken out and read as words. The screen shows the page around ${t.tags === 1 ? 'it' : 'them'}${t.fills ? ', with the name of each value the PHP wrote in its place' : ''}. Check what it shows`
  : `This page is ${an(name)} template. ${t.tags === 1 ? 'Its one tag was' : `Its ${many(t.tags, 'tag')} were`} taken out, so the screen shows the page as it is before its code fills it in${t.fills ? ', with the name of each value a tag wrote in its place' : ''}. Check what it shows`);
async function pool(list, size, work) { let next = 0; await Promise.all(Array.from({ length: Math.min(size, list.length) }, async () => { while (next < list.length) await work(list[next++]); })); }
const tick = () => new Promise((r) => setTimeout(r, 0));

/** The project's name and description: from what the caller says, the README, the package files, then its name. */
function describeProject(about, { title, about: given, name }) {
  const get = (re) => about.find((f) => re.test(f.path) && typeof f.text === 'string'), parse = (f) => { try { return f ? JSON.parse(f.text) || {} : {}; } catch { return {}; } };
  const readme = get(/^readme(\.(md|markdown|rst|txt|adoc))?$/i), r = readme ? fromReadme(readme.text) : {}, pkg = parse(get(/^package\.json$/i)), composer = parse(get(/^composer\.json$/i));
  const section = (f, head) => {
    const body = f ? new RegExp(`^\\[${head}\\][^\\n]*\\n([\\s\\S]*?)(?=^\\[|(?![\\s\\S]))`, 'm').exec(f.text.replace(/\r/g, ''))?.[1] || '' : '';
    const v = (k) => { const x = new RegExp(`^${k}\\s*=\\s*(?:"([^"\\n]*)"|'([^'\\n]*)'|([^\\n]+))$`, 'm').exec(body); return (x?.[1] ?? x?.[2] ?? x?.[3] ?? '').trim(); };
    return { name: v('name'), description: v('description') };
  };
  const toml = get(/^pyproject\.toml$/i), py = section(toml, 'project'), poetry = section(toml, 'tool\\.poetry'), cargo = section(get(/^cargo\.toml$/i), 'package'), cfg = section(get(/^setup\.cfg$/i), 'metadata');
  const setup = get(/^setup\.py$/i)?.text || '', call = (k) => new RegExp(`\\b${k}\\s*=\\s*['"]([^'"\\n]+)['"]`).exec(setup)?.[1];
  const pom = (get(/^pom\.xml$/i)?.text || '').replace(/<parent>[\s\S]*?<\/parent>|<(dependencies|build|profiles|modules)>[\s\S]*/g, ''), tag = (t) => new RegExp(`<${t}>\\s*([^<]+?)\\s*</${t}>`).exec(pom)?.[1];
  const named = (x) => (x && !/\$\{/.test(x) ? nice(x) : '');
  const titles = [title, r.title, named(pkg.name), named(String(composer.name || '').split('/').pop()), named(py.name || poetry.name), named(cargo.name), named(cfg.name), named(call('name')), named(tag('name')), nice(name)];
  const abouts = [given, pkg.description, composer.description, py.description, poetry.description, cargo.description, cfg.description, call('description'), tag('description'), r.about];
  return { title: (titles.map((x) => plain(x)).find(Boolean) || 'My project').slice(0, 120), about: (abouts.map((x) => (typeof x === 'string' && !/\$\{/.test(x) ? plain(x) : '')).find(Boolean) || '').slice(0, 2000) };
}
/** The title and first paragraph of a README in Markdown, reStructuredText or plain text. */
function fromReadme(text) {
  const lines = text.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n'); let title = '', i = 0;
  for (; i < lines.length; i++) {
    const l = lines[i], atx = /^#\s+(.+?)\s*#*\s*$/.exec(l), h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(l);
    if (atx || h1) { title = plain((atx || h1)[1]); i++; break; }
    if (l.trim() && !/^[\s=#*~-]/.test(l) && /^(=+|-+|~+)\s*$/.test(lines[i + 1] || '')) { title = plain(l); i += 2; break; }
    // A lower heading or a sentence before any title: this README has none, and a heading further down isn't one.
    if (/^#{2,}\s/.test(l) || /^[A-Za-z0-9]/.test(l.trim())) break;
  }
  if (!title) i = 0; const para = [];
  for (; i < lines.length; i++) {
    const l = lines[i].trim();
    if (!l) { if (para.length) break; continue; }
    if (/^(#|```|~~~|\||>|<|!\[|\[!\[|[-*+]\s|\d+[.)]\s|={3,}|-{3,}|~{3,}|\.\. |:)/.test(l)) { if (para.length) break; continue; }
    para.push(l);
  }
  const about = plain(para.join(' '));
  return { title: title.slice(0, 120), about: about.length >= 15 ? about : '' };
}

/** Keeps every gap first, so none is lost when there are very many notes. */
function fewerNotes(all, max = 2000) {
  if (all.length <= max) return all;
  const gaps = all.filter((n) => n.level === 'gap');
  if (gaps.length >= max) return [...gaps.slice(0, max - 1), { level: 'gap', text: `And ${gaps.length - max + 1} more parts that weren't converted. The report names every file` }];
  return [...gaps, ...all.filter((n) => n.level === 'check'), ...all.filter((n) => n.level === 'info')].slice(0, max);
}

/** The pages and tables as one app. Pages whose code would clash with another page's stay apart, as their own documents. */
function putTogether(pages, tables, told) {
  if (!pages.length && !tables.length) return null;
  const doc = { omnifrax: '0.1', app: { name: idOf(told.title), title: told.title, ...(told.about && { about: told.about }) }, targets: ['web'], screens: [] };
  const notes = [], from = [], apart = [], owner = {}, ids = new Set(), lists = [], roles = new Set(), titles = new Set(), logic = { functions: {}, kinds: {} }, pagePaths = new Set(pages.map((p) => p.f.path));
  let start = null, language;
  const unique = (base) => { const id = idOf(base); let n = id; for (let i = 2; ids.has(n) || BANNED.has(n); i++) n = `${id.slice(0, 44)}_${i}`; ids.add(n); return n; };
  const keep = (path, list) => { for (const n of list || []) notes.push({ ...n, text: `${path}: ${n.text}`.slice(0, 2000) }); };
  const room = (path, id) => { if (Object.keys(doc.data || {}).length < 100) return true; notes.push({ level: 'gap', text: `${path}: ${id} was left out, because one app keeps up to 100 lists` }); return false; };
  // Tables first: what the database kept is what the app keeps.
  for (const t of tables) {
    for (const [id, c] of Object.entries(t.doc.data || {})) {
      if (doc.data?.[id]) { notes.push({ level: 'check', text: `${t.f.path}: the table ${id} is in ${owner[id]} too. The one in ${owner[id]} was kept` }); continue; }
      if (!room(t.f.path, id)) continue;
      (doc.data ||= {})[id] = c; owner[id] = t.f.path; lists.push({ id, show: t.doc.screens.find((s) => s.id === id)?.show || [{ kind: 'list', data: id, shows: Object.keys(c.fields).slice(0, 8) }] });
    }
    (t.doc.roles || []).forEach((r) => roles.add(r)); keep(t.f.path, t.notes); from.push(t.f.path);
  }
  // Then the pages, the front page first. Each becomes a screen; the links between them become the app's menu.
  const rank = (p) => { const b = pageBase(p).toLowerCase(); return b === 'index' ? 0 : /(^|\/)index$/.test(b) ? 1 : /(^|\/)(home|default|main|app|\+page)$/.test(b) ? 2 : 3; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const p of [...pages].sort((a, b) => rank(a.f.path) - rank(b.f.path) || byPath(a.f, b.f))) {
    const l = p.doc.logic || {};
    if (Object.entries(l.functions || {}).some(([n, f]) => logic.functions[n] && !same(logic.functions[n], f)) || Object.entries(l.kinds || {}).some(([n, k]) => logic.kinds[n] && !same(logic.kinds[n], k)) || (l.start && start && !same(l.start, start))) { apart.push(p); continue; }
    Object.assign(logic.functions, l.functions); Object.assign(logic.kinds, l.kinds); if (l.start) start = l.start;
    const into = {};
    for (const [id, c] of Object.entries(p.doc.data || {})) {
      const table = doc.data?.[id];
      if (table) {
        // A form that asks for what a table keeps, and for everything it needs, saves into that table.
        const fits = Object.keys(c.fields).every((k) => table.fields[k]) && Object.entries(table.fields).every(([k, f]) => !f.required || f.default !== undefined || c.fields[k]);
        if (fits) {
          into[id] = id; const can = table.can ||= {};
          if (c.can?.add?.includes('anyone') && !(can.add || []).includes('anyone')) { can.add = [...(can.add || []), 'anyone']; notes.push({ level: 'check', text: `${p.f.path}: the form on this page saves into ${id}, from ${owner[id]}, so anyone can add to it now, as on the old site. Check that this is right` }); }
          else notes.push({ level: 'info', text: `${p.f.path}: the form on this page saves into ${id}, from ${owner[id]}` });
          continue;
        }
        let n = id; for (let i = 2; doc.data[n]; i++) n = `${id.slice(0, 44)}_${i}`; into[id] = n;
        notes.push({ level: 'check', text: `${p.f.path}: a form and the table in ${owner[id]} are both called ${id}. The form's answers are kept apart, in ${n}. Check whether they belong together` });
      }
      const to = into[id] || id; if (!room(p.f.path, to)) { into[id] = null; continue; }
      (doc.data ||= {})[to] = c; owner[to] = p.f.path; lists.push({ id: to, show: [{ kind: 'list', data: to, shows: Object.keys(c.fields).slice(0, 8) }] });
    }
    const [main] = p.doc.screens; let linked = false;
    const show = main.show.flatMap((b) => {
      if (b.kind === 'form') { const d = into[b.data] === undefined ? b.data : into[b.data]; return d ? [{ ...b, data: d }] : []; }
      if (b.kind === 'link' && pagePaths.has(resolveLink(p.f.path, b.to))) { linked = true; return []; }
      return [b];
    });
    if (linked) notes.push({ level: 'info', text: `${p.f.path}: the links to the other pages became the app's menu` });
    // A screen's title: the page's own, unless it is the name of a value a template wrote, or another screen has it.
    const filled = new Set((p.filled || []).map((x) => x.toLowerCase())), name = pageName(p.f.path), folder = p.f.path.split('/').slice(0, -1).join('/');
    const title = [main.title !== 'My page' && main.title, main.show.find((b) => b.kind === 'heading')?.text, name, folder && `${name} (${folder})`, p.f.path]
      .map((x) => String(x || '').slice(0, 200)).find((x) => x && !titles.has(x.toLowerCase()) && !filled.has(x.toLowerCase())) || p.f.path.slice(0, 200);
    titles.add(title.toLowerCase());
    doc.screens.push({ id: unique(doc.screens.length ? pageBase(p.f.path) : 'home'), title, show, ...(main.for && { for: main.for }) });
    (p.doc.roles || []).forEach((r) => roles.add(r)); language ||= p.doc.app.language;
    keep(p.f.path, p.notes); from.push(p.f.path, ...p.loads.map((x) => x.path));
  }
  // Everyone sees the first screen. With no page to give it, it tells what the project is.
  if (!doc.screens.length) doc.screens.push({ id: unique('home'), title: told.title, show: [{ kind: 'text', text: told.about || `${told.title}, brought into Omnifrax from ${told.from}.` }] });
  for (const x of lists) { doc.screens.push({ id: unique(x.id), title: doc.data[x.id].title || nice(x.id), for: ['staff'], show: x.show }); roles.add('staff'); }
  if (roles.size) doc.roles = [...roles];
  if (language) doc.app.language = language;
  for (const k of ['functions', 'kinds']) if (!Object.keys(logic[k]).length) delete logic[k];
  if (start) logic.start = start; if (Object.keys(logic).length) doc.logic = logic;
  doc.origin = { from: 'project', file: told.from.slice(0, 300), notes: fewerNotes(notes) };
  const bad = validate(doc);
  return bad.length ? { doc: null, apart: pages, tables, why: `${bad[0].path} ${bad[0].text}` } : { doc, from, apart, tables: [] };
}

/** A file name that works on every computer. */
const safeName = (p) => p.split('/').map((s) => (s.replace(/[<>:"|?*\u0000-\u001f\\]/g, '_').replace(/[. ]+$/, '_') || '_').replace(/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i, '$1_$2')).join('/');

/**
 * Brings a whole project into Omnifrax. source is what fromGitHost, fromZip, fromFileList, fromMemory or fromFolder
 * give. Options: title and about (instead of the project's own), onProgress({ step, done, total, path, use }), where
 * step is list (then files lists every file), read, words or convert.
 * Gives { title, about, main, parts, documents, files, left, words, notes, counts, ... }. Nothing in it is approved yet.
 */
export async function bringProject(source, options = {}) {
  const { onProgress = () => {}, limits = PROJECT_LIMITS, at = new Date() } = options, notes = [...(source.notes || [])], files = [];
  const listed = (await source.list()).map((e) => ({ ...e, path: cleanPath(e.path) })).filter((e) => e.path), roots = packageRoots(listed.filter((e) => !e.folder).map((e) => e.path));
  for (const e of listed) {
    const { path } = e;
    files.push(e.folder ? { path: path.replace(/\/*$/, '/'), size: 0, use: 'skip', group: 'folders', folder: path.replace(/\/*$/, '/') } : { path, size: e.size || 0, ...sortPath(path, e.size || 0, roots) });
  }
  if (!files.length) throw new Error('This project has no files');
  files.sort(byPath);
  // A script beside a .wasm file of the same name is the code its compiler wrote to load it: Emscripten's x.js for
  // x.wasm, wasm-bindgen's x.js for x_bg.wasm.
  const wasm = new Set(files.filter((f) => /\.wasm$/i.test(f.path)).map((f) => f.path.toLowerCase().replace(/(?:_bg)?\.wasm$/, '')));
  for (const f of files) if ((f.use === 'code' || f.use === 'words') && /\.[cm]?js$/i.test(f.path) && wasm.has(f.path.toLowerCase().replace(/\.[cm]?js$/, ''))) Object.assign(f, { use: 'skip', group: 'made' });
  // Read the project's words about itself, its code, and the files without an ending whose first line may name their language.
  let count = 0, size = 0, looks = 0, wordCount = 0, wordSize = 0;
  for (const f of files) {
    if (f.use === 'code') { if (count >= limits.files || size + f.size > limits.bytes) Object.assign(f, { use: 'skip', group: 'limit' }); else { count++; size += f.size; } }
    else if (f.use === 'words') { if (wordCount >= limits.words || wordSize + f.size > limits.wordsBytes) Object.assign(f, { use: 'skip', group: 'limit' }); else { wordCount++; wordSize += f.size; } }
    else if (f.use === 'look' && (looks++ >= limits.look || f.size > 100_000)) Object.assign(f, { use: 'skip', group: 'other' });
    else if (f.use === 'about' && f.size > 1_000_000) Object.assign(f, { use: 'skip', group: 'writing' });
  }
  onProgress({ step: 'list', done: files.length, total: files.length, files: files.map((f) => ({ path: f.path, size: f.size, use: f.use, group: f.group, language: languageName(f) })) });
  const wanted = files.filter((f) => f.use !== 'skip'); let done = 0;
  await pool(wanted, 6, async (f) => {
    try { const text = asText(await source.read(f.path)); if (text === null) Object.assign(f, { use: 'skip', group: 'binary' }); else f.text = text; }
    catch (e) { Object.assign(f, { use: 'failed', why: `It couldn't be read: ${e.message}` }); }
    onProgress({ step: 'read', done: ++done, total: wanted.length, path: f.path, use: f.use });
  });
  size = 0; wordSize = 0;
  for (const f of files) {
    if (f.use === 'look') {
      const said = shebang(f.text);
      if (said.id) Object.assign(f, { use: 'code', language: said.id }); else if (said.name) Object.assign(f, { use: 'words', language: said.name }); else { Object.assign(f, { use: 'skip', group: 'other' }); delete f.text; }
    }
    if (f.use !== 'code' && f.use !== 'words') continue;
    const n = f.text.length, isCode = f.use === 'code';
    // Hosts that don't say how large a file is are held to the limits once it is read.
    if (n > limits.fileBytes) Object.assign(f, { use: 'skip', group: 'large' });
    else if (isCode ? (size += n) > limits.bytes : (wordSize += n) > limits.wordsBytes) Object.assign(f, { use: 'skip', group: 'limit' });
    else if (f.language === 'javascript' && minified(f.text)) Object.assign(f, { use: 'skip', group: 'made' });
    else if (f.language === 'javascript' && library(f.text)) Object.assign(f, { use: 'skip', group: 'library' });
    else if (!f.piece && !f.included && generated(f.text, f.language)) Object.assign(f, { use: 'skip', group: 'made' });
    else if (f.language === 'javascript' && worker(f.text)) Object.assign(f, { use: 'skip', group: 'worker' });
    // A page in HTML may be a template (Flask, Django and Jekyll keep theirs in .html), and a PHP file may be a page.
    else if (isCode && f.language === 'html' && !f.template) { const t = templateOf(f.text); if (t) { f.template = t; if (isPiece(f.path)) Object.assign(f, { use: 'words', language: t, piece: true }); } }
    else if (isCode && f.language === 'php' && phpPage(f.text)) Object.assign(f, { language: 'html', template: 'PHP' });
    else if (!isCode && !f.piece && !f.included) f.language = languageOf(f.path, f.text) || f.language;
    if (f.use === 'skip') delete f.text;
  }
  // The words layer: every code file read in its own language.
  const reading = files.filter((f) => (f.use === 'code' || f.use === 'words') && typeof f.text === 'string');
  for (let i = 0; i < reading.length; i++) {
    const f = reading[i], name = /\.omnifrax(\.json)?$/i.test(f.path) ? null : languageName(f);
    // The layer only describes a file: should it fail, the file still comes over.
    if (name) { try { const l = lexicalLayer(f.text, name); if (l) f.lexical = l; } catch { /* described without it */ } }
    onProgress({ step: 'words', done: i + 1, total: reading.length, path: f.path, use: f.use });
    if (i % 25 === 24) await tick();
  }
  for (const f of reading) if (f.use === 'words') delete f.text;
  const told = { ...describeProject(files.filter((f) => f.use === 'about'), { title: options.title, about: options.about ?? source.about, name: source.name }), from: source.address || source.name || 'a project' };
  // Convert: pages first, so the scripts they load come with them; then tables; then programs and Omnifrax files.
  const code = files.filter((f) => f.use === 'code'), byName = new Map(files.map((f) => [f.path, f])), pages = [], tables = [], programs = [], kept = [];
  const scriptFor = (from, src) => {
    const p = resolveLink(from, src); if (p === null) return null;
    let s = byName.get(p); const fromRoot = String(src).trim().startsWith('/');
    // A page its server serves from its own folder, as Vite does client/index.html, finds /src/main.ts beside it.
    if (!s && fromRoot) { const dir = cleanPath(from).split('/').slice(0, -1).join('/'); if (dir) s = byName.get(`${dir}/${p}`); }
    if (!s && fromRoot) for (const root of STATIC) if ((s = byName.get(`${root}/${p}`))) break;
    // Last, the one file whose path ends as the page wrote it: bootstrap/dist/js/bootstrap.min.js in another part's
    // wwwroot, which a Blazor page's <base href="/"> serves from the top.
    const tail = s ? null : resolveLink('', String(src).trim().replace(/^(?:\.{1,2}\/)+/, ''));
    if (tail?.includes('/')) { const end = `/${tail}`, found = files.filter((x) => x.path === tail || x.path.endsWith(end)); if (found.length === 1) [s] = found; }
    return s;
  };
  let converted = 0;
  const order = [...code.filter((f) => f.language === 'html'), ...code.filter((f) => f.language === 'sql'), ...code.filter((f) => f.language !== 'html' && f.language !== 'sql')];
  // Tests and tools are read as words, not converted: unless a page loads one (scripts/app.js may be the page's own
  // code), or the project is nothing but them. The pages come first in order, so by then each script knows its pages.
  const onlyTools = !files.some((f) => (f.use === 'code' || f.use === 'words') && !f.tool);
  for (const f of order) {
    if (f.tool && !onlyTools && !f.usedBy) {
      Object.assign(f, { use: 'words', language: languageName(f) }); delete f.text;
      onProgress({ step: 'convert', done: ++converted, total: order.length, path: f.path, use: f.use }); continue;
    }
    try {
      if (f.language === 'html') {
        const t = f.template ? pageOf(f.text, f.template) : null, loads = [];
        const r = migrate(t ? t.html : f.text, { file: f.path, language: 'html', scripts: (src) => {
          const s = scriptFor(f.path, src);
          if (s?.use === 'words') return { words: s.language };
          if (s?.use === 'skip') return { left: s.group };
          if (s?.use !== 'code' || s.language !== 'javascript' || typeof s.text !== 'string') return null; loads.push(s); return s.text;
        } });
        if (t?.tags) r.notes.unshift({ level: 'check', text: pageNote(f.template, t) });
        pages.push({ f, ...r, loads, filled: t?.filled || [] }); for (const s of loads) (s.usedBy ||= new Set()).add(f.path);
      } else if (f.language === 'sql') tables.push({ f, ...migrate(f.text, { file: f.path, language: 'sql' }) });
      else if (f.usedBy) { /* a script the pages load: it came with them */ }
      else if (f.language === 'omnifrax') { const doc = readDocument(f.text, f.path), bad = validate(doc); if (bad.length) throw new Error(`It doesn't fit the Omnifrax layout: ${bad[0].path} ${bad[0].text}`); kept.push({ f, doc }); }
      else programs.push({ f, ...migrate(f.text, { file: f.path, language: f.language }) });
    } catch (e) { Object.assign(f, { use: 'failed', why: e.message.slice(0, 500) }); }
    onProgress({ step: 'convert', done: ++converted, total: order.length, path: f.path, use: f.use }); if (converted % 5 === 0) await tick();
  }
  // Put together, and name every document.
  const app = putTogether(pages, tables, told), taken = new Set(), tally = (doc) => { const n = doc.origin?.notes || []; return { gaps: n.filter((x) => x.level === 'gap').length, checks: n.filter((x) => x.level === 'check').length }; };
  if (app?.why) notes.push({ level: 'check', text: `The pages and tables couldn't be put together into one app (${app.why}), so each one is a document of its own` });
  const fileFor = (path) => { const base = safeName(path.replace(/\.[^./]+$/, '')); let name = `parts/${base}.omnifrax`; if (taken.has(name.toLowerCase())) name = `parts/${safeName(path.replace(/\./g, '-'))}.omnifrax`; for (let i = 2; taken.has(name.toLowerCase()); i++) name = `parts/${base}-${i}.omnifrax`; taken.add(name.toLowerCase()); return name; };
  let main = null; const parts = [];
  if (app?.doc) main = { kind: 'app', file: `${app.doc.app.name}.omnifrax`, doc: app.doc, from: app.from, ...tally(app.doc) };
  else if (programs.length === 1 && !pages.length && !tables.length && !kept.length) {
    const p = programs.pop(); Object.assign(p.doc.app, { title: told.title, name: idOf(told.title) }); if (told.about) p.doc.app.about = told.about;
    main = { kind: 'program', file: `${p.doc.app.name}.omnifrax`, doc: p.doc, from: [p.f.path], language: p.language, ...tally(p.doc) };
  }
  if (main) taken.add(main.file.toLowerCase());
  const part = (kind, f, doc, language, also = []) => { if (!doc.app.about) doc.app.about = `Part of ${told.title}, from ${f.path}.`.slice(0, 2000); parts.push({ kind, file: fileFor(f.path), doc, from: [f.path, ...also], language, ...tally(doc) }); };
  for (const p of app?.apart || []) part('page', p.f, p.doc, 'html', p.loads.map((x) => x.path));
  for (const t of app?.tables || []) part('table', t.f, t.doc, 'sql');
  for (const p of programs) part('program', p.f, p.doc, p.language);
  for (const k of kept) parts.push({ kind: 'document', file: fileFor(k.f.path), doc: k.doc, from: [k.f.path], language: 'omnifrax', ...tally(k.doc) });
  const documents = main ? [main, ...parts] : parts;
  for (const d of documents) for (const p of d.from) { const f = byName.get(p); if (f) Object.assign(f, { use: 'done', into: d.file }); }
  // A test or a tool that came over with a page, or was left out, is told as what became of it.
  for (const f of files) if (f.use !== 'words') delete f.tool;
  // What was left out, by reason, and what was read as words, by language.
  const left = [], groups = Object.keys(LEFT_OUT), asWords = [];
  for (const f of files.filter((x) => x.use === 'skip')) {
    let g = left.find((x) => x.key === f.group);
    if (!g) left.push(g = { key: f.group, group: f.group, title: LEFT_OUT[f.group][0], why: LEFT_OUT[f.group][1], files: [], folders: [] });
    if (f.path.endsWith('/')) g.folders.push(f.path); else { g.files.push(f.path); if (f.folder && !g.folders.includes(f.folder)) g.folders.push(f.folder); }
  }
  left.sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group) || b.files.length - a.files.length);
  for (const f of files.filter((x) => x.use === 'words')) {
    const key = f.piece ? `piece:${f.language}` : f.included ? `included:${f.language}` : f.tool ? `tool:${f.language}` : f.language; let g = asWords.find((x) => x.key === key);
    if (!g) asWords.push(g = { key, language: f.language, why: wordsWhy(f), files: [], defines: 0 });
    g.files.push(f.path); g.defines += f.lexical?.defines.length || 0;
  }
  asWords.sort((a, b) => b.files.length - a.files.length || (a.key < b.key ? -1 : 1));
  const real = files.filter((f) => !f.path.endsWith('/'));
  return {
    title: told.title, about: told.about, name: source.name || '', host: source.host || '', address: source.address || '', at: at.toISOString(),
    folder: `${idOf(told.title).replace(/_/g, '-')}-omnifrax`, main, parts, documents, left, words: asWords, notes,
    files: files.map(({ text, usedBy, ...f }) => ({ ...f, ...(usedBy && { loadedBy: [...usedBy] }) })),
    failed: files.filter((f) => f.use === 'failed').map((f) => ({ path: f.path, language: f.language, why: f.why })),
    counts: { files: real.length, brought: real.filter((f) => f.use === 'done').length, words: real.filter((f) => f.use === 'words').length, about: real.filter((f) => f.use === 'about').length,
      failed: real.filter((f) => f.use === 'failed').length, left: real.filter((f) => f.use === 'skip').length, gaps: documents.reduce((n, d) => n + d.gaps, 0), checks: documents.reduce((n, d) => n + d.checks, 0) },
  };
}

const cell = (s) => String(s).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const words = (s) => String(s).replace(/([\\`*_[\]<>#|])/g, '\\$1').replace(/\r?\n/g, ' ');
const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
const some = (list, n = 3) => list.slice(0, n).map((p) => `\`${p}\``).join(', ') + (list.length > n ? ` and ${many(list.length - n, 'more', 'more')}` : '');
const num = (n) => n.toLocaleString('en-US');

/** The layers a whole project goes up through, as project.json names them. */
export const LAYERS = [
  { name: 'files', about: 'Every folder and file of the project, as a tree' },
  { name: 'words', about: 'Each code file read as words in its own language: its lines, keywords and names, its decisions and loops, what it defines and what it uses' },
  { name: 'meaning', about: 'Code in a language Omnifrax converts, turned into steps, data and screens' },
  { name: 'app', about: 'The pages and tables, with the scripts the pages load, put together as one app' },
];
const USE = { done: 'converted', words: 'words', about: 'about', skip: 'left_out', failed: 'failed' };
/** How far up the layers a file came. */
export function layerOf(f, appFile) {
  if (f.use === 'done') return f.into === appFile ? 'app' : 'meaning';
  return f.use === 'words' || f.use === 'about' || (f.use === 'failed' && f.lexical) ? 'words' : 'files';
}

/** Every language in the project: its files, what became of them, and the sum of their lexical layers. */
export function projectLanguages(r) {
  const by = new Map();
  for (const f of r.files) {
    if (f.path.endsWith('/') || f.group === 'folders') continue;
    const name = languageName(f); if (!name) continue;
    let x = by.get(name); if (!x) by.set(name, x = { language: name, files: 0, converted: 0, words: 0, left_out: 0, code: 0, comments: 0, blank: 0, defines: 0, branches: 0, loops: 0, errors: 0 });
    x.files++; if (f.use === 'done') x.converted++; else if (f.use === 'words') x.words++; else if (f.use === 'skip') x.left_out++;
    const l = f.lexical; if (l) { x.code += l.lines.code; x.comments += l.lines.comments; x.blank += l.lines.blank; x.defines += l.defines.length; x.branches += l.logic.branches; x.loops += l.logic.loops; x.errors += l.logic.errors; }
  }
  return [...by.values()].sort((a, b) => b.code - a.code || b.files - a.files || (a.language < b.language ? -1 : 1));
}

/**
 * project.json: the project as a tree of its folders and files, with what each file became, how far up the layers it
 * came, and its lexical layer. Files inside a folder that was left out, such as node_modules, are counted, not listed.
 */
export function projectTree(r) {
  const root = { type: 'folder', name: r.name || r.title, path: '', children: [] }, dirs = new Map([['', root]]), appFile = r.main?.kind === 'app' ? r.main.file : null;
  const dir = (path) => {
    if (dirs.has(path)) return dirs.get(path);
    const i = path.lastIndexOf('/'), node = { type: 'folder', name: path.slice(i + 1), path: `${path}/`, children: [] };
    dir(i < 0 ? '' : path.slice(0, i)).children.push(node); dirs.set(path, node); return node;
  };
  for (const f of r.files) {
    if (f.folder) { const node = dir(f.folder.slice(0, -1)); if (!node.use) Object.assign(node, { use: 'left_out', layer: 'files', group: 'folders', why: LEFT_OUT.folders[1], files: 0 }); if (!f.path.endsWith('/')) node.files++; continue; }
    if (f.path.endsWith('/')) continue;
    const i = f.path.lastIndexOf('/'), language = languageName(f);
    const node = { type: 'file', name: f.path.slice(i + 1), path: f.path, size: f.size || 0, ...(language && { language }), use: USE[f.use] || 'left_out', layer: layerOf(f, appFile) };
    if (f.into) node.document = f.into;
    if (f.use === 'skip') Object.assign(node, { group: f.group, why: LEFT_OUT[f.group]?.[1] || '' });
    else if (f.use === 'failed') node.why = f.why || '';
    else if (f.use === 'words') node.why = wordsWhy(f);
    if (f.lexical) node.lexical = f.lexical;
    dir(i < 0 ? '' : f.path.slice(0, i)).children.push(node);
  }
  const order = (n) => { if (!n.children) return; n.children.sort((a, b) => (a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); n.children.forEach(order); if (!n.children.length && n.use) delete n.children; };
  order(root);
  const reached = (name) => { const k = LAYERS.findIndex((l) => l.name === name); return r.files.filter((f) => !f.path.endsWith('/') && LAYERS.findIndex((l) => l.name === layerOf(f, appFile)) >= k).length; };
  return {
    $schema: 'https://spacetechbusiness.github.io/omnifrax/omnifrax-project.schema.json', format: 'omnifrax-project', version: '0.1', title: r.title, ...(r.about && { about: r.about }), from: r.address || r.name || '', at: r.at,
    layers: LAYERS.map((l) => ({ ...l, files: reached(l.name) })),
    counts: { files: r.counts.files, converted: r.counts.brought, words: r.counts.words || 0, about: r.counts.about, left_out: r.counts.left, failed: r.counts.failed, documents: r.documents.length, gaps: r.counts.gaps, checks: r.counts.checks },
    languages: projectLanguages(r),
    documents: r.documents.map((d) => ({ file: d.file, kind: d.kind, from: d.from, gaps: d.gaps, checks: d.checks, ...(d.language && { language: titleOf(d.language) }) })),
    tree: root,
  };
}

/** The tree as text, as the tree command draws it, with what became of each file. At most max lines. tree is
 *  project.json, or the tree in it. */
export function treeText(tree, max = 400) {
  if (tree?.tree) tree = tree.tree;
  const out = [`${tree.name || '.'}/`]; let hidden = 0;
  const say = (n) => {
    if (n.type === 'folder') return n.use ? `  (left out: ${n.files ? many(n.files, 'file') : 'not read'})` : '';
    if (n.use === 'converted') return `  → ${n.document}`;
    if (n.use === 'words') return `  (read as words${n.language ? `: ${n.language}` : ''}${n.lexical?.defines.length ? `, defines ${n.lexical.defines.length}` : ''})`;
    if (n.use === 'about') return '  (the name and description)';
    if (n.use === 'failed') return '  (couldn\'t be read or converted)';
    return `  (left out: ${LEFT_OUT[n.group]?.[0] || n.group})`;
  };
  const all = (n) => 1 + (n.children || []).reduce((s, c) => s + all(c), 0);
  const walk = (n, pad) => (n.children || []).forEach((c, i, list) => {
    if (out.length >= max) { hidden += all(c); return; }
    const last = i === list.length - 1;
    out.push(`${pad}${last ? '└── ' : '├── '}${c.name}${c.type === 'folder' ? '/' : ''}${say(c)}`);
    walk(c, pad + (last ? '    ' : '│   '));
  });
  walk(tree, '');
  if (hidden) out.push(`… and ${many(hidden, 'more file or folder', 'more files and folders')}. Every one is in project.json.`);
  return out.join('\n');
}

/** The report of a project brought into Omnifrax, as Markdown: what came over, what didn't and why, and what to do next. */
export function projectReport(r) {
  const out = [`# ${words(r.title)}`, ''];
  if (r.about) out.push(words(r.about), '');
  out.push(`Brought into Omnifrax from ${r.address ? `<${r.address}>` : words(r.name || 'a project')} on ${r.at.slice(0, 10)}. Omnifrax read the code and ran none of it. Nothing here is approved yet: a person reads each document and approves it before anything is built from it.`, '');
  const programs = r.parts.filter((d) => d.kind === 'program'), others = r.parts.filter((d) => d.kind !== 'program'), asWords = r.words || [];
  out.push('## In short', '');
  if (r.main?.kind === 'app') out.push(`- **One app**, \`${r.main.file}\`, made of ${many(r.main.from.length, 'file')}: pages, tables and the scripts the pages load.`);
  if (r.main?.kind === 'program') out.push(`- **One program**, \`${r.main.file}\`, from \`${r.main.from[0]}\`.`);
  if (programs.length) out.push(`- **${many(programs.length, 'program')}**, each a document of its own in \`parts/\`. Each one runs and can be compared with the old one on its own.`);
  if (others.length) out.push(`- **${many(others.length, 'more document')}** in \`parts/\`: Omnifrax files that were already there, and pages that stay apart.`);
  if (!r.documents.length) out.push('- **Nothing** in this project is code that Omnifrax converts yet.');
  if (r.counts.words) out.push(`- **${many(r.counts.words, 'file')}** ${r.counts.words === 1 ? 'was' : 'were'} read as words, in ${many(new Set(asWords.map((g) => g.language)).size, 'language')}: \`project.json\` says what each one defines and uses.`);
  if (r.counts.about) out.push(`- ${many(r.counts.about, 'file')} gave the name and description.`);
  if (r.counts.failed) out.push(`- ${many(r.counts.failed, 'file')} couldn't be read or converted. They are listed below.`);
  if (r.counts.left) out.push(`- ${many(r.counts.left, 'file')} ${r.counts.left === 1 ? 'was left out, for the reason below' : 'were left out, for the reasons below'}.`);
  if (r.counts.gaps) out.push(`- **${many(r.counts.gaps, 'part was', 'parts were')} not converted.** A document with such gaps is approved only when a person accepts them by name, or after they are fixed.`);
  else if (r.documents.length) out.push('- Every part of the code that was converted came over whole. Still compare what the old and new programs do.');
  out.push('');
  for (const n of r.notes) out.push(`> **${n.level === 'gap' ? 'Not understood' : n.level === 'check' ? 'Please check' : 'Note'}**: ${words(n.text)}`, '');
  if (r.main) {
    const d = r.main.doc;
    out.push(r.main.kind === 'app' ? '## The app' : '## The program', '', `\`${r.main.file}\`: ${words(d.app.title)}. ${many(d.screens.length, 'screen')}${d.data ? `, ${many(Object.keys(d.data).length, 'list')} of records` : ''}${d.logic?.functions ? `, ${many(Object.keys(d.logic.functions).length, 'function')}` : ''}. Not converted: ${r.main.gaps}. Please check: ${r.main.checks}.`, '');
    if (r.main.kind === 'app') out.push(`Made from ${some(r.main.from, 12)}.`, '');
  }
  if (r.parts.length) {
    out.push('## Parts', '', '| From | Language | Document | Not converted | Please check |', '| --- | --- | --- | ---: | ---: |');
    for (const d of r.parts) out.push(`| \`${cell(d.from[0])}\` | ${cell(titleOf(d.language))} | \`${cell(d.file)}\` | ${d.gaps} | ${d.checks} |`);
    out.push('');
  }
  const langs = projectLanguages(r);
  if (langs.length) {
    out.push('## Languages', '', 'Every language in the project, with what became of its files. Lines, definitions, decisions and loops come from the words layer: each file read in its own language.', '',
      '| Language | Files | What became of them | Lines of code | Comment lines | Defines | Decisions | Loops |', '| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |');
    for (const x of langs) {
      const rest = x.files - x.converted - x.words - x.left_out;
      const became = [x.converted && `${num(x.converted)} converted`, x.words && `${num(x.words)} read as words`, x.left_out && `${num(x.left_out)} left out`, rest > 0 && `${num(rest)} couldn't be read or converted`].filter(Boolean).join(', ');
      out.push(`| ${cell(x.language)} | ${num(x.files)} | ${became} | ${num(x.code)} | ${num(x.comments)} | ${num(x.defines)} | ${num(x.branches)} | ${num(x.loops)} |`);
    }
    out.push('');
  }
  if (asWords.length) {
    out.push('## Read as words', '', '| Files | Language | Defines | Why | Such as |', '| ---: | --- | ---: | --- | --- |');
    for (const g of asWords) out.push(`| ${num(g.files.length)} | ${cell(g.language)} | ${num(g.defines)} | ${cell(g.why)} | ${cell(some(g.files, 2))} |`);
    out.push('');
  }
  if (r.failed.length) { out.push('## Couldn\'t be read or converted', '', '| File | Why |', '| --- | --- |', ...r.failed.map((f) => `| \`${cell(f.path)}\` | ${cell(f.why)} |`), ''); }
  if (r.left.length) {
    out.push('## Left out', '', '| Files | What | Why |', '| ---: | --- | --- |');
    for (const g of r.left) out.push(`| ${g.files.length ? num(g.files.length) : ''} | ${cell(g.title)}: ${g.group === 'folders' ? g.folders.slice(0, 6).map((p) => `\`${cell(p)}\``).join(', ') + (g.folders.length > 6 ? ` and ${g.folders.length - 6} more` : '') : cell(some(g.files))} | ${cell(g.why)} |`);
    out.push('');
  }
  const first = r.main?.file || r.documents[0]?.file, program = r.main?.kind === 'program' ? r.main : programs[0], steps = [];
  if (!first) {
    const reads = Object.entries(LANGUAGES).filter(([k]) => k !== 'omnifrax').map(([, l]) => l.title);
    steps.push(`Omnifrax converts ${reads.slice(0, -1).join(', ')} and ${reads.at(-1)}. Bring a project, or a folder of one, that has code in them.`,
      'Or say what the app should do, and Omnifrax makes it: in the studio (*Say it*), or `omnifrax say "A booking app for my salon" -o salon.omnifrax`.');
  } else {
    steps.push(`Read each document in plain words: open it in the studio (*Open a saved app*), or run \`omnifrax check ${first}\`.`);
    if (program) steps.push(`For each program, run the old one and the new one, and compare what they write: \`omnifrax run ${program.file} > new.txt\`, then \`omnifrax compare old.txt new.txt\`.`);
    steps.push(`Fix what wasn't converted, or accept it by name, then approve: \`omnifrax approve ${first} --by "Your name"\`.`);
    if (r.main?.kind === 'app') steps.push(`Build the app: \`omnifrax build ${first} -o my-app\`. It works on phones, computers, glasses and headsets.`);
  }
  out.push('## Next steps', '', ...steps.map((s, i) => `${i + 1}. ${s}`), '');
  out.push('## Every file', '', 'What became of each file. `project.json` holds the same tree, with the words layer of every code file.', '', '```text', treeText(projectTree(r).tree).replace(/```/g, "'''"), '```', '');
  return out.join('\n');
}

/** Every file of a brought project, ready to write to a folder or a zip: the report, project.json, each document, and
 *  the main one in plain words. */
export async function projectFiles(r) {
  const out = { 'MIGRATION.md': projectReport(r), 'project.json': `${JSON.stringify(projectTree(r), null, 2)}\n` };
  for (const d of r.documents) out[d.file] = await writeDocument(d.doc, 'omnifrax');
  if (r.main) out[r.main.file.replace(/\.omnifrax$/, '.md')] = await writeDocument(r.main.doc, 'md');
  return out;
}
