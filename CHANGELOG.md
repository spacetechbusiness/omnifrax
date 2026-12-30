# Changes

## 0.2.0

The document format is still `"omnifrax": "0.1"`. Every file made with 0.1.0 opens and runs in 0.2.0.

### Added

- **A whole project at once.** From its address on GitHub, GitLab, Bitbucket, Codeberg, Gitea or Forgejo, from a folder, or from a .zip: in the studio (*Bring old code*, then *A whole project*), and with `omnifrax migrate <project>` and `omnifrax tree <project>`. Its pages and tables become one app, each program a document of its own, and `project.json` and `MIGRATION.md` say what became of every file. Pages written as templates count: EJS, ERB, EEx, Jinja and Django, Twig, Liquid, Handlebars, Blade, Razor, JSP, ASP.NET, Vue, Svelte and Astro, and PHP pages. Nothing in a project is run, and keys and password files in it are never read. In code, `bringProject` with `fromGitHost`, `fromZip`, `fromFileList` or `fromMemory` from `omnifrax/studio`, and `fromFolder` from `omnifrax/folder`. See [Moving old code](guides/moving-old-code.md#a-whole-project) and [the libraries](guides/libraries.md#omnifrax_studiojs).
- **The lexicon**: how 109 languages write comments, texts, words, decisions, loops, errors, definitions and uses, as data, in `schema/omnifrax-lexicon.json` (`omnifrax/lexicon`). Its 13,044 words and 4,573 symbols come from each language's own specification, standard or reference manual, on the web or as a PDF, and each language lists its 1 to 10 sources and the date they were checked. Each word has a kind: reserved, contextual, a built-in type, a word operator or a literal. Each code file of a project is read as words in its own language, with `types` and `literals` counted apart from `keywords`, and `project.json` has a layout of its own (`omnifrax/project-schema`). The words are kept in `scripts/lexicon-words.json`, and `scripts/make-lexicon.js` checks them.
- **Known parts.** Tests, tools, settings written as code, code a tool wrote, offline workers and the reports of test runs are known for what they are: read as words, or left out with their reason, and never gaps. A page says what each script it loads is: code read as words (such as the TypeScript a Vite page starts), a file left out, another site's code, or a script its framework serves. It finds the script in another part of the project, and Flask's `url_for('static', …)` and Django's `{% static %}` load the page's own. On 19 real projects, 871 gaps became 668. See [Making every part known](guides/known-parts.md), which also has the plan for the gaps that are left.
- **The Omni layers.** The studio draws a project as it comes in: a 2D map of its files, 3D layers that each file climbs (files, words, meaning, app), a 4D replay of the migration in time, and 5D, from the old project's folders to the new documents. Point at a file to see what became of it. Under the drawing, a table of the languages and the tree in text say the same.
- **Real projects.** 19 public projects from GitHub, GitLab and Codeberg, brought in, with what came over of each: [Real projects](guides/real-projects.md). `node scripts/real-projects.js` brings them again.
- **Starters for businesses.** 13 ready apps for clinics, salons, restaurants, shops, schools, gyms, real estate, repairs, events, hotels, agencies, charities and delivery. Each one has a customer page, a staff desk, an owner dashboard and views for phones, glasses and holographic displays. Open one with `studio.html?starter=salon`. See [Business owners](guides/business-owners.md).
- **File types.** `.omnifrax` is the JSON document. `.of` is the same app as Omnifrax code. `.md` is the app in plain words. `readDocument` and `writeDocument` in `omnifrax/formats` read and write all three. `.omni`, `.omnifrax.json` and `.json` still open. See [File formats](guides/file-formats.md).
- **An editor extension** in `editors/vscode-omnifrax`: colours for `.of`, and checks of `.omnifrax` files against the JSON layout as you type.
- **Holographic displays.** The `holographic` target now draws the screens as floating 3D panels in any browser, headset browsers included. Arrow keys, swipes and the dots move between panels. Where the browser offers WebXR with the page over the room, the panels can open in the room. Every app with this target has `holo.html`. In words, *headset*, *HoloLens*, *Vision Pro*, *Meta Quest*, *VR*, *mixed reality* and *holographic display* all choose it, as in *the owner sees it on a headset*.
- **Install on phones and computers.** The studio and every app you build are web apps that the browser can install: *Add to Home Screen* on iPhone and iPad, *Install app* in Chrome, Edge and Samsung Internet. The studio then works offline. In Chrome and Edge on a computer, an installed studio opens `.omnifrax` and `.of` files. This was tested in Edge with phone and headset settings, not on physical phones yet. See [Devices](guides/devices.md).
- **The studio**: starters, *Open a file*, a *Test this device* tab that checks the browser you are using, and links to a starter.
- **A front page** for GitHub Pages, with short animations of each step. The studio moved to `studio.html`.
- **A website page for every `.md` file**: the guides, the project's documents, and each starter and example in plain words, with a list of them all at `guides/`. `npm run build` makes them, and a test follows every link.
- **Guides**: [Business owners](guides/business-owners.md), [How it is built](guides/how-it-is-built.md), [File formats](guides/file-formats.md), [Devices](guides/devices.md), [Performance](guides/performance.md) and [BENCHMARKS.md](BENCHMARKS.md).
- **Tests on GitHub** for every push and pull request: Linux, macOS and Windows, and Node 20, 22, 24 and 26.
- `checkAudit(lines)` in the backend tells whether a line of the audit log was changed, taken out or put in.
- `collection.values(field)` gives one field of every record, without copying the records.
- `OmniColumn.append(value)` adds a value in place, and `footprint()` says how the column is kept.
- A SHA-256 written in plain JavaScript (`omnifrax/sha256`), so approval also works on `http://` pages, where browsers turn their own off.
- `omnifrax --version`.
- Browser tests in a real browser (Edge or Chrome) on five devices: a computer, an iPhone, an Android phone, a 600 by 600 glasses window and a headset. `npm run test:e2e`.
- `npm run media` makes the animations on the front page, and `npm run media -- omni-layers` only one of them. `npm run bench -- --before <older copy>` compares two versions fairly.

### Fixed

- Reading HTML could take minutes on one tag that doesn't close as it should, such as `<x a="" ="">`: the pattern for tags tried every way to split the names before it. Each name is now taken whole, and a test gives every language and converter text made to slow such patterns down.
- Python: a name from a module used as a value, such as Flask's `request.form`, made the whole file fail the layout check. It is a gap on its own line now, and the rest of the file converts.
- Reading words: a decision or loop that a language closes in words, as in `END IF`, `END DO`, `END LOOP`, SQL's `IF NOT EXISTS` and Visual Basic's `Exit For`, counted as another one. Fortran's `DO` loops weren't counted at all, and Ada had no keywords. COBOL's `END-IF` and `100-MAIN`, Lisp's `let*` and R's `data.frame` were split into parts, `1e-5` was more than one number, and `===`, `:=` and `**=` more than one symbol. A `#!` first line counted as code. In Python, `def match(x):` wasn't found as a definition, because `match` can also be a keyword.
- GitLab refused its .zip of a project (406) to the command line: it refuses it to any request that says a script on another site made it, and Node's `fetch` says that of every request. The command line now says it isn't one, so a project on GitLab takes two questions. A web page can't say so, and the studio reads a project on GitLab one file at a time.
- A list in the backend gave the first 500 records ever added, so new records never showed in a long list. It gives the newest 500.
- Times already booked were read from the first 1000 records only. Now from every record.
- The plain summary counted choices, smallest and largest over the newest 200 records only. Now over every record.
- `kthSmallest(k)` counted k from 0, so it gave the next value up, and failed for the largest. It counts from 1, as the guide says.
- After a failed save to a file, the next save could be written before the failed change was taken back.
- Holographic panels: the arrow keys work before anything is clicked, and the side panels can be clicked.
- The page self-test compared Omnifrax code round trips with the keys in a different order.
- The tests run on Windows: `node_modules` is linked with a junction, which needs no special rights, and Python is found as `python` or `py -3` when `python3` is only a Microsoft Store link.

### Faster

<!-- speed -->
- Find a ticket number by its rank, among a million: 143 µs before, 27.5 ns now, 5,185× faster.
- A new list of a million meter readings: its first 3 rank questions: 368 ms before, 5.58 ms now, 66× faster.
- Add a price, then show the new total: 200 times, among 10,000: 1.83 s before, 107 µs now, 17,055× faster.
- Save 3,000 records: 14.2 s before, 62.1 ms now, 230× faster.
- 1,000 people send a form to the server: 2.79 s before, 15.3 ms now, 183× faster.
- A live dashboard: 500 new records, each shown at once: 1.44 s before, 9.27 ms now, 155× faster.
- The server adds up 1,000 records: 479 µs before, 2.14 µs now, 224× faster.
- Find one record by its id, among 10,000: 116 µs before, 958 ns now, 121× faster.
- Move 87 lines of Python into Omnifrax: 28.2 ms before, 5.2 ms now, 5.4× faster.
- Write that program out again as Java: 20.3 ms before, 1.76 ms now, 12× faster.

See [BENCHMARKS.md](BENCHMARKS.md) for every measurement, and the ones where it isn't faster.
<!-- /speed -->

### Changed

- The examples are `.omnifrax` files. They were `.omnifrax.json`.
- An app you build keeps its approved document as `app.omnifrax`, with `app.of` and `app.md` beside it. In 0.1.0 it was `app.omnifrax.json`. To move a 0.1.0 app, rename that file to `app.omnifrax`.
- `docs/index.html` is the front page. The studio is `docs/studio.html`.
- The libraries grew with the new features. See [BENCHMARKS.md](BENCHMARKS.md#size).

## 0.1.0

The first version.

- One JSON layout for screens, data, logic, views, AI features and rules.
- Four libraries: frontend, backend, NoSQL and studio.
- Words and hand gestures to JSON, with a list of what wasn't understood.
- Old code to JSON from JavaScript, Python, Java, C, PHP, BASIC, COBOL, HTML and SQL.
- Approval tied to the exact JSON.
- Omnifrax code, JavaScript, Python, Java, HTML and SQL out of one approved JSON.
- Whole apps with an Express server, a web page and a page for Meta Ray-Ban Display.
- A starting point for Google's display glasses, not compiled yet.
