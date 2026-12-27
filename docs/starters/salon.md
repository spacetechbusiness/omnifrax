# Salon bookings

Clients pick a service and a stylist. Staff see the day and record what was paid. The owner sees the takings.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/salon.omnifrax)

## The app

- It's called Salon bookings.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Book, The day (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Bookings

- It keeps Your name, Phone, Service, With, Day and Time.
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- No two records can have the same With, Day and Time.
- Records are deleted after 120 days.

## Prices

- It keeps Service, Price and Minutes (optional).
- Owner can add. Anyone can see. Owner can change. Owner can remove.
- It starts with 6 records.

## Takings

- It keeps Client, Service, Paid and Tip (optional).
- Staff and owner can add. Staff and owner can see. Owner can change. Owner can remove.
- Records are deleted after 2555 days.

## Views at the same moment

- Anyone on the web: Book.
- Staff on the web: The day and Book.
- Staff on Meta's display glasses: The day.
- Owner on the web: Dashboard, The day and Book.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and The day.

## AI

- Busy times and favourite services: summarise Bookings, for owner. A person checks each answer.

## Rules

- Details are collected to book your appointment and remind you of it.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Bookings

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Service | one of a list: Haircut, Colour, Beard trim, Manicure, Massage, Facial | yes | everyone who can see the list |
| With | one of a list: Anyone, Priya, Sam, Lee | yes | everyone who can see the list |
| Day | date | yes | everyone who can see the list |
| Time | one of a list: 09:00, 10:00, 11:00, 12:00, 14:00, 15:00, 16:00, 17:00 | yes | everyone who can see the list |

### Prices

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Service | text | yes | everyone who can see the list |
| Price | amount of money | yes | everyone who can see the list |
| Minutes | whole number | no | everyone who can see the list |

### Takings

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Client | text | yes | everyone who can see the list |
| Service | text | yes | everyone who can see the list |
| Paid | amount of money | yes | everyone who can see the list |
| Tip | amount of money | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: Busy times and favourite services always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
