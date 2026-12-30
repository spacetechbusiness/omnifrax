# Moving old code

```
old code  ─▶  JSON  ─▶  you read and approve  ─▶  Omnifrax code, or another language
```

In the studio, open **Bring old code**. In a terminal:

```
node bin/omnifrax.js migrate library.py -o library.json
node bin/omnifrax.js check library.json
node bin/omnifrax.js run library.json > new.txt
python3 library.py > old.txt
node bin/omnifrax.js compare old.txt new.txt
node bin/omnifrax.js approve library.json --by "Your name"
node bin/omnifrax.js code library.json -o library.omni
```

Your old code is read, never run. Only you run it, to compare.

## Reading the notes

| Note | It means |
| --- | --- |
| **Not understood** (gap) | This line wasn't converted. The new program stops there instead of guessing. You have to accept gaps by name to approve |
| **Please check** | It was converted, and there is a small difference to know about |
| **Note** | Good to know |

Always compare the outputs, also when there are no gaps. An empty list of gaps doesn't prove that two programs are the same.

## What each language can bring

| Language | Works today | Becomes a gap |
| --- | --- | --- |
| **JavaScript** | Variables, functions, arrows, classes and `extends`, `super`, loops, `switch`, `try`, lists, objects, `Map`, `Set`, templates, spread, destructuring, `map`/`filter`/`reduce`, `Math` | Regular expressions, dates, `JSON`, `async`, generators, `?.` and `??`, long inner functions that remember values, the page (`document`), packages |
| **Python 3** | Functions with defaults, classes and inheritance, `super()`, loops, comprehensions, f-strings, slices, tuples, sets, dicts, `lambda`, `try`, `math`, `input` | Packages such as numpy, `re`, files and `with`, decorators, `yield`, `*args`, functions inside functions |
| **Java** | Classes, inheritance, abstract classes, records, static parts, `ArrayList`, `HashMap`, simple streams, `String.format`, `StringBuilder`, `switch`, `try` | Enums, methods with the same name, inner anonymous classes, threads, `Scanner`, files, packages outside `java.*` |
| **C** | Functions, numbers, text, arrays (also 2D), loops, `switch`, `printf`, `math.h`, common `string.h` | Pointers, `struct`, `malloc`, `scanf`, files |
| **PHP** | Functions, classes and inheritance, arrays, `foreach`, text and array functions, `printf` | `$_POST` and the like, databases, static parts, `include` |
| **BASIC** | `PRINT`, `INPUT`, `IF`, `FOR`, `WHILE`, `GOTO`, `GOSUB`, `DIM`, `READ`/`DATA`, text and number functions | `PRINT` with commas, graphics, sound, files |
| **COBOL** | Numbers with `PICTURE` sizes, text, tables, `IF`, `EVALUATE`, `PERFORM`, `COMPUTE`, `DISPLAY` | Files, `GO TO`, `CALL`, `SORT`, screens, embedded SQL |
| **HTML** | Headings, text, lists, tables, images, links and forms become screens. Forms also become data. Simple scripts are read as JavaScript | Styles are left out. Frames, canvas and event handlers |
| **SQL** | `CREATE TABLE` becomes data, `INSERT` becomes first records, with required, unique, choices and sizes | Queries, joins, views, triggers, links between tables |

The samples in [examples/old-code](../examples/old-code) convert without gaps. Larger real programs will usually have some.

## Differences to know

- A Python tuple becomes a list, and prints with `[ ]`.
- Whole numbers don't overflow. An `int` in Java or C that goes past its limit turns around; in Omnifrax it keeps growing.
- `try` catches every error, not only one kind.
- Decimal numbers can be written differently, such as `4.9` and `4.9000000`.
- `GOTO` becomes numbered pieces and one loop. It does the same, and is harder to read. It's worth rewriting by hand.
- Chance and time give different results on every run, so they can't be compared.
- Several files at once: bring the whole project, as the next part says.

## A whole project

```
files  ─▶  words  ─▶  meaning  ─▶  app
```

A whole project comes in at once: its code, its pages, its tables and its description. In the studio, open **Bring old code**, then **A whole project** ([open it](https://spacetechbusiness.github.io/omnifrax/studio.html#project)). Give the address of a public project on GitHub, GitLab, Bitbucket or Codeberg, choose a folder, or open a .zip. In a terminal:

```
node bin/omnifrax.js tree https://github.com/owner/project
node bin/omnifrax.js migrate https://github.com/owner/project -o shop-omnifrax
node bin/omnifrax.js migrate ./old-site
node bin/omnifrax.js migrate old-site.zip --zip
```

`tree` shows what each file is and what it would become. With `--json` it prints project.json, and `-o project.json` writes it. `migrate` writes a folder, or a .zip with `--zip`. The command line also reads Gitea and Forgejo, on any server.

Each file goes up as far as it can, through four layers:

| Layer | What happens there |
| --- | --- |
| **Files** | Every folder and file, as a tree. Secrets, dependency and build folders, minified files, libraries copied in (Bootstrap, jQuery), pictures and styles stay here, each with its reason |
| **Words** | Each code file is read in its own language, one of 109: its lines of code and comments, its decisions, loops and errors, what it defines and what it uses |
| **Meaning** | Code in a language Omnifrax converts (JavaScript, Python, Java, C, PHP, BASIC, COBOL, HTML, SQL) becomes steps, data and screens |
| **App** | The pages and tables, with the scripts the pages load, are put together as one app. Templates count as pages: EJS, ERB, EEx, Jinja and Django, Twig, Liquid, Handlebars, Blade, Razor, JSP, ASP.NET, Vue, Svelte and Astro, and PHP pages |

What you get:

| File | What it is |
| --- | --- |
| `<name>.omnifrax` | The app: each page a screen, each table and form its data, the links between pages its menu |
| `parts/…` | Each program, and each page that couldn't join the app, as a document of its own |
| `project.json` | The whole tree, with what became of each file, how far up it came, and its words. Its layout is [omnifrax-project.schema.json](../schema/omnifrax-project.schema.json) |
| `MIGRATION.md` | The report: what came over, and why the rest didn't |

Nothing is approved yet. Check each document, compare and approve it, as you would one file. Programs aren't joined into one: each keeps its own names, so each one still runs and compares on its own.

### The Omni layers

While a project comes in, the studio draws it, and you can watch each file rise. Every file is a tile. Its colour says what became of it, and its height says how many lines of code it has.

![The Omni layers: a project rising through files, words, meaning and app](../docs/media/omni-layers.gif)

| View | What it shows |
| --- | --- |
| **2D map** | The old project as a map. Each folder is a box, and each file is as large as the file is |
| **3D layers** | The four layers as glass planes, one above the other. Each file stands on the highest layer it reached. Drag, or use the arrow keys, to turn it |
| **4D replay** | The same with time: play the whole migration again, file by file, or move the slider to any moment of it |
| **5D old → new** | From the old project to the new one. Each file moves from its old folder to the document it became, and the rest gathers by reason |

Point at a tile, or tap it, to see the file, its language and what became of it. Under the drawing, the same is given as a table of the languages and as the tree in text, for screen readers and for print. With reduced motion turned on, nothing moves by itself.

### How each language is read

The lexicon, [omnifrax-lexicon.json](../schema/omnifrax-lexicon.json), says how each of 109 languages writes its comments, texts and words, how it decides, repeats and handles errors, and what a definition and a use look like in it. Its 13,044 words and 4,573 symbols come from each language's own specification, standard or reference manual, on the web or as a PDF, and each language lists those sources and the date they were checked. Each word has a kind: reserved, contextual (such as `match` in Python, which can still name a function), a built-in type, a word operator or a literal. It is data, so anyone can read it or use it elsewhere. A language is added in [scripts/make-lexicon.js](../scripts/make-lexicon.js), and its words in [scripts/lexicon-words.json](../scripts/lexicon-words.json), with no other code. [Making every part known](known-parts.md#words-first-the-lexicon) says more.

### What isn't converted

A test, a build tool, a settings file or an offline worker isn't part of the app, so it is a known part: read as words or left out, each with its reason, never a gap. A page says what each script it loads is, and only a script that isn't in the project at all is a gap. [Making every part known](known-parts.md) lists every rule, what they changed on 19 real projects (871 gaps before, 668 now), and the plan for the rest.

### Limits

- Up to 500 files are converted, and 1,000 more are read as words, 25 MB of each and 2 MB a file. Bring the rest as another folder.
- Without signing in, GitHub answers 60 questions an hour from one address. A project takes two, and its files don't count. For a private project, set `GITHUB_TOKEN`, `GITLAB_TOKEN`, `BITBUCKET_TOKEN`, `CODEBERG_TOKEN` or `GITEA_TOKEN` for the command line. Each token goes only to its own host.
- GitLab.com answers 60 questions an hour as well, and every file counts. The command line takes a project from GitLab or Codeberg as one .zip, two questions in all. GitLab doesn't give its .zip to a web page, so the studio asks for each file of a project on GitLab: for one of more than about 50 files, use the command line, or download the project as a .zip and open that.
- Nothing in a project is run. It is only read. Keys, certificates and password files are never even read.

[Real projects](real-projects.md) shows what came over of 19 public projects from GitHub, GitLab and Codeberg.

## A long program

1. Convert it once and count the gaps.
2. Cut out one piece that works alone, such as the sums of an invoice.
3. Convert, compare, approve.
4. Take the next piece.

## Add a language

A reader is one function: source text in, logic and notes out.

```js
import { addLanguage, migrate } from './omnifrax_studio.js';

addLanguage('shout', {
  title: 'Shout', files: ['shout'],
  read: (source) => ({
    logic: { start: source.split('\n').map((line) => ({ show: [{ value: line.toUpperCase() }] })) },
    notes: [],
  }),
});
migrate('hello', { language: 'shout' });
```

For a real language, begin with the `Converter` class in `src/migrate/common.js`. It keeps track of names, types, classes and notes. `src/migrate/basic.js` is the shortest full example. Whatever your reader doesn't know has to become a gap: `this.gapStep('Why', source, line)`.

Then add a sample program with the output of the real language to `examples/old-code`, and a runner to `tests/old-programs.js`.
