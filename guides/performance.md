# Performance

How fast Omnifrax 0.2 is, why, and what that means for an app you build with it.

## The numbers

<!-- speed -->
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

*Medians on one laptop (13th Gen Intel Core i3-1305U, 6 cores, 15.7 GB, Windows 11, Node 24.18.1), the two versions taking turns.*
<!-- /speed -->

[Every measurement, how it was made, and where it isn't faster](../BENCHMARKS.md)

## Why it is faster

**Saving a record doesn't touch the others.** In 0.1.0, every new record was checked against every other record, every record was copied to save it, and each total was worked out again from the start. So each new record took a little longer than the one before, and 3,000 records took seconds instead of milliseconds. In 0.2.0 a field that must be unique, such as a booked time, has an index; what is saved is kept instead of copied; and totals are added to as records come in. The thousandth record takes as long as the first.

**The server gets the same gains.** It keeps its records in the same store, so a new record costs it as little. A total that the server is asked for is already known, and a list copies only the records it sends, where 0.1.0 copied every record to look through them.

**Number columns answer from what they keep.** A column of numbers that follow rules, such as ticket numbers or a meter that climbs, is kept as those rules, not as the numbers ([Hybrid DSA](hybrid-dsa.md)). In 0.2.0 it can answer *the k-th smallest* and *how many are up to x* with a little arithmetic on the rules, without writing out a single value. A column that follows no rule sorts a copy when it is first asked for the k-th smallest, or asked a second time how many are up to x, and keeps that copy for the questions after.

**Checking a document is quicker.** Each document is checked against the JSON layout before it is approved, built or written out. The checker now remembers the patterns and references it has already prepared, and it rules out a choice of shapes by its kind before it tries one. That is why moving old code and writing code out got faster too.

## What this means for your app

- Everyday work, such as adding a booking, showing a list or a total, or signing in, takes microseconds to a few milliseconds on a laptop. The network and the phone take longer than Omnifrax does.
- A server keeps its records in memory and in one file. Saving to the file waits for the disk: 2 to 3 ms for each record on the laptop these numbers come from. That is plenty for a shop, a clinic or a school. For many records a second, a database is the way, and it is on the [roadmap](../ROADMAP.md).
- A page that runs the backend inside the browser, such as the studio, uses the same code. A phone is slower than a laptop, but the work for each record is the same small amount.

## Where the plain way is still faster

A plain JavaScript array with a running total answers the total of a stretch in about 10 ns, faster than a column that keeps rules and works the total out exactly. When the numbers never change and memory doesn't matter, the plain array is the better choice. [BENCHMARKS.md](../BENCHMARKS.md#where-plain-javascript-is-faster) has the details, and the few measurements where 0.2.0 isn't faster.

## Measure it yourself

```
npm run bench -- --before path/to/omnifrax-0.1.0
node bench/report.js
```

The two versions take turns in one process, so a computer that warms up and slows down affects both alike. `npm run bench` alone measures just this copy.
