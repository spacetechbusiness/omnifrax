// One approved JSON in, a whole app folder out: Express server, web page, glasses page and a README.
import { mustBeApproved } from '../core/approve.js';
import { toOmni } from '../core/omni.js';
import { explain } from '../core/explain.js';
import { androidStarter } from './android.js';
import { zip } from './zip.js';
import { ICON_SVG, ICON_PNGS, manifest, serviceWorker, CHECK_JS, REGISTER } from './pwa.js';

const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * buildProject(doc, { libraries: { 'omnifrax_backend.js': text, 'omnifrax_frontend.js': text } }) gives { folder, files, zip() }.
 * The two libraries travel with the app, so it needs nothing from Omnifrax's own site. assets can add the PNG icons
 * (docs/icons), so the app has its mark on Android and iPhone home screens; without them it uses the SVG mark.
 */
export async function buildProject(doc, { libraries, server, assets = {} } = {}) {
  await mustBeApproved(doc);
  for (const n of ['omnifrax_backend.js', 'omnifrax_frontend.js']) if (!libraries?.[n]) throw new Error(`The project needs ${n}`);
  const { title, name, language = 'en' } = doc.app, folder = `${name.replaceAll('_', '-')}-app`, roles = doc.roles || [];
  const pngs = ICON_PNGS.every((n) => assets[n]);
  const page = (on) => { const glasses = on === 'glasses_meta'; return `<!doctype html>
<html lang="${html(language)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
${glasses ? '  <meta name="mrbd-web-app-capable" content="yes">\n' : ''}  <title>${html(title)}</title>
${doc.app.about ? `  <meta name="description" content="${html(doc.app.about)}">\n` : ''}  <meta name="theme-color" content="#0b6156">
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="icon" href="icon.svg" type="image/svg+xml">
${pngs ? '  <link rel="apple-touch-icon" href="icon-180.png">\n' : ''}  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="${html(title.slice(0, 30))}">
  <link rel="stylesheet" href="page.css">
  <script src="check.js"></script>
</head>
<body>
  <div id="app"${on ? ` data-on="${on}"` : ''}><p>Loading</p></div>
  <noscript>This app needs JavaScript.</noscript>
  <script type="module" src="app.js"></script>
</body>
</html>
`; };
  const files = {
    'app.omnifrax': JSON.stringify(doc, null, 2) + '\n', // the approved document: the server runs from this file
    'app.of': toOmni(doc), // the same app as Omnifrax code, to read
    'app.md': explain(doc, { approved: true }), // and in plain words
    'package.json': JSON.stringify({ name: folder, version: '1.0.0', private: true, type: 'module', description: title, scripts: { start: 'node server.js' }, engines: { node: '>=20' }, dependencies: { express: '^5.3.0' } }, null, 2) + '\n',
    'server.js': `// The server of ${title.replace(/[\r\n]/g, ' ')}. Everything it allows is written in app.omnifrax.
import express from 'express';
import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createBackend, createExpressApp, fileAdapter } from './lib/omnifrax_backend.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const doc = JSON.parse(await fs.readFile(here('./app.omnifrax'), 'utf8'));
const roles = doc.roles || [];
// A sign-in code can come from the environment, such as CODE_STAFF. Otherwise one is made and shown once below.
const codes = Object.fromEntries(roles.filter((r) => process.env['CODE_' + r.toUpperCase()]).map((r) => [r, process.env['CODE_' + r.toUpperCase()]]));
const backend = await createBackend(doc, {
  adapter: fileAdapter(fs, process.env.DATA_FILE || here('./data/app.json')), codes,
  // To connect an AI model, add: askAI: async ({ task, instructions, question, data }) => 'the answer'
});
const app = createExpressApp(express, backend, { publicFolder: here('./public'), trustProxy: Number(process.env.TRUST_PROXY || 0) });
const port = Number(process.env.PORT ?? 3000);
const server = app.listen(port, () => {
  console.log(\`${title.replace(/[\\`$\r\n]/g, ' ')} is running at http://localhost:\${server.address().port}\`);
  for (const [role, code] of Object.entries(backend.codes)) console.log(\`Sign-in code for \${role}: \${code}  (write it down, it is shown only once)\`);
});
`,
    'lib/omnifrax_backend.js': libraries['omnifrax_backend.js'],
    'public/omnifrax_frontend.js': libraries['omnifrax_frontend.js'],
    'public/index.html': page(), 'public/glasses.html': page('glasses_meta'), ...(doc.targets.includes('holographic') && { 'public/holo.html': page('holographic') }),
    'public/app.js': `import { mount, detectTarget } from './omnifrax_frontend.js';\nconst root = document.getElementById('app');\nroot.textContent = '';\nmount(root, { target: root.dataset.on || detectTarget() });\n// Installs like an app on phones, and opens without a connection.\n${REGISTER}`,
    'public/page.css': 'html,body{margin:0;min-height:100%}\nbody{padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}\nbody:has([data-on=glasses_meta]){background:#000;height:100vh;overflow:hidden;padding:0}\n[data-on=glasses_meta]{height:100vh}\nbody:has([data-on=holographic]){background:#02070b}\n[data-on=holographic]{min-height:100vh}\n@media (prefers-color-scheme:dark){html{background:#111a21}}\n',
    'public/check.js': CHECK_JS, 'public/icon.svg': ICON_SVG,
    'public/manifest.webmanifest': manifest(doc, { pngs }),
    'public/sw.js': serviceWorker(doc, ['./', './index.html', './glasses.html', ...(doc.targets.includes('holographic') ? ['./holo.html'] : []), './app.js', './page.css', './check.js', './omnifrax_frontend.js', './icon.svg', './manifest.webmanifest', ...(pngs ? ICON_PNGS.map((n) => `./${n}`) : [])]),
    ...(pngs && Object.fromEntries(ICON_PNGS.map((n) => [`public/${n}`, assets[n]]))),
    '.gitignore': 'node_modules/\ndata/\n.env\n',
    'README.md': `# ${title}

Made with Omnifrax from \`app.omnifrax\`, approved by ${doc.approval.by} on ${doc.approval.at.slice(0, 10)}.

## Run it

You need Node 20 or newer.

\`\`\`
npm install
npm start
\`\`\`

Then open http://localhost:3000. ${roles.length ? `The first start shows a sign-in code for ${roles.join(' and ')}. Write it down: it is shown only once. To choose your own, set ${roles.map((r) => `\`CODE_${r.toUpperCase()}\``).join(', ')} to a code of 12 or more characters.` : ''}

- \`/\` is the web page.
- On a phone, open it and choose "Add to Home Screen" (iPhone: the Share button; Android: the browser menu). It then opens like an app, also without a connection; the records still come from the server.
- \`/glasses.html\` is the same app for Meta Ray-Ban Display. It moves with the arrow keys and Enter.
${doc.targets.includes('holographic') ? '- `/holo.html` shows the screens as floating 3D panels, for headset browsers and holographic displays. Left and right turn them.\n' : ''}${doc.targets.includes('glasses_google') ? '- `android/` is a starting point for Google\'s display glasses. It has never been compiled: read its README first.\n' : ''}
## Before other people use it

- Put it behind https. Hosts such as Render do this for you. Set \`TRUST_PROXY=1\` there.
- Records are kept in \`data/app.json\`. Back that file up, and use a host with a disk that stays.
- Read the rules in \`app.md\` (the same as \`app.omnifrax\`, in plain words): who can see what, how long details are kept, and why they are collected. The law where you are may ask for more.

## Change it

Open \`app.omnifrax\` in the Omnifrax studio, change it and approve it again. The server refuses a file that was changed after its approval.
`,
    ...(doc.targets.includes('glasses_google') && await androidStarter(doc, { server })),
  };
  return { folder, files, zip: () => zip(Object.fromEntries(Object.entries(files).map(([p, c]) => [`${folder}/${p}`, c]))) };
}
