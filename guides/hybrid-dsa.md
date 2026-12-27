# Hybrid DSA

DSA means data structures and algorithms. Omnifrax has one built in: `multiomniandrometocs`, an open-source library by the maker of Omnifrax.

It looks for rules in a list of numbers. The list 5, 8, 11, 14, 17 can be kept as *start at 5, add 3, 5 values*. A list can have several such pieces, with odd values kept on the side. Every value comes back exactly.

From those rules it can answer some questions without going through the whole list: any one value, the total of a stretch, the k-th smallest, and how many are up to a limit.

## Where Omnifrax uses it

- **In the data library.** Number columns are `OmniColumn`s. `store.collection('spend').total('amount')` uses one. Money is counted in hundredths, so totals are exact.
- **In the language:**

```
app "Rules in numbers"

when started
  set list to range(5, 3005, 3)
  show omni_rules(list)
  show omni_total(list), omni_kth(list, 10), omni_count_up_to(list, 100)
end
```

- **In your own code:**

```js
import { OmniColumn } from './omnifrax_nosql.js';
const c = new OmniColumn([5, 8, 11, 14, 17, 20, 23, 26]);
c.value(3);        // 14, the value at place 3, counted from 0
c.total(0, 4);     // 38, the total of places 0 to 3
c.kthSmallest(2);  // 8, the 2nd smallest, counted from 1
c.countUpTo(20);   // 6 values are 20 or less
c.append(29);      // added in place: the rule grows by one
c.footprint();     // { kind: 'rules', segments: 1, exceptions: 0, numbers: 4 }
c.rules();         // ['start at 5, add 3, 9 values']
```

## How it answers

- **Totals.** From the rules, exactly, without the values. The total of the whole column is kept and added to as values come in. A total too large for an ordinary JavaScript number comes back as a `BigInt`, so no digit is lost.
- **The k-th smallest and how many are up to x.** When the rules are runs that climb, fall or stay level by a fixed step, up to 4,096 of them, the answer is worked out with a little arithmetic on each run: no value is written out and nothing is sorted. Other rules, up to 64 of them, are answered by the library from the rules. Anything else makes a sorted copy once and keeps it, except that values without a rule count their first *how many are up to x* directly. A column of runs that is asked very often also keeps a copy, once the questions have cost about as much as making it. A new value drops the copy.
- **Adding values.** `append` adds in place. A value that continues the last rule makes it one longer; another one starts a new rule. When the rules stop being shorter than the values, the column keeps the values instead.
- **Exact.** Every answer is exact for whole numbers, and each answer is checked against a plain sorted list in thousands of random tests (`tests/dsa.test.js`).

0.1.0 counted k from 0 in `kthSmallest`, so it gave the next value up. 0.2.0 counts from 1, as this page always said.

## When it helps

It fits numbers that follow rules, such as steps, counters and regular readings. For numbers without a pattern it finds nothing to shorten, and Omnifrax then keeps the plain list. It isn't a general way to make every kind of data smaller.

How fast each kind of column is, and where a plain JavaScript array is faster: [Performance](performance.md) and [BENCHMARKS.md](../BENCHMARKS.md#hybrid-dsa).
