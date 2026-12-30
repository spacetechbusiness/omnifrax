# Security

## Report a problem

Please don't open a public issue for a security problem. On GitHub, use **Security**, then **Report a vulnerability**. (The owner of the repository has to turn on private reporting in Settings first.)

## What Omnifrax does

**Before an app exists**
- Every document is checked against one JSON layout. Unknown parts are refused.
- A person's approval is tied to a SHA-256 fingerprint of the JSON. A changed file is refused, also by the server at every start.
- The fingerprint is the same everywhere. Browsers turn their own SHA-256 off on `http://` pages, such as a phone that opens a laptop's address, so Omnifrax brings one in plain JavaScript. Tests check it against the standard test values and against Node's.
- Passwords, card codes and PINs can't be fields.
- A `.of` file never carries an approval. Opened again, it has to be approved again, so text that someone edited by hand can't pass as approved.

**While old code is converted**
- It is only read. Nothing in it is run.
- Scripts and `javascript:` links in HTML don't reach the screens.

**While a whole project comes in**
- Nothing in it is run: not its code, its build files or its tests. Each file is read as text.
- Keys, certificates, password files and `.env` files are listed, never read, so they can't end up in an app.
- Only the host in the address is asked. The studio can reach only GitHub, GitLab.com, Bitbucket, Codeberg and Gitea.com. For another server, use the command line or a .zip.
- The studio never asks for a token. The command line takes one from `GITHUB_TOKEN`, `GITLAB_TOKEN`, `BITBUCKET_TOKEN`, `CODEBERG_TOKEN` or `GITEA_TOKEN`, and sends each only to its own host, in a header that Node and browsers leave out when a host sends the request on to another one.
- A .zip can't put a file outside its folder: such a file is left out. A file stops unpacking at 4 MB, so a small .zip can't fill the memory, and a project's archive stops downloading at 40 MB.
- At most 500 files are converted and 1,000 read as words, 25 MB of each and 2 MB a file.
- A folder on the computer is read without following links, so nothing outside it is read. The files written out get names that are safe on every computer.
- The patterns that read code can't be slowed down by text made for it. One could: a tag that didn't close as it should took minutes for one line. The tests now run every pattern of the lexicon and of the converters on such text, and none may take longer than 1.5 seconds.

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
- An audit log says who did what and when, without the details. Each line seals the one before it, and `checkAudit(lines)` finds the first line that was changed, taken out or put in.

**In the browser**
- Every page has a strict content security policy. The front page runs no scripts at all. The other pages run only their own scripts, with one exception: when someone turns the camera on, the studio, or an app with gestures, fetches the hand-reading model from jsDelivr and Google. Pictures in an app can come from any `https://` address the app names.
- An installed app keeps its own files for offline use, never the records: anything under `/api/` always comes from the server. A newly approved version replaces the old files.

**With AI features**
- They are off until you connect a model. There are no keys in this repository. Without a model, the app counts the summary itself and says so.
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
