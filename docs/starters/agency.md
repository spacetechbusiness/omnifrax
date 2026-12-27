# Leads and projects

New clients write in. The team turns leads into projects. The owner sees the pipeline.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/agency.omnifrax)

## The app

- It's called Leads and projects.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Work with us, Pipeline (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Enquiries

- It keeps Your name, Email, Company (optional), Budget and What you need.
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Email.
- Records are deleted after 365 days.

## Projects

- It keeps Client, Project, Value and Stage.
- Staff and owner can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.

## Views at the same moment

- Anyone on the web: Work with us.
- Staff on the web: Pipeline and Work with us.
- Staff on Meta's display glasses: Pipeline.
- Owner on the web: Dashboard, Pipeline and Work with us.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Pipeline.

## AI

- The pipeline: summarise Projects, for owner. A person checks each answer.

## Rules

- Details are collected to answer your enquiry.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Enquiries

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Email | email address | yes | staff, owner |
| Company | text | no | everyone who can see the list |
| Budget | one of a list: Under 5,000, 5,000 to 20,000, 20,000 to 100,000, Over 100,000 | yes | everyone who can see the list |
| What you need | longer text | yes | everyone who can see the list |

### Projects

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Client | text | yes | everyone who can see the list |
| Project | text | yes | everyone who can see the list |
| Value | amount of money | yes | everyone who can see the list |
| Stage | one of a list: Proposal, Won, Working, Delivered, Lost | yes | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: The pipeline always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
