// The front page of the GitHub Pages site, docs/index.html. scripts/build.js calls it with what it has just made, so
// the starters, library sizes, examples and speed figures on the page always match the code.
import { existsSync, readFileSync } from 'node:fs';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const REPO = 'https://github.com/spacetechbusiness/omnifrax';

/** Width and height of a PNG or GIF, so the page doesn't jump as pictures arrive. */
function sizeOf(file) {
  if (!existsSync(file)) return null;
  const b = readFileSync(file);
  if (b.subarray(1, 4).toString() === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.subarray(0, 3).toString() === 'GIF') return [b.readUInt16LE(6), b.readUInt16LE(8)];
  const svg = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(b.toString('utf8', 0, 600));
  return svg ? [Math.round(+svg[1]), Math.round(+svg[2])] : null;
}

/**
 * A picture with words for people who can't see it. A moving GIF is swapped for its still frame when the person
 * asked for less motion. A picture that hasn't been made yet is left out, with its caption kept.
 */
function picture(docs, file, alt, { caption, eager = false, className = '' } = {}) {
  const size = sizeOf(`${docs}/${file}`), still = file.replace(/\.gif$/, '-still.png');
  const img = size && `<img src="${file}" alt="${esc(alt)}" width="${size[0]}" height="${size[1]}"${eager ? '' : ' loading="lazy"'} decoding="async">`;
  // A chart with a narrow version (speed-narrow.svg) shows that one on phones and glasses, where the wide one is too small to read.
  const narrow = file.replace(/\.svg$/, '-narrow.svg'), small = file.endsWith('.svg') && existsSync(`${docs}/${narrow}`);
  const shown = img && (file.endsWith('.gif') && existsSync(`${docs}/${still}`) ? `<picture><source srcset="${still}" media="(prefers-reduced-motion: reduce)">${img}</picture>`
    : small ? `<picture><source srcset="${narrow}" media="(max-width: 700px)">${img}</picture>` : img);
  // A picture opens at full size, where the words in it are easier to read.
  const media = shown && (file.endsWith('.svg') ? shown : `<a class="full" href="${file}" title="Open the picture at full size">${shown}</a>`);
  return `<figure class="shot ${className}">${media || ''}${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
}

/** The code on the front page. tests/docs.test.js runs the ones that can run on their own, so they stay true. */
export const SAMPLES = {
  frontend: `import { mount, detectTarget } from './omnifrax_frontend.js';

// Talks to /api on the same server, and draws for the device it is on.
mount(document.getElementById('app'), { target: detectTarget() });`,
  backend: `import express from 'express';
import * as fs from 'node:fs/promises';
import { createBackend, createExpressApp, fileAdapter } from './omnifrax_backend.js';

const doc = JSON.parse(await fs.readFile('app.omnifrax', 'utf8')); // approved
const backend = await createBackend(doc, { adapter: fileAdapter(fs, 'data/app.json') });
createExpressApp(express, backend, { publicFolder: 'public' }).listen(3000);`,
  nosql: `import { createStore, memoryAdapter } from './omnifrax_nosql.js';

const store = await createStore({
  data: { orders: { fields: { item: { type: 'text', required: true }, amount: { type: 'money', min: 0 } } } },
  adapter: memoryAdapter(), // or fileAdapter(fs, 'data.json'), or browserAdapter('my-app')
});
const orders = store.collection('orders');
await orders.insert({ item: 'Coffee', amount: 3.5 });
orders.total('amount');                // 3.5
orders.column('amount').footprint();   // how many numbers it really keeps`,
  studio: `import { understand, approve, writeDocument } from './omnifrax_studio.js';

const { doc, notes } = understand('A booking app for my salon. Clients pick a service and a time.');
const approved = await approve(doc, { by: 'Asha', acceptGaps: true });
const code = await writeDocument(approved, 'of');   // Omnifrax code
const words = await writeDocument(approved, 'md');  // plain words`,
};

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

export function landingPage({ docs, version, starters, sizes, example, speed }) {
  const pic = (file, alt, o) => picture(docs, file, alt, o);
  const card = (s) => `<li><article class="starter">
      <h3>${esc(s.kind)}</h3><p>${esc(s.about)}</p><p class="soft">For ${esc(s.for.charAt(0).toLowerCase() + s.for.slice(1))}</p>
      <p class="go"><a class="button small" href="studio.html?starter=${s.id}">Open it in the studio</a> <a href="starters/${s.id}.html">Read it</a> <a href="starters/${s.id}.omnifrax" download>JSON</a></p>
    </article></li>`;
  const lib = (name, title, does, works, code, figure) => `<article class="lib" id="lib-${name}">
      <div><h3><code>omnifrax_${name}.js</code></h3><p class="soft">${title}${sizes?.[name] ? `, ${kb(sizes[name].gzip)} gzipped` : ''}</p>
      <p>${does}</p><p>${works}</p>
      <pre class="code" tabindex="0" aria-label="How to use omnifrax_${name}.js"><code>${esc(code)}</code></pre>
      <p><a href="omnifrax_${name}.js" download>Download omnifrax_${name}.js</a>${sizes?.[name] ? ` <span class="soft">(${kb(sizes[name].bytes)}, one file, no other downloads)</span>` : ''}</p></div>
      ${figure}
    </article>`;
  const rows = (speed?.rows || []).map((r) => `<tr><th scope="row">${esc(r.what)}</th><td class="num">${esc(r.before)}</td><td class="num">${esc(r.after)}</td><td class="num"><strong>${esc(r.gain)}</strong></td></tr>`).join('\n          ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'self'; img-src 'self' data:; manifest-src 'self'; base-uri 'none'; form-action 'none'">
  <title>Omnifrax: build the app your business runs on, in plain words</title>
  <meta name="description" content="Omnifrax is an open-source human-machine programming language. Say what your business needs, read it back in plain words, approve it, and it becomes an app for phones, the web, smart glasses and headsets.">
  <meta name="theme-color" content="#0b6156">
  <meta property="og:type" content="website">
  <meta property="og:title" content="Omnifrax: build the app your business runs on, in plain words">
  <meta property="og:description" content="Say it. Read it. Approve it. Use it on phones, the web, smart glasses and headsets. Open source.">
  <meta property="og:url" content="https://spacetechbusiness.github.io/omnifrax/">
  <meta property="og:image" content="https://spacetechbusiness.github.io/omnifrax/media/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="icon" href="icons/icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="icons/icon-180.png">
  <link rel="stylesheet" href="site.css">
</head>
<body>
  <a class="skip" href="#main">Skip to the content</a>
  <header class="bar">
    <a class="brand" href="./"><img src="icons/icon.svg" alt="" width="28" height="28"> Omnifrax</a>
    <nav aria-label="On this page">
      <a href="#how">How it works</a> <a href="#starters">Starters</a> <a href="#devices">Devices</a> <a href="#libraries">Libraries</a> <a href="#projects">Projects</a> <a href="#files">Files</a> <a href="#speed">Speed</a> <a href="guides/index.html">Guides</a> <a href="${REPO}">GitHub</a>
    </nav>
    <a class="button small" href="studio.html">Open the studio</a>
  </header>

  <main id="main">
    <section class="hero" aria-labelledby="hero-title">
      <div>
        <p class="eyebrow">Open source · Apache-2.0 · version ${esc(version)}</p>
        <h1 id="hero-title">Build the app your business runs on, in plain words.</h1>
        <p class="lead">Say what you need. Omnifrax writes it down as one JSON document and reads it back to you in plain words. Nothing is built until you approve it. Then it becomes a working app: for your customers' phones, your staff's desk, and your own smart glasses or headset.</p>
        <p class="actions"><a class="button" href="#starters">Start from your kind of business</a> <a class="button quiet" href="studio.html">Open the studio</a></p>
        <p class="soft small">It runs in your browser, with no sign-up. What you type stays on your device.</p>
      </div>
      ${pic('media/starter.gif', 'The Omnifrax studio. A salon owner picks the salon starter, and the studio shows the whole app in plain words: what customers book, what staff see, and the owner\'s dashboard.', { eager: true, caption: 'Pick your kind of business, and the whole app is there to read and change.' })}
    </section>

    <section id="how" aria-labelledby="how-title">
      <p class="eyebrow">How it works</p>
      <h2 id="how-title">Say it. Read it. Approve it. Use it.</h2>
      <ol class="steps">
        <li><div><h3><span class="n" aria-hidden="true">1</span> Say it</h3><p>Write or speak it the way you would tell a person, start from a business starter, build it with hand gestures, or bring old code. A small search engine, not an AI model, matches your words to the pieces it knows and tells you what it didn't understand.</p></div>
          ${pic('media/say.gif', 'Someone types "Make a booking app for my dentist clinic where people give their name and phone and pick a free time" and the studio lists what it understood and shows the app in plain words.')}</li>
        <li><div><h3><span class="n" aria-hidden="true">2</span> Read it, then approve it</h3><p>Read what it understood in plain words, with checks for consent, purpose and how long data is kept. Change the JSON if you like. When it is right, type your name: the approval keeps a fingerprint (SHA-256) of the exact JSON, so if one letter changes, it needs approving again.</p></div>
          ${pic('media/check.gif', 'The check page: the app in plain words, the checks, the JSON, and the owner typing their name to approve it.')}</li>
        <li><div><h3><span class="n" aria-hidden="true">3</span> Use it, with two people at once</h3><p>The approved app runs right there in the page. One person books on a phone; another sees it at once on their own device, with only what their role may see.</p></div>
          ${pic('media/use.gif', 'Two people use the same app: on the left a customer books on the web; on the right staff on display glasses see the new booking.')}</li>
        <li><div><h3><span class="n" aria-hidden="true">4</span> Take it with you</h3><p>Download the whole app as a zip: an Express server, a web page that installs on phones, a glasses page and floating panels. Or keep the app as <code>.omnifrax</code> JSON, <code>.of</code> Omnifrax code or <code>.md</code> plain words, or write it in JavaScript, Python, Java, HTML or SQL.</p></div>
          ${pic('media/take.png', 'The take-it-with-you page: download the app as a zip, as .omnifrax, .of or .md files, or see it written in another programming language.')}</li>
      </ol>
    </section>

    <section id="starters" aria-labelledby="starters-title">
      <p class="eyebrow">For business owners and founders</p>
      <h2 id="starters-title">${starters.length} starters, one for your kind of business</h2>
      <p class="intro">Each starter is a whole app. Customers book or order on their phone. Staff work from a desk view. You, the owner, see totals and a short summary on a dashboard, on your glasses or as floating panels. Personal details are kept only with consent, only for a stated purpose, and only for a stated number of days. Change anything before you approve it.</p>
      <ul class="cards">
        ${starters.map(card).join('\n        ')}
      </ul>
    </section>

    <section id="owners" aria-labelledby="owners-title">
      <h2 id="owners-title">What you can count on</h2>
      <ul class="points">
        <li><h3>You stay in charge</h3><p>Nothing is built or changed without a person's approval. Every change is written to an audit trail in which each line seals the one before, so an edited line shows.</p></li>
        <li><h3>Your customers' data is respected</h3><p>Personal details need consent. Each list says why it keeps data and for how long. Staff see only what their role allows. Visitors never see other people's details.</p></li>
        <li><h3>One app, every screen</h3><p>Phones and the web, Meta's display glasses, headsets and holographic displays, all from the same document. Customers add it to their home screen like an app, and it opens without a connection.</p></li>
        <li><h3>Yours to keep</h3><p>Apache-2.0, with no account and no lock-in. Keep the app as JSON, as Omnifrax code or as plain words, or write it in JavaScript, Python, Java, HTML and SQL.</p></li>
        <li><h3>AI where it helps, checked by a person</h3><p>The owner's summary works without any AI model: Omnifrax counts and totals the records itself. Connect your own model if you want, and a person still checks each answer.</p></li>
        <li><h3>Bring what you already have</h3><p>Old programs in COBOL, BASIC, C, Java, Python, PHP, JavaScript, SQL and HTML move to Omnifrax, and the studio runs the new one to check it writes the same.</p></li>
      </ul>
    </section>

    <section id="devices" aria-labelledby="devices-title">
      <p class="eyebrow">Devices</p>
      <h2 id="devices-title">Web, phones, glasses, headsets and holographic displays</h2>
      <div class="devices">
        <article><h3>Web and phones</h3><p><strong>Ready.</strong> Android and iPhone: it installs from the browser (Install app, or Share then Add to Home Screen) and opens offline. Big touch targets, safe areas, dark mode, larger text and screen readers.</p>${pic('media/phone.png', 'A clinic booking app on a phone: a form asking for name, phone and a free time.', { className: 'tall' })}</article>
        <article><h3>Smart glasses</h3><p><strong>Ready for Meta's display glasses</strong>: one thing at a time, in large type, moved with the arrow keys or the wristband. <strong>Google's display glasses: a preview.</strong> The glasses view runs in their browser, and an Android XR starter is written for you, but we have not built it or tried it on a device yet.</p>${pic('media/glasses.gif', 'The glasses view: dark, large text, one card at a time, moved with up, down, enter and back.')}<p><a href="glasses.html">Try the glasses view</a></p></article>
        <article><h3>Headsets and holographic displays</h3><p><strong>Ready in the browser</strong>: each screen is a panel in an arc around you, turned with arrows, swipes or dots. On headsets that offer WebXR with AR, such as the Quest browser, "Open in the room" places the panels around you; elsewhere they float in the page.</p>${pic('media/holo.gif', 'Floating panels in an arc: the owner\'s dashboard in the middle and other screens at the sides, turning one by one.')}<p><a href="holo.html">Try the floating panels</a></p></article>
      </div>
      <p class="soft">Works in Chrome, Edge and Samsung Internet 98 or later, Safari on iPhone, iPad and Mac 15.4 or later, and Firefox 103 or later. An older browser shows a plain message instead of a broken page. <a href="studio.html#test">Test your own device</a>.</p>
    </section>

    <section id="libraries" aria-labelledby="libraries-title">
      <p class="eyebrow">For developers</p>
      <h2 id="libraries-title">Four open-source JavaScript libraries</h2>
      <p class="intro">Each is a single ES module file that runs in modern browsers, and the backend and data store also run in Node 20 or later. The studio uses all four, and so does every app it makes.</p>
      ${lib('frontend', 'Draws an approved app', 'Draws the same document as a web page, as cards for display glasses, or as floating panels for headsets, and picks the right one for the device it is on. React 19 is inside.', 'It talks to the backend over HTTP, or to a backend running in the same page.',
        SAMPLES.frontend,
        pic('media/frontend.gif', 'The same restaurant app, seen by its owner three ways: as a web page with a dashboard, as one card at a time on display glasses, and as floating panels.'))}
      ${lib('backend', 'Runs the app for many people', 'Sign-in codes for each role, permissions on every list and field, consent, rate limits, receipts for visitors, live updates, and a sealed audit trail. It answers HTTP through Express or Node, or runs inside a page.', 'It keeps its data with the data store below, in a file, in the browser or in memory.',
        SAMPLES.backend,
        pic('media/backend.svg', 'How a request goes through the backend: sign-in, role, permission, consent and checks, then the data store and the sealed audit trail, then live updates to everyone allowed to see it.'))}
      ${lib('nosql', 'Keeps the records', 'A small document store. It checks every record against its list, keeps "one per" promises, and keeps each number field as a hybrid column: runs of evenly spaced values are stored as a start and a step, so totals, ranks and counts don\'t go through every record.', 'It saves to a file with safe replace and grouped writes, to the browser, or to memory.',
        SAMPLES.nosql,
        pic('media/nosql.svg', 'Inside the data store: records by id, indexes for "one per" promises, and number columns kept as runs with a start and a step, plus the few values that break a run.'))}
      ${lib('studio', 'Makes, checks and moves apps', 'Turns words, gestures and old code into JSON, checks it against the schema and the rules, approves it, writes Omnifrax code, plain words, JavaScript, Python, Java, HTML and SQL, and packs the whole app as a zip.', 'It is the library behind the studio page and the command line.',
        SAMPLES.studio,
        pic('media/old-code.gif', 'Old code coming in: a COBOL payroll program becomes JSON, the studio lists what it converted, runs the new program and shows it writes the same lines.'))}
    </section>

    <section id="projects" aria-labelledby="projects-title">
      <p class="eyebrow">Old projects</p>
      <h2 id="projects-title">Bring a whole project, and watch it rise</h2>
      <p class="intro">Give the address of a project on GitHub, GitLab, Bitbucket or Codeberg, or open a folder or a .zip. Each file goes up as far as it can: read as words in its own language, one of 109, then converted into steps, data and screens, then put together with the rest as one app. Nothing in it is run, and nothing is approved until you have read it.</p>
      ${pic('media/omni-layers.gif', 'A project of 106 files coming in as a .zip. Each file is a tile that rises through four glass layers, files, words, meaning and app, coloured by what became of it and as tall as its code. Then the same project as a flat map, the migration played again in time, and each file moving from its old folder to the document it became, turned by hand.', { caption: 'The Omni layers: a 2D map, 3D layers, a 4D replay in time, and 5D, from the old project to the new one.' })}
      <p><a class="button" href="studio.html#project">Bring a project</a> <a href="guides/moving-old-code.html#a-whole-project">How it works</a> <a href="guides/real-projects.html">19 real projects, brought in</a></p>
    </section>

    <section id="files" aria-labelledby="files-title">
      <p class="eyebrow">File formats</p>
      <h2 id="files-title">One app, three ways to read it</h2>
      <p class="intro">The same small expenses app, as each of the three files Omnifrax reads and writes. Open any of them in the studio, or turn one into another with <code>omnifrax convert</code>.</p>
      <div class="formats">
        <figure><figcaption><strong><code>.omnifrax</code></strong>, the JSON document: for machines, AI and JSON Schema tools. It keeps the approval. <a href="omnifrax.schema.json">The schema</a></figcaption><pre class="code" tabindex="0" aria-label="The expenses app as .omnifrax JSON"><code>${esc(example.omnifrax)}</code></pre></figure>
        <figure><figcaption><strong><code>.of</code></strong>, Omnifrax code: for people who read code. Made only from an approved document.</figcaption><pre class="code" tabindex="0" aria-label="The expenses app as .of Omnifrax code"><code>${esc(example.of)}</code></pre></figure>
        <figure><figcaption><strong><code>.md</code></strong>, plain words: for anyone, such as a partner, an accountant or a lawyer.</figcaption><pre class="code" tabindex="0" aria-label="The expenses app as .md plain words"><code>${esc(example.md)}</code></pre></figure>
      </div>
      <p class="soft">Files from version 0.1, <code>.omni</code> and <code>.omnifrax.json</code>, still open. The editor support in <a href="${REPO}/tree/main/editors/vscode-omnifrax">editors/vscode-omnifrax</a> colours <code>.of</code> code and checks <code>.omnifrax</code> files against the schema as you type.</p>
    </section>

    <section id="speed" aria-labelledby="speed-title">
      <p class="eyebrow">Speed</p>
      <h2 id="speed-title">Faster where it matters</h2>
      ${rows ? `<p class="intro">Version ${esc(version)} against 0.1.0, on the same computer, the same Node and the same work. ${esc(speed.note || '')}</p>
      ${pic('media/speed.svg', `A chart with one line per task, from its time in 0.1.0 to its time in ${version}, on a scale where each step is ten times longer. The table below gives the same numbers.`, { className: 'chart' })}
      <div class="table"><table>
        <thead><tr><th scope="col">Work</th><th scope="col">0.1.0</th><th scope="col">${esc(version)}</th><th scope="col">Faster</th></tr></thead>
        <tbody>
          ${rows}
        </tbody>
      </table></div>` : '<p class="intro">See the measurements in BENCHMARKS.md.</p>'}
      <p><a href="guides/benchmarks.html">Every measurement, how it was made, and where the plain way is still faster</a></p>
    </section>

    <section id="test" class="band" aria-labelledby="test-title">
      <div><h2 id="test-title">Will it work on your device?</h2><p>The studio can check, in your own browser, that you and Omnifrax can make apps together there: from words and starters, from old code, into other forms, and drawn on every kind of screen. Nothing is sent anywhere.</p>
      <p><a class="button" href="studio.html#test">Test this device</a></p></div>
      ${pic('media/test.png', 'The device test: a table of checks, each passed, with how long it took.')}
    </section>
  </main>

  <footer>
    <p><strong>Omnifrax ${esc(version)}</strong>, a human-machine programming language. Apache-2.0. Copyright 2026 Kumaran Kanniappan.</p>
    <p><a href="${REPO}">Source code</a> <a href="guides/index.html">Guides</a> <a href="guides/how-it-is-built.html">How it is built</a> <a href="guides/changelog.html">What changed</a> <a href="guides/security.html">Security</a> <a href="studio.html">Studio</a> <a href="holo.html">Floating panels</a> <a href="glasses.html">Glasses</a> <a href="omnifrax.schema.json">JSON schema</a></p>
  </footer>
</body>
</html>
`;
}
