# Shop orders

Customers see what is in stock and order it. Staff confirm and deliver. The owner sees sales and stock.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/shop.omnifrax)

## The app

- It's called Shop orders.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Order, Orders (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Products

- It keeps Product, Price and In stock (optional).
- Staff and owner can add. Anyone can see. Staff and owner can change. Owner can remove.
- It starts with 3 records.

## Orders

- It keeps Your name, Phone, What you want, How many, Delivery, Address (optional), To pay (optional) and Status (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Only staff and owner can see Address.
- Records are deleted after 730 days.

## Views at the same moment

- Anyone on the web: Order.
- Staff on the web: Orders and Order.
- Staff on Meta's display glasses: Orders.
- Owner on the web: Dashboard, Orders and Order.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Orders.

## AI

- What sells: summarise Orders, for owner. A person checks each answer.

## Rules

- Details are collected to deliver your order and to contact you about it.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Products

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Product | text | yes | everyone who can see the list |
| Price | amount of money | yes | everyone who can see the list |
| In stock | whole number | no | everyone who can see the list |

### Orders

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| What you want | text | yes | everyone who can see the list |
| How many | whole number | yes | everyone who can see the list |
| Delivery | one of a list: Pick up, Deliver to me | yes | everyone who can see the list |
| Address | longer text | no | staff, owner |
| To pay | amount of money | no | everyone who can see the list |
| Status | one of a list: New, Packed, Sent, Done | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: What sells always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
