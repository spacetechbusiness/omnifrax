# Admissions and fees

Parents ask for a place. Teachers mark attendance. The owner sees fees and numbers.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/school.omnifrax)

## The app

- It's called Admissions and fees.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Ask for a place, Classes (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Admission requests

- It keeps Parent or guardian, Phone, Student's first name, Class and Message (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Records are deleted after 365 days.

## Attendance

- It keeps Student, Day and Present (optional).
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- No two records can have the same Student and Day.
- Records are deleted after 400 days.

## Fees

- It keeps Student, Month and Paid.
- Staff and owner can add. Staff and owner can see. Owner can change. Owner can remove.
- Records are deleted after 2555 days.

## Views at the same moment

- Anyone on the web: Ask for a place.
- Staff on the web: Classes and Ask for a place.
- Staff on Meta's display glasses: Classes.
- Owner on the web: Dashboard, Classes and Ask for a place.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Classes.

## AI

- Admission requests: summarise Admission requests, for owner. A person checks each answer.

## Rules

- Details are collected to answer your admission request and to keep the class register.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Admission requests

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Parent or guardian | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Student's first name | text | yes | everyone who can see the list |
| Class | one of a list: Beginner, Intermediate, Advanced | yes | everyone who can see the list |
| Message | longer text | no | everyone who can see the list |

### Attendance

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Student | text | yes | everyone who can see the list |
| Day | date | yes | everyone who can see the list |
| Present | yes or no | no | everyone who can see the list |

### Fees

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Student | text | yes | everyone who can see the list |
| Month | one of a list: January, February, March, April, May, June, July, August, September, October, November, December | yes | everyone who can see the list |
| Paid | amount of money | yes | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Warning**: Details about children need the consent of a parent or guardian, checked by you Collect as little as you can, and check who gives the consent. (GDPR, Article 8; India DPDP Act, section 9)
- **Good**: Admission requests always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
