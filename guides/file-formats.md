# File formats

One Omnifrax app can be kept in three files. They say the same thing to three kinds of readers.

| Ending | What it is | Who it is for | Media type |
| --- | --- | --- | --- |
| `.omnifrax` | The JSON document | Machines, AI models, JSON Schema tools and the server. It keeps the approval | `application/vnd.omnifrax+json` |
| `.of` | Omnifrax code | People who read code | `text/vnd.omnifrax` |
| `.md` | Plain words, in Markdown | Anyone: a partner, an accountant, a lawyer | `text/markdown` |

Files from version 0.1 still open: `.omnifrax.json` and `.json` are documents, and `.omni` is Omnifrax code.

The two media types are names Omnifrax uses for itself. They aren't registered with IANA. The studio server sends them. An app that Omnifrax builds never serves its own `app.omnifrax`, `app.of` or `app.md` to visitors.

## The JSON document: `.omnifrax`

This is the app. Everything else is made from it.

```json
{
  "omnifrax": "0.1",
  "app": { "name": "expenses", "title": "Expenses", "language": "en" },
  "targets": ["web"],
  "roles": ["owner"],
  "data": { "expenses": { "title": "Expenses", "fields": { "item": { "type": "text", "maxLength": 200 }, "amount": { "type": "money", "min": 0 } } } },
  "screens": [{ "id": "home", "title": "Add", "for": ["owner"], "show": [{ "kind": "form", "data": "expenses", "ask": ["item", "amount"] }] }],
  "approval": { "by": "Asha", "at": "2026-12-26T12:00:00.000Z", "fingerprint": "…" }
}
```

- `"omnifrax": "0.1"` is the version of the format. Omnifrax 0.2.0 reads and writes the same format.
- The layout is a JSON Schema (2020-12): [`schema/omnifrax.schema.json`](../schema/omnifrax.schema.json), also at https://spacetechbusiness.github.io/omnifrax/omnifrax.schema.json. Any JSON Schema tool can check a file against it. See [The JSON layout](json-schema.md).
- `approval` holds who approved it, when, and a SHA-256 fingerprint of the rest of the document, with its keys sorted. Change anything and the fingerprint no longer matches, so the server refuses to start until a person approves it again.

### Made by an AI model

An AI model can write a `.omnifrax` file: give it the schema, and check what it writes against the schema. Then a person reads it, with `omnifrax check app.omnifrax` or in the studio, and approves it. A model can't approve: approval needs a person's name, and the studio and command line ask for it.

## Omnifrax code: `.of`

The same app as the JSON above, as text that a person can read top to bottom. This is exactly what Omnifrax writes for it.

```
app "Expenses"
  name expenses
  for web
  language en
end

roles owner

data expenses "Expenses"
  field item: text; at most 200 letters
  field amount: money; from 0
end

screen home "Add"
  for owner
  form expenses asks item, amount
end
```

- It is written only from an approved document, so code that people pass around was read by someone first.
- It turns back into JSON with nothing lost, except the order of the keys.
- It doesn't hold the approval. A document read back from `.of` code has to be approved again.
- [The language](language.md) describes every line.

## Plain words: `.md`

A page that says what the app does, who can see what, and what each list keeps, with a table per list. It is for reading only: Omnifrax doesn't read `.md` back.

## Turning one into another

```
omnifrax convert clinic.omnifrax clinic.of       # Omnifrax code; needs an approval
omnifrax convert clinic.of clinic.omnifrax       # back to JSON, to approve again
omnifrax convert clinic.omnifrax clinic.md       # plain words
omnifrax convert payroll.cob payroll.omnifrax    # old code in
omnifrax convert clinic.omnifrax clinic.sql      # out to .mjs, .py, .java, .html or .sql
```

In the studio, **Take it with you** downloads all three, and **Open a saved app** opens `.omnifrax` and `.of` files. When the studio is installed as an app on a computer with Chrome or Edge, it offers to open those files from the file manager too.

In JavaScript:

```js
import { readDocument, writeDocument, formatOf, fileName } from './omnifrax_studio.js';

const doc = readDocument(text, 'clinic.of');   // .omnifrax, .of, or a file from 0.1
formatOf('clinic.of');                          // 'of'
await writeDocument(approvedDoc, 'md');         // 'omnifrax', 'of' or 'md'
fileName(approvedDoc, 'of');                    // 'clinic.of'
```

## In your editor

[`editors/vscode-omnifrax`](../editors/vscode-omnifrax) is a Visual Studio Code extension. It colours `.of` code, and checks `.omnifrax` files against the schema as you type, without going online.

## In git

The repository's `.gitattributes` keeps both kinds with LF line endings, shows `.omnifrax` as JSON on GitHub, and keeps `.of` out of GitHub's language count.
