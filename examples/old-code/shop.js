// A small shop in ordinary JavaScript.
const TAX = 0.18;
const basket = [
  { name: 'Tea', price: 120.5, count: 2 },
  { name: 'Rice', price: 60, count: 5 },
  { name: 'Soap', price: 35.25, count: 1 },
];

function subtotal(items) {
  let sum = 0;
  for (const item of items) {
    sum += item.price * item.count;
  }
  return sum;
}

const addTax = (amount, rate = TAX) => amount * (1 + rate);

class Account {
  constructor(owner, balance) {
    this.owner = owner;
    this.balance = balance;
  }
  pay(amount) {
    if (amount > this.balance) {
      throw new Error(`${this.owner} can't pay ${amount.toFixed(2)}`);
    }
    this.balance -= amount;
    return this.balance;
  }
}

function fizz(n) {
  switch (true) {
    case n % 15 === 0: return 'FizzBuzz';
    case n % 5 === 0: return 'Buzz';
    case n % 3 === 0: return 'Fizz';
    default: return String(n);
  }
}

const total = addTax(subtotal(basket));
console.log(`Total: ${total.toFixed(2)}`);
console.log(basket.map((b) => b.name.toUpperCase()).join(' | '));
console.log(basket.filter((b) => b.price > 50).length, 'items cost more than 50');

const sorted = [...basket].sort((a, b) => a.price - b.price);
for (let i = 0; i < sorted.length; i++) {
  if (i === 1) continue;
  console.log(i + 1 + '.', sorted[i].name);
}

const counts = {};
for (const letter of 'banana') {
  counts[letter] = (counts[letter] || 0) + 1;
}
for (const [letter, n] of Object.entries(counts)) console.log(letter, n);

const account = new Account('Asha', 600);
console.log(account.pay(100));
try {
  account.pay(10000);
} catch (e) {
  console.log('Refused:', e.message);
}

let line = '';
for (let n = 1; n <= 15; n++) line += fizz(n) + ' ';
console.log(line.trim());

let i = 0;
do { i += 3; } while (i < 10);
console.log(i, i > 5 && i < 20 ? 'in range' : 'out of range');
