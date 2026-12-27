# Contributing

Everyone is welcome, also people who have never coded. A sentence that Omnifrax misunderstood is a good first contribution.

## Ways to help

- **A sentence it got wrong.** Open an issue with the sentence and what you expected.
- **A piece of old code it can't read.** Share a small program you are allowed to share, and what it should write.
- **A new language.** See [Moving old code](guides/moving-old-code.md#add-a-language).
- **A word in your own language.** `src/understand/pieces.js` holds the words it knows.

## Working on the code

```
npm install
npm run build
npm test
```

| Command | What it does |
| --- | --- |
| `npm run build` | Makes the libraries, the pages and the front page in `docs/` from `src/`, and a page of the website for every `.md` file |
| `npm test` | The checks that need only Node |
| `npm run test:e2e` | The studio, the starters and a built app in a real browser, as a computer, an iPhone, an Android phone, glasses and a headset |
| `npm run media` | Films the animations and pictures for the front page, then builds again |
| `npm run bench -- --before ../omnifrax-0.1.0` | Compares an older copy with this one, the two taking turns. Writes `bench/results/compare.json` |
| `node bench/report.js` | Writes [BENCHMARKS.md](BENCHMARKS.md), the speed chart and the speed table on the front page from that file |

- `src/` is the source. `docs/` is made from it by `npm run build`, except the hand-written pages and styles: `studio.html`, `glasses.html`, `holo.html` and the `.css` files. The front page, `docs/index.html`, is made by `scripts/landing.js`. The pages in `docs/guides/`, and the `.html` pages of the starters and examples, are made from the `.md` files by `scripts/pages.js`: change the `.md` file, never the page. A new guide also needs a line in the list at the top of `scripts/pages.js`. Build before you commit.
- `scripts/make-schema.js` is the source of the JSON layout.
- Every change to how code is read or written needs a test that compares outputs.
- A change that should make something faster needs a number from `npm run bench`, before and after.
- Never let something fail quietly. What Omnifrax can't do becomes a gap with a clear sentence.
- Write for people who are learning: short sentences, everyday words.

Tests for a language are skipped when that language isn't installed on your computer. On GitHub, [the tests workflow](.github/workflows/tests.yml) runs `npm test` for every push and pull request on Linux, macOS and Windows, and with Node 20, 22, 24 and 26. On Linux it installs COBOL and BASIC first, so the old sample programs run in all seven languages there.

The browser tests and `npm run media` use the Edge or Chrome already on your computer, through `playwright-core`. Nothing is downloaded. To use another one, set `OMNIFRAX_BROWSER` to its path. Set `HEADED=1` to watch.

**On Windows.** Everything runs, also in Git Bash. Git may change line endings, but `.gitattributes` keeps every text file as LF, which the COBOL samples need. The server tests link `node_modules` with a junction, which needs no special rights. If `python3` opens the Microsoft Store, the tests use `python` or `py -3`.

**Timing on a laptop.** A laptop slows down as it warms up. Two copies measured one after the other can differ by two times or more without any change to the code. `npm run bench -- --before` loads both copies in one process and takes turns, so both get the same conditions.

## Being kind

Be patient and respectful. Talk about the work, not the person. The maintainers can remove comments that hurt others.

By contributing you agree that your work is shared under Apache-2.0.
