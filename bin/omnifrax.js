#!/usr/bin/env node
// The omnifrax command. Run it without anything after it to see what it can do.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync, createReadStream } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { createServer } from 'node:http';
import { basename, dirname, join, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import * as studio from '../src/omnifrax_studio.js';
import { fromFolder } from '../src/migrate/folder.js';

/** The file ending each language is written with, for omnifrax convert. */
const EXTENSIONS = { javascript: '.mjs', python: '.py', java: '.java', html: '.html', sql: '.sql' };
const languageOf = (name) => { const n = name.toLowerCase(); if (n.endsWith('.js')) return 'javascript'; return Object.keys(EXTENSIONS).find((l) => n.endsWith(EXTENSIONS[l])); };

const HELP = `omnifrax: say it, read it, approve it, use it

One app, three files to read it in: clinic.omnifrax is the JSON (for machines, AI and JSON Schema tools),
clinic.of is the same app as Omnifrax code (for people who code), and clinic.md is it in plain words.
Every command reads .omnifrax or .of files. Files from 0.1.0 (.omnifrax.json, .json, .omni) still open.

  omnifrax say "Make a booking app for my dentist clinic" -o clinic.omnifrax
  omnifrax starters                         ready-made apps for a business: clinic, salon, shop and more
  omnifrax start salon -o salon.omnifrax    starts from one of them
  omnifrax change clinic.omnifrax "Only staff can see the phone"
  omnifrax migrate old.py -o new.omnifrax   old code to JSON (${Object.entries(studio.LANGUAGES).filter(([k]) => k !== 'omnifrax').map(([, l]) => l.title).join(', ')})
  omnifrax migrate my-project               a whole project, with its description: a folder, a .zip, or its address on
  omnifrax migrate https://github.com/owner/project     GitHub, GitLab, Bitbucket, Codeberg, Gitea or Forgejo. It writes
                                            a folder of documents, project.json and MIGRATION.md, the report (--zip for a zip)
  omnifrax tree my-project                  the project as a tree: what each file is and became, and its languages,
                                            each file read in its own (-o project.json writes it all, --json prints it)
  omnifrax check clinic.omnifrax            what it says in plain words, and which rules it meets
  omnifrax approve clinic.omnifrax --by "Your name" [--accept-gaps]
  omnifrax convert clinic.omnifrax clinic.of    between .omnifrax, .of and .md, or out to ${Object.values(EXTENSIONS).join(' ')}
  omnifrax explain clinic.omnifrax -o clinic.md the app in plain words, as a page to share
  omnifrax code clinic.omnifrax -o clinic.of    Omnifrax code, only after an approval
  omnifrax read clinic.of -o clinic.omnifrax    Omnifrax code back to JSON
  omnifrax to python new.omnifrax -o new.py     ${Object.keys(studio.TARGET_LANGUAGES).join(', ')}
  omnifrax run new.omnifrax                 runs a converted program
  omnifrax compare old.txt new.txt          are two outputs the same?
  omnifrax search people pick a time        which pieces of an app those words match
  omnifrax build clinic.omnifrax -o my-app  a whole app: server, web page, glasses and holographic pages (--zip for a zip)
  omnifrax studio [port]                    opens the studio at http://localhost:4000
  omnifrax --version                        which version this is
`;
const args = process.argv.slice(2), flags = {}, rest = [];
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a === '-o') flags.out = args[++i]; else if (['--by', '--from', '--title', '--server'].includes(a)) flags[a.slice(2)] = args[++i]; else if (a.startsWith('--')) flags[a.slice(2)] = true; else rest.push(a); }
const [command, ...more] = rest;
const stop = (m) => { console.error(m); process.exit(1); };
// After a host has been asked, the command ends by itself: leaving at once, while a connection still closes, fails on Windows.
const fail = (m) => { throw new Error(m); };
const need = (x, what) => x ?? stop(`${what} is missing. Run omnifrax without anything after it to see examples.`);
const text = (p) => { try { return readFileSync(need(p, 'A file'), 'utf8'); } catch (e) { return stop(e.code === 'ENOENT' ? `There is no file called ${p}` : e.message); } };
/** A document from a .omnifrax, .json, .of or .omni file, checked against the layout. */
const json = (p) => { let d; const t = text(p); try { d = studio.readDocument(t, p); } catch (e) { stop(`${p}: ${e.message}`); } const bad = studio.validate(d); if (bad.length) stop(`${p} doesn't fit the Omnifrax layout.\n${bad.slice(0, 10).map((b) => `  ${b.path}: ${b.text}`).join('\n')}`); return d; };
const put = (content, out = flags.out) => { if (!out) { process.stdout.write(content); return; } mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, content); console.error(`Wrote ${out}`); };
const pretty = (d) => JSON.stringify(d, null, 2) + '\n';
/** Writes a document in the format its file name asks for. Omnifrax code keeps no approval, so it is written only for approved JSON. */
const putDoc = async (d, out = flags.out) => {
  const format = out ? studio.formatOf(out) || 'omnifrax' : 'omnifrax';
  if (format === 'of' && !await studio.isApproved(d)) stop(`Omnifrax code (.of) is written only after an approval. Save it as ${out.replace(/\.(of|omni)$/i, '.omnifrax')}, approve that, then: omnifrax convert ${out.replace(/\.(of|omni)$/i, '.omnifrax')} ${out}`);
  put(await studio.writeDocument(d, format), out);
};
/** Where a changed document goes: back to its own file, unless that is Omnifrax code, which needs an approval first. */
const besideIt = (p) => studio.formatOf(p) === 'of' ? p.replace(/\.(of|omni)$/i, '.omnifrax') : p;
const MARK = { gap: 'NOT UNDERSTOOD', check: 'please check', info: 'note', stop: 'STOP', warn: 'warning', good: 'good' };
const notes = (list) => list.forEach((n) => console.error(`  ${MARK[n.level]}${n.line ? `, line ${n.line}` : ''}: ${n.text}`));
const review = (d) => { for (const s of studio.describe(d)) console.error(`${s.about}\n${s.lines.map((l) => `  ${l}`).join('\n')}`); console.error('Checks'); notes([...(d.origin?.notes || []), ...studio.checkRules(d)]); };
const plural = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

/** A token opens a private project. Each host's goes only to that host: GitHub's never goes to GitLab, or anywhere else. */
const TOKENS = { 'https://github.com': ['GITHUB_TOKEN', 'GH_TOKEN'], 'https://gitlab.com': ['GITLAB_TOKEN'], 'https://bitbucket.org': ['BITBUCKET_TOKEN'], 'https://codeberg.org': ['CODEBERG_TOKEN'], 'https://gitea.com': ['GITEA_TOKEN'] };
const tokenFor = (a) => (TOKENS[a?.origin] || []).map((k) => process.env[k]).find(Boolean);
/** Unpacks one file of a .zip, and no more than limit bytes of it. */
const inflate = (bytes, limit) => { try { return inflateRawSync(bytes, { maxOutputLength: limit }); } catch (e) { throw new Error(e.code === 'ERR_BUFFER_TOO_LARGE' ? 'it is too large once unpacked' : 'the .zip file is damaged'); } };

/** A whole project to read: a folder, a .zip, or its address on a git host. */
async function openProject(what) {
  if (existsSync(what)) {
    if (statSync(what).isDirectory()) return fromFolder(what);
    if (/\.zip$/i.test(what)) { try { return studio.fromZip(readFileSync(what), { name: basename(what).replace(/\.zip$/i, ''), inflate }); } catch (e) { fail(`${what}: ${e.message}`); } }
    fail(`${what} is one file. Give a folder, a .zip, or the address of a project`);
  }
  const a = studio.parseAddress(what, { bare: true }), bare = !/^(https?:|ssh:|git@)/i.test(what) && !/^[^/]+\.[^/]+\//.test(what);
  if (!a) fail(`There is no folder or .zip called ${what}, and it isn't the address of a project`);
  const names = { 'https://github.com': 'GitHub', 'https://gitlab.com': 'GitLab', 'https://bitbucket.org': 'Bitbucket', 'https://codeberg.org': 'Codeberg' };
  console.error(`Asking ${a.kind === 'zip' ? new URL(a.url).host : names[a.origin] || new URL(a.origin).host} for the project`);
  try { return await studio.fromGitHost(what, { token: tokenFor(a) }); } catch (e) { return fail(bare && e.status === 404 ? `There is no file or folder called ${what} here, and GitHub has no public project called ${what}` : e.message); }
}
/** Brings a project in, showing how far it has got in a terminal. */
async function readProject(source) {
  const tty = process.stderr.isTTY, said = { list: 'Listed', read: 'Reading', words: 'Reading as words', convert: 'Converting' };
  const r = await studio.bringProject(source, { title: flags.title, onProgress: (p) => { if (tty) process.stderr.write(`\r${said[p.step] || p.step} ${p.done} of ${p.total}\x1b[K`); } });
  if (tty) process.stderr.write('\r\x1b[K');
  return r;
}
/** The languages of a project, as a table to read in a terminal. */
function languageTable(list) {
  const head = ['Language', 'Files', 'Converted', 'As words', 'Left out', 'Lines of code', 'Comments', 'Defines'];
  const rows = list.map((l) => [l.language, l.files, l.converted, l.words, l.left_out, l.code, l.comments, l.defines].map((v, i) => (i ? Number(v || 0).toLocaleString('en-US') : v)));
  const width = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  return [head, ...rows].map((r) => r.map((v, i) => (i ? String(v).padStart(width[i]) : String(v).padEnd(width[i]))).join('  ')).join('\n');
}

/** A whole project into Omnifrax: a folder, a .zip, or a project on a git host. Writes a folder (or a .zip) of documents and the report. */
async function bringProject(kind, what) {
  const zipped = !!flags.zip || /\.zip$/i.test(flags.out || '');
  if (flags.out && studio.formatOf(flags.out)) fail(`A whole project becomes a folder of documents. Give a folder, or a .zip file, after -o`);
  if (flags.out && existsSync(flags.out)) fail(`${flags.out} is already there. Choose another name with -o`);
  const r = await readProject(await openProject(what));
  const files = await studio.projectFiles(r), out = flags.out || (zipped ? `${r.folder}.zip` : r.folder);
  if (existsSync(out)) fail(`${out} is already there. Choose another name with -o`);
  if (zipped) { mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, studio.zip(Object.fromEntries(Object.entries(files).map(([p, c]) => [`${r.folder}/${p}`, c])))); }
  else for (const [p, c] of Object.entries(files)) { const at = resolve(out, p); if (!at.startsWith(resolve(out) + sep)) continue; mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, c); }
  const programs = r.parts.filter((d) => d.kind === 'program').length, d = r.main?.doc;
  console.error([
    `${r.title}${r.address ? `, from ${r.address}` : ''}: ${plural(r.counts.files, 'file')}.`,
    r.main?.kind === 'app' && `  The app: ${r.main.file}, ${plural(d.screens.length, 'screen')}${d.data ? ` and ${plural(Object.keys(d.data).length, 'list')} of records` : ''}, from ${plural(r.main.from.length, 'file')}.`,
    r.main?.kind === 'program' && `  The program: ${r.main.file}, from ${r.main.from[0]}.`,
    programs && `  ${plural(programs, 'program')}, each a document of its own in parts/.`,
    r.parts.length > programs && `  ${plural(r.parts.length - programs, 'more document')} in parts/.`,
    !r.documents.length && '  Nothing in it is code that Omnifrax reads yet.',
    r.counts.words && `  ${plural(r.counts.words, 'file')} ${r.counts.words === 1 ? 'was' : 'were'} read as words, in ${plural(new Set(r.words.map((g) => g.language)).size, 'language')}: project.json says what each defines and uses.`,
    r.counts.failed && `  ${plural(r.counts.failed, 'file')} couldn't be read or converted.`,
    r.counts.left && `  ${plural(r.counts.left, 'file')} ${r.counts.left === 1 ? 'was' : 'were'} left out.`,
    r.documents.length && `  Not converted: ${r.counts.gaps}. Please check: ${r.counts.checks}.`,
    `Wrote ${out}. Read ${zipped ? 'MIGRATION.md in it' : join(out, 'MIGRATION.md')} first: it says what came over, what didn't and why.`,
  ].filter(Boolean).join('\n'));
}

const commands = {
  async say() { const r = studio.understand(need(more.join(' ') || undefined, 'A sentence')); if (!r.doc) stop('Say what the app is for'); r.heard.forEach((h) => console.error(`  heard: ${h.did}`)); notes(r.notes); await putDoc(r.doc); },
  starters() { for (const s of Object.values(studio.STARTERS)) console.log(`  ${s.id.padEnd(12)} ${s.kind}. ${s.about}\n  ${' '.repeat(12)} For: ${s.for}\n`); console.log('Start from one: omnifrax start salon -o salon.omnifrax'); },
  async start() { const d = studio.starter(need(more[0], 'Which starter (omnifrax starters lists them)')); console.error(`${studio.STARTERS[more[0]].kind}. Read it with omnifrax check, change what you want, then approve it.`); await putDoc(d, flags.out || `${more[0]}.omnifrax`); },
  async change() { const r = studio.understand(need(more.slice(1).join(' ') || undefined, 'A sentence'), json(more[0])); r.heard.forEach((h) => console.error(`  heard: ${h.did}`)); notes(r.notes); await putDoc(r.doc, flags.out || besideIt(more[0])); },
  async migrate() {
    const what = need(more[0], 'A file, a folder, or the address of a project');
    if (existsSync(what)) { if (statSync(what).isDirectory()) return bringProject('folder', what); if (/\.zip$/i.test(what)) return bringProject('zip', what); }
    else if (studio.parseAddress(what, { bare: true })) return bringProject('host', what);
    const r = studio.migrate(text(what), { file: what, language: flags.from, title: flags.title }); console.error(`Read as ${studio.LANGUAGES[r.language].title}. ${r.gaps ? `${r.gaps} ${r.gaps === 1 ? 'part was' : 'parts were'} not converted` : 'Everything was converted'}.`); notes(r.notes); await putDoc(r.doc); },
  /** A whole project as a tree: what each file is, what it became and how far up the layers it came, and its languages. */
  async tree() {
    const what = need(more[0], 'A folder, a .zip, or the address of a project'), r = await readProject(await openProject(what)), p = studio.projectTree(r);
    if (flags.json) return put(pretty(p));
    if (flags.out) put(pretty(p));
    console.log(studio.treeText(p, flags.all ? Infinity : 400));
    if (p.languages.length) console.log(`\n${languageTable(p.languages)}`);
    console.log(`\nLayers: ${p.layers.map((l) => `${l.name} ${l.files.toLocaleString('en-US')}`).join(', ')}. ${plural(p.documents.length, 'document')} would be made: omnifrax migrate ${what}`);
  },
  check() { const d = json(more[0]); review(d); const b = studio.blockers(d); console.error(b.length ? `Can't be approved yet:\n${b.map((x) => `  ${x}`).join('\n')}` : 'It can be approved.'); if (b.length) process.exitCode = 1; },
  async approve() {
    const d = json(more[0]), by = need(flags.by, 'Your name (--by "Your name")'); review(d);
    if (!flags.yes) { if (!process.stdin.isTTY) stop('A person has to approve this. Run it in a terminal, or add --yes after you have read the JSON.'); const io = createInterface({ input: process.stdin, output: process.stderr }); const a = await io.question(`Approve this JSON as ${by}? Type yes: `); io.close(); if (a.trim().toLowerCase() !== 'yes') stop('Not approved. Nothing was changed.'); }
    const out = flags.out || besideIt(more[0]); if (studio.formatOf(out) === 'of') stop('The approval is kept in the JSON. Write it to a .omnifrax file');
    put(pretty(await studio.approve(d, { by, acceptGaps: !!flags['accept-gaps'] })), out);
  },
  async code() { put(await studio.toOmni(json(more[0]))); },
  async read() { await putDoc(studio.fromOmni(text(more[0]))); },
  async explain() { put(await studio.writeDocument(json(more[0]), 'md')); },
  /** By the file endings: old code to .omnifrax, .omnifrax to .of or .md, .of to .omnifrax, and .omnifrax to a language. */
  async convert() {
    const from = need(more[0], 'A file to convert'), to = need(more[1] ?? flags.out, 'The file to write'), target = studio.formatOf(to), language = languageOf(to);
    if (!studio.formatOf(from)) {
      if (target !== 'omnifrax') stop(`Old code becomes an Omnifrax document first: omnifrax convert ${from} ${from.replace(/\.[^.\\/]+$/, '')}.omnifrax`);
      flags.out = to; more.splice(1); return commands.migrate();
    }
    const d = json(from);
    if (target) return putDoc(d, to);
    if (language) { const r = await studio.toLanguage(d, language); if (r.missing?.length) console.error(`Left out, because ${studio.TARGET_LANGUAGES[language].title} has no place for it: ${r.missing.join('; ')}`); return put(r.code, to); }
    stop(`Omnifrax writes .omnifrax, .of, .md, ${Object.values(EXTENSIONS).join(', ')} and .js files, not ${to}`);
  },
  async to() { const r = await studio.toLanguage(json(more[1]), need(more[0], 'A language')); if (r.missing?.length) console.error(`Left out, because ${studio.TARGET_LANGUAGES[more[0]].title} has no place for it: ${r.missing.join('; ')}`); put(r.code); },
  run() { const r = studio.runProgram(json(more[0]), { milliseconds: 10000 }); process.stdout.write(r.output); if (r.error) stop(r.error); },
  compare() { const r = studio.compareOutput(text(more[0]), text(more[1])); console.log(`${r.result} (${r.total} lines)`); r.lines.slice(0, 20).forEach((l) => console.log(`  line ${l.line}, ${l.result}\n    old: ${l.old ?? 'nothing'}\n    new: ${l.new ?? 'nothing'}`)); if (r.result === 'different') process.exitCode = 1; },
  search() { console.table(studio.search(more.join(' '))); },
  async build() {
    const lib = (n) => { try { return readFileSync(fileURLToPath(new URL(`../docs/${n}`, import.meta.url)), 'utf8'); } catch { return stop('The libraries in docs/ are missing. Run npm run build first.'); } };
    const icon = (n) => { try { return readFileSync(fileURLToPath(new URL(`../docs/icons/${n}`, import.meta.url))); } catch { return undefined; } };
    const p = await studio.buildProject(json(more[0]), { server: flags.server, libraries: { 'omnifrax_backend.js': lib('omnifrax_backend.js'), 'omnifrax_frontend.js': lib('omnifrax_frontend.js') },
      assets: Object.fromEntries(['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'].map((n) => [n, icon(n)]).filter(([, b]) => b)) });
    if (flags.zip) { const out = flags.out || `${p.folder}.zip`; writeFileSync(out, p.zip()); console.error(`Wrote ${out}`); return; }
    const to = flags.out || p.folder; if (existsSync(to)) stop(`${to} is already there. Choose another name with -o`);
    for (const [path, content] of Object.entries(p.files)) { const at = join(to, path); mkdirSync(dirname(at), { recursive: true }); writeFileSync(at, content); }
    console.error(`Wrote ${to}. Next: cd ${to}, npm install, npm start`);
  },
  studio() {
    const root = fileURLToPath(new URL('../docs/', import.meta.url)), type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
      '.omnifrax': 'application/vnd.omnifrax+json; charset=utf-8', '.of': 'text/vnd.omnifrax; charset=utf-8', '.md': 'text/markdown; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };
    const server = createServer((req, res) => {
      let p; try { p = resolve(root, `.${decodeURIComponent(new URL(req.url, 'http://x').pathname)}`); } catch { p = root; }
      if (p + sep === root || p === resolve(root)) p = join(root, 'index.html');
      else if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
      if (!p.startsWith(resolve(root) + sep) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('There is nothing here'); }
      res.writeHead(200, { 'Content-Type': type[extname(p)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' }); return createReadStream(p).pipe(res);
    });
    server.on('error', (e) => stop(e.code === 'EADDRINUSE' ? 'That port is in use. Try another: omnifrax studio 4001' : e.message));
    server.listen(Number(more[0] ?? 4000), '127.0.0.1', () => console.log(`The studio is at http://localhost:${server.address().port}/studio.html. Press Ctrl C to stop it.`));
  },
};
if (flags.version || command === 'version') console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
else if (!command || flags.help) console.log(HELP);
else if (!Object.hasOwn(commands, command)) stop(`omnifrax has no ${command}.\n\n${HELP}`);
else try { await commands[command](); } catch (e) { console.error(e.message); process.exitCode = 1; }
