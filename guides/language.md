# The language

Omnifrax code and the JSON say exactly the same. You can turn one into the other without losing anything. Most people never need to write the code: it is there so that a person can read it.

A line that starts with `#` is a remark. Every block ends with `end`.

## An app

```
app "Green Leaf Clinic"
  about "Bookings for a small clinic"
  for web, glasses_meta
  language en
end

roles staff
```

`for` names the displays: `web` (phones and computers), `glasses_meta`, `glasses_google`, and `holographic` (floating panels for headsets and holographic displays).

## Data

```
data bookings "Bookings"
  field name: text; required; personal; at most 120 letters
  field phone: phone; personal; only staff
  field time: choice of "10:00", "11:00"; required
  one per time
  anyone can add
  staff can see, change, remove
  keep 90 days
  before adding run check_booking
  start with {"name":"Asha","time":"10:00"}
end
```

Types: `text`, `long_text`, `number`, `whole`, `money`, `yes_no`, `date`, `time`, `date_time`, `email`, `phone`, `link`, `choice`, `rating`.

- `personal` marks a detail about a person. `sensitive` marks health, belief, money trouble and the like.
- `only staff` means that nobody else ever gets this field from the server.
- `one per time` refuses a second record with the same time.
- `before adding run` names a function of yours. If it gives back a text, the record is refused with that text.

## Screens and views

```
screen home "Book"
  heading "Welcome"
  text "Pick a time that suits you."
  form bookings asks name, phone, time button "Book" thanks "Thank you."
end

screen desk "Bookings"
  for staff
  list bookings shows name, phone, time
end

view visitor for anyone on web shows home
view dentist for staff on glasses_meta shows desk
```

Views are how two people see the same app differently at the same moment. Without views, everyone gets the screens their role allows.

## Logic

```
to grade with mark
  if mark >= 80
    give back "very good"
  otherwise if mark >= 40
    give back "passed"
  otherwise
    give back "try again"
  end
end

when started
  set marks to {Asha: 91, Ravi: 35}
  for each name in keys(marks)
    show name, grade(marks[name])
  end
end
```

| Write | It does |
| --- | --- |
| `set x to 5` | Keeps a value. `set a, b to [1, 2]` fills two names |
| `show x, y` | Writes a line, with a space between |
| `write x` | Writes without a new line |
| `if` … `otherwise if` … `otherwise` … `end` | Chooses |
| `for each x in list` … `end` | Goes through a list, the letters of a text or the keys of a record |
| `repeat while test` … `end` | Repeats. `after each turn` steps run at the end of every turn |
| `repeat once, then while test` … `end` | Runs once before the test |
| `stop loop`, `next turn` | Leaves the loop, or goes to its next turn |
| `give back x`, `stop here` | Leaves a function |
| `do add(list, 5)` | Runs something for its effect |
| `try` … `if it fails as problem` … `end` | Carries on after an error |
| `fail with "text"` | Makes an error |
| `share total` | Lets a function change a name that lives outside it |
| `stop program` | Ends everything |

Values: `5`, `2.5`, `"text"`, `true`, `false`, `nothing`, `[1, 2]`, `{name: "Asha", age: 30}`.

Sums: `+ - * / ^`. Tests: `is`, `is not`, `<`, `<=`, `>`, `>=`, `in`, `and`, `or`, `not`. Whole numbers stay exact, however large.

Short forms: `(1 if ready otherwise 0)` and `(given x: x * 2)`, a little function to hand over, as in `map(list, (given x: x * 2))`.

## Kinds of things

```
kind Account
  when created with owner, start = 0
    set my.owner to owner
    set my.total to start
  end
  to add with amount
    set my.total to my.total + amount
    give back my.total
  end
end

when started
  set a to new Account("Asha", 10)
  show a.add(5), a.owner
end
```

## Words that are built in

Counting places starts at 0. A place of -1 is the last one.

**Text:** upper, lower, capital, title_case, trim, trim_start, trim_end, split, join, replace, replace_first, contains, starts_with, ends_with, position, last_position, part, letters, repeat_text, pad_left, pad_right, pad_center, code_of, letter_of, is_digits, is_letters, is_letters_or_digits, is_spaces, is_capitals, is_small_letters, to_text, with_commas, format

**Numbers:** to_number, to_whole, is_number, round, round_even, round_half_up, round_written, decimals, decimals_even, decimals_written, as_decimal, floor, ceiling, whole, abs, sign, square_root, log, log10, exp, sine, cosine, tangent, arc_tangent, divide_whole, divide_floor, remainder, modulo, smallest, largest, sum, random, random_whole, bits_and, bits_or, bits_xor

**Lists:** length, range, add, add_all, insert_at, remove_at, remove_first, remove_last, remove_value, empty, copy, fill, repeat_list, sort, sorted, sort_with, reverse, reversed, map, filter, reduce, find, any, all, count_of, unique, numbered, pairs, to_list

**Records:** keys, values, entries, has_key, value_or, remove_key, merge

**Hybrid DSA:** omni_total, omni_kth, omni_count_up_to, omni_rules. See [Hybrid DSA](hybrid-dsa.md).

**Other:** kind_of, ask, today, now

Words that start with `js_`, `php_`, `old_`, `basic_` or `cobol_` copy a habit of an old language. The migration tool uses them, so that the output stays the same.
