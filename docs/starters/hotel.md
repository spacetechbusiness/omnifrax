# Rooms and stays

Guests ask for a room. Reception confirms. Housekeeping sees which rooms need work. The owner sees nights sold.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/hotel.omnifrax)

## The app

- It's called Rooms and stays.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Book a room, Reception (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Stays

- It keeps Your name, Phone, Email (optional), Arriving, Nights, Room, Guests and Status (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Only staff and owner can see Email.
- Records are deleted after 730 days.

## Housekeeping

- It keeps Room number, Task and Done (optional).
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.

## Views at the same moment

- Anyone on the web: Book a room.
- Staff on the web: Reception and Book a room.
- Staff on Meta's display glasses: Reception.
- Owner on the web: Dashboard, Reception and Book a room.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Reception.

## AI

- How full we are: summarise Stays, for owner. A person checks each answer.

## Rules

- Details are collected to keep your room and to contact you about your stay.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Stays

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Email | email address | no | staff, owner |
| Arriving | date | yes | everyone who can see the list |
| Nights | whole number | yes | everyone who can see the list |
| Room | one of a list: Single, Double, Family, Suite | yes | everyone who can see the list |
| Guests | whole number | yes | everyone who can see the list |
| Status | one of a list: Asked, Confirmed, Here, Left | no | everyone who can see the list |

### Housekeeping

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Room number | text | yes | everyone who can see the list |
| Task | one of a list: Clean, Fix, Check | yes | everyone who can see the list |
| Done | yes or no | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: How full we are always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
