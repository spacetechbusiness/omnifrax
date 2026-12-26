# Put it on GitHub and GitHub Pages

## 1. Make the repository

1. On GitHub, press **+**, then **New repository**. Name it `omnifrax` and choose **Public**. Leave *Add a README*, *.gitignore* and *license* off, because they are already here.
2. Unzip the file on your computer.

**With git:**

```
cd omnifrax
git init -b main
git add .
git commit -m "Omnifrax 0.1.0"
git remote add origin https://github.com/YOUR-NAME/omnifrax.git
git push -u origin main
```

**Without git:** on the empty repository's page, choose **uploading an existing file**. Open the unzipped folder, select everything *inside* it, and drag it onto the page. Wait until all files are there, and press **Commit changes**. The browser takes up to 100 files at a time, and this project has fewer. Files whose names start with a dot, such as `.gitignore`, can be hidden on your computer. If they are missed, add them later. The site works without them.

Don't upload a `node_modules` folder.

## 2. Turn on GitHub Pages

1. In the repository, open **Settings**, then **Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Choose the branch `main` and the folder `/docs`, and press **Save**.

After a short while these addresses work:

- `https://YOUR-NAME.github.io/omnifrax/` is the studio
- `https://YOUR-NAME.github.io/omnifrax/glasses.html` is the glasses demo
- `https://YOUR-NAME.github.io/omnifrax/omnifrax_frontend.js`
- `https://YOUR-NAME.github.io/omnifrax/omnifrax_backend.js`
- `https://YOUR-NAME.github.io/omnifrax/omnifrax_nosql.js`
- `https://YOUR-NAME.github.io/omnifrax/omnifrax_studio.js`

GitHub Pages only serves files. The studio runs the backend inside the page, so the demo works. A real app with shared data needs a server: see step 4.

## 3. Finish the page on GitHub

- Beside **About**, press the gear. Add a short description, the Pages address, and topics such as `programming-language`, `json-schema`, `code-migration`.
- In **Settings**, turn on private vulnerability reporting, so that [SECURITY.md](../SECURITY.md) works.
- When you're ready, make a release called `v0.1.0`.

## 4. Run an app for real

Build one with **Download the app as a zip** in the studio. It is a normal Node app: `npm install`, then `npm start`. Hosts that run Node, such as Render, can run it. Choose one with a disk that stays, or the records are lost at every restart.

## 5. After a change

```
npm install
npm run build
npm test
```

Commit `docs/` too, because that is what GitHub Pages serves.

## Publish to npm (optional)

The package has no place on npm yet. Before you publish it there, the hybrid DSA library has to be on npm as well, because `package.json` points to the copy in `vendor/`.
