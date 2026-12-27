# Service requests

Customers ask for a visit. Staff plan the jobs. Technicians read them on glasses, hands free. The owner sees the work and the money.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/repairs.omnifrax)

## The app

- It's called Service requests.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Book a visit, Jobs (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Requests

- It keeps Your name, Phone, Address, What needs doing, Tell us more (optional) and Best day (optional).
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- Only staff and owner can see Address.
- Records are deleted after 365 days.

## Jobs

- It keeps Customer, Job, Technician, Status and Charge (optional).
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Records are deleted after 2555 days.

## Views at the same moment

- Anyone on the web: Book a visit.
- Staff on the web: Jobs and Book a visit.
- Staff on Meta's display glasses: Jobs.
- Owner on the web: Dashboard, Jobs and Book a visit.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Jobs.

## AI

- How the work stands: summarise Jobs, for owner. A person checks each answer.

## Rules

- Details are collected to come to you, do the job and send you the bill.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Requests

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Address | longer text | yes | staff, owner |
| What needs doing | one of a list: Plumbing, Electrical, Appliance, Carpentry, Cleaning, Something else | yes | everyone who can see the list |
| Tell us more | longer text | no | everyone who can see the list |
| Best day | date | no | everyone who can see the list |

### Jobs

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Customer | text | yes | everyone who can see the list |
| Job | text | yes | everyone who can see the list |
| Technician | one of a list: Ana, Ravi, Tom | yes | everyone who can see the list |
| Status | one of a list: Planned, On the way, Done, Paid | yes | everyone who can see the list |
| Charge | amount of money | no | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: How the work stands always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
