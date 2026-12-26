# Responsible AI and rules

Omnifrax checks every app against a list of rules before it can be approved. The rules are modelled on ideas in the EU's GDPR and AI Act and India's DPDP Act.

**This isn't legal advice.** The rules here are simple, and laws are not. Laws and their dates also change. Ask someone who knows the law where your app is used.

## What stops an approval

- Fields for passwords, card codes, PINs or one-time codes.
- Phone numbers and email addresses that everyone could see.
- Sensitive details, such as health or religion, that everyone could see.
- AI that would decide about people, with nobody checking.
- Requests to watch or collect in secret, to score people socially, to read the emotions of workers or students, to shut people out for who they are, or to make fake reviews.

These last checks look for words. They can miss a bad request, and they can stop a good one. A person's judgement comes first.

## What gives a warning

- No purpose, no consent, no contact, or no time limit for personal details.
- Personal details of children.
- An AI feature that anyone can use.

Each warning says what to do.

## What every app gets

- **Consent.** People see why their details are kept, and agree first.
- **Their own details.** On the web page, a person gets a code. With it they can see or delete what they gave.
- **A time limit.** `keep 90 days` deletes old records by itself.
- **An audit log.** Who did what and when, without the details.

## AI features

An app can summarise, suggest, answer, sort or translate its own records.

- Personal, sensitive and private fields never go to the model.
- Every answer says *Made by AI. Check it before you use it.* Without a model, the app counts by itself and says so.
- When a result affects someone, a person confirms it first.
- The model can't change records or press buttons. It only gives text.

## The approval

AI, gestures and old code can all write JSON. None of them can approve it. A person reads it in plain words, sees what wasn't understood, and puts their name on it. If anything changes, they have to look again.

## Say which rules apply

```
rules
  regions IN, EU
  purpose "To arrange your booking"
  ask consent
  contact "desk@greenleaf.example"
end
```

The rules are in `src/core/rules.js`, in one short file, so that anyone can read and improve them.
