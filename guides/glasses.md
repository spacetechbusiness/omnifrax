# Glasses, parallel views and holographic displays

The JSON says what people see, never where on a screen. So one file can be drawn for many displays.

What Google and Meta allow changes fast. This page was written from their own developer pages on 26 December 2026. Nothing here was tested on real glasses.

## Which glasses can show an app

| Glasses | Can they run an Omnifrax app? |
| --- | --- |
| **Meta Ray-Ban Display** | Yes, as a web page. Meta runs web apps made with HTML, CSS and JavaScript on it |
| **Ray-Ban Meta and Oakley Meta** without a display | No. Apps on the phone can use them through Meta's Device Access Toolkit |
| **Google's audio glasses** | No display. They work with Android apps on the phone |
| **Google's display glasses** | Not as a web page. Their apps are Android apps made with Jetpack Compose Glimmer, a developer preview tested in an emulator |
| **Headsets with a browser** | Yes, as floating panels, or as a normal web page |
| **Holographic and 3D displays** | Yes, as floating panels in their browser |

## Meta Ray-Ban Display

Every app you build has a page for it: `/glasses.html`. The demo is `glasses.html` on your GitHub Pages address.

How it fits these glasses:

- 600 by 600, with one card at a time.
- Black is see-through on this display, so the background is black.
- Large text and buttons. Everything works with four directions and one press, the way the wristband sends them.
- **Back** goes one step back.
- Few and small files, so it starts quickly.

**On your computer.** Open `glasses.html`, make the window about 600 by 600, and use the arrow keys, Enter and Escape. In the studio, choose *Meta's display glasses* under **Use it**.

**On the glasses.** The page needs a public https address.

1. In the Meta AI app, open **Devices** and choose your display glasses.
2. Open **App connections**, then **Web apps**, then **Add a web app**.
3. Enter the address of your page.

Meta can change these steps. Its own guide is at https://github.com/meta/meta-wearables-webapp and its answers at https://developers.meta.com/wearables/faq.

## Google's display glasses

When an app has `glasses_google` as a target, the zip has an `android/` folder with a starting point in Kotlin: one screen of cards for text and public lists.

It was written from Google's public guides. **It was never compiled**, because that needs Android Studio and Google's preview tools. Expect to fix small things. Its README has the steps. The guides are at https://developer.android.com/develop/xr/jetpack-xr-sdk/glasses/first-activity.

The studio shows a preview of the same cards, so you can see what the app would say.

## Parallel views

Several people can be in the same app at the same moment, each with their own view:

```
view visitor for anyone on web shows home
view desk for staff on web shows bookings, home
view dentist for staff on glasses_meta shows bookings
```

A visitor books on a phone. At once the front desk sees it on a computer and the dentist on glasses. Each gets only what their role may see, because the server decides, not the page.

Or say it: *Staff see it on glasses and customers see it on the web.*

This is what "parallel reality" means in version 0.2: one shared truth, many views, live. The floating panels below can stand in the room around you, but they show the same app, not a 3D scene.

## Holographic displays and headsets

An app with `holographic` as a target draws each screen as a panel floating in space. The panel in front is the one you use. The others wait to the sides, turned towards you.

- **Move between panels** with the arrow keys, a swipe, or the dots below them. Enter and the buttons work as on a page.
- **In the room.** Where the browser offers WebXR with the page laid over the room, as headset browsers do, a button *Open in the room* places the panels around you. Where it doesn't, they float on the screen.
- **Any browser.** The panels are drawn with CSS, so a phone or a computer shows them too. That is how they were tested: in Edge, as a 1280 by 720 headset with touch. They were not tried on a real headset yet.
- **Calm.** With *reduce motion* turned on, the panels move without the slide. With *forced colours*, each panel gets a clear border.

Every app with this target has `holo.html`. The demo is [holo.html](https://spacetechbusiness.github.io/omnifrax/holo.html) on the Omnifrax site: a restaurant, with the floor's dashboard as panels.

Say it: *Also on a holographic display*, or *The owner sees it on a headset*.

## Write a renderer

`TARGETS` in `src/omnifrax_frontend.js` says what draws each target. A renderer is a React component that gets `doc`, `client`, `role`, `view` and `reload`. `GlassesApp` in the same file is a full example.
