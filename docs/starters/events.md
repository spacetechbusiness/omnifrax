# Event sign-up

Guests sign up. Staff check them in at the door on glasses. The owner sees how many are coming.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/events.omnifrax)

## The app

- It's called Event sign-up.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Sign up, The door (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Guests

- It keeps Your name, Email, Ticket, How many people, Food or access needs (optional) and Checked in (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Email.
- Only staff and owner can see Food or access needs.
- No two records can have the same Email.
- Records are deleted after 120 days.

## Views at the same moment

- Anyone on the web: Sign up.
- Staff on the web: The door and Sign up.
- Staff on Meta's display glasses: The door.
- Owner on the web: Dashboard, The door and Sign up.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and The door.

## AI

- Who is coming: summarise Guests, for owner. A person checks each answer.

## Rules

- Details are collected to keep your place and to send you event news.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Guests

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Email | email address | yes | staff, owner |
| Ticket | one of a list: Standard, VIP, Student, Speaker | yes | everyone who can see the list |
| How many people | whole number | yes | everyone who can see the list |
| Food or access needs | longer text | no | staff, owner |
| Checked in | yes or no | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: Who is coming always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
