# Devices

One approved app is drawn for each kind of screen. The JSON says *what* people see, never *where on a screen*, so each device can draw it its own way: a page, one card at a time on glasses, or panels floating in space.

## At a glance

| Device | How the app reaches it | Status | How it was tested for 0.2.0 |
| --- | --- | --- | --- |
| Computers: Windows, macOS, Linux, ChromeOS | Any current browser | Ready | Microsoft Edge on Windows 11, by the end-to-end tests |
| Android phones and tablets | The browser. It installs as an app (**Install app**) and opens offline | Ready | Edge pretending to be a Pixel 7: its screen size, touch and browser name |
| iPhone and iPad | Safari. **Share**, then **Add to Home Screen** | Ready | Edge pretending to be an iPhone 13. That is Chrome's engine, not Safari's |
| Meta Ray-Ban Display | A web app added in the Meta AI app, at `/glasses.html` | Ready, as a web page | A 600 by 600 window, with only the arrow keys, Enter and Escape |
| Google's display glasses | An Android app from the Kotlin starting point in the zip | Preview | Never compiled. It needs Android Studio and Google's preview tools |
| Headsets with a browser: Meta Quest, Pico and others | Floating panels. **Open in the room** where the headset offers WebXR with AR | Ready in the browser | Edge with a Quest browser's name. Not on a headset |
| Holographic and 3D displays | Floating panels in a browser | Panels only | Not on a device |

**Nothing in this release was tried on a physical phone, glasses or headset.** The tests emulate each one in a real browser: the screen size, touch, the browser's name and the keys. Please try your app on the devices your customers use before you rely on it, and open [Test this device](https://spacetechbusiness.github.io/omnifrax/studio.html#test) on each one.

## Browsers

The apps and the studio need a browser from 2022 or later:

| Browser | Version |
| --- | --- |
| Chrome, Edge, Samsung Internet, Opera | 98 or later |
| Safari on iPhone, iPad and Mac | 15.4 or later |
| Firefox | 103 or later |

An older browser shows a short message that says what to update, instead of a blank page. A few finishing touches need a browser from 2023 or later, and are simply left out before that: the black edge around the glasses page, and side panels that can't be reached by mistake.

## Phones: an app without an app store

Every page Omnifrax makes is a progressive web app. It has a name, an icon, a colour and a small service worker, so phones can install it:

- **Android:** Chrome shows **Install app**, or it is in the menu.
- **iPhone and iPad:** in Safari, **Share**, then **Add to Home Screen**.

It then opens full screen, like an app. Pages already seen open without a connection. Data always comes fresh from the server and is never kept in the offline copy.

To put the app in Google Play or the App Store, wrap the same web app: Google's Bubblewrap makes a Trusted Web Activity for Play, and Capacitor makes a project for both stores. Omnifrax doesn't do this for you yet, and the stores have their own review rules.

## Glasses

**Meta Ray-Ban Display** runs web apps. Each app Omnifrax builds has a page for it, `glasses.html`: 600 by 600, one card at a time, large type, black (which is see-through on that display), and moved with four directions, one press and Back, the way the wristband sends them. See [Glasses](glasses.md) for how to add it to the glasses.

**Google's display glasses** run Android apps. When an app names `glasses_google`, the zip has an `android/` folder with a starting point in Kotlin. It was written from Google's public guides and has not been compiled.

## Headsets and holographic displays

Name `holographic` as a target, or say it in words, such as *the owner sees it on a headset*, *also on Vision Pro* or *it should work in mixed reality*. The app then draws each screen as a panel in an arc around the person:

- The front panel is the one in use. The side panels lean away and can't be reached by mistake.
- Left and right arrows, Page Up and Page Down, a swipe, a click on a side panel, or the buttons below turn them.
- A headset's browser gets the panels without being asked. Others can ask with `?on=holographic` in the address.
- Where the headset's browser offers WebXR with AR and a DOM overlay, **Open in the room** places the panels in the person's real room. Elsewhere they float in the page.
- With less motion asked for in the system settings, they turn without animation.

On a flat screen the panels are drawn in perspective. Holographic displays that need several views of the same picture at once, such as light-field displays, aren't supported yet.

Try it: [floating panels demo](https://spacetechbusiness.github.io/omnifrax/holo.html).

## Everyone

On every device the apps use real buttons and form fields, labels that screen readers say, focus that can be seen, large touch targets, and the system's dark mode, larger text and high-contrast colours. The studio's **Test this device** lists what a device offers: storage, voice, the camera, AR, touch and installing.
