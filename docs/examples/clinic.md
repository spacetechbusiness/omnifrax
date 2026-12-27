# Green Leaf Clinic

- Made for: Web and phones, Meta display glasses, Google display glasses
- People who sign in: staff
- Approved by The Omnifrax examples on 2026-12-26
- Made from plain words

## The app

- It's called Green Leaf Clinic.
- It's made for the web, Meta's display glasses and Google's display glasses (preview).
- It has 2 screens: Book and Bookings (only staff).
- Staff sign in with a code.

## Bookings

- It keeps name, phone (optional) and time.
- Anyone can add. Staff can see. Staff can change. Staff can remove.
- Only staff can see phone.
- No two records can have the same time.
- Records are deleted after 90 days.

## Views at the same moment

- Anyone on the web: Book.
- Anyone on Meta's display glasses: Book.
- Staff on the web: Bookings and Book.
- Staff on Meta's display glasses: Bookings.

## AI

- Summary: summarise Bookings, for staff.

## Rules

- Details are collected to arrange your booking.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to desk@greenleaf.example.

## What each list keeps

### Bookings

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| name | text | yes | everyone who can see the list |
| phone | phone number | no | staff |
| time | one of a list: 10:00, 11:00, 12:00, 14:00, 15:00, 16:00 | yes | everyone who can see the list |

## Checks

- **Please check**: Omnifrax wrote the purpose "To arrange your booking". Change it if that isn't why you ask
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: Summary always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
