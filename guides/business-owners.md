# Build your business app

You know your business. Omnifrax turns what you know into an app that your customers, your staff and you can use, without writing code. This guide goes from nothing to an app on your customers' phones. The first five steps take about half an hour, in your browser, with no sign-up.

## What you get

- **For your customers:** a page on their phone where they book, order or sign up. They can add it to their home screen like an app.
- **For your staff:** a desk view of the day, where they see and update what came in. On display glasses, if they need their hands free.
- **For you:** a dashboard with totals and a short summary of the business, on any screen, on display glasses, or as panels floating around you in a headset.
- **Rules you can trust:** customers agree before their details are kept, each list says why it keeps them and for how long, staff see only what their role allows, and every change is written to a log that shows if anyone edits it.

## 1. Pick your starter

Open the one closest to your business. Each is a whole app you can change.

| Your business | It starts with |
| --- | --- |
| [Clinic or practice](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=clinic) | Patients book a visit on their phone. The front desk sees the day. You see how busy it is |
| [Salon, barber or spa](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=salon) | Clients pick a service and a stylist. Staff see the day and record what was paid. You see the takings |
| [Restaurant or cafe](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=restaurant) | Guests reserve a table and see the menu. Waiters take orders. The kitchen reads them on glasses. You see the day's sales |
| [Shop or online store](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=shop) | Customers see what is in stock and order it. Staff confirm and deliver. You see sales and stock |
| [School, tutor or training centre](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=school) | Parents ask for a place. Teachers mark attendance. You see fees and numbers |
| [Gym or fitness studio](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=gym) | People book a class. Staff keep the members and their plans. You see fees and full classes |
| [Real estate agency](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=real_estate) | Buyers see the listings and ask for a viewing. Agents keep the diary. You see the portfolio |
| [Repairs and home services](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=repairs) | Customers ask for a visit. Staff plan the jobs. Technicians read them on glasses, hands free |
| [Events and tickets](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=events) | Guests sign up. Staff check them in at the door on glasses. You see how many are coming |
| [Hotel, guest house or homestay](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=hotel) | Guests ask for a room. Reception confirms. Housekeeping sees which rooms need work. You see nights sold |
| [Agency or consultancy](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=agency) | New clients write in. The team turns leads into projects. You see the pipeline |
| [Charity or community group](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=charity) | People offer to help. The team records gifts. Trustees see what came in |
| [Delivery and logistics](https://spacetechbusiness.github.io/omnifrax/studio.html?starter=delivery) | Customers ask for a pickup. Dispatch plans the routes. Drivers see the next drop on glasses |

No starter fits? Write a sentence instead, such as *"Make a booking app for my dog grooming business where people give their name, phone and dog's name and pick a time."*

## 2. Read it in plain words

The studio shows, in plain words, everything the app will do: who can see what, what it asks, how long it keeps things. Read every line. Lines marked **Please check** are guesses Omnifrax wants you to look at, such as the reason it gives your customers for keeping their details.

The same app is also written as JSON on the right of **Check it**. You never need to touch it, but anyone you trust can read it: a partner, a developer, a lawyer, or an AI assistant.

## 3. Change what doesn't fit

Go back to **Say it** and say one change at a time. These work:

- *Also ask for their email*
- *Add a field for allergies. Only staff can see allergies.*
- *Remove the phone field*
- *Keep records for 30 days*
- *Call it Glow Studio*
- *Also on Google glasses*
- *Customers use it on their phone and the owner sees it on a headset*

After each change, read the plain words again. If Omnifrax didn't understand something, it says so instead of guessing.

## 4. Approve it

On **Check it**, type your name and press **Approve this JSON**. Your approval is tied to this exact version: if even one letter changes later, the app needs approving again. Nothing is built before this step.

## 5. Try it with two people

**Use it** shows the app twice, as two people at the same moment. Book something as a customer on the left. On the right, sign in as staff or owner with the code shown, and the booking is there. Change the device on the right to glasses or floating panels to see how your staff or you would see it.

Want to be sure it works on your own phone or tablet? Open [Test this device](https://spacetechbusiness.github.io/omnifrax/studio.html#test) there.

## 6. Put it online

On **Take it with you**, press **Download the app as a zip**. It is a complete app: a server, the pages for phones, glasses and headsets, and your approved file.

It needs a host that runs Node.js and keeps files on a disk, such as Render, Railway, Fly.io or any small server. GitHub Pages can't run it, because your app keeps shared data. If you work with a developer, hand them the zip: its README has every step, and it takes them minutes.

Before you invite customers:

1. Use an https address. Hosts give you one.
2. Set your own sign-in codes: `CODE_STAFF` and `CODE_OWNER`, each a long phrase only you know.
3. Back up the file `data/app.json`. It holds your records.

## 7. Give your team their codes

Each role has one sign-in code. Give the staff code to your staff and keep the owner code to yourself. When someone leaves, change the code and restart the app.

## 8. Your customers add it to their phone

Send them the address. On Android they choose **Install app**; on iPhone, **Share** and then **Add to Home Screen**. It opens like an app, and the pages open without a connection once seen. Each customer gets a code when they book, to see or delete their own details later.

## 9. See your business on glasses or in the room

- **Meta Ray-Ban Display:** in the Meta AI app, open your glasses, then **App connections**, **Web apps**, **Add a web app**, and give it your app's address ending in `/glasses.html`. See [Glasses](glasses.md).
- **A headset with a browser,** such as Meta Quest: open your app's address. The screens float around you as panels. Where the headset allows it, **Open in the room** places them in your real room.

## Your data, your rules

- Customers tick a box to agree before personal details are kept, with your reason shown beside it.
- Each list says how many days records are kept. Older ones are removed.
- Phone numbers and other private fields can be marked **only staff**. They never leave the server for anyone else.
- The owner's summary works without any AI service: the app counts and totals the records itself, and says so. If you connect an AI model, personal details are never sent to it, and its answers are marked as made by AI.
- The audit log says who changed what and when, without the details.

These checks help. They aren't legal advice: check the privacy rules where you work.

## What it costs

Omnifrax is free and open source (Apache-2.0), with no account and no fees. You pay only your host, and an AI provider if you choose to connect one.

## When to call a developer

Omnifrax doesn't do these yet: taking payments, sending text messages or emails, maps, photos, a separate login for each customer, or several shops sharing one database. A developer can add them around your app, and the [roadmap](../ROADMAP.md) says what is planned.

## A whole ecosystem, one app at a time

Start with the app your customers touch first. Then add the next part of the business as its own app, such as stock, a staff rota or supplier orders. Each one is a single file you can read, approve and keep. Today each app keeps its own data; apps that share data are on the [roadmap](../ROADMAP.md).
