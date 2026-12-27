# Put it on GitHub and GitHub Pages

## 1. Make the repository

1. On GitHub, press **+**, then **New repository**. Name it `omnifrax` and choose **Public**. Leave *Add a README*, *.gitignore* and *license* off, because they are already here.
2. Unzip the file on your computer.

**With git:**

```
cd omnifrax
git init -b main
git add .
git commit -m "Omnifrax 0.2.0"
git remote add origin https://github.com/YOUR-NAME/omnifrax.git
git push -u origin main
```

**Without git:** on the empty repository's page, choose **uploading an existing file**. Open the unzipped folder, select what is *inside* it, and drag it onto the page. Wait until all files are there, and press **Commit changes**. The browser takes up to 100 files at a time, and this project has about 200, so do it in three goes:

1. the `docs` folder,
2. the `src`, `tests` and `guides` folders,
3. everything else.

Files whose names start with a dot, such as `.gitignore`, can be hidden on your computer. If they are missed, add them later. The site works without them.

Don't upload a `node_modules` folder.

## 2. Turn on GitHub Pages

1. In the repository, open **Settings**, then **Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Choose the branch `main` and the folder `/docs`, and press **Save**.

After a minute or two these addresses work:

| Address | What it is |
| --- | --- |
| `https://YOUR-NAME.github.io/omnifrax/` | The front page: what Omnifrax does, with pictures, the business starters and the speed figures |
| `…/studio.html` | The studio: make an app from words, a starter or old code, approve it and download it |
| `…/glasses.html` | An app as it looks on display glasses |
| `…/holo.html` | An app as floating panels, for headsets and holographic displays |
| `…/starters/gym.omnifrax` | Each business starter, as a file (`index.json` lists them all) |
| `…/omnifrax_frontend.js` | The four libraries, ready to load: also `omnifrax_backend.js`, `omnifrax_nosql.js` and `omnifrax_studio.js` |
| `…/omnifrax.schema.json` | The JSON Schema for `.omnifrax` files |

GitHub Pages only serves files. The studio runs the backend inside the page, so everything on these pages works without a server. A real app with shared data needs one: see step 4.

### Your address

GitHub gives a project the address `https://OWNER.github.io/REPOSITORY/`. For Omnifrax itself that is **https://spacetechbusiness.github.io/omnifrax/**, with the guides at [/omnifrax/guides/](https://spacetechbusiness.github.io/omnifrax/guides/).

The shorter `https://NAME.github.io/` belongs only to the GitHub account or organization called NAME, and comes from a repository of its own named `NAME.github.io`. If you own that account:

1. Signed in as it, make a public repository named `NAME.github.io`.
2. Copy everything inside `docs/` into it, and turn on Pages for its `main` branch and the root folder. Or, to keep one copy, put a single `index.html` there that sends visitors on: `<meta http-equiv="refresh" content="0; url=https://OWNER.github.io/omnifrax/">`.

Your own domain, such as `omnifrax.example`, works too: in **Settings**, **Pages**, enter it under **Custom domain**, and add the DNS record GitHub shows you at your domain's provider.

The studio can be installed from the browser's menu like an app. Once installed, it opens `.omnifrax` and `.of` files from the computer, on browsers that support opening files with an installed web app, such as Edge and Chrome on a computer.

## 3. Finish the page on GitHub

- Beside **About**, press the gear. Add a short description, the Pages address, and topics such as `programming-language`, `json-schema`, `code-migration`, `no-code`, `webxr`.
- In **Settings**, turn on private vulnerability reporting, so that [SECURITY.md](../SECURITY.md) works.
- When you're ready, make a release called `v0.2.0`, and copy its part of [CHANGELOG.md](../CHANGELOG.md) into it.

## 4. Run an app for real

Build one with **Download the app as a zip** in the studio. It is a normal Node app: `npm install`, then `npm start`. Hosts that run Node, such as Render, can run it. Choose one with a disk that stays, or the records are lost at every restart.

## 5. After a change

```
npm install
npm run build
npm test
```

Commit `docs/` too, because that is what GitHub Pages serves. If you changed the pages or the pictures, also run `npm run media` and then `npm run build` again. [CONTRIBUTING.md](../CONTRIBUTING.md) lists every command.

## Publish to npm (optional)

The package has no place on npm yet. Before you publish it there, the hybrid DSA library has to be on npm as well, because `package.json` points to the copy in `vendor/`.
