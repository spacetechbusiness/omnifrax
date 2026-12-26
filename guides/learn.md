# Learn Omnifrax in six short lessons

No experience needed. Open the studio with `npm run studio`, or your own GitHub Pages address.

## 1. Say it

In **Say it**, type:

> I want to track my expenses with item, amount and date.

Press **Turn it into JSON**. On the right you see what Omnifrax understood, in plain words. If it missed something, it says so.

Now add one change: *Also ask for the category.*

## 2. Check it

Open **Check it**. On the left is the meaning. On the right is the JSON, the one file everything is made from. Find `"amount"` in it. Change its label if you like, and press **Use this JSON**.

Try to break it: delete a comma. Omnifrax tells you what's wrong and keeps the old version.

Write your name and approve.

## 3. Use it

Open **Use it**. Two people are using your app at the same moment. Add an expense as one, and watch the other. Change the second person's device to glasses, and move with Up, Down and Choose.

## 4. Your first code

Open **Learn** and run this:

```
app "Hello"

when started
  show "Hello from Omnifrax"
  show 6 * 7
end
```

Then let it repeat:

```
app "Counting"

when started
  set total to 0
  for each n in range(1, 6)
    set total to total + n
    show n, total
  end
end
```

`range(1, 6)` is 1, 2, 3, 4, 5.

## 5. Make your own word

```
app "Prices"

to price_with_tax with price, percent = 18
  give back round(price * (100 + percent) / 100, 2)
end

when started
  show price_with_tax(100)
  show price_with_tax(250, 5)
end
```

`to` makes a new word. `give back` is its answer. This one gives 118 and 262.5.

## 6. Bring old code

Open **Bring old code**, pick `library.py`, and turn it into JSON. Read the notes. Then press **Run the new one and compare**: all 18 lines are the same as the old program wrote.

Approve it, open **Take it with you**, and read the same program in Omnifrax, JavaScript and Java.

## What next

- [The language](language.md) has every word.
- [examples](../examples) has two approved apps and nine old programs.
- Change something, and see what happens. Nothing you do in the studio leaves your browser, unless you turn on the camera or voice.
