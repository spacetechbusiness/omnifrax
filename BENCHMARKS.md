# Benchmarks

Omnifrax 0.2.0 against 0.1.0: the same work, on the same computer, in the same run.

<!-- Made by node bench/report.js from bench/results/compare.json. Change those, not this page. -->

![How long each task takes in 0.1.0 and 0.2.0. Further left is faster.](docs/media/speed.svg)

## The headline

| Work | 0.1.0 | 0.2.0 | Faster |
| --- | ---: | ---: | ---: |
| Find a ticket number by its rank, among a million | 143 µs | 27.5 ns | 5,185× |
| A new list of a million meter readings: its first 3 rank questions | 368 ms | 5.58 ms | 66× |
| Add a price, then show the new total: 200 times, among 10,000 | 1.83 s | 107 µs | 17,055× |
| Save 3,000 records | 14.2 s | 62.1 ms | 230× |
| 1,000 people send a form to the server | 2.79 s | 15.3 ms | 183× |
| A live dashboard: 500 new records, each shown at once | 1.44 s | 9.27 ms | 155× |
| The server adds up 1,000 records | 479 µs | 2.14 µs | 224× |
| Find one record by its id, among 10,000 | 116 µs | 958 ns | 121× |
| Move 87 lines of Python into Omnifrax | 28.2 ms | 5.2 ms | 5.4× |
| Write that program out again as Java | 20.3 ms | 1.76 ms | 12× |

## How it was measured

- **The computer**: 13th Gen Intel Core i3-1305U, 6 cores, 15.7 GB, Windows 11, Node 24.18.1. One laptop, plugged in. Phones and other computers give other times. Compare the versions with each other, not with your own machine.
- **Taking turns.** Both versions are loaded in one Node process. For every measurement they take turns run by run, 0.1.0, 0.2.0, 0.2.0, 0.1.0 and so on, so a laptop that warms up and slows down slows both alike.
- **Medians.** Each time is the middle of 7 timed runs, 9 for the logic engine and 3 for the slowest work. Each run repeats the work until it has taken at least 60 ms, and the time is per piece of work. A first call that is not timed comes before, so a one-time setup is not counted as the cost of every call. Where that setup matters, the notes below say so.
- **The same data.** Every list of numbers and every record comes from a seeded generator, so both versions see exactly the same values.
- **How even it is.** The logic engine is the same code in both versions. Its first three programs came out at 1.06×, 1.08×, 1.13×, so differences of up to 13% happen here with no change to the code. The tables call anything within 10% "about the same", and a gain of less than 13% is best read as about the same too.
- **Measure it yourself**: `npm run bench -- --before path/to/omnifrax-0.1.0`, then `node bench/report.js`. The raw numbers, with the slowest and fastest run of each, are in [bench/results/compare.json](bench/results/compare.json).

## The data store

`omnifrax_nosql.js`, in memory unless it says so. 0.1.0 copied every record to save one, checked a field that must be unique against every record, and made each number column again after a change. 0.2.0 keeps an index for each unique field, adds to number columns in place, and keeps what it saves instead of copying it.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| insert 1000 (memory) | 810 ms | 8.85 ms | 92× faster |
| insert 3000 (memory) | 14.2 s | 62.1 ms | 230× faster |
| dashboard: insert + total x500 | 341 ms | 5.95 ms | 57× faster |
| dashboard: insert + total x1000 | 1.45 s | 12.6 ms | 115× faster |
| insert 500 (file on disk) | 1.74 s | 1.23 s | 1.4× faster |
| find amount >= x, 50 rows (n=10000) | 13.6 ms | 3.45 ms | 3.9× faster |
| get by id (n=10000) | 116 µs | 958 ns | 121× faster |
| count with filter (n=10000) | 9.26 ms | 695 µs | 13× faster |
| total, first after a change (n=10000) | 10.6 ms | 1.6 ms | 6.6× faster |
| total, asked again (n=10000) | 142 ns | 70.6 ns | 2.0× faster |

## The backend

`omnifrax_backend.js`, asked directly, without a network, so the times are its own. Each request goes through the same checks as on a server: the role, the fields, the limits and the audit log.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| start (checks approval, hashes codes) | 59.2 ms | 58 ms | about the same |
| GET /api/app | 13 µs | 11.7 µs | 1.1× faster |
| POST /api/data x1000 (new backend each run) | 2.79 s | 15.3 ms | 183× faster |
| GET /api/total (1000 records) | 479 µs | 2.14 µs | 224× faster |
| GET /api/data list (1000 records) | 2.1 ms | 191 µs | 11× faster |
| live dashboard: POST then GET total x500 | 1.44 s | 9.27 ms | 155× faster |

## Moving old code

From the samples in `examples/old-code` to a checked Omnifrax document. Most of the gain is in checking the document against the JSON layout: 0.2.0 remembers compiled patterns and references, and rules out a choice of shapes by its kind before it tries one.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| Bank.java (127 lines) | 25.8 ms | 11.3 ms | 2.3× faster |
| clinic.html (54 lines) | 2.19 ms | 1.51 ms | 1.4× faster |
| invoice.php (84 lines) | 22.5 ms | 5.51 ms | 4.1× faster |
| library.py (87 lines) | 28.2 ms | 5.2 ms | 5.4× faster |
| payroll.cob (64 lines) | 9.95 ms | 2.06 ms | 4.8× faster |
| readings.c (80 lines) | 18.2 ms | 4.75 ms | 3.8× faster |
| shop.js (74 lines) | 12.5 ms | 3.8 ms | 3.3× faster |
| shop.sql (23 lines) | 320 µs | 172 µs | 1.9× faster |
| tables.bas (35 lines) | 8.52 ms | 2.05 ms | 4.2× faster |

## Writing code out

From an approved document. Each one is checked against the layout again before anything is written, so the faster check shows here too.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| library.py as javascript | 19 ms | 2.04 ms | 9.3× faster |
| library.py as python | 18.6 ms | 1.65 ms | 11× faster |
| library.py as java | 20.3 ms | 1.76 ms | 12× faster |
| clinic as html | 683 µs | 498 µs | 1.4× faster |
| clinic as sql | 443 µs | 383 µs | 1.2× faster |
| clinic as Omnifrax code and back | 412 µs | 276 µs | 1.5× faster |

## Approval

The SHA-256 fingerprint of the clinic app.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| fingerprint of the clinic app | 229 µs | 236 µs | about the same |

## Words to JSON

Four sentences, from a short one to a long one with rules.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| a sentence to JSON (average of 4) | 344 µs | 329 µs | about the same |

## The logic engine

The engine is the same code in both versions, so these rows also show how even the turns are. The last program asks the hybrid columns its questions, and they got faster.

| Work | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| loop 300k turns | 90.6 ms | 85.5 ms | about the same |
| recursion fib(22) | 19.3 ms | 17.8 ms | about the same |
| lists and text | 43.2 ms | 38.3 ms | 1.1× faster |
| hybrid words over 20k numbers | 248 ms | 54.5 ms | 4.6× faster |

## Hybrid DSA

A column of numbers is an `OmniColumn`. When the numbers follow rules, it keeps the rules instead of the values, and answers from them. Otherwise it keeps the values. See [Hybrid DSA](guides/hybrid-dsa.md).

**What a column of 1,000,000 values keeps.** The same in both versions: they find the same rules.

| Values | Kept as | Numbers kept |
| --- | ---: | ---: |
| One rule from start to end: 5, 8, 11, 14 and so on, like ticket numbers | rules | 4 |
| Meter readings: long runs that each climb by their own amount, and a few odd readings | rules | 5,630 |
| A counter that starts again at 0 every 1,000 values | rules | 4,000 |
| Stages that double, 1, 2, 4 and up to 2^30, again and again | rules | 129,036 |
| Prices in hundredths with no pattern at all, as most money columns are | the values | 1,000,000 |
| A steady climb with noise on top: close to a rule, but never on it | the values | 1,000,000 |

**How much faster, at 1,000,000 values.**

| Values | Make the column | Total | Total of a stretch | One value | How many are up to x | k-th smallest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| steps | 31× | 7.4× | 1.1× | about the same | 41× | 5,185× |
| meter | 25× | 44× | about the same | about the same | 106× | 396× |
| sawtooth | 26× | 20× | 1.1× | about the same | 64× | 41,529× |
| doubling | 3.8× | 21× | about the same | 1.2× | 244,725× | 7.3 million× |
| cents | 15× | 3.0× | 4.7× | about the same | 862× | 15 million× |
| noisy | 11× | 2.9× | 4.6× | about the same | 489× | 1.2 million× |

**The first questions.** The times above are for questions asked again and again. A new column of 1,000,000 values, asked its first three k-th smallest questions, with everything it makes for them counted:

| Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: |
| steps | 718 µs | 56 µs | 13× faster |
| meter | 368 ms | 5.58 ms | 66× faster |
| sawtooth | 104 ms | 1.12 ms | 93× faster |
| doubling | 797 ms | 401 ms | 2.0× faster |
| cents | 3.35 s | 407 ms | 8.2× faster |
| noisy | 468 ms | 77.3 ms | 6.1× faster |

Evenly spaced runs answer with arithmetic from the first question, and a few other rules are asked directly. Many other rules, and plain values, make a sorted copy first, which is where a first question costs most.

Every size and every time, by kind of column:

<details><summary><b>steps</b>: One rule from start to end: 5, 8, 11, 14 and so on, like ticket numbers</summary>

| Work | Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: | ---: |
| Make the column | 1,000 | 54.8 µs | 3.82 µs | 14× faster |
| Make the column | 10,000 | 1.14 ms | 81.8 µs | 14× faster |
| Make the column | 100,000 | 15.8 ms | 632 µs | 25× faster |
| Make the column | 1,000,000 | 186 ms | 6 ms | 31× faster |
| Total | 1,000 | 251 ns | 24.3 ns | 10× faster |
| Total | 10,000 | 352 ns | 33.4 ns | 11× faster |
| Total | 100,000 | 584 ns | 88 ns | 6.6× faster |
| Total | 1,000,000 | 550 ns | 74.8 ns | 7.4× faster |
| Total of a stretch | 1,000 | 267 ns | 215 ns | 1.2× faster |
| Total of a stretch | 10,000 | 451 ns | 324 ns | 1.4× faster |
| Total of a stretch | 100,000 | 459 ns | 391 ns | 1.2× faster |
| Total of a stretch | 1,000,000 | 422 ns | 370 ns | 1.1× faster |
| One value | 1,000 | 84.1 ns | 82.2 ns | about the same |
| One value | 10,000 | 133 ns | 105 ns | 1.3× faster |
| One value | 100,000 | 93 ns | 96.6 ns | about the same |
| One value | 1,000,000 | 69.7 ns | 66.4 ns | about the same |
| How many are up to x | 1,000 | 825 ns | 74.8 ns | 11× faster |
| How many are up to x | 10,000 | 1.11 µs | 114 ns | 9.8× faster |
| How many are up to x | 100,000 | 1.42 µs | 209 ns | 6.8× faster |
| How many are up to x | 1,000,000 | 1.37 µs | 33.6 ns | 41× faster |
| k-th smallest | 1,000 | 85.7 µs | 19.9 ns | 4,313× faster |
| k-th smallest | 10,000 | 69.6 µs | 22.9 ns | 3,048× faster |
| k-th smallest | 100,000 | 108 µs | 22.4 ns | 4,803× faster |
| k-th smallest | 1,000,000 | 143 µs | 27.5 ns | 5,185× faster |
| Add one, then total, ×200 | 1,000 | 19.9 ms | 530 µs | 37× faster |
| Add one, then total, ×200 | 10,000 | 131 ms | 110 µs | 1,190× faster |

</details>

<details><summary><b>meter</b>: Meter readings: long runs that each climb by their own amount, and a few odd readings</summary>

| Work | Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: | ---: |
| Make the column | 1,000 | 73.6 µs | 5.72 µs | 13× faster |
| Make the column | 10,000 | 593 µs | 50.7 µs | 12× faster |
| Make the column | 100,000 | 7.42 ms | 421 µs | 18× faster |
| Make the column | 1,000,000 | 137 ms | 5.39 ms | 25× faster |
| Total | 1,000 | 841 ns | 40 ns | 21× faster |
| Total | 10,000 | 1.4 µs | 38.7 ns | 36× faster |
| Total | 100,000 | 1.73 µs | 46.6 ns | 37× faster |
| Total | 1,000,000 | 2.32 µs | 52.5 ns | 44× faster |
| Total of a stretch | 1,000 | 575 ns | 499 ns | 1.2× faster |
| Total of a stretch | 10,000 | 852 ns | 751 ns | 1.1× faster |
| Total of a stretch | 100,000 | 1.07 µs | 971 ns | about the same |
| Total of a stretch | 1,000,000 | 1.36 µs | 1.25 µs | about the same |
| One value | 1,000 | 83 ns | 78.6 ns | about the same |
| One value | 10,000 | 109 ns | 98.8 ns | 1.1× faster |
| One value | 100,000 | 151 ns | 152 ns | about the same |
| One value | 1,000,000 | 207 ns | 202 ns | about the same |
| How many are up to x | 1,000 | 1.05 µs | 76.3 ns | 14× faster |
| How many are up to x | 10,000 | 6.08 µs | 90.4 ns | 67× faster |
| How many are up to x | 100,000 | 61.2 µs | 121 ns | 505× faster |
| How many are up to x | 1,000,000 | 602 µs | 5.69 µs | 106× faster |
| k-th smallest | 1,000 | 79.9 µs | 19.3 ns | 4,136× faster |
| k-th smallest | 10,000 | 490 µs | 18.5 ns | 26,454× faster |
| k-th smallest | 100,000 | 5.73 ms | 20.7 ns | 276,283× faster |
| k-th smallest | 1,000,000 | 57.1 ms | 144 µs | 396× faster |
| Add one, then total, ×200 | 1,000 | 11.8 ms | 207 µs | 57× faster |
| Add one, then total, ×200 | 10,000 | 128 ms | 121 µs | 1,066× faster |

</details>

<details><summary><b>sawtooth</b>: A counter that starts again at 0 every 1,000 values</summary>

| Work | Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: | ---: |
| Make the column | 1,000 | 57.9 µs | 4.8 µs | 12× faster |
| Make the column | 10,000 | 561 µs | 49.7 µs | 11× faster |
| Make the column | 100,000 | 7.77 ms | 447 µs | 17× faster |
| Make the column | 1,000,000 | 110 ms | 4.31 ms | 26× faster |
| Total | 1,000 | 337 ns | 39.3 ns | 8.6× faster |
| Total | 10,000 | 712 ns | 38.6 ns | 18× faster |
| Total | 100,000 | 737 ns | 40.5 ns | 18× faster |
| Total | 1,000,000 | 760 ns | 37.4 ns | 20× faster |
| Total of a stretch | 1,000 | 341 ns | 285 ns | 1.2× faster |
| Total of a stretch | 10,000 | 712 ns | 601 ns | 1.2× faster |
| Total of a stretch | 100,000 | 850 ns | 787 ns | about the same |
| Total of a stretch | 1,000,000 | 1.35 µs | 1.19 µs | 1.1× faster |
| One value | 1,000 | 68.9 ns | 65.6 ns | about the same |
| One value | 10,000 | 108 ns | 104 ns | about the same |
| One value | 100,000 | 159 ns | 155 ns | about the same |
| One value | 1,000,000 | 210 ns | 194 ns | about the same |
| How many are up to x | 1,000 | 730 ns | 74.8 ns | 9.8× faster |
| How many are up to x | 10,000 | 6.18 µs | 85.1 ns | 73× faster |
| How many are up to x | 100,000 | 68 µs | 107 ns | 633× faster |
| How many are up to x | 1,000,000 | 547 µs | 8.53 µs | 64× faster |
| k-th smallest | 1,000 | 59.6 µs | 18.4 ns | 3,241× faster |
| k-th smallest | 10,000 | 330 µs | 21.7 ns | 15,192× faster |
| k-th smallest | 100,000 | 1.98 ms | 21.5 ns | 92,301× faster |
| k-th smallest | 1,000,000 | 14.4 ms | 347 ns | 41,529× faster |
| Add one, then total, ×200 | 1,000 | 11.1 ms | 82 µs | 135× faster |
| Add one, then total, ×200 | 10,000 | 130 ms | 115 µs | 1,124× faster |

</details>

<details><summary><b>doubling</b>: Stages that double, 1, 2, 4 and up to 2^30, again and again</summary>

| Work | Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: | ---: |
| Make the column | 1,000 | 68.6 µs | 34.5 µs | 2.0× faster |
| Make the column | 10,000 | 715 µs | 330 µs | 2.2× faster |
| Make the column | 100,000 | 14.5 ms | 5.56 ms | 2.6× faster |
| Make the column | 1,000,000 | 284 ms | 75.8 ms | 3.8× faster |
| Total | 1,000 | 860 ns | 45 ns | 19× faster |
| Total | 10,000 | 988 ns | 49.2 ns | 20× faster |
| Total | 100,000 | 1.97 µs | 96.9 ns | 20× faster |
| Total | 1,000,000 | 1.74 µs | 82.6 ns | 21× faster |
| Total of a stretch | 1,000 | 932 ns | 874 ns | about the same |
| Total of a stretch | 10,000 | 1.21 µs | 1.12 µs | about the same |
| Total of a stretch | 100,000 | 2.63 µs | 2.47 µs | about the same |
| Total of a stretch | 1,000,000 | 3.08 µs | 2.91 µs | about the same |
| One value | 1,000 | 144 ns | 146 ns | about the same |
| One value | 10,000 | 203 ns | 207 ns | about the same |
| One value | 100,000 | 563 ns | 395 ns | 1.4× faster |
| One value | 1,000,000 | 1.07 µs | 891 ns | 1.2× faster |
| How many are up to x | 1,000 | 22.3 µs | 22.8 µs | about the same |
| How many are up to x | 10,000 | 195 µs | 64.3 ns | 3,034× faster |
| How many are up to x | 100,000 | 3.03 ms | 102 ns | 29,558× faster |
| How many are up to x | 1,000,000 | 25.3 ms | 103 ns | 244,725× faster |
| k-th smallest | 1,000 | 293 µs | 291 µs | about the same |
| k-th smallest | 10,000 | 2.48 ms | 22.1 ns | 112,156× faster |
| k-th smallest | 100,000 | 40.6 ms | 43.9 ns | 926,054× faster |
| k-th smallest | 1,000,000 | 781 ms | 107 ns | 7.3 million× faster |
| Add one, then total, ×200 | 1,000 | 15.4 ms | 251 µs | 61× faster |
| Add one, then total, ×200 | 10,000 | 329 ms | 1.05 ms | 315× faster |

</details>

<details><summary><b>cents</b>: Prices in hundredths with no pattern at all, as most money columns are</summary>

| Work | Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: | ---: |
| Make the column | 1,000 | 1.68 ms | 95.1 µs | 18× faster |
| Make the column | 10,000 | 11.1 ms | 603 µs | 18× faster |
| Make the column | 100,000 | 114 ms | 5.98 ms | 19× faster |
| Make the column | 1,000,000 | 1.34 s | 91.3 ms | 15× faster |
| Total | 1,000 | 179 ns | 56.9 ns | 3.1× faster |
| Total | 10,000 | 125 ns | 41 ns | 3.0× faster |
| Total | 100,000 | 159 ns | 45.4 ns | 3.5× faster |
| Total | 1,000,000 | 186 ns | 60.9 ns | 3.0× faster |
| Total of a stretch | 1,000 | 280 ns | 114 ns | 2.5× faster |
| Total of a stretch | 10,000 | 198 ns | 56.8 ns | 3.5× faster |
| Total of a stretch | 100,000 | 151 ns | 57.5 ns | 2.6× faster |
| Total of a stretch | 1,000,000 | 295 ns | 62.7 ns | 4.7× faster |
| One value | 1,000 | 52.8 ns | 50 ns | about the same |
| One value | 10,000 | 30.6 ns | 30.9 ns | about the same |
| One value | 100,000 | 20.5 ns | 21.8 ns | about the same |
| One value | 1,000,000 | 23.1 ns | 24 ns | about the same |
| How many are up to x | 1,000 | 37.9 µs | 190 ns | 200× faster |
| How many are up to x | 10,000 | 95.7 µs | 146 ns | 656× faster |
| How many are up to x | 100,000 | 1.62 ms | 168 ns | 9,618× faster |
| How many are up to x | 1,000,000 | 3.36 ms | 3.9 µs | 862× faster |
| k-th smallest | 1,000 | 307 µs | 52.4 ns | 5,853× faster |
| k-th smallest | 10,000 | 3.02 ms | 37.2 ns | 81,225× faster |
| k-th smallest | 100,000 | 32.4 ms | 30.6 ns | 1.1 million× faster |
| k-th smallest | 1,000,000 | 450 ms | 29.3 ns | 15 million× faster |
| Add one, then total, ×200 | 1,000 | 189 ms | 87.6 µs | 2,160× faster |
| Add one, then total, ×200 | 10,000 | 1.83 s | 107 µs | 17,055× faster |

</details>

<details><summary><b>noisy</b>: A steady climb with noise on top: close to a rule, but never on it</summary>

| Work | Values | 0.1.0 | 0.2.0 | Change |
| --- | ---: | ---: | ---: | ---: |
| Make the column | 1,000 | 564 µs | 40.5 µs | 14× faster |
| Make the column | 10,000 | 11.6 ms | 1.1 ms | 11× faster |
| Make the column | 100,000 | 92.7 ms | 6.29 ms | 15× faster |
| Make the column | 1,000,000 | 1.36 s | 126 ms | 11× faster |
| Total | 1,000 | 92.4 ns | 34.9 ns | 2.6× faster |
| Total | 10,000 | 333 ns | 118 ns | 2.8× faster |
| Total | 100,000 | 164 ns | 49.2 ns | 3.3× faster |
| Total | 1,000,000 | 153 ns | 52.5 ns | 2.9× faster |
| Total of a stretch | 1,000 | 92.8 ns | 33.5 ns | 2.8× faster |
| Total of a stretch | 10,000 | 290 ns | 93.8 ns | 3.1× faster |
| Total of a stretch | 100,000 | 152 ns | 54.1 ns | 2.8× faster |
| Total of a stretch | 1,000,000 | 231 ns | 50.2 ns | 4.6× faster |
| One value | 1,000 | 18.7 ns | 18.2 ns | about the same |
| One value | 10,000 | 47.6 ns | 49.6 ns | about the same |
| One value | 100,000 | 21.6 ns | 21.8 ns | about the same |
| One value | 1,000,000 | 26.3 ns | 24.4 ns | about the same |
| How many are up to x | 1,000 | 4.05 µs | 81.7 ns | 50× faster |
| How many are up to x | 10,000 | 85.6 µs | 252 ns | 340× faster |
| How many are up to x | 100,000 | 1.51 ms | 300 ns | 5,032× faster |
| How many are up to x | 1,000,000 | 3.42 ms | 7 µs | 489× faster |
| k-th smallest | 1,000 | 104 µs | 51.6 ns | 2,005× faster |
| k-th smallest | 10,000 | 1.87 ms | 120 ns | 15,666× faster |
| k-th smallest | 100,000 | 10.7 ms | 55.7 ns | 191,985× faster |
| k-th smallest | 1,000,000 | 70.3 ms | 59.3 ns | 1.2 million× faster |
| Add one, then total, ×200 | 1,000 | 162 ms | 50 µs | 3,238× faster |
| Add one, then total, ×200 | 10,000 | 2.06 s | 115 µs | 17,946× faster |

</details>


## Where plain JavaScript is faster

The same questions, asked of a plain JavaScript array. Measured once, because they don't depend on the version.

| Work | Time |
| --- | ---: |
| array loop total n=10000 | 7.4 µs |
| prefix-sum range total n=10000 | 9.09 ns |
| sort copy, then k-th n=10000 | 437 µs |
| filter count up to n=10000 | 286 µs |
| array loop total n=100000 | 103 µs |
| prefix-sum range total n=100000 | 17 ns |
| sort copy, then k-th n=100000 | 4.97 ms |
| filter count up to n=100000 | 2.3 ms |
| array loop total n=1000000 | 948 µs |
| prefix-sum range total n=1000000 | 31.8 ns |
| sort copy, then k-th n=1000000 | 79.4 ms |
| filter count up to n=1000000 | 34.7 ms |

- **A total of a stretch**: an array of running totals answers in 31.8 ns. An `OmniColumn` takes 50.2 ns to 62.7 ns when it keeps the values, and 370 ns to 2.91 µs when it keeps rules, because it works the total out from the rules, exactly. When memory doesn't matter and the numbers never change, a plain array of running totals is the faster way.
- **k-th smallest and counting up to x**, asked once: sorting a copy takes 79.4 ms and counting with `filter` 34.7 ms for 1,000,000 values. A column that keeps the values does about the same work the first time it is asked. After that it keeps a sorted copy, so later questions are quick. A column of evenly spaced runs needs no copy, unless it is asked very often.

## Where 0.2.0 is not faster

Of 199 measurements, 165 are faster, 34 are about the same (within 10% either way), and none is slower.

## Size

The four libraries and the page scripts, as a browser downloads them. They grew with the new features: the holographic panels in the frontend, the audit check and a plain-JavaScript SHA-256 for `http://` pages in the backend, and indexes in the store. The studio grew most: starters, file formats, plain-words pages, and whole projects with the lexicon of 109 languages, which is 64 KB of it gzipped. Its page script draws the Omni layers.

| File | 0.1.0 gzip | 0.2.0 gzip | 0.2.0 brotli | Added |
| --- | ---: | ---: | ---: | ---: |
| `omnifrax_frontend.js` | 79.7 KB | 81.9 KB | 71.1 KB | +2.3 KB |
| `omnifrax_backend.js` | 33.5 KB | 40.0 KB | 35.5 KB | +6.5 KB |
| `omnifrax_nosql.js` | 13.0 KB | 17.2 KB | 15.6 KB | +4.2 KB |
| `omnifrax_studio.js` | 171.1 KB | 274.3 KB | 232.5 KB | +103.1 KB |
| `studio.js` | 7.3 KB | 25.4 KB | 22.2 KB | +18.1 KB |
| `glasses.js` | 0.4 KB | 0.4 KB | 0.3 KB | +0.0 KB |
| `holo.js` | new | 0.7 KB | 0.6 KB |  |

## Notes

- **0.1.0 counted k from 0 by mistake.** Asked for the k-th smallest value, it gave the next one up, and it failed for the largest. 0.2.0 counts from 1. The benchmark only asks for places below the largest, so both versions do the same work. For the same reason the last logic program prints 3869193 in 0.1.0 and 3869073 in 0.2.0: each of its 40 questions got the next value up, 3 higher.
- **The first question.** A column that keeps its values counts its first *how many are up to x* without sorting. Its first k-th smallest, or a second count, sorts a copy, which costs about as much as sorting in plain JavaScript. A column of more than 64 rules that aren't all evenly spaced runs makes the copy at its first question, and a column of runs makes one only after many questions, once they have cost as much as the copy would. A new value drops the copy. The section on first questions above shows these costs, and the tables after it the questions that follow. A column of rules also works out its index of sums the first time it is asked for the total of a stretch.
- **Saving to a file.** Each insert waits until its record is on the disk. Both versions write the same way, so the disk sets the pace and the times are close.
- **Why taking turns matters.** Measured one after the other, minutes apart, 0.2.0 first looked up to 2.6 times slower than 0.1.0 in a few cases that are, measured fairly, the same or faster. A laptop that has been busy for minutes is slower.
