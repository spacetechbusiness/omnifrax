# Omnifrax for Visual Studio Code

Editor support for the two Omnifrax file formats:

- **`.of`** (and `.omni` from 0.1): Omnifrax code, the human-readable form of an app. It gets colours for apps, lists, screens, views, logic and the built-in words, `#` remarks, bracket matching and indenting.
- **`.omnifrax`** (and `.omnifrax.json`): the JSON document. VS Code checks it against the Omnifrax JSON Schema as you type, completes property names and shows what each one is for.

The schema is inside the extension, so checking works without a connection.

## Install it

From a clone of the repository:

```
cd editors/vscode-omnifrax
npx @vscode/vsce package
code --install-extension omnifrax-0.2.0.vsix
```

Or copy this folder into your VS Code extensions folder (`~/.vscode/extensions/` on macOS and Linux, `%USERPROFILE%\.vscode\extensions\` on Windows) and restart VS Code.

## What it doesn't do yet

It doesn't run, check or approve anything. To check a document, run `omnifrax check clinic.omnifrax`; to approve it, `omnifrax approve clinic.omnifrax --by "Your name"`. See the [main README](../../README.md).

Apache-2.0, like the rest of Omnifrax.
