# Clinic appointments

Patients book a visit on their phone. The front desk sees the day. The owner sees how busy it is.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/clinic.omnifrax)

## The app

- It's called Clinic appointments.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Book a visit, Today (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Appointments

- It keeps Your name, Phone, Day, Time, Reason for the visit (optional) and Arrived (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Only staff and owner can see Reason for the visit.
- No two records can have the same Day and Time.
- Records are deleted after 180 days.

## Payments

- It keeps Patient, Amount and Paid by.
- Staff and owner can add. Staff and owner can see. Owner can change. Owner can remove.
- Records are deleted after 2555 days.

## Views at the same moment

- Anyone on the web: Book a visit.
- Staff on the web: Today and Book a visit.
- Staff on Meta's display glasses: Today.
- Owner on the web: Dashboard, Today and Book a visit.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Today.

## AI

- How busy we are: summarise Appointments, for owner. A person checks each answer.

## Rules

- Details are collected to arrange your appointment and to contact you about it.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Appointments

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Day | date | yes | everyone who can see the list |
| Time | one of a list: 09:00, 10:00, 11:00, 12:00, 14:00, 15:00, 16:00, 17:00 | yes | everyone who can see the list |
| Reason for the visit | longer text | no | staff, owner |
| Arrived | yes or no | no | everyone who can see the list |

### Payments

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Patient | text | yes | everyone who can see the list |
| Amount | amount of money | yes | everyone who can see the list |
| Paid by | one of a list: Cash, Card, UPI, Insurance | yes | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: How busy we are always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
