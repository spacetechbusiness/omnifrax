# One Omnifrax to many languages

One approved JSON can be written out in several languages. In the studio, open **Take it with you**. In a terminal:

```
node bin/omnifrax.js to python app.json -o program.py
```

| Language | What it gets | Runs with |
| --- | --- | --- |
| Omnifrax | Everything | The studio, or `omnifrax run` |
| JavaScript | The logic | Node 20 or newer |
| Python | The logic | Python 3 |
| Java | The logic, as one file | `java Program.java`, Java 17 or newer (tested with 21) |
| HTML | The screens and forms, as one page | Any browser. The forms need a server |
| SQL | The data, with sizes, choices and first records | Tested with SQLite |

Nothing is written before the JSON is approved.

What a language has no place for is listed beside the code: SQL has no screens, and Python here has no forms. The four hybrid DSA words work only in Omnifrax itself. For the whole app, with screens, server and data, use **Download the app as a zip**.

## Many into one, one into many

Because every old language becomes the same JSON, a COBOL program can come in and leave as Python:

```
node bin/omnifrax.js migrate payroll.cob -o payroll.json
node bin/omnifrax.js approve payroll.json --by "Your name"
node bin/omnifrax.js to python payroll.json -o payroll.py
```

`payroll.py` writes the same eight lines as the COBOL program did.

## How it was checked

- The seven sample programs were written out in JavaScript, Python and Java, and run. Every output was the same as in Omnifrax.
- A program that uses nearly every built-in word gives the same 40 lines in all four.
- Text with quotes, `${}` and `</script>` in it stays text, and can't break out into code.

## What the code looks like

It keeps your names and your order. Small helpers named `of_…` come along where the languages differ, so that `7 / 2` is 3.5 and whole numbers stay exact everywhere. That makes the code a little longer than what a person would write.

## Add a language

Write a class like `PY` in `src/build/languages.js`, with a way to write each step and each value, and its helpers in `src/build/helpers.js`. Add it to `TARGET_LANGUAGES`. Then add its command to `COMMANDS` in `tests/migrate.test.js`, and the same checks run for it.
