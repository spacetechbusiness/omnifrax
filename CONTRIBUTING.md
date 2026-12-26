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

- `src/` is the source. `docs/` is made from it by `npm run build`, except the html and css files. Build before you commit.
- `scripts/make-schema.js` is the source of the JSON layout.
- Every change to how code is read or written needs a test that compares outputs.
- Never let something fail quietly. What Omnifrax can't do becomes a gap with a clear sentence.
- Write for people who are learning: short sentences, everyday words.

Tests for a language are skipped when that language isn't installed on your computer.

## Being kind

Be patient and respectful. Talk about the work, not the person. The maintainers can remove comments that hurt others.

By contributing you agree that your work is shared under Apache-2.0.
