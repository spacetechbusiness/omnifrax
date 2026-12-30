# Omnifrax

**Say what you want. Read it. Approve it. Use it.**

Omnifrax is an open-source programming language for people and machines to work in together. Your words, your hand gestures or your old code become one JSON document. A person reads and approves that document. Only then does it become an app, Omnifrax code, or a program in another language.

**[Open the website](https://spacetechbusiness.github.io/omnifrax/)** · **[Open the studio](https://spacetechbusiness.github.io/omnifrax/studio.html)** · [Floating panels demo](https://spacetechbusiness.github.io/omnifrax/holo.html) · [Glasses demo](https://spacetechbusiness.github.io/omnifrax/glasses.html)

This is version 0.2. It runs, and it is tested. It is not finished, and this page says plainly what works today and what doesn't.

```
words ─────┐                                       ┌─ a running app: web, phone, glasses, floating panels
gestures ──┼─▶  one JSON  ─▶  a person approves ───┼─ Omnifrax code (.of) and plain words (.md)
old code ──┘    (.omnifrax)                        └─ JavaScript, Python, Java, HTML or SQL
```

## For business owners

You don't need to code. Pick a starter that is close to your business, change it in your own words, approve it, and use it.

| Starter | For |
| --- | --- |
| [Clinic or practice](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=clinic) | Dentists, doctors, physiotherapists, vets |
| [Salon, barber or spa](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=salon) | Hair and beauty salons, barbers, spas, nail studios |
| [Restaurant or cafe](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=restaurant) | Restaurants, cafes, bakeries, food trucks |
| [Shop or online store](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=shop) | Shops, online sellers, home businesses |
| [and 9 more](https://spacetechbusiness.github.io/omnifrax/#starters) | Schools, gyms, real estate, repairs, events, hotels, agencies, charities, delivery |

Each one has a page for customers, a desk for staff, a dashboard for the owner, and views for phones, glasses and holographic displays, all on the same live data. [The guide for business owners](guides/business-owners.md) walks through it step by step.

## Try it in two minutes

Open the [studio](https://spacetechbusiness.github.io/omnifrax/studio.html) in any browser. Everything runs in the page; nothing is sent anywhere.

Or on your own computer, with [Node.js](https://nodejs.org) 20 or newer:

```
npm install
npm run studio
```

Open http://localhost:4000. The same in a terminal:

```
node bin/omnifrax.js say "Make a booking app where people give their name and phone and pick a time. Only staff can see the phone" -o booking.omnifrax
node bin/omnifrax.js check booking.omnifrax
node bin/omnifrax.js approve booking.omnifrax --by "Your name"
node bin/omnifrax.js build booking.omnifrax -o booking-app
```

Then `cd booking-app`, `npm install`, `npm start`.

## One app, three files

| File | What it is | Who reads it |
| --- | --- | --- |
| `.omnifrax` | The document, as JSON that fits [the JSON layout](schema/omnifrax.schema.json) | Machines, AI and JSON Schema tools |
| `.of` | The same app as Omnifrax code | People who read and write code |
| `.md` | The same app in plain words | Everyone |

The studio and the command line open all three, and `.omni`, `.omnifrax.json` and `.json` files from 0.1.0 too. [File formats](guides/file-formats.md) has the details, and [editors/vscode-omnifrax](editors/vscode-omnifrax) colours `.of` and checks `.omnifrax` as you type.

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
```

## Bring a whole project

Give the address of a project on GitHub, GitLab, Bitbucket or Codeberg, or open a folder or a .zip, and all of it comes in. Its pages and tables become one app, each program becomes a document of its own, and a report says what became of every file. Code in 109 languages is read as words, and code in nine of them is converted. Nothing in it is run, and nothing is approved until you have read it.

![A project rising through the Omni layers: files, words, meaning and app](docs/media/omni-layers.gif)

The studio draws the project as it comes in: as a 2D map of its files, as 3D layers that each file climbs as far as it can, as a 4D replay of the migration in time, and in 5D, from the old project's folders to the new documents.

```
node bin/omnifrax.js tree https://github.com/owner/project
node bin/omnifrax.js migrate https://github.com/owner/project -o project-omnifrax
```

[How it works](guides/moving-old-code.md#a-whole-project) · [19 real projects, brought in](guides/real-projects.md)

## The libraries

Each one is a single file in `docs/`, served by GitHub Pages, with nothing else to install. Use them separately or together, in a browser or in Node.

| File | Size (gzip) | What it does |
| --- | --- | --- |
| [`omnifrax_frontend.js`](https://spacetechbusiness.github.io/omnifrax/omnifrax_frontend.js) | 82 KB, React included | Draws the app on the web, on glasses and as floating panels |
| [`omnifrax_backend.js`](https://spacetechbusiness.github.io/omnifrax/omnifrax_backend.js) | 40 KB | Roles, private fields, consent, receipts, limits, an audit log, live updates |
| [`omnifrax_nosql.js`](https://spacetechbusiness.github.io/omnifrax/omnifrax_nosql.js) | 17 KB | Checks and keeps records, with JSON as the layout |
| [`omnifrax_studio.js`](https://spacetechbusiness.github.io/omnifrax/omnifrax_studio.js) | 274 KB | Words, gestures, old code and whole projects to JSON, approval, starters, and code in other languages |

[How to use them](guides/libraries.md)

## Every device

| Device | How |
| --- | --- |
| Computers | Any current browser. The studio and every app can be installed, and the studio works offline |
| Android phones and tablets | Chrome, Samsung Internet or Firefox. *Install app* puts it on the home screen |
| iPhone and iPad | Safari. *Add to Home Screen* |
| Meta Ray-Ban Display | A 600 by 600 web app, worked with the wristband's four directions and a press |
| Google's display glasses | A preview in the browser, and a Kotlin starting point for an Android app |
| Headsets and holographic displays | Floating 3D panels in the headset's browser, in the room where WebXR allows it |

Everything was tested in a desktop browser imitating each device. None of it was tried on a physical phone, glasses or headset yet. [Devices](guides/devices.md) says what was tested and how.

## What works today

| | Works | Doesn't yet |
| --- | --- | --- |
| **Words to JSON** | English sentences about forms, lists, bookings, orders, expenses, tasks and more, and 13 starters, without any AI model | Other human languages, long free descriptions, payments, messages, photos, maps, personal accounts. You can [connect an AI model](guides/text-and-gestures.md) for freer speech |
| **Gestures to JSON** | Eight hand shapes, by buttons or camera | The camera part was not tested on a real camera |
| **Old code to JSON** | JavaScript, Python, Java, C, PHP, BASIC, COBOL, HTML and SQL, [with limits](guides/moving-old-code.md). Whole projects from GitHub, GitLab, Bitbucket, Codeberg, a folder or a .zip, with 109 languages read as words, [tried on 19 real projects](guides/real-projects.md) | Converting other languages, such as Go, Rust, Kotlin, C# and Ruby, into steps. You can [add one](guides/moving-old-code.md#add-a-language) |
| **JSON to code** | Omnifrax, JavaScript, Python and Java for logic, HTML for screens, SQL for data | C, C#, Go, Kotlin, Swift and others |
| **Approval** | Tied to the exact JSON. Any change cancels it | Signatures that prove who approved |
| **Backend** | Roles, private fields, consent, receipts, rate limits, an audit log you can check, live updates | One file for storage, so one server at a time. Database adapters are planned |
| **Parallel views** | Each person and each device has their own view of the same live data | Shared 3D scenes |
| **Glasses** | Meta Ray-Ban Display as a web app. A Kotlin starting point for Google's | Neither was tested on real glasses. The Kotlin was never compiled |
| **Holographic displays** | Floating panels in any browser. In the room where the browser offers WebXR with the page laid over it | Hands and gaze as input. Not tried on a real headset |

## How it was tested

- `npm test` runs 173 checks with Node alone. Seven sample programs, one each in JavaScript, Python, Java, C, PHP, COBOL and BASIC, ran in their own language and as Omnifrax, and the outputs were compared line by line. Each was written out again as JavaScript, Python and Java and run. A sentence was turned into JSON, approved, built as an app, started, and used over HTTP. Whole projects came in from a .zip, and from GitHub, GitLab and Codeberg through a pretend connection, and every pattern that reads code was run on text made to slow it down. The checks that need a language this computer didn't have were skipped, and the output says which: here, 165 passed and 8 were skipped, for Java, PHP, C, COBOL and BASIC.
- `npm run test:e2e` runs 10 checks in a real browser (Edge), as a computer, an iPhone, an Android phone, a 600 by 600 glasses window and a headset: the front page, the studio from words to a downloaded app, every file type, a starter used by a customer and its owner, old COBOL code, a whole project brought in as a .zip and drawn in every view of the Omni layers, the device test, the glasses page, the floating panels, the studio offline, and a built app with its own server used from three devices at once.
- `node scripts/real-projects.js` brought in [19 real projects](guides/real-projects.md) from GitHub, GitLab and Codeberg.
- The code samples on the front page, in [the libraries guide](guides/libraries.md) and in [the Hybrid DSA guide](guides/hybrid-dsa.md) are run by the tests, so they keep working as the code changes.

## Speed

<!-- speed -->
| Work | 0.1.0 | 0.2.0 | Faster |
| --- | ---: | ---: | ---: |
| Find a ticket number by its rank, among a million | 143 µs | 27.5 ns | 5,185× |
| A new list of a million meter readings: its first 3 rank questions | 368 ms | 5.58 ms | 66× |
| Add a price, then show the new total: 200 times, among 10,000 | 1.83 s | 107 µs | 17,055× |
| Save 3,000 records | 14.2 s | 62.1 ms | 230× |
| 1,000 people send a form to the server | 2.79 s | 15.3 ms | 183× |
| A live dashboard: 500 new records, each shown at once | 1.44 s | 9.27 ms | 155× |

Measured on one laptop with both versions taking turns. [Every measurement, how it was made, and where it isn't faster](BENCHMARKS.md).
<!-- /speed -->

## Safe by default

- Nothing becomes an app or code before a person approves it.
- Old code is read, never run, and so is a whole project. Keys, certificates and password files in a project are never even read. Omnifrax logic runs in its own small engine with limits on time, depth and size, and no `eval`.
- Private fields stay on the server. AI features never get personal fields, and their answers are labelled.
- The rules in [Responsible AI](guides/responsible-ai.md) stop some apps, such as secret watching and social scoring.
- The pages run only their own scripts, except the hand-reading model, fetched when someone turns the camera on. The front page runs no scripts at all.

These checks help. They aren't legal advice, and nobody outside the project has audited the code. See [SECURITY.md](SECURITY.md).

## Learn

1. [For business owners](guides/business-owners.md)
2. [Learn Omnifrax in six short lessons](guides/learn.md)
3. [The language](guides/language.md)
4. [The JSON layout](guides/json-schema.md)
5. [File formats](guides/file-formats.md)
6. [The libraries](guides/libraries.md)
7. [Words, voice and gestures](guides/text-and-gestures.md)
8. [Moving old code](guides/moving-old-code.md), one file or a whole project
9. [Real projects, brought in](guides/real-projects.md)
10. [Making every part known](guides/known-parts.md): what isn't converted, and the plan for it
11. [One Omnifrax to many languages](guides/one-to-many.md)
12. [Devices](guides/devices.md)
13. [Glasses, parallel views and holographic displays](guides/glasses.md)
14. [Responsible AI and rules](guides/responsible-ai.md)
15. [Hybrid DSA](guides/hybrid-dsa.md)
16. [Performance](guides/performance.md)
17. [Put it on GitHub and GitHub Pages](guides/publish-on-github.md)
18. [How it is built](guides/how-it-is-built.md)

Every guide is also [a page on the website](https://spacetechbusiness.github.io/omnifrax/guides/), with each business starter in plain words.

[Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changes](CHANGELOG.md) · [Benchmarks](BENCHMARKS.md)

## License

Apache-2.0. Copyright 2026 Kumaran Kanniappan. Parts by others are listed in [NOTICE](NOTICE).
