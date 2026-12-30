// Makes the single-file libraries and the demo pages in docs/, which GitHub Pages serves.
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import './make-schema.js';
import './make-lexicon.js';
import './make-icons.js';
import { approve } from '../src/core/approve.js';
import { writeDocument } from '../src/core/formats.js';
import { STARTERS } from '../src/understand/starters.js';
import { landingPage } from './landing.js';
import { writePages } from './pages.js';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(at('docs'), { recursive: true });
const VERSION = JSON.parse(readFileSync(at('package.json'), 'utf8')).version;
const about = (what) => `/*! omnifrax ${what}, version ${VERSION}. Copyright 2026 Kumaran Kanniappan. Apache-2.0.`;
const common = { bundle: true, format: 'esm', target: 'es2022', legalComments: 'eof', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning', charset: 'utf8' };
const parts = {
  omnifrax_frontend: ' Includes React (MIT).', omnifrax_backend: ' Includes multiomniandrometocs (Apache-2.0).',
  omnifrax_nosql: ' Includes multiomniandrometocs (Apache-2.0).', omnifrax_studio: ' Includes acorn (MIT) and multiomniandrometocs (Apache-2.0).',
};
for (const [name, more] of Object.entries(parts)) {
  await build({ ...common, minify: true, entryPoints: [at(`src/${name}.js`)], outfile: at(`docs/${name}.js`), banner: { js: `${about(name)}${more} */` } });
}
for (const [from, to] of [['page', 'studio'], ['glasses', 'glasses'], ['holo', 'holo']]) {
  await build({ ...common, minify: true, entryPoints: [at(`src/site/${from}.js`)], outfile: at(`docs/${to}.js`), banner: { js: `${about(`${to} page`)} */` }, external: ['./omnifrax_*'] });
}
copyFileSync(at('schema/omnifrax.schema.json'), at('docs/omnifrax.schema.json'));
// The lexicon of languages, and the layouts of it and of project.json, at the addresses their $id gives.
for (const f of ['omnifrax-lexicon.json', 'omnifrax-lexicon.schema.json', 'omnifrax-project.schema.json']) copyFileSync(at(`schema/${f}`), at(`docs/${f}`));
// The editor support checks .omnifrax files against the same schema, without going online.
copyFileSync(at('schema/omnifrax.schema.json'), at('editors/vscode-omnifrax/schemas/omnifrax.schema.json'));
copyFileSync(at('examples/clinic.omnifrax'), at('docs/demo.json'));
const outputs = JSON.parse(readFileSync(at('examples/old-code/outputs.json'), 'utf8'));
const samples = readdirSync(at('examples/old-code')).filter((f) => f !== 'outputs.json').map((file) => ({ file, code: readFileSync(at(`examples/old-code/${file}`), 'utf8'), ...(outputs[file] && { output: outputs[file] }) }));
writeFileSync(at('docs/samples.json'), JSON.stringify(samples));
writeFileSync(at('docs/.nojekyll'), '');

// The holographic demo: the restaurant starter, approved with a fixed date so the build gives the same bytes each time.
const when = new Date('2026-12-26T12:00:00.000Z');
writeFileSync(at('docs/holo-demo.json'), JSON.stringify(await approve(STARTERS.restaurant.make(), { by: 'The Omnifrax examples', at: when })));
// Each example in all three formats, and each business starter as JSON and in plain words, to read and download.
mkdirSync(at('docs/examples'), { recursive: true }); mkdirSync(at('docs/starters'), { recursive: true });
for (const f of readdirSync(at('examples')).filter((x) => x.endsWith('.omnifrax'))) {
  const doc = JSON.parse(readFileSync(at(`examples/${f}`), 'utf8')), name = f.replace(/\.omnifrax$/, '');
  for (const [format, ext] of [['omnifrax', 'omnifrax'], ['of', 'of'], ['md', 'md']]) writeFileSync(at(`docs/examples/${name}.${ext}`), await writeDocument(doc, format));
}
for (const [id, s] of Object.entries(STARTERS)) { const doc = s.make(); writeFileSync(at(`docs/starters/${id}.omnifrax`), await writeDocument(doc, 'omnifrax')); writeFileSync(at(`docs/starters/${id}.md`), await writeDocument(doc, 'md')); }
writeFileSync(at('docs/starters/index.json'), JSON.stringify(Object.values(STARTERS).map(({ id, kind, for: who, title, about: what }) => ({ id, kind, for: who, title, about: what })), null, 1));
// Every .md file as a page of the website: the guides, the project's documents, each starter and example in plain words.
writePages({ at, version: VERSION, starters: Object.values(STARTERS) });

// The studio installs as an app, and opens again without a connection.
writeFileSync(at('docs/manifest.webmanifest'), JSON.stringify({ name: 'Omnifrax studio', short_name: 'Omnifrax', description: 'Say what you want, read it as JSON, approve it, and it becomes an app.', id: './studio.html', start_url: './studio.html', scope: './', display: 'standalone', background_color: '#fbfcfc', theme_color: '#0b6156', lang: 'en',
  icons: [{ src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }, { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
  shortcuts: [{ name: 'Floating panels demo', url: './holo.html' }, { name: 'Glasses demo', url: './glasses.html' }],
  file_handlers: [{ action: './studio.html', accept: { 'application/vnd.omnifrax+json': ['.omnifrax'], 'text/vnd.omnifrax': ['.of'] } }] }, null, 2) + '\n');
const shell = ['./studio.html', './studio.js', './studio.css', './omnifrax_frontend.js', './omnifrax_backend.js', './omnifrax_studio.js', './samples.json', './demo.json', './holo-demo.json', './icons/icon.svg', './icons/icon-192.png', './manifest.webmanifest'];
writeFileSync(at('docs/sw.js'), `// Lets the Omnifrax studio open again without a connection. Everything it does runs in the page, so it all works offline.
const CACHE = 'omnifrax-studio-${VERSION}';
const FILES = ${JSON.stringify(shell)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('omnifrax-studio-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok && r.type === 'basic') { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('./studio.html'))));
});
`);
// The front page, from what was just made: the starters, the size of each library, one example in all three formats.
const sizes = Object.fromEntries(Object.keys(parts).map((n) => { const b = readFileSync(at(`docs/${n}.js`)); return [n.replace('omnifrax_', ''), { bytes: b.length, gzip: gzipSync(b, { level: 9 }).length }]; }));
const example = Object.fromEntries(['omnifrax', 'of', 'md'].map((f) => [f, readFileSync(at(`docs/examples/expenses.${f}`), 'utf8')]));
const speed = existsSync(at('bench/summary.json')) ? JSON.parse(readFileSync(at('bench/summary.json'), 'utf8')) : null;
writeFileSync(at('docs/index.html'), landingPage({ docs: at('docs'), version: VERSION, starters: Object.values(STARTERS), sizes, example, speed }));
console.log('Made docs/');
