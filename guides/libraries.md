# The libraries

Four files in `docs/`. Each works on its own, in a browser or in Node, with nothing else to install. Load them from your own GitHub Pages address, or copy them into your project.

```js
import { mount } from 'https://YOUR-NAME.github.io/omnifrax/omnifrax_frontend.js';
```

GitHub Pages always serves the newest version. For an app that people rely on, copy the file into your project instead, so that it only changes when you decide.

They are standard JavaScript modules (`import`). In Node, name your file `.mjs` or put `"type": "module"` in `package.json`. Inside a project that installs Omnifrax, the same parts are `omnifrax/frontend`, `omnifrax/backend`, `omnifrax/nosql` and `omnifrax/studio`, with `omnifrax/formats`, `omnifrax/starters`, `omnifrax/sha256`, `omnifrax/schema`, `omnifrax/lexicon`, `omnifrax/project-schema` and `omnifrax/folder` beside them.

| File | Size (gzip) | Runs in | What it does |
| --- | --- | --- | --- |
| `omnifrax_frontend.js` | 82 KB, React included | Browsers | Draws the app on the web, on glasses and as floating panels |
| `omnifrax_backend.js` | 40 KB | Node, browsers | Roles, private fields, consent, receipts, limits, the audit log, live updates |
| `omnifrax_nosql.js` | 17 KB | Node, browsers | Checks and keeps records, with JSON as the layout |
| `omnifrax_studio.js` | 274 KB | Node, browsers | Words, gestures, old code and whole projects to JSON, approval, starters, files and code in other languages |

## omnifrax_nosql.js

```js
import * as fs from 'node:fs/promises';
import { createStore, fileAdapter } from './omnifrax_nosql.js';

const store = await createStore({
  data: { spend: { fields: { item: { type: 'text', required: true }, amount: { type: 'money', min: 0 } } } },
  adapter: fileAdapter(fs, 'data/spend.json'), // or memoryAdapter(), or browserAdapter('my-app')
});
const spend = store.collection('spend');
await spend.insert({ item: 'Tea', amount: 12.5 });
spend.find({ amount: { $gte: 10 } }, { sort: 'amount', down: true });
spend.total('amount');  // 12.5
spend.values('item');   // ['Tea'], one field of every record
```

A record that doesn't fit is refused with a `DataError`, whose `problems` name each field. `toMongoOptions(collection)` gives the rule set for MongoDB's `createCollection`, and `toJSONSchema(collection)` a plain JSON Schema.

- A change is saved before `insert`, `update` or `remove` returns. If the save fails, the change is taken back and the error is thrown.
- Saves to a file that come while one is being written are written together, once, with the newest data. A crash while saving leaves the old file whole.
- Lookups by `id` and by a field that must be unique don't go through the records. Totals and counts are kept up to date as records change. See [Performance](performance.md).
- `collection.column(field)` is the field's numbers as an `OmniColumn` ([Hybrid DSA](hybrid-dsa.md)).

## omnifrax_backend.js

```js
import express from 'express';
import * as fs from 'node:fs/promises';
import { createBackend, createExpressApp, fileAdapter } from './omnifrax_backend.js';

const doc = JSON.parse(await fs.readFile('app.omnifrax', 'utf8'));
const backend = await createBackend(doc, { adapter: fileAdapter(fs, 'data/app.json') });
console.log(backend.codes); // new sign-in codes, shown only the first time
createExpressApp(express, backend, { publicFolder: 'public' }).listen(3000);
```

`createBackend` refuses JSON that wasn't approved. You pass Express in, so the file has no dependencies. Without Express, use `createNodeHandler(backend)` with `http.createServer`.

To try an app without a server, ask the backend directly:

```js
import { createBackend, checkAudit } from './omnifrax_backend.js';
import { starter, approve } from './omnifrax_studio.js';

const doc = await approve(starter('salon'), { by: 'Asha' }); // after the owner has read it
const backend = await createBackend(doc);
const answer = await backend.handle({ method: 'GET', path: '/api/data/services', address: 'me' });
answer.json.records.length; // 6 prices to start with
checkAudit(backend.audit);  // -1: no line of the log was changed, taken out or put in
```

| Address | What it does |
| --- | --- |
| `GET /api/app` | The app as this person may see it |
| `POST /api/sign-in`, `/api/sign-out` | `{ role, code }` |
| `GET`, `POST /api/data/NAME` | Lists the newest 500 records this person may see, or adds `{ record, consent }` |
| `PATCH`, `DELETE /api/data/NAME/ID` | Changes or removes |
| `GET /api/data/NAME/taken` | Which choices are gone where each may be taken once, such as booked times. It doesn't say who took them |
| `GET`, `DELETE /api/mine/NAME/ID` | A person's own record, with the receipt they were given in the `X-Receipt` header |
| `GET /api/total/NAME/FIELD` | A total |
| `POST /api/run/FUNCTION` | Runs a function that a screen offers |
| `POST /api/ai/ID` | An AI feature. Without a model, the app counts a summary itself and says so |
| `GET /api/live` | Says when data changes, as server-sent events |
| `GET /api/audit` | The last 200 lines of the log, for signed-in people |

To connect an AI model, pass `askAI: async ({ task, instructions, question, data }) => 'the answer'`. Keep its key in an environment variable on the server. Personal and sensitive fields are left out of `data` before it is called.

## omnifrax_frontend.js

```html
<div id="app"></div>
<script type="module">
  import { mount } from './omnifrax_frontend.js';
  mount(document.getElementById('app')); // talks to /api on the same site
</script>
```

- `mount(element, { client, target, viewId })`. `target` is `web`, `glasses_meta`, `glasses_google` or `holographic`. Left out, `detectTarget()` picks one: a small square window counts as glasses, a headset browser as holographic, and `?on=holographic` in the address picks one by hand.
- `holographic` draws each screen as a panel floating in 3D. The arrow keys, a swipe or the dots move between panels. Where the browser offers WebXR with the page laid over the room, a button opens the panels in the room.
- `localClient(backend)` lets a backend run inside the page, so a demo needs no server. Each client is a separate person.
- `OmnifraxApp` is the React component. The file brings its own React and gives it to you as `React`, so your own parts can use the same copy. Inside a React project, import from `omnifrax/frontend` instead and let your build tool share React.
- Colours are CSS variables, such as `--of-main`. Set them on `.of-root`. Light and dark follow the device, and so do larger text and reduced motion.

## omnifrax_studio.js

```js
import { understand, describe, approve, toOmni, toLanguage, migrate, runProgram } from './omnifrax_studio.js';

const { doc, notes } = understand('I want to track my expenses with item, amount and date');
console.log(describe(doc), notes);
const approved = await approve(doc, { by: 'Asha' }); // after a person has read it
console.log(await toOmni(approved));
console.log((await toLanguage(approved, 'sql')).code);

const old = migrate('print(2 + 3)', { language: 'python' });
console.log(old.gaps, runProgram(old.doc).output); // 0 "5\n"
```

Starters and files:

```js
import { STARTERS, starter, approve, writeDocument, readDocument, explain } from './omnifrax_studio.js';

Object.keys(STARTERS);                     // clinic, salon, restaurant, shop, school, gym and 7 more
const doc = await approve(starter('gym'), { by: 'Sam' });
const json = await writeDocument(doc, 'omnifrax'); // the document, with its approval
const code = await writeDocument(doc, 'of');       // Omnifrax code, made only from an approved document
const words = await writeDocument(doc, 'md');      // plain words, for everyone
readDocument(code, 'gym.of');                      // the same app again, without the approval
explain(readDocument(json, 'gym.omnifrax'));       // what the app does, in plain words
```

`buildProject(doc, { libraries })` gives a whole app as files or as a zip: `app.omnifrax`, `app.of` and `app.md`, a server, the pages for the web, glasses and holographic displays, and what a phone needs to install it. `libraries` holds the text of `omnifrax_backend.js` and `omnifrax_frontend.js`.

A whole old project, brought in at once:

```js
import { fromMemory, bringProject, projectTree, treeText, projectFiles, languageOf, lexicalLayer } from './omnifrax_studio.js';

const project = fromMemory([
  { path: 'README.md', text: '# Corner tasks\nA task list for the shop.' },
  { path: 'index.html', text: '<h1>Tasks</h1><button onclick="add()">Add</button><script src="app.js"></script>' },
  { path: 'app.js', text: 'let count = 0;\nfunction add() { count = count + 1; console.log("Tasks: " + count); }' },
  { path: 'server/main.go', text: 'package main\n\nfunc main() {\n\tfor i := 0; i < 3; i++ {}\n}\n' },
  { path: 'node_modules/left-pad/index.js', text: 'module.exports = 1;' },
  { path: '.env', text: 'NOT_A_REAL_KEY=1' },
], { name: 'corner-tasks' });

const r = await bringProject(project, { onProgress: ({ step, done, total }) => {} });
console.log(r.main.file, r.counts);   // corner_tasks.omnifrax: the page and the script it loads, as one app
console.log(treeText(projectTree(r))); // every file, and what became of it: main.go is read as words, .env is never read
const files = await projectFiles(r);   // MIGRATION.md, project.json, corner_tasks.omnifrax and corner_tasks.md

languageOf('server/main.go', 'package main');                              // 'Go'
lexicalLayer('func main() {\n\tfor i := 0; i < 3; i++ {}\n}', 'Go').logic; // { branches: 0, loops: 1, errors: 0 }
lexicalLayer('let n: number = 1;', 'TypeScript').tokens;                   // { keywords: 1, types: 1, literals: 0, names: 1, numbers: 1, texts: 0, symbols: 3 }
```

`lexicalLayer` reads a file in any of the 109 languages of the lexicon. Each word it finds is a literal such as `true`, a built-in type, a keyword or a name, tried in that order, and each number, text and symbol is counted once. `omnifrax/lexicon` is the whole lexicon as JSON: for each language its words and symbols, its sources, how it writes texts, numbers and names, and notes. The studio carries the same without the sources, the notes and the ways of writing, so it loads faster.

The same from a git host, a .zip or a folder chosen in the browser. Nothing from them is run:

```js
import { fromGitHost, fromZip, fromFileList, bringProject } from './omnifrax_studio.js';

const fromGitHub = await bringProject(await fromGitHost('https://github.com/owner/project'));
const fromGitLab = await bringProject(await fromGitHost('https://gitlab.com/owner/project', { token: process.env.GITLAB_TOKEN }));
const fromAZip = await bringProject(fromZip(new Uint8Array(await zipFile.arrayBuffer())));
const fromAFolder = await bringProject(fromFileList(input.files)); // <input type="file" webkitdirectory>
```

`bringProject` gives the app, its parts, every file with what became of it, and the counts. `projectTree` gives `project.json`, the tree of every folder and file with its words layer, as [`omnifrax-project.schema.json`](../schema/omnifrax-project.schema.json) describes it. In Node, `fromFolder(dir)` from `omnifrax/folder` reads a folder on this computer. It follows no links out of it.
