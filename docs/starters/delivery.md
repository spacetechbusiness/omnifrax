# Deliveries

Customers ask for a pickup. Dispatch plans the routes. Drivers see the next drop on glasses. The owner sees the day.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/delivery.omnifrax)

## The app

- It's called Deliveries.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Send a parcel, Dispatch (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Pickups

- It keeps Your name, Phone, Pick up from, Deliver to, Size and Day.
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Only staff and owner can see Pick up from.
- Only staff and owner can see Deliver to.
- Records are deleted after 180 days.

## Runs

- It keeps Driver, Stop, Status and Charge (optional).
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Records are deleted after 730 days.

## Views at the same moment

- Anyone on the web: Send a parcel.
- Staff on the web: Dispatch and Send a parcel.
- Staff on Meta's display glasses: Dispatch.
- Owner on the web: Dashboard, Dispatch and Send a parcel.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Dispatch.

## AI

- How the day is going: summarise Runs, for owner. A person checks each answer.

## Rules

- Details are collected to collect and deliver your parcel.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Pickups

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Pick up from | longer text | yes | staff, owner |
| Deliver to | longer text | yes | staff, owner |
| Size | one of a list: Envelope, Small box, Large box, Furniture | yes | everyone who can see the list |
| Day | date | yes | everyone who can see the list |

### Runs

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Driver | one of a list: Driver 1, Driver 2, Driver 3 | yes | everyone who can see the list |
| Stop | text | yes | everyone who can see the list |
| Status | one of a list: Waiting, On the way, Delivered, Failed | yes | everyone who can see the list |
| Charge | amount of money | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: How the day is going always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
