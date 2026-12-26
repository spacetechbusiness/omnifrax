"""A small library, in ordinary Python."""
import math

FINE_PER_DAY = 2.5

books = [
    {"title": "Ponniyin Selvan", "pages": 2400, "days_late": 0},
    {"title": "Wings of Fire", "pages": 180, "days_late": 4},
    {"title": "The Discovery of India", "pages": 595, "days_late": 11},
]


def fine(days, rate=FINE_PER_DAY):
    if days <= 0:
        return 0
    return round(days * rate, 2)


class Shelf:
    def __init__(self, name, size):
        self.name = name
        self.size = size
        self.items = []

    def put(self, title):
        if len(self.items) >= self.size:
            raise ValueError(f"{self.name} is full")
        self.items.append(title)
        return len(self.items)


def primes(limit):
    found = []
    for n in range(2, limit):
        for p in found:
            if n % p == 0:
                break
            if p * p > n:
                found.append(n)
                break
        if n not in found and all(n % p != 0 for p in found):
            found.append(n)
    return found


total = 0
for book in books:
    cost = fine(book["days_late"])
    total += cost
    print(f"{book['title']:<25}{book['pages']:>6} pages  fine {cost:.2f}")
print("Total fines:", total)
print("Average pages:", sum(b["pages"] for b in books) / len(books))
print("Late:", [b["title"] for b in books if b["days_late"] > 0])

shelf = Shelf("Top shelf", 2)
for book in books:
    try:
        print(book["title"], "is number", shelf.put(book["title"]))
    except ValueError as problem:
        print("Problem:", problem)

letters = {}
for ch in "mississippi":
    letters[ch] = letters.get(ch, 0) + 1
for ch, n in sorted(letters.items()):
    print(ch, n, end="; ")
print()
print(letters)

print(primes(40))
print(2 ** 100, 17 // 5, -17 // 5, -17 % 5, 7 / 2)
print(math.sqrt(144), math.floor(3.7), "abc"[::-1], "Omni" * 2)

i = 10
while True:
    i -= 3
    if i < 0:
        break
    if i % 2 == 0:
        continue
    print("odd", i)

low, high = min(3, 9), max(3, 9)
low, high = high, low
print(low, high, low > high, None, not low)
print("%05.1f|%-6s|%3d" % (3.14159, "ab", 7), "{:,}".format(1234567))
