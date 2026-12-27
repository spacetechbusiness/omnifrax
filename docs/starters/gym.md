# Members and classes

People book a class. Staff keep the members and their plans. The owner sees fees and full classes.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/gym.omnifrax)

## The app

- It's called Members and classes.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Book a class, Front desk (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Class bookings

- It keeps Your name, Phone, Class and Day.
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- No two records can have the same Your name, Class and Day.
- Records are deleted after 90 days.

## Members

- It keeps Member, Phone, Plan, Fee and Joined (optional).
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Records are deleted after 1095 days.

## Views at the same moment

- Anyone on the web: Book a class.
- Staff on the web: Front desk and Book a class.
- Staff on Meta's display glasses: Front desk.
- Owner on the web: Dashboard, Front desk and Book a class.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Front desk.

## AI

- Which classes fill up: summarise Class bookings, for owner. A person checks each answer.

## Rules

- Details are collected to keep your place in a class and your membership.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Class bookings

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Class | one of a list: Yoga 07:00, Strength 08:00, Spin 12:30, HIIT 18:00, Pilates 19:00 | yes | everyone who can see the list |
| Day | date | yes | everyone who can see the list |

### Members

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Member | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Plan | one of a list: Monthly, Quarterly, Yearly | yes | everyone who can see the list |
| Fee | amount of money | yes | everyone who can see the list |
| Joined | date | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: Which classes fill up always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
