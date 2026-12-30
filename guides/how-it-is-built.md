# How it is built

Omnifrax is plain JavaScript that runs in Node and in the browser. There is one path from what a person says to a running app, and each step on it is a small part you can read on its own. This page follows that path through the code, then shows how the website, the tests and the speed figures are made.

## From words to a running app

```
 words, hand gestures, a starter, old code
                 │      src/understand/  and  src/migrate/
                 ▼
        one JSON document (.omnifrax)
                 │      checked against the JSON Schema     src/core/validate.js
                 │      and against the rules               src/core/rules.js
                 ▼
     read in plain words, approved by a person
                 │      a SHA-256 fingerprint of that JSON  src/core/approve.js
                 ▼
   built: an app, Omnifrax code (.of), plain words (.md),
   JavaScript, Python, Java, HTML or SQL                    src/build/
                 │
                 ▼
   running: the server, the pages, the records              the four libraries
```

1. **Understand.** A small search engine (`src/understand/search.js`) ranks the kinds of apps, fields and roles it knows against your words, with BM25. Then about thirty patterns in `text.js` read the rules in your sentences. `gesture.js` turns hand shapes into the same changes, and `starters.js` holds the 13 business starters. No AI model is needed. If you want one, `ai.js` passes your words to any model you choose, and its answer is checked like everything else.
2. **Move old code.** `src/migrate/` reads JavaScript (with acorn), Python, Java, C and PHP (one reader for the three languages with braces), BASIC, COBOL, HTML and SQL. Old code is read, never run. What doesn't fit becomes a note that a person has to accept.
   A whole project goes through `src/migrate/project.js`. It sorts every file by its path (`sortPath`), reads the ones it needs, and takes each one up through four layers: files, words, meaning and app. The words layer is `lexical.js`: it reads a file in any of 109 languages with the lexicon, which is data. Each language's words and symbols, with the specification or manual they came from, are in `scripts/lexicon-words.json`, and `scripts/make-lexicon.js` checks them and makes `schema/omnifrax-lexicon.json` from them. See [Making every part known](known-parts.md#words-first-the-lexicon). Then the converters above turn what they can into documents, and the pages and tables are put together as one app. The files come from a git host (`hosts.js`: GitHub, GitLab, Bitbucket, Codeberg, Gitea and Forgejo), a .zip, a folder chosen in the browser or files in memory (`sources.js`), or a folder on the computer (`folder.js`). `src/build/zip.js` reads a .zip as well as writing one.
3. **Check.** `src/core/validate.js` checks the document against the JSON Schema. `rules.js` checks it against rules about privacy, children and AI. `describe.js` and `explain.js` say the whole app in plain words, so someone who has never coded can check it.
4. **Approve.** `approve.js` takes a SHA-256 fingerprint of the document, with its keys in order and without the approval itself. The approval keeps that fingerprint. Change one letter and it no longer fits, so nothing can be built until a person approves again. `sha256.js` is a SHA-256 in plain JavaScript, for `http://` pages where the browser turns its own off.
5. **Build.** `src/build/project.js` makes a whole app as files or as a zip: a server, the pages for the web, glasses and floating panels, and what a phone needs to install it (`pwa.js`). `languages.js` writes the logic as JavaScript, Python or Java, the screens as HTML and the data as SQL. `src/core/omni.js` writes and reads Omnifrax code, and `formats.js` reads and writes all three file types.
6. **Run.** Logic runs in `src/core/logic.js`, a small engine that walks the JSON. It never hands text to `eval`, and it limits steps, depth and size. Number columns keep their values as rules where they can, with the hybrid data structures in `dsa.js`. See [Hybrid DSA](hybrid-dsa.md).

## The four libraries

Each library starts from one file in `src/`. esbuild bundles it, with everything it uses, into one file in `docs/`, which a browser or Node loads with nothing else to install.

| Library | What it does | Made from |
| --- | --- | --- |
| `omnifrax_frontend.js` | Draws an app with React on the web and phones, on glasses, and as floating panels | `src/omnifrax_frontend.js`, its look in `src/omnifrax_style.js`, the hand gestures, and React |
| `omnifrax_backend.js` | The server side: roles, private fields, consent, receipts, limits, the audit log and live updates. The same code runs in Node or inside a page | `src/omnifrax_backend.js`, with the data store, the logic engine, the rules and the approval check |
| `omnifrax_nosql.js` | Checks and keeps records, with the `data` part of the JSON as the layout | `src/omnifrax_nosql.js` and `src/core/dsa.js`, with multiomniandrometocs |
| `omnifrax_studio.js` | Makes, checks, approves and moves apps | `src/omnifrax_studio.js`: all of `src/understand/`, `src/migrate/`, `src/core/` and `src/build/`, with acorn |

The pages have their own small scripts: `src/site/page.js` is the studio, `glasses.js` the glasses page and `holo.js` the floating panels. They are bundled into `docs/studio.js`, `docs/glasses.js` and `docs/holo.js`, and load the libraries beside them. The command line, `bin/omnifrax.js`, uses the source in `src/` directly.

The Omni layers, the drawing of a project as it comes in, are `src/site/layers.js` (the views, the replay and the controls) and `src/site/omni-scene.js` (where each tile goes, and the camera). They draw on a plain canvas with no 3D library: each file is a box seen from above at an angle, and the views differ only in where the boxes stand and when.

## The website

GitHub Pages serves the `docs/` folder just as it is in the repository. Nothing is built on GitHub: `npm run build` makes the files, and they are committed with the code. `scripts/build.js` does it in this order:

1. It writes the JSON Schema (`scripts/make-schema.js`), the lexicon with its layout (`scripts/make-lexicon.js`), and draws the icons (`scripts/make-icons.js`).
2. It bundles the four libraries and the three page scripts with esbuild, and copies the schemas and the lexicon beside them.
3. It writes each example and each business starter as `.omnifrax` and `.md`, and the approved examples as `.of` too. It writes the web app manifest, and the service worker that lets the studio open without a connection.
4. It turns every `.md` file into a page (`scripts/pages.js`): the guides you are reading, the project's own documents, and each starter and example in plain words.
5. It writes the front page (`scripts/landing.js`) with the starters, the size of each library, one example in all three formats, and the speed table from `bench/summary.json`.

`npm run media` makes the animations. It opens the studio in the Edge or Chrome already on the computer, through `playwright-core`, does each step like a person would, and writes GIFs and still pictures to `docs/media/`. Then it builds again. `npm run media -- omni-layers say` makes only the ones named: `starter`, `say`, `old-code`, `omni-layers`, `glasses`, `holo`, `phone`, `frontend`, `test` and `og`. The Omni layers film brings in `scripts/sample-project.js`, a made-up project of 106 files, so it is the same each time.

The front page and these guides run no scripts at all. Every page has a strict content security policy. See [SECURITY.md](../SECURITY.md).

## How it is tested

- `npm test` runs the checks that need only Node, with Node's own test runner: words, gestures and starters to JSON, the store, the server over HTTP, the file formats, the editor support, and the code samples in the guides. Each old program in `examples/old-code` runs in its own language, when that language is installed, and again as Omnifrax, and the two outputs are compared line by line.
- For whole projects, `tests/project.test.js` sorts paths, reads .zip files, follows the scripts that pages load, and asks GitHub, GitLab and Codeberg through a pretend `fetch`, rate limits included. It also runs every pattern of the lexicon and of the converters on text made to slow them down.
- `npm run test:e2e` drives a real Edge or Chrome as a computer, an iPhone, an Android phone, a 600 by 600 glasses display and a headset.
- `node scripts/real-projects.js` brings in 19 public projects from GitHub, GitLab and Codeberg, checks every document it makes against the JSON Schema, and prints the table in [Real projects](real-projects.md). It needs the internet, so it isn't part of `npm test`.
- On GitHub, [the tests workflow](../.github/workflows/tests.yml) runs `npm test` for every change, on Linux, macOS and Windows.

## How the speed is measured

`bench/run.js` loads two versions into one Node process and lets them take turns, so a laptop that slows down as it warms up slows both alike. Every list of numbers comes from a seeded generator, so both versions see the same values. `bench/report.js` writes [BENCHMARKS.md](../BENCHMARKS.md), the chart and the speed tables from the results. [Performance](performance.md) says what the numbers mean.

## Where to start reading

| To change | Start with |
| --- | --- |
| What sentences mean | `src/understand/text.js` and `src/understand/pieces.js` |
| How apps look | `src/omnifrax_style.js` |
| What the JSON may hold | `scripts/make-schema.js`, then `npm run build` |
| What an app's server does | `src/omnifrax_backend.js` |
| An old language | `src/migrate/`, and [add a language](moving-old-code.md#add-a-language) |
| How a whole project is sorted and put together | `src/migrate/project.js` |
| How a language is read as words | `scripts/lexicon-words.json` and `scripts/make-lexicon.js`, then `npm run build` |
| The Omni layers | `src/site/layers.js` and `src/site/omni-scene.js` |
| Code in another language | `src/build/languages.js` |

[CONTRIBUTING.md](../CONTRIBUTING.md) lists every command.
