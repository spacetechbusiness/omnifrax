# The JSON layout

One JSON document describes a whole app: what people see, what the server does, what is stored, the logic, the AI features and the rules. The full layout is in [schema/omnifrax.schema.json](../schema/omnifrax.schema.json), as JSON Schema draft 2020-12. Any tool that reads JSON Schema can check it.

```json
{
  "omnifrax": "0.1",
  "app": { "name": "clinic", "title": "Green Leaf Clinic", "language": "en" },
  "targets": ["web", "glasses_meta"],
  "roles": ["staff"],
  "data": {
    "bookings": {
      "title": "Bookings",
      "fields": {
        "name": { "type": "text", "required": true, "personal": true },
        "phone": { "type": "phone", "personal": true, "only": ["staff"] },
        "time": { "type": "choice", "options": ["10:00", "11:00"], "required": true }
      },
      "one_per": [["time"]],
      "can": { "add": ["anyone"], "see": ["staff"], "change": ["staff"], "remove": ["staff"] },
      "keep_days": 90
    }
  },
  "screens": [
    { "id": "home", "title": "Book", "show": [{ "kind": "form", "data": "bookings", "ask": ["name", "phone", "time"], "button": "Book" }] },
    { "id": "desk", "title": "Bookings", "for": ["staff"], "show": [{ "kind": "list", "data": "bookings", "shows": ["name", "phone", "time"] }] }
  ],
  "views": [
    { "id": "visitor", "for": "anyone", "on": "web", "screens": ["home"] },
    { "id": "dentist", "for": "staff", "on": "glasses_meta", "screens": ["desk"] }
  ],
  "rules": { "purpose": "To arrange your booking", "consent": true, "contact": "desk@greenleaf.example" }
}
```

## The parts

| Part | What it holds |
| --- | --- |
| `app` | Name, title, what it's about, its language |
| `targets` | Displays: `web` (phones and computers), `glasses_meta`, `glasses_google`, `holographic` (floating panels for headsets and holographic displays) |
| `roles` | Kinds of people who sign in. `anyone` is always there |
| `data` | What is stored: fields, who can do what, how long it's kept |
| `screens` | What people see. Blocks: heading, text, bullets, table, image, link, form, list, total, run, go, ai |
| `views` | Which screens each role gets on each device |
| `logic` | Functions, kinds of things, and the steps that run at the start |
| `ai` | AI features: summarise, suggest, answer, sort, translate. For whom, over which data |
| `input` | Voice on or off, and what each gesture means |
| `rules` | Regions, purpose, consent, contact, whether it's for children |
| `origin` | Where it came from, and notes. A `gap` is something that wasn't understood or converted |
| `approval` | Who approved it, when, and the fingerprint of the exact JSON |

It never mentions pixels or places on a screen. That is why the same file fits a page, glasses and later other displays.

## Logic as JSON

`total + price * 2` is:

```json
{ "do": "+", "left": { "name": "total" }, "right": { "do": "*", "left": { "name": "price" }, "right": { "value": 2 } } }
```

Every step and every value has exactly one shape. Because logic is data, it can be checked, compared, approved and written in other languages.

## The approval

`approve()` takes a SHA-256 fingerprint of everything except the approval itself. The order of the keys doesn't matter. Any other change does, and then the backend, the code writers and the app builder refuse the file.

An approval says that somebody with this file wrote a name on it. It isn't a signature, so it doesn't prove who that was.

## Changing the layout

The source is `scripts/make-schema.js`. `npm run build` writes the schema files from it.
