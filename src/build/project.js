// One approved JSON in, a whole app folder out: Express server, web page, glasses page and a README.
import { mustBeApproved } from '../core/approve.js';
import { toOmni } from '../core/omni.js';
import { androidStarter } from './android.js';
import { zip } from './zip.js';

const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * buildProject(doc, { libraries: { 'omnifrax_backend.js': text, 'omnifrax_frontend.js': text } }) gives { folder, files, zip() }.
 * The two libraries travel with the app, so it needs nothing from Omnifrax's own site.
 */
export async function buildProject(doc, { libraries, server } = {}) {
  await mustBeApproved(doc);
  for (const n of ['omnifrax_backend.js', 'omnifrax_frontend.js']) if (!libraries?.[n]) throw new Error(`The project needs ${n}`);
  const { title, name, language = 'en' } = doc.app, folder = `${name.replaceAll('_', '-')}-app`, roles = doc.roles || [];
  const page = (glasses) => `<!doctype html>
<html lang="${html(language)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
${glasses ? '  <meta name="mrbd-web-app-capable" content="yes">\n' : ''}  <title>${html(title)}</title>
  <link rel="stylesheet" href="page.css">
</head>
<body>
  <div id="app"${glasses ? ' data-on="glasses_meta"' : ''}><p>Loading</p></div>
  <noscript>This app needs JavaScript.</noscript>
  <script type="module" src="app.js"></script>
</body>
</html>
`;
  const files = {
    'app.omnifrax.json': JSON.stringify(doc, null, 2) + '\n',
    'app.omni': toOmni(doc),
    'package.json': JSON.stringify({ name: folder, version: '1.0.0', private: true, type: 'module', description: title, scripts: { start: 'node server.js' }, engines: { node: '>=20' }, dependencies: { express: '^5.3.0' } }, null, 2) + '\n',
    'server.js': `// The server of ${title.replace(/[\r\n]/g, ' ')}. Everything it allows is written in app.omnifrax.json.
import express from 'express';
import * as fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createBackend, createExpressApp, fileAdapter } from './lib/omnifrax_backend.js';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const doc = JSON.parse(await fs.readFile(here('./app.omnifrax.json'), 'utf8'));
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
    'public/index.html': page(false), 'public/glasses.html': page(true),
    'public/app.js': `import { mount, detectTarget } from './omnifrax_frontend.js';\nconst root = document.getElementById('app');\nroot.textContent = '';\nmount(root, { target: root.dataset.on || detectTarget() });\n`,
    'public/page.css': 'html,body{margin:0;min-height:100%}\nbody:has([data-on]){background:#000;height:100vh;overflow:hidden}\n[data-on]{height:100vh}\n@media (prefers-color-scheme:dark){html{background:#111a21}}\n',
    '.gitignore': 'node_modules/\ndata/\n.env\n',
    'README.md': `# ${title}

Made with Omnifrax from \`app.omnifrax.json\`, approved by ${doc.approval.by} on ${doc.approval.at.slice(0, 10)}.

## Run it

You need Node 20 or newer.

\`\`\`
npm install
npm start
\`\`\`

Then open http://localhost:3000. ${roles.length ? `The first start shows a sign-in code for ${roles.join(' and ')}. Write it down: it is shown only once. To choose your own, set ${roles.map((r) => `\`CODE_${r.toUpperCase()}\``).join(', ')} to a code of 12 or more characters.` : ''}

- \`/\` is the web page.
- \`/glasses.html\` is the same app for Meta Ray-Ban Display. It moves with the arrow keys and Enter.
${doc.targets.includes('glasses_google') ? '- `android/` is a starting point for Google\'s display glasses. It has never been compiled: read its README first.\n' : ''}
## Before other people use it

- Put it behind https. Hosts such as Render do this for you. Set \`TRUST_PROXY=1\` there.
- Records are kept in \`data/app.json\`. Back that file up, and use a host with a disk that stays.
- Read the rules in \`app.omnifrax.json\`: who can see what, how long details are kept, and why they are collected. The law where you are may ask for more.

## Change it

Change \`app.omnifrax.json\` in the Omnifrax studio and approve it again. The server refuses a file that was changed after its approval.
`,
    ...(doc.targets.includes('glasses_google') && await androidStarter(doc, { server })),
  };
  return { folder, files, zip: () => zip(Object.fromEntries(Object.entries(files).map(([p, c]) => [`${folder}/${p}`, c]))) };
}
