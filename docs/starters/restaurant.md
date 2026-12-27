# Tables and orders

Guests reserve a table and see the menu. Waiters take orders. The kitchen reads them on glasses. The owner sees the day's sales.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/restaurant.omnifrax)

## The app

- It's called Tables and orders.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Reserve a table, Service (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Reservations

- It keeps Your name, Phone, Day, Time, How many people and Anything we should know (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Records are deleted after 60 days.

## Orders

- It keeps Table, What they ordered, Bill (optional) and Status.
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Records are deleted after 400 days.

## Menu

- It keeps Dish, Price and Vegetarian (optional).
- Owner can add. Anyone can see. Owner can change. Owner can remove.
- It starts with 4 records.

## Views at the same moment

- Anyone on the web: Reserve a table.
- Staff on the web: Service and Reserve a table.
- Staff on Meta's display glasses: Service.
- Owner on the web: Dashboard, Service and Reserve a table.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Service.

## AI

- How the service went: summarise Orders, for owner. A person checks each answer.

## Rules

- Details are collected to keep your table and to call you if we need to.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Reservations

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Day | date | yes | everyone who can see the list |
| Time | one of a list: 12:00, 13:00, 14:00, 19:00, 20:00, 21:00 | yes | everyone who can see the list |
| How many people | whole number | yes | everyone who can see the list |
| Anything we should know | longer text | no | everyone who can see the list |

### Orders

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Table | whole number | yes | everyone who can see the list |
| What they ordered | longer text | yes | everyone who can see the list |
| Bill | amount of money | no | everyone who can see the list |
| Status | one of a list: New, Cooking, Served, Paid | yes | everyone who can see the list |

### Menu

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Dish | text | yes | everyone who can see the list |
| Price | amount of money | yes | everyone who can see the list |
| Vegetarian | yes or no | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: How the service went always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
