# Making every part known

When a project comes in, a line that Omnifrax can't convert becomes a gap, **Not understood**. The new program stops there instead of guessing, and a person has to accept each gap by name before the document can be approved. A gap is honest, but a thousand of them hide the few that matter. This page says how Omnifrax now tells most of them apart as known parts, what that changed on 19 real projects, and the plan for the rest.

## Known, not converted

A part is known when Omnifrax can say what it is, even if it doesn't convert it. A known part is never a gap. It is read as words, left out with its reason, or given a note to check. Nothing is dropped without a word: project.json says what became of every file, and MIGRATION.md says why.

| What it is | How it is found | What happens to it |
| --- | --- | --- |
| Tests | In a folder of tests anywhere, such as `tests`, `e2e`, `spec`, `cypress` or `__tests__`, or by a name such as `cart.test.js`, `test_cart.py`, `cart_test.go` or `CartTests.java` | Read as words: what each one defines and uses, and its logic |
| Tools that check, build or start the project | In a `scripts`, `tools` or `bench` folder at the top of a package, and Django's `manage.py` and Rake tasks | Read as words. A script that a page loads is the page's own code, wherever it is, and it is converted |
| Settings written as code | `vite.config.ts`, `webpack.prod.conf.js`, `babel.config.js`, `gulpfile.js`, Django's `settings.py`, and the `config` folder at the top of a package | Left out, as settings |
| Code a tool wrote | The script a compiler writes beside a `.wasm` file, names such as `api.pb.go` or `Form1.Designer.cs`, and a file that says a tool wrote it | Left out, as made by a tool |
| An offline worker | `sw.js`, `service-worker.js` and the like | Left out. Every Omnifrax app for the web gets its own |
| Reports of test runs | `test-results`, `playwright-report`, `coverage` and other report folders | Left out as a whole folder, counted but not listed |
| What a page loads | The address in its `<script src>` | The page says what it is: see the next table |

Tests and tools aren't converted because an app doesn't run them: they check, build or start the old project. Before, they came over as programs, and nearly every line of them was a gap.

### What a page loads

A page names each script it loads. Omnifrax looks for that script in the project: beside the page, from the top of the site, in the folder a site serves its files from (such as `public`, `static` or `wwwroot`), and last, if only one file in the whole project ends with that path, there. Then the page says what it is.

| The script | What the page says |
| --- | --- |
| JavaScript in the project | Nothing: it is converted with the page, into the same screens |
| Code in a language that is read as words, such as the TypeScript a Vite page starts with `/src/main.tsx` | **Please check**: the code is read as words, and the screens come from the page |
| A file that is left out, such as Bootstrap in a folder of other people's code | **Please check**, with the reason it was left out |
| On another site, such as a CDN | **Please check**: an Omnifrax app doesn't run another site's code |
| Served by the page's framework: Blazor's `_framework/`, Next.js's `/_next/`, Socket.IO, Firebase Hosting's `/__/firebase/` | **Please check**: it isn't in the project, and an Omnifrax app has its own |
| Not in the project at all | **Not understood**: a gap |

A Flask or Django page names its files as `{{ url_for('static', filename='app.js') }}` or `{% static 'app.js' %}`. Both are read as `/static/app.js`, so the script comes over with the page.

## Words first: the lexicon

Before anything can be converted, each language has to be read the way it is written. So the words layer came first. The lexicon, [omnifrax-lexicon.json](../schema/omnifrax-lexicon.json), has the words of each of its 109 languages from that language's own specification, standard or reference manual, on the web or as a PDF. Examples are ECMAScript for JavaScript, the Python Language Reference, the Go specification, the Rust Reference, the C23 working draft N3220, the Java Language Specification, IBM's COBOL, PL/I and RPG references, J3's Fortran 2023 interpretation document, the Ada 2022 reference manual and R7RS for Scheme. Each language lists its sources with their addresses and the date they were checked, 30 December 2026.

| In the lexicon | |
| --- | ---: |
| Languages | 109 |
| Words | 13,044 |
| Symbols, such as `===` and `:=` | 4,573 |
| Sources, from 106 sites | 419 |

Each word has a kind:

| Kind | Examples | Words |
| --- | --- | ---: |
| Reserved | `if`, `class`, `return` | 4,717 |
| Contextual: a keyword in some places, a name in others | `match` and `case` in Python, `async` in C# | 4,985 |
| Built-in types | `int` in Java, `number` in TypeScript | 2,199 |
| Word operators | `and` in Python, `instanceof`, `Mod` in Visual Basic | 782 |
| Literals | `true`, `null`, `nil` in Go and Ruby | 361 |

Each language also says how its words are spelled, its symbols, and which words open a decision, a loop or an error handler:

- COBOL's `END-IF` and `100-MAIN` are one word each. So are Lisp's `let*`, PowerShell's `-eq` and R's `data.frame`.
- `===` is one symbol, not three, and `1e-5` is one number.
- `END IF`, `END DO` and `END LOOP` close a decision or a loop, so they don't count as another one. Neither do SQL's `IF NOT EXISTS` and Visual Basic's `Exit For`.
- A `#!` first line is a comment, except Rust's `#![`, which is code.
- A template counts logic only inside its tags. In EJS, `<% if (x) { %>` is JavaScript, and the text around it isn't.
- A contextual keyword can still name something: in Python, `def match(x):` defines `match`.

The words and their sources are in [scripts/lexicon-words.json](../scripts/lexicon-words.json). [scripts/make-lexicon.js](../scripts/make-lexicon.js) checks them and makes the lexicon from them. Every source must be an `https` address, every word is listed once, and every way of spelling a word reads its own examples. The tests read words in JavaScript, TypeScript, Python, Go, Rust, COBOL, Fortran, Ada, SQL, Visual Basic, PowerShell, Common Lisp, Nim and EJS, and check what each one counts.

## What it changed

The 19 public projects of [Real projects](real-projects.md), brought in from their hosts again on 30 December 2026, before and after:

| | Before | Now |
| --- | ---: | ---: |
| Files | 601 | 601 |
| Came over | 115 | 86 |
| Read as words | 150 | 129 |
| Left out, each with its reason | 314 | 364 |
| Failed | 0 | 0 |
| Documents | 85 | 55 |
| **Not understood** (gaps) | **871** | **668** |
| **Please check** | 53 | 59 |

There are 203 fewer gaps, 23% of them, and nothing that was the projects' own app was lost. Fewer files came over because 29 of them were tests, tools and settings that had been converted as if they were the app. A known part is the honest answer for those: a build script that came over as a program with 28 gaps was never going to run in an Omnifrax app.

| Project | Before | Now | Why |
| --- | ---: | ---: | --- |
| [sloan/js-todo-app-tutorials](https://gitlab.com/sloan/js-todo-app-tutorials) | 160 | 4 | Its webpack build scripts, settings and Karma tests had come over as 17 programs, with 156 gaps between them |
| [tuanle03/Todo_app](https://github.com/tuanle03/Todo_app) | 40 | 17 | Babel, PostCSS and webpack settings, and the Rails `config` folder |
| [cjdebug/studymate-php](https://github.com/cjdebug/studymate-php) | 46 | 37 | `config/app.php` and `config/database.php` are settings |
| [JoshH775/Java-Task-App](https://github.com/JoshH775/Java-Task-App) | 30 | 26 | `svelte.config.js` is a setting, a Spring test class is read as words, and the page that starts `/src/main.ts` says so |
| [DemisoDaba/task-manager](https://github.com/DemisoDaba/task-manager) | 74 | 71 | The page's `url_for('static', …)` script comes over with the page, and its two scripts from a CDN are checks |
| [davidfowl/TodoApi](https://github.com/davidfowl/TodoApi) | 5 | 3 | Entity Framework's `.Designer.cs` files are made by a tool, and its Blazor page finds Bootstrap in the client's `wwwroot` |
| [Cauebf/php-todo-list](https://github.com/Cauebf/php-todo-list) | 43 | 41 | `config/conn.php` is a setting |
| [PriyankaCoder1/Todo-application](https://github.com/PriyankaCoder1/Todo-application) | 39 | 37 | A Spring test class is read as words |
| [Alkaison/Todo-JavaScript](https://github.com/Alkaison/Todo-JavaScript) and [fsbraun/dashboard](https://codeberg.org/fsbraun/dashboard) | 62 and 114 | 61 and 113 | Each page's script from a CDN, or from a vendor folder, is a check |

Every page in the 19 projects now says what each of its scripts is. Not one script a page loads is a gap any more.

## What is left, and the plan

The 668 gaps that are left are real code that does something. Most of them fall into a few families, and each family can become steps, data or screens that an Omnifrax app already has. Each gap is counted once, in the first family it fits, so the families add up to 668:

| Family | Gaps | Examples | What it can become |
| --- | ---: | --- | --- |
| The page, from its scripts | 155 | `document`, `querySelector`, `addEventListener`, `appendChild`, `classList.add`, `cloneNode`, and buttons whose click does something | Screens, buttons and lists: what a click does is an Omnifrax action, and a list drawn from records is a list of records |
| SQL from programs | 135 | Python's `sqlite3` (`connect`, `cursor`, `execute`, `commit`, `fetchall`), PHP's PDO (`prepare`, `bindParam`, `execute`), Spring's `findAll`, `save` and `deleteById`, SQLAlchemy | The SQL inside the strings, read as it is in a `.sql` file: tables become data, and each query becomes a step on those records |
| What a web framework gives | 96 | Flask's `request.form`, `render_template`, `url_for` and `flash`; Express's `app.use` and `router.get`; PHP's `$_GET`, `$_SESSION` and `header()` | Forms and screens: a route that shows a template is a screen, a form that posts to it is a form, and a redirect goes to another screen |
| Packages | 76 | `require('express')`, `import sqlite3`, `require_once` | A list of well-known packages and what each one is in Omnifrax. A package that isn't on it stays a gap, with its name |
| Names from outside the file | 45 | `require`, `module` and `process` in Node, and values that another script made | Node's own names as what they are, and the project's own files read together, so a name made in one is known in the other |
| Waiting: `async` and `await` | 33 | `await fetch(…)`, `.then`, `.catch` | Steps one after another, for the calls to the app's own server |
| Records kept in the browser | 22 | `localStorage.getItem`, `localStorage.setItem` | Records in the app's own data |
| Decorators | 15 | Flask's `@app.route` | Read as what they are: a route, so a screen or a form |
| The rest | 91 | Functions as values, `this` in a handler, `?.`, `Date`, `except` and `with` in Python, and Spring's start-up | Fixed one by one in the converters, as each one is understood |

In order:

1. **The page and the browser's records**, 177 gaps. These are the most common, and they look the same in every plain JavaScript site.
2. **SQL from programs, what web frameworks give, and decorators**, 246 gaps. Then Flask, Express, PHP and Spring sites come over with their data and their forms, not only their screens.
3. **Packages and names from outside the file**, 121 gaps.
4. **Waiting**, 33 gaps.
5. **Components written as JSX and TSX**, as React, Preact and Solid apps write them. None of the 19 projects is one, but many apps are. Today their code is read as words, and the page that starts them says so. Next, each component that returns markup can become a screen, and a handler such as `onClick` an action.

Each step is measured the same way: the same 19 projects, before and after, with `node scripts/real-projects.js`. A step is kept only when the gaps go down, and no part of a project's own app becomes a known part that should have been converted.
