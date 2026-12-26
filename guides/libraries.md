# The libraries

Four files in `docs/`. Each works on its own. Load them from your own GitHub Pages address, or copy them into your project.

```js
import { mount } from 'https://YOUR-NAME.github.io/omnifrax/omnifrax_frontend.js';
```

GitHub Pages always serves the newest version. For an app that people rely on, copy the file into your project instead, so that it only changes when you decide.

They are standard JavaScript modules (`import`). In Node, name the file `.mjs` or put `"type": "module"` in `package.json`.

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
spend.total('amount'); // 12.5
```

A record that doesn't fit is refused with a `DataError`, whose `problems` name each field. `toMongoOptions(collection)` gives the rule set for MongoDB's `createCollection`, and `toJSONSchema(collection)` a plain JSON Schema.

## omnifrax_backend.js

```js
import express from 'express';
import * as fs from 'node:fs/promises';
import { createBackend, createExpressApp, fileAdapter } from './omnifrax_backend.js';

const doc = JSON.parse(await fs.readFile('app.omnifrax.json', 'utf8'));
const backend = await createBackend(doc, { adapter: fileAdapter(fs, 'data/app.json') });
console.log(backend.codes); // new sign-in codes, shown only the first time
createExpressApp(express, backend, { publicFolder: 'public' }).listen(3000);
```

`createBackend` refuses JSON that wasn't approved. You pass Express in, so the file has no dependencies. Without Express, use `createNodeHandler(backend)` with `http.createServer`.

| Address | What it does |
| --- | --- |
| `GET /api/app` | The app as this person may see it |
| `POST /api/sign-in`, `/api/sign-out` | `{ role, code }` |
| `GET`, `POST /api/data/NAME` | Lists records, or adds `{ record, consent }` |
| `PATCH`, `DELETE /api/data/NAME/ID` | Changes or removes |
| `GET`, `DELETE /api/mine/NAME/ID` | A person's own record, with the receipt they were given in the `X-Receipt` header |
| `GET /api/total/NAME/FIELD` | A total |
| `POST /api/run/FUNCTION` | Runs a function that a screen offers |
| `POST /api/ai/ID` | An AI feature |
| `GET /api/live` | Says when data changes, as server-sent events |
| `GET /api/audit` | The last 200 lines of the log, for signed-in people |

To connect an AI model, pass `askAI: async ({ task, instructions, question, data }) => 'the answer'`. Keep its key in an environment variable on the server.

## omnifrax_frontend.js

```html
<div id="app"></div>
<script type="module">
  import { mount } from './omnifrax_frontend.js';
  mount(document.getElementById('app')); // talks to /api on the same site
</script>
```

- `mount(element, { client, target, viewId })`. `target` is `web`, `glasses_meta` or `glasses_google`. Left out, a small square window counts as glasses, and `?on=glasses_meta` in the address picks one.
- `localClient(backend)` lets a backend run inside the page, so a demo needs no server. Each client is a separate person.
- `OmnifraxApp` is the React component. The file brings its own React and gives it to you as `React`, so your own parts can use the same copy. Inside a React project, import from `omnifrax/frontend` instead and let your build tool share React.
- Colours are CSS variables, such as `--of-main`. Set them on `.of-root`.

## omnifrax_studio.js

```js
import { understand, describe, approve, toOmni, toLanguage, migrate, runProgram, compareOutput, buildProject } from './omnifrax_studio.js';

const { doc, heard, notes } = understand('I want to track my expenses with item, amount and date');
console.log(describe(doc), notes);
const approved = await approve(doc, { by: 'Asha' }); // after a person has read it
console.log(await toOmni(approved));
console.log((await toLanguage(approved, 'sql')).code);

const old = migrate('print(2 + 3)', { language: 'python' });
console.log(old.gaps, runProgram(old.doc).output); // 0 "5\n"
```

`buildProject(doc, { libraries })` gives a whole app as files or as a zip. `libraries` holds the text of `omnifrax_backend.js` and `omnifrax_frontend.js`.
