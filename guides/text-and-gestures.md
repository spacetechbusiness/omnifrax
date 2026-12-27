# Words, voice and gestures

Everything a person says or shows becomes JSON first.

## Words

```js
understand('Make a booking app where people give their name and pick a time').doc
```

There is no AI model in this step. A small search engine inside Omnifrax ranks the pieces it knows (kinds of apps, fields, roles) against your words with BM25, a common way to rank search results. It joins word forms such as *bookings* and *booking*, and forgives one wrong letter in longer words. Then about thirty patterns read the rules in your sentences.

It understands sentences like these:

- *Make a feedback form for my cafe with rating and comments.*
- *Only staff can see the phone.*
- *Keep records for 90 days.*
- *Open from 9 am to 5 pm, every 30 minutes.*
- *The status can be new, paid or sent.*
- *The email is required. Remove the address. Rename item to product.*
- *Staff see it on glasses and customers see it on the web.*
- *Customers use it on their phone and the owner sees it on a headset.* Headset, HoloLens, Vision Pro, Meta Quest, VR, mixed reality and holographic display all mean the floating panels.
- *Ask AI to summarise the bookings for staff.*
- *The purpose is to plan the wedding. Contact asha@example.com.*

What it can't do:

- It reads English only, and short sentences best.
- It makes one main list or form per app. For more, change the JSON or the code.
- It doesn't guess. What it didn't understand is listed, and has to be accepted by name before approval.
- Payments, messages, photos, maps and personal accounts aren't there yet, and it says so.

## Free speech with an AI model

You can connect any model. Omnifrax never holds a key. You pass in one function:

```js
import { understandWithAI } from './omnifrax_studio.js';

const { doc } = await understandWithAI('something long and free', {
  ask: async (prompt) => callYourModel(prompt), // gives back text
});
```

The answer is checked against the layout, and it still needs a person's approval. Never put a key in a web page. Call the model from a server.

## Voice

**Speak** in the studio uses the speech recognition in the browser, where it has one. Some browsers send the sound to their maker for this.

## Gestures

| Hand | While building | In an app |
| --- | --- | --- |
| Point ☝ | Next piece | You choose |
| Peace ✌ | Other tray (apps or fields) | You choose |
| Pinch 🤏 | Add the piece | You choose |
| Horns 🤘 | Take out the last | You choose |
| Fist ✊ | Undo | You choose |
| Thumbs up 👍 | Go and check it | You choose |

In an app, the JSON says what a gesture means:

```json
"input": { "gestures": { "point": "next", "pinch": "choose", "fist": "back" } }
```

Each gesture becomes one line of JSON, such as `{"input":"gesture","gesture":"pinch","means":"add_piece","added":"phone"}`. The studio has a button for each one, so nobody needs a camera.

The hand maths comes from the AirDraw app by the same maker. MediaPipe finds the 21 points of a hand. It is fetched from jsDelivr and Google only when someone turns the camera on. The picture stays on the device.

A thumbs up never approves by itself. It only opens the check.

**Not tested yet:** the camera. The maths was tested with made-up hand points, not with a real hand in front of a lens.
