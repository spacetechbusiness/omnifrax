# Listings and viewings

Buyers see the listings and ask for a viewing. Agents keep the diary. The owner sees the portfolio.

- Made for: Web and phones, Meta display glasses, Holographic and 3D displays
- People who sign in: staff, owner
- Not approved yet. Nothing is built from it until a person approves it.
- Made from a JSON document (starters/real\_estate.omnifrax)

## The app

- It's called Listings and viewings.
- It's made for the web, Meta's display glasses and headsets and holographic displays, as floating panels.
- It has 3 screens: Find a home, Diary (only staff and owner) and Dashboard (only owner).
- Staff and owner sign in with a code.

## Listings

- It keeps Property, Area, Kind, Bedrooms (optional), Price and Status.
- Staff and owner can add. Anyone can see. Staff and owner can change. Owner can remove.
- It starts with 2 records.

## Viewings

- It keeps Your name, Phone, Which property, Day and Time.
- Anyone can add. Staff and owner can see. Staff and owner can change. Staff and owner can remove.
- Only staff and owner can see Phone.
- No two records can have the same Which property, Day and Time.
- Records are deleted after 180 days.

## Views at the same moment

- Anyone on the web: Find a home.
- Staff on the web: Diary and Find a home.
- Staff on Meta's display glasses: Diary.
- Owner on the web: Dashboard, Diary and Find a home.
- Owner on Meta's display glasses: Dashboard.
- Owner on headsets and holographic displays, as floating panels: Dashboard and Diary.

## AI

- Which homes people want to see: summarise Viewings, for owner. A person checks each answer.

## Rules

- Details are collected to arrange your viewing and to tell you about the property.
- People agree before their details are kept, and get a code to see or delete them.
- Questions go to Ask at the front desk, or reply to any message from us.

## What each list keeps

### Listings

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Property | text | yes | everyone who can see the list |
| Area | text | yes | everyone who can see the list |
| Kind | one of a list: Flat, House, Plot, Office, Shop | yes | everyone who can see the list |
| Bedrooms | whole number | no | everyone who can see the list |
| Price | amount of money | yes | everyone who can see the list |
| Status | one of a list: Available, Under offer, Sold | yes | everyone who can see the list |

### Viewings

| Field | Kind | Needed | Who can see it |
| --- | --- | --- | --- |
| Your name | text | yes | everyone who can see the list |
| Phone | phone number | yes | staff, owner |
| Which property | text | yes | everyone who can see the list |
| Day | date | yes | everyone who can see the list |
| Time | one of a list: 09:00, 10:00, 11:00, 12:00, 14:00, 15:00, 16:00, 17:00 | yes | everyone who can see the list |

## Checks

- **Please check**: This is a starter. Read every screen and field, and change what doesn't fit your business
- **Please check**: Put your own contact in the rules: it says only "Ask at the front desk, or reply to any message from us"
- **Note**: Sign-in codes are made for each role the first time the app starts.
- **Good**: Personal details are hidden from people who shouldn't see them
- **Good**: Which homes people want to see always says that its answer was made by AI, or made without it (EU AI Act, Article 50)

These checks help. They aren't legal advice.

---

Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).
