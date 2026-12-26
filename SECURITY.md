# Security

## Report a problem

Please don't open a public issue for a security problem. On GitHub, use **Security**, then **Report a vulnerability**. (The owner of the repository has to turn on private reporting in Settings first.)

## What Omnifrax does

**Before an app exists**
- Every document is checked against one JSON layout. Unknown parts are refused.
- A person's approval is tied to a SHA-256 fingerprint of the JSON. A changed file is refused, also by the server at every start.
- Passwords, card codes and PINs can't be fields.

**While old code is converted**
- It is only read. Nothing in it is run.
- Scripts and `javascript:` links in HTML don't reach the screens.

**In the logic engine**
- No `eval`, no access to files, the network or JavaScript itself.
- Limits on steps, time, depth, text length and list length.

**In the backend**
- Each kind of data says who can add, see, change and remove. Left out, only signed-in roles can.
- Private fields are removed on the server, not hidden on the page.
- Every record is checked: types, sizes, choices, and no unknown fields.
- Sign-in codes are stretched with PBKDF2 and never stored as they are. Tries are limited.
- The session cookie can't be read by scripts and isn't sent to other sites. Requests that change something must be JSON from the app's own page.
- Strict headers: the browser runs only the app's own scripts.
- An audit log says who did what and when, without the details. Each line seals the one before it.

**With AI features**
- They are off until you connect a model. There are no keys in this repository.
- Personal and sensitive fields are left out before anything is sent.
- The model is told that records are information, not instructions. That lowers the risk of misleading text in a record, but doesn't remove it. The answer is only ever shown as text.

## What it doesn't do

- It has one code per role, not personal accounts.
- Records are kept in one file, not encrypted by Omnifrax. Use a disk that is.
- It doesn't protect against very large floods of requests. Put a service in front for that.
- The seal on the audit log shows edits, but someone with the whole file can write a new one.
- Nobody outside the project has audited it. Have an expert look before you keep important details in it.

## Before you go live

1. Use https.
2. Set your own long codes with `CODE_STAFF` and the like, and keep them out of the repository.
3. Set `TRUST_PROXY=1` only when a host such as Render stands in front.
4. Back up `data/app.json`.
5. Run `npm audit` from time to time.
