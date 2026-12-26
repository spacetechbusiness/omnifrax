# Omnifrax

**Say what you want. Read it. Approve it. Use it.**

Omnifrax is an open-source programming language for people and machines to work in together. Your words, your hand gestures or your old code become one JSON file. A person reads and approves that JSON. Only then does it become an app, Omnifrax code, or a program in another language.

This is version 0.1, an early one. It runs, and it is tested. It is not finished, and this page says plainly what works today and what doesn't.

```
words ─────┐                                      ┌─ a running app (React, Express, NoSQL)
gestures ──┼─▶  one JSON  ─▶  a person approves ──┼─ Omnifrax code
old code ──┘                                      ├─ JavaScript, Python, Java, HTML or SQL
                                                  └─ web and glasses views, live at the same moment
```

## Try it in two minutes

You need [Node.js](https://nodejs.org) 20 or newer (22 or newer for the page tests).

```
npm install
npm run studio
```

Open http://localhost:4000. Type a sentence, check the JSON, approve it, and use the app beside its glasses view.

The same in a terminal:

```
node bin/omnifrax.js say "Make a booking app where people give their name and phone and pick a time. Only staff can see the phone" -o booking.json
node bin/omnifrax.js check booking.json
node bin/omnifrax.js approve booking.json --by "Your name"
node bin/omnifrax.js build booking.json -o booking-app
```

Then `cd booking-app`, `npm install`, `npm start`.

## What it looks like

```
app "Green Leaf Clinic"

roles staff

data bookings "Bookings"
  field name: text; required; personal; at most 120 letters
  field phone: phone; personal; only staff
  field time: choice of "10:00", "11:00", "12:00"; required
  one per time
  anyone can add
  staff can see
  keep 90 days
end

screen home "Book"
  form bookings asks name, phone, time button "Book"
end

to price_with_tax with price, percent = 18
  give back round(price * (100 + percent) / 100, 2)
end
```

## The libraries

Each one is a single file in `docs/`, ready for GitHub Pages. Use them separately or together.

| File | What it does |
| --- | --- |
| `omnifrax_frontend.js` | Draws the app with React, on the web and on glasses |
| `omnifrax_backend.js` | The server side, for Express, plain Node or inside a page |
| `omnifrax_nosql.js` | Checks and keeps records, with JSON as the layout |
| `omnifrax_studio.js` | Words, gestures and old code to JSON, approval, and code in other languages |

[How to use them](guides/libraries.md)

## What works today

| | Works | Doesn't yet |
| --- | --- | --- |
| **Words to JSON** | English sentences about forms, lists, bookings, orders, expenses, tasks and 11 more kinds of apps, without any AI model | Other human languages, long free descriptions, payments, messages, photos, maps, personal accounts. You can [connect an AI model](guides/text-and-gestures.md) for freer speech |
| **Gestures to JSON** | Eight hand shapes, by buttons or camera | The camera part was not tested on a real camera for this release |
| **Old code to JSON** | JavaScript, Python, Java, C, PHP, BASIC, COBOL, HTML and SQL, [with limits](guides/moving-old-code.md) | Other languages. You can [add one](guides/moving-old-code.md#add-a-language) |
| **JSON to code** | Omnifrax, JavaScript, Python and Java for logic, HTML for screens, SQL for data | C, C#, Go, Kotlin, Swift and others |
| **Approval** | Tied to the exact JSON. Any change cancels it | Signatures that prove who approved |
| **Backend** | Roles, private fields, consent, receipts, rate limits, an audit log, live updates | One file for storage, so one server at a time. Database adapters are planned |
| **Parallel views** | Each person and each device has their own view of the same live data | Augmented or virtual worlds |
| **Glasses** | A 600 by 600 view for [Meta Ray-Ban Display](guides/glasses.md) as a web page. A Kotlin starting point for Google's | Neither was tested on real glasses. The Kotlin was never compiled |
| **Holographic displays** | | Planned. The JSON has a place for them |

## How it was tested

`npm test` runs the checks. For this release they covered:

- Seven sample programs, one each in JavaScript, Python, Java, C, PHP, COBOL and BASIC. Each ran in its own language and as Omnifrax, and the outputs were compared line by line. Six were the same. BASIC had the same values with different spacing.
- The same seven programs written out again as JavaScript, Python and Java, and run. All gave the output Omnifrax gave.
- A sentence turned into JSON, approved, built as an app, started, and used over HTTP: booking, signing in, live updates, wrong codes, other sites, broken requests, a restart.
- The studio and the glasses view, in a simulated browser (jsdom). It has no real screen or camera. Please try the pages in your own browser before you show them to others.

## Safe by default

- Nothing becomes an app or code before a person approves it.
- Old code is read, never run. Omnifrax logic runs in its own small engine with limits on time, depth and size, and no `eval`.
- Private fields stay on the server. AI features never get personal fields, and their answers are labelled.
- The rules in [Responsible AI](guides/responsible-ai.md) stop some apps, such as secret watching and social scoring.

These checks help. They aren't legal advice, and nobody outside the project has audited the code. See [SECURITY.md](SECURITY.md).

## Learn

1. [Learn Omnifrax in six short lessons](guides/learn.md)
2. [The language](guides/language.md)
3. [The JSON layout](guides/json-schema.md)
4. [The libraries](guides/libraries.md)
5. [Words, voice and gestures](guides/text-and-gestures.md)
6. [Moving old code](guides/moving-old-code.md)
7. [One Omnifrax to many languages](guides/one-to-many.md)
8. [Glasses, parallel views and holographic displays](guides/glasses.md)
9. [Responsible AI and rules](guides/responsible-ai.md)
10. [Hybrid DSA](guides/hybrid-dsa.md)
11. [Put it on GitHub and GitHub Pages](guides/publish-on-github.md)

[Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md)

## License

Apache-2.0. Copyright 2026 Kumaran Kanniappan. Parts by others are listed in [NOTICE](NOTICE).
