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
c.value(3); c.total(0, 4); c.kthSmallest(2); c.countUpTo(20); c.rules();
```

## When it helps

It fits numbers that follow rules, such as steps, counters and regular readings. For numbers without a pattern it finds nothing to shorten, and Omnifrax then keeps the plain list. It isn't a general way to make every kind of data smaller.
