# Volunteers and donations

People offer to help. The team records gifts. Trustees see what came in.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/charity.omnifrax)

## The app

- It's called Volunteers and donations.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Help us, The team (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Volunteers

- It keeps Your name, Phone, I can help with and When.
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Records are deleted after 730 days.

## Donations

- It keeps Donor, Amount, Given by and Tax relief claimed (optional).
- Staff and owner can add. Staff and owner can see. Owner can change. Owner can remove.
- Records are deleted after 2555 days.

## Views at the same moment

- Anyone on the web: Help us.
- Staff on the web: The team and Help us.
- Staff on Meta's display glasses: The team.
- Owner on the web: Dashboard, The team and Help us.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and The team.

## AI

- Who can help, and when: summarise Volunteers, for owner. A person checks each answer.

## Rules

- Details are collected to organise volunteers and to thank donors.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Volunteers

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| I can help with | one of a list: Events, Driving, Cooking, Teaching, Office work, Anything | yes | everyone who can see the list |
| When | one of a list: Weekday mornings, Weekday evenings, Weekends | yes | everyone who can see the list |

### Donations

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Donor | text | yes | everyone who can see the list |
| Amount | amount of money | yes | everyone who can see the list |
| Given by | one of a list: Cash, Bank transfer, Card, Cheque | yes | everyone who can see the list |
| Tax relief claimed | yes or no | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: Who can help, and when always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
