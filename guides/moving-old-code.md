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
- Several files at once: convert them one by one.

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
