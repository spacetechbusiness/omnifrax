// Ready-made apps for a business. Each is a whole Omnifrax document: what customers do on their phone, what staff
// see at the desk, and what the owner sees on glasses or a holographic display, all from the same live data.
// A starter is never approved: the owner reads it in plain words, changes what they want, and approves it.

const ROLES_HELP = 'Sign-in codes are made for each role the first time the app starts.';
const text = (label, more = {}) => ({ type: 'text', maxLength: 200, label, ...more });
const long = (label, more = {}) => ({ type: 'long_text', maxLength: 2000, label, ...more });
const person = (label = 'Name') => ({ type: 'text', required: true, maxLength: 120, personal: true, label });
const phone = (only) => ({ type: 'phone', required: true, personal: true, only, label: 'Phone' });
const email = (only, required = false) => ({ type: 'email', personal: true, only, label: 'Email', ...(required && { required }) });
const choice = (label, options, more = {}) => ({ type: 'choice', options, label, ...more });
const money = (label, more = {}) => ({ type: 'money', min: 0, label, ...more });
const whole = (label, min, max, more = {}) => ({ type: 'whole', min, max, label, ...more });
const date = (label, more = {}) => ({ type: 'date', label, ...more });
const yes = (label, more = {}) => ({ type: 'yes_no', label, ...more });
const SLOTS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];
const can = (add, see, change = see, remove = see) => ({ add, see, change, remove });

const form = (data, ask, button, thanks) => ({ kind: 'form', data, ask, ...(button && { button }), ...(thanks && { thanks }) });
const list = (data, shows, title, more = {}) => ({ kind: 'list', data, shows, ...(title && { title }), ...more });
const total = (data, field, title) => ({ kind: 'total', data, field, ...(title && { title }) });
const words = (t) => ({ kind: 'text', text: t });
const summary = (over, title, about) => ({ id: `summarise_${over}`, title, does: 'summarise', over, for: ['owner'], about, person_checks: true });

/**
 * Puts the parts together, with the parts every business app needs: consent, a purpose, a contact, and views for
 * customers on the web, staff on the web, and the owner on glasses and on a holographic display.
 */
function make(s) {
  const roles = ['staff', 'owner'];
  const doc = {
    omnifrax: '0.1',
    app: { name: s.name, title: s.title, about: s.about, language: 'en' },
    targets: ['web', 'glasses_meta', 'holographic'],
    roles,
    data: s.data,
    screens: [
      { id: 'home', title: s.home.title, show: s.home.show },
      { id: 'desk', title: s.desk.title, for: ['staff', 'owner'], show: s.desk.show },
      { id: 'dashboard', title: 'Dashboard', for: ['owner'], show: [...s.dashboard, { kind: 'ai', use: s.ai.id }] },
    ],
    views: [
      { id: 'customer', title: 'Customers, on their phone', for: 'anyone', on: 'web', screens: ['home'] },
      { id: 'staff_desk', title: 'Staff, at the desk', for: 'staff', on: 'web', screens: ['desk', 'home'] },
      { id: 'staff_glasses', title: 'Staff, on glasses', for: 'staff', on: 'glasses_meta', screens: ['desk'] },
      { id: 'owner_web', title: 'The owner, on a laptop or phone', for: 'owner', on: 'web', screens: ['dashboard', 'desk', 'home'] },
      { id: 'owner_glasses', title: 'The owner, on glasses', for: 'owner', on: 'glasses_meta', screens: ['dashboard'] },
      { id: 'owner_holographic', title: 'The owner, on a holographic display', for: 'owner', on: 'holographic', screens: ['dashboard', 'desk'] },
    ],
    ai: [s.ai],
    rules: { purpose: s.purpose, consent: true, contact: s.contact || 'Ask at the front desk, or reply to any message from us', ...(s.children && { children: true }) },
    origin: { from: 'json', file: `starters/${s.id}.omnifrax`, words: [`${s.kind}: ${s.about}`], notes: [
      { level: 'check', text: 'This is a starter. Read every screen and field, and change what doesn\'t fit your business' },
      { level: 'check', text: `Put your own contact in the rules: ${s.contact ? 'it says' : 'it says only'} "${s.contact || 'Ask at the front desk, or reply to any message from us'}"` },
      { level: 'info', text: ROLES_HELP },
    ] },
  };
  return doc;
}

/** Each: kind (what the gallery calls it), for (who it suits), and make() for a fresh copy of the document. */
const LIST = [
  {
    id: 'clinic', kind: 'Clinic or practice', for: 'Dentists, doctors, physiotherapists, vets',
    name: 'clinic', title: 'Clinic appointments', about: 'Patients book a visit on their phone. The front desk sees the day. The owner sees how busy it is.',
    purpose: 'To arrange your appointment and to contact you about it',
    data: {
      appointments: { title: 'Appointments', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), date: date('Day', { required: true }), time: choice('Time', SLOTS, { required: true }), reason: long('Reason for the visit', { sensitive: true, only: ['staff', 'owner'] }), arrived: yes('Arrived') }, can: can(['anyone'], ['staff', 'owner']), one_per: [['date', 'time']], keep_days: 180 },
      payments: { title: 'Payments', fields: { patient: person('Patient'), amount: money('Amount', { required: true }), method: choice('Paid by', ['Cash', 'Card', 'UPI', 'Insurance'], { required: true }) }, can: can(['staff', 'owner'], ['staff', 'owner'], ['owner'], ['owner']), keep_days: 2555 },
    },
    home: { title: 'Book a visit', show: [words('Choose a day and a time. We will call you if anything changes.'), form('appointments', ['name', 'phone', 'date', 'time', 'reason'], 'Book', 'Thank you. Your appointment is saved.')] },
    desk: { title: 'Today', show: [list('appointments', ['date', 'time', 'name', 'phone', 'arrived'], 'Appointments'), form('payments', ['patient', 'amount', 'method'], 'Save the payment'), list('payments', ['patient', 'amount', 'method'], 'Payments')] },
    dashboard: [total('payments', 'amount', 'Money taken'), list('appointments', ['date', 'time', 'arrived'], 'Visits')],
    ai: summary('appointments', 'How busy we are', 'Summarise which days and times are busiest and how many people arrived'),
  },
  {
    id: 'salon', kind: 'Salon, barber or spa', for: 'Hair and beauty salons, barbers, spas, nail studios',
    name: 'salon', title: 'Salon bookings', about: 'Clients pick a service and a stylist. Staff see the day and record what was paid. The owner sees the takings.',
    purpose: 'To book your appointment and remind you of it',
    data: {
      bookings: { title: 'Bookings', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), service: choice('Service', ['Haircut', 'Colour', 'Beard trim', 'Manicure', 'Massage', 'Facial'], { required: true }), stylist: choice('With', ['Anyone', 'Priya', 'Sam', 'Lee'], { required: true, default: 'Anyone' }), date: date('Day', { required: true }), time: choice('Time', SLOTS, { required: true }) }, can: can(['anyone'], ['staff', 'owner']), one_per: [['stylist', 'date', 'time']], keep_days: 120 },
      services: { title: 'Prices', fields: { service: text('Service', { required: true }), price: money('Price', { required: true }), minutes: whole('Minutes', 5, 480) }, can: can(['owner'], ['anyone'], ['owner'], ['owner']),
        start_with: [{ service: 'Haircut', price: 25, minutes: 45 }, { service: 'Colour', price: 60, minutes: 90 }, { service: 'Beard trim', price: 12, minutes: 20 }, { service: 'Manicure', price: 20, minutes: 40 }, { service: 'Massage', price: 45, minutes: 60 }, { service: 'Facial', price: 35, minutes: 50 }] },
      sales: { title: 'Takings', fields: { client: text('Client', { required: true, personal: true }), service: text('Service', { required: true }), amount: money('Paid', { required: true }), tip: money('Tip') }, can: can(['staff', 'owner'], ['staff', 'owner'], ['owner'], ['owner']), keep_days: 2555 },
    },
    home: { title: 'Book', show: [list('services', ['service', 'price', 'minutes'], 'Our prices'), form('bookings', ['name', 'phone', 'service', 'stylist', 'date', 'time'], 'Book', 'Booked. See you soon.')] },
    desk: { title: 'The day', show: [list('bookings', ['date', 'time', 'name', 'service', 'stylist'], 'Bookings'), form('sales', ['client', 'service', 'amount', 'tip'], 'Save the sale')] },
    dashboard: [total('sales', 'amount', 'Takings'), total('sales', 'tip', 'Tips'), list('sales', ['service', 'amount', 'tip'], 'Sales')],
    ai: summary('bookings', 'Busy times and favourite services', 'Summarise which services and times are most asked for'),
  },
  {
    id: 'restaurant', kind: 'Restaurant or cafe', for: 'Restaurants, cafes, bakeries, food trucks',
    name: 'restaurant', title: 'Tables and orders', about: 'Guests reserve a table and see the menu. Waiters take orders. The kitchen reads them on glasses. The owner sees the day\'s sales.',
    purpose: 'To keep your table and to call you if we need to',
    data: {
      reservations: { title: 'Reservations', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), date: date('Day', { required: true }), time: choice('Time', ['12:00', '13:00', '14:00', '19:00', '20:00', '21:00'], { required: true }), people: whole('How many people', 1, 20, { required: true }), notes: long('Anything we should know', { help: 'Such as a high chair or a birthday' }) }, can: can(['anyone'], ['staff', 'owner']), keep_days: 60 },
      orders: { title: 'Orders', fields: { table: whole('Table', 1, 200, { required: true }), items: long('What they ordered', { required: true }), amount: money('Bill'), status: choice('Status', ['New', 'Cooking', 'Served', 'Paid'], { required: true, default: 'New' }) }, can: can(['staff', 'owner'], ['staff', 'owner']), keep_days: 400 },
      menu: { title: 'Menu', fields: { dish: text('Dish', { required: true }), price: money('Price', { required: true }), vegetarian: yes('Vegetarian') }, can: can(['owner'], ['anyone'], ['owner'], ['owner']),
        start_with: [{ dish: 'Soup of the day', price: 6.5, vegetarian: true }, { dish: 'Grilled fish', price: 18, vegetarian: false }, { dish: 'Vegetable curry', price: 12.5, vegetarian: true }, { dish: 'Lemon tart', price: 5, vegetarian: true }] },
    },
    home: { title: 'Reserve a table', show: [list('menu', ['dish', 'price', 'vegetarian'], 'Menu'), form('reservations', ['name', 'phone', 'date', 'time', 'people', 'notes'], 'Reserve', 'Your table is reserved.')] },
    desk: { title: 'Service', show: [form('orders', ['table', 'items', 'amount', 'status'], 'Send to the kitchen'), list('orders', ['table', 'items', 'status', 'amount'], 'Orders'), list('reservations', ['date', 'time', 'name', 'people', 'notes'], 'Reservations')] },
    dashboard: [total('orders', 'amount', 'Sales'), total('reservations', 'people', 'Guests booked'), list('orders', ['table', 'status', 'amount'], 'Orders')],
    ai: summary('orders', 'How the service went', 'Summarise the orders: how many, how they stand, and the busiest tables'),
  },
  {
    id: 'shop', kind: 'Shop or online store', for: 'Shops, online sellers, home businesses',
    name: 'shop', title: 'Shop orders', about: 'Customers see what is in stock and order it. Staff confirm and deliver. The owner sees sales and stock.',
    purpose: 'To deliver your order and to contact you about it',
    data: {
      products: { title: 'Products', fields: { product: text('Product', { required: true }), price: money('Price', { required: true }), stock: whole('In stock', 0, 1000000) }, can: can(['staff', 'owner'], ['anyone'], ['staff', 'owner'], ['owner']),
        start_with: [{ product: 'Tea, 250 g', price: 4.5, stock: 40 }, { product: 'Honey, 500 g', price: 7.25, stock: 25 }, { product: 'Gift box', price: 19.99, stock: 10 }] },
      orders: { title: 'Orders', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), product: text('What you want', { required: true }), quantity: whole('How many', 1, 1000, { required: true, default: 1 }), delivery: choice('Delivery', ['Pick up', 'Deliver to me'], { required: true }), address: long('Address', { personal: true, only: ['staff', 'owner'] }), amount: money('To pay', { help: 'Filled in by the shop' }), status: choice('Status', ['New', 'Packed', 'Sent', 'Done'], { default: 'New' }) }, can: can(['anyone'], ['staff', 'owner']), keep_days: 730 },
    },
    home: { title: 'Order', show: [list('products', ['product', 'price', 'stock'], 'In stock'), form('orders', ['name', 'phone', 'product', 'quantity', 'delivery', 'address'], 'Order', 'Thank you. We will call you to confirm.')] },
    desk: { title: 'Orders', show: [list('orders', ['product', 'quantity', 'name', 'phone', 'delivery', 'status', 'amount'], 'Orders'), list('products', ['product', 'price', 'stock'], 'Stock')] },
    dashboard: [total('orders', 'amount', 'Sales'), total('orders', 'quantity', 'Items ordered'), total('products', 'stock', 'Items in stock')],
    ai: summary('orders', 'What sells', 'Summarise which products sell most and how orders stand'),
  },
  {
    id: 'school', kind: 'School, tutor or training centre', for: 'Schools, tuition centres, coaching classes, music teachers',
    name: 'school', title: 'Admissions and fees', about: 'Parents ask for a place. Teachers mark attendance. The owner sees fees and numbers.',
    purpose: 'To answer your admission request and to keep the class register', children: true,
    data: {
      enquiries: { title: 'Admission requests', fields: { parent: person('Parent or guardian'), phone: phone(['staff', 'owner']), student: text('Student\'s first name', { required: true, personal: true }), class: choice('Class', ['Beginner', 'Intermediate', 'Advanced'], { required: true }), message: long('Message') }, can: can(['anyone'], ['staff', 'owner']), keep_days: 365 },
      attendance: { title: 'Attendance', fields: { student: text('Student', { required: true, personal: true }), date: date('Day', { required: true }), present: yes('Present') }, can: can(['staff', 'owner'], ['staff', 'owner']), one_per: [['student', 'date']], keep_days: 400 },
      fees: { title: 'Fees', fields: { student: text('Student', { required: true, personal: true }), month: choice('Month', ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], { required: true }), amount: money('Paid', { required: true }) }, can: can(['staff', 'owner'], ['staff', 'owner'], ['owner'], ['owner']), keep_days: 2555 },
    },
    home: { title: 'Ask for a place', show: [words('Tell us who the place is for. We will call you back.'), form('enquiries', ['parent', 'phone', 'student', 'class', 'message'], 'Send', 'Thank you. We will call you soon.')] },
    desk: { title: 'Classes', show: [form('attendance', ['student', 'date', 'present'], 'Mark'), list('attendance', ['date', 'student', 'present'], 'Register'), form('fees', ['student', 'month', 'amount'], 'Save the fee'), list('enquiries', ['parent', 'phone', 'student', 'class'], 'Requests')] },
    dashboard: [total('fees', 'amount', 'Fees received'), list('fees', ['student', 'month', 'amount'], 'Fees')],
    ai: summary('enquiries', 'Admission requests', 'Summarise how many requests came for each class'),
  },
  {
    id: 'gym', kind: 'Gym or fitness studio', for: 'Gyms, yoga studios, dance and martial-arts schools',
    name: 'gym', title: 'Members and classes', about: 'People book a class. Staff keep the members and their plans. The owner sees fees and full classes.',
    purpose: 'To keep your place in a class and your membership',
    data: {
      classes: { title: 'Class bookings', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), class: choice('Class', ['Yoga 07:00', 'Strength 08:00', 'Spin 12:30', 'HIIT 18:00', 'Pilates 19:00'], { required: true }), date: date('Day', { required: true }) }, can: can(['anyone'], ['staff', 'owner']), one_per: [['name', 'class', 'date']], keep_days: 90 },
      members: { title: 'Members', fields: { name: person('Member'), phone: phone(['staff', 'owner']), plan: choice('Plan', ['Monthly', 'Quarterly', 'Yearly'], { required: true }), fee: money('Fee', { required: true }), joined: date('Joined') }, can: can(['staff', 'owner'], ['staff', 'owner']), keep_days: 1095 },
    },
    home: { title: 'Book a class', show: [words('Classes are open to members and guests.'), form('classes', ['name', 'phone', 'class', 'date'], 'Book my place', 'You are booked in.')] },
    desk: { title: 'Front desk', show: [list('classes', ['date', 'class', 'name'], 'Bookings'), form('members', ['name', 'phone', 'plan', 'fee', 'joined'], 'Add the member'), list('members', ['name', 'plan', 'fee', 'joined'], 'Members')] },
    dashboard: [total('members', 'fee', 'Membership fees'), list('members', ['plan', 'fee', 'joined'], 'Plans')],
    ai: summary('classes', 'Which classes fill up', 'Summarise which classes and days are most booked'),
  },
  {
    id: 'real_estate', kind: 'Real estate agency', for: 'Estate agents, property managers, builders',
    name: 'real_estate', title: 'Listings and viewings', about: 'Buyers see the listings and ask for a viewing. Agents keep the diary. The owner sees the portfolio.',
    purpose: 'To arrange your viewing and to tell you about the property',
    data: {
      listings: { title: 'Listings', fields: { title: text('Property', { required: true }), area: text('Area', { required: true }), kind: choice('Kind', ['Flat', 'House', 'Plot', 'Office', 'Shop'], { required: true }), bedrooms: whole('Bedrooms', 0, 20), price: money('Price', { required: true }), status: choice('Status', ['Available', 'Under offer', 'Sold'], { required: true, default: 'Available' }) }, can: can(['staff', 'owner'], ['anyone'], ['staff', 'owner'], ['owner']),
        start_with: [{ title: 'Two-bedroom flat near the park', area: 'Riverside', kind: 'Flat', bedrooms: 2, price: 185000, status: 'Available' }, { title: 'Family house with a garden', area: 'Hillview', kind: 'House', bedrooms: 4, price: 420000, status: 'Under offer' }] },
      viewings: { title: 'Viewings', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), property: text('Which property', { required: true }), date: date('Day', { required: true }), time: choice('Time', SLOTS, { required: true }) }, can: can(['anyone'], ['staff', 'owner']), one_per: [['property', 'date', 'time']], keep_days: 180 },
    },
    home: { title: 'Find a home', show: [list('listings', ['title', 'area', 'kind', 'bedrooms', 'price', 'status'], 'For sale'), form('viewings', ['name', 'phone', 'property', 'date', 'time'], 'Ask for a viewing', 'Thank you. An agent will confirm.')] },
    desk: { title: 'Diary', show: [list('viewings', ['date', 'time', 'property', 'name', 'phone'], 'Viewings'), form('listings', ['title', 'area', 'kind', 'bedrooms', 'price', 'status'], 'Add the listing')] },
    dashboard: [total('listings', 'price', 'Value of all listings'), list('listings', ['title', 'status', 'price'], 'Portfolio')],
    ai: summary('viewings', 'Which homes people want to see', 'Summarise which properties get the most viewing requests'),
  },
  {
    id: 'repairs', kind: 'Repairs and home services', for: 'Plumbers, electricians, cleaners, appliance repair',
    name: 'repairs', title: 'Service requests', about: 'Customers ask for a visit. Staff plan the jobs. Technicians read them on glasses, hands free. The owner sees the work and the money.',
    purpose: 'To come to you, do the job and send you the bill',
    data: {
      requests: { title: 'Requests', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), address: long('Address', { required: true, personal: true, only: ['staff', 'owner'] }), job: choice('What needs doing', ['Plumbing', 'Electrical', 'Appliance', 'Carpentry', 'Cleaning', 'Something else'], { required: true }), details: long('Tell us more'), day: date('Best day') }, can: can(['anyone'], ['staff', 'owner']), keep_days: 365 },
      jobs: { title: 'Jobs', fields: { customer: text('Customer', { required: true, personal: true }), job: text('Job', { required: true }), technician: choice('Technician', ['Ana', 'Ravi', 'Tom'], { required: true }), status: choice('Status', ['Planned', 'On the way', 'Done', 'Paid'], { required: true, default: 'Planned' }), charge: money('Charge') }, can: can(['staff', 'owner'], ['staff', 'owner']), keep_days: 2555 },
    },
    home: { title: 'Book a visit', show: [words('Tell us what needs doing. We will call to agree a time.'), form('requests', ['name', 'phone', 'address', 'job', 'details', 'day'], 'Send the request', 'Thank you. We will call you today.')] },
    desk: { title: 'Jobs', show: [list('jobs', ['technician', 'customer', 'job', 'status', 'charge'], 'Jobs'), form('jobs', ['customer', 'job', 'technician', 'status', 'charge'], 'Plan the job'), list('requests', ['job', 'name', 'phone', 'address', 'day'], 'New requests')] },
    dashboard: [total('jobs', 'charge', 'Charged'), list('jobs', ['technician', 'status', 'charge'], 'Work')],
    ai: summary('jobs', 'How the work stands', 'Summarise the jobs by status and technician'),
  },
  {
    id: 'events', kind: 'Events and tickets', for: 'Conferences, weddings, workshops, concerts, meetups',
    name: 'events', title: 'Event sign-up', about: 'Guests sign up. Staff check them in at the door on glasses. The owner sees how many are coming.',
    purpose: 'To keep your place and to send you event news',
    data: {
      guests: { title: 'Guests', fields: { name: person('Your name'), email: email(['staff', 'owner'], true), ticket: choice('Ticket', ['Standard', 'VIP', 'Student', 'Speaker'], { required: true }), people: whole('How many people', 1, 10, { required: true, default: 1 }), needs: long('Food or access needs', { sensitive: true, only: ['staff', 'owner'] }), checked_in: yes('Checked in') }, can: can(['anyone'], ['staff', 'owner']), one_per: [['email']], keep_days: 120 },
    },
    home: { title: 'Sign up', show: [words('Save your place. You will get a code to change or cancel it later.'), form('guests', ['name', 'email', 'ticket', 'people', 'needs'], 'Save my place', 'You are on the list.')] },
    desk: { title: 'The door', show: [list('guests', ['name', 'ticket', 'people', 'checked_in'], 'Guests')] },
    dashboard: [total('guests', 'people', 'People coming'), list('guests', ['ticket', 'people', 'checked_in'], 'Tickets')],
    ai: summary('guests', 'Who is coming', 'Summarise the guests by ticket and how many have checked in'),
  },
  {
    id: 'hotel', kind: 'Hotel, guest house or homestay', for: 'Hotels, B&Bs, homestays, hostels',
    name: 'hotel', title: 'Rooms and stays', about: 'Guests ask for a room. Reception confirms. Housekeeping sees which rooms need work. The owner sees nights sold.',
    purpose: 'To keep your room and to contact you about your stay',
    data: {
      stays: { title: 'Stays', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), email: email(['staff', 'owner']), arrive: date('Arriving', { required: true }), nights: whole('Nights', 1, 60, { required: true }), room: choice('Room', ['Single', 'Double', 'Family', 'Suite'], { required: true }), guests: whole('Guests', 1, 8, { required: true }), status: choice('Status', ['Asked', 'Confirmed', 'Here', 'Left'], { default: 'Asked' }) }, can: can(['anyone'], ['staff', 'owner']), keep_days: 730 },
      rooms: { title: 'Housekeeping', fields: { room: text('Room number', { required: true }), task: choice('Task', ['Clean', 'Fix', 'Check'], { required: true }), done: yes('Done') }, can: can(['staff', 'owner'], ['staff', 'owner']) },
    },
    home: { title: 'Book a room', show: [form('stays', ['name', 'phone', 'email', 'arrive', 'nights', 'room', 'guests'], 'Ask for the room', 'Thank you. We will confirm by phone.')] },
    desk: { title: 'Reception', show: [list('stays', ['arrive', 'nights', 'room', 'name', 'phone', 'status'], 'Stays'), form('rooms', ['room', 'task', 'done'], 'Add a task'), list('rooms', ['room', 'task', 'done'], 'Housekeeping')] },
    dashboard: [total('stays', 'nights', 'Nights booked'), total('stays', 'guests', 'Guests'), list('stays', ['arrive', 'room', 'nights', 'status'], 'Stays')],
    ai: summary('stays', 'How full we are', 'Summarise the stays by room type and status'),
  },
  {
    id: 'agency', kind: 'Agency or consultancy', for: 'Agencies, consultants, freelancers, studios',
    name: 'agency', title: 'Leads and projects', about: 'New clients write in. The team turns leads into projects. The owner sees the pipeline.',
    purpose: 'To answer your enquiry',
    data: {
      leads: { title: 'Enquiries', fields: { name: person('Your name'), email: email(['staff', 'owner'], true), company: text('Company'), budget: choice('Budget', ['Under 5,000', '5,000 to 20,000', '20,000 to 100,000', 'Over 100,000'], { required: true }), message: long('What you need', { required: true }) }, can: can(['anyone'], ['staff', 'owner']), keep_days: 365 },
      projects: { title: 'Projects', fields: { client: text('Client', { required: true }), project: text('Project', { required: true }), value: money('Value', { required: true }), stage: choice('Stage', ['Proposal', 'Won', 'Working', 'Delivered', 'Lost'], { required: true, default: 'Proposal' }) }, can: can(['staff', 'owner'], ['staff', 'owner']) },
    },
    home: { title: 'Work with us', show: [words('Tell us about your project. We reply within two working days.'), form('leads', ['name', 'email', 'company', 'budget', 'message'], 'Send', 'Thank you. We will be in touch.')] },
    desk: { title: 'Pipeline', show: [list('leads', ['name', 'company', 'budget', 'email'], 'New enquiries'), form('projects', ['client', 'project', 'value', 'stage'], 'Add the project'), list('projects', ['client', 'project', 'stage', 'value'], 'Projects')] },
    dashboard: [total('projects', 'value', 'Pipeline value'), list('projects', ['client', 'stage', 'value'], 'Projects')],
    ai: summary('projects', 'The pipeline', 'Summarise the projects by stage and value'),
  },
  {
    id: 'charity', kind: 'Charity or community group', for: 'Charities, clubs, places of worship, residents\' groups',
    name: 'charity', title: 'Volunteers and donations', about: 'People offer to help. The team records gifts. Trustees see what came in.',
    purpose: 'To organise volunteers and to thank donors',
    data: {
      volunteers: { title: 'Volunteers', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), help: choice('I can help with', ['Events', 'Driving', 'Cooking', 'Teaching', 'Office work', 'Anything'], { required: true }), when: choice('When', ['Weekday mornings', 'Weekday evenings', 'Weekends'], { required: true }) }, can: can(['anyone'], ['staff', 'owner']), keep_days: 730 },
      donations: { title: 'Donations', fields: { donor: text('Donor', { required: true, personal: true }), amount: money('Amount', { required: true }), method: choice('Given by', ['Cash', 'Bank transfer', 'Card', 'Cheque'], { required: true }), gift_aid: yes('Tax relief claimed') }, can: can(['staff', 'owner'], ['staff', 'owner'], ['owner'], ['owner']), keep_days: 2555 },
    },
    home: { title: 'Help us', show: [words('Thank you for offering your time.'), form('volunteers', ['name', 'phone', 'help', 'when'], 'Offer to help', 'Thank you. We will call you.')] },
    desk: { title: 'The team', show: [list('volunteers', ['name', 'phone', 'help', 'when'], 'Volunteers'), form('donations', ['donor', 'amount', 'method', 'gift_aid'], 'Record the gift'), list('donations', ['donor', 'amount', 'method'], 'Donations')] },
    dashboard: [total('donations', 'amount', 'Donations'), list('donations', ['method', 'amount'], 'Gifts')],
    ai: summary('volunteers', 'Who can help, and when', 'Summarise the volunteers by what they offer and when they are free'),
  },
  {
    id: 'delivery', kind: 'Delivery and logistics', for: 'Couriers, movers, grocery and parcel delivery',
    name: 'delivery', title: 'Deliveries', about: 'Customers ask for a pickup. Dispatch plans the routes. Drivers see the next drop on glasses. The owner sees the day.',
    purpose: 'To collect and deliver your parcel',
    data: {
      pickups: { title: 'Pickups', fields: { name: person('Your name'), phone: phone(['staff', 'owner']), from: long('Pick up from', { required: true, personal: true, only: ['staff', 'owner'] }), to: long('Deliver to', { required: true, personal: true, only: ['staff', 'owner'] }), size: choice('Size', ['Envelope', 'Small box', 'Large box', 'Furniture'], { required: true }), day: date('Day', { required: true }) }, can: can(['anyone'], ['staff', 'owner']), keep_days: 180 },
      runs: { title: 'Runs', fields: { driver: choice('Driver', ['Driver 1', 'Driver 2', 'Driver 3'], { required: true }), stop: text('Stop', { required: true }), status: choice('Status', ['Waiting', 'On the way', 'Delivered', 'Failed'], { required: true, default: 'Waiting' }), charge: money('Charge') }, can: can(['staff', 'owner'], ['staff', 'owner']), keep_days: 730 },
    },
    home: { title: 'Send a parcel', show: [form('pickups', ['name', 'phone', 'from', 'to', 'size', 'day'], 'Ask for a pickup', 'Thank you. We will text you the time.')] },
    desk: { title: 'Dispatch', show: [list('runs', ['driver', 'stop', 'status'], 'Runs'), form('runs', ['driver', 'stop', 'status', 'charge'], 'Add a stop'), list('pickups', ['day', 'size', 'name', 'phone', 'from', 'to'], 'Pickups')] },
    dashboard: [total('runs', 'charge', 'Charged'), list('runs', ['driver', 'status', 'charge'], 'The day')],
    ai: summary('runs', 'How the day is going', 'Summarise the runs by driver and status'),
  },
];

/** The starters by id: { kind, for, about, make() }. make() gives a fresh document each time. */
export const STARTERS = Object.fromEntries(LIST.map((s) => [s.id, { id: s.id, kind: s.kind, for: s.for, title: s.title, about: s.about, make: () => make(structuredClone(s)) }]));
/** A starter's document, or an error that lists the starters. */
export function starter(id) {
  if (!Object.hasOwn(STARTERS, id)) throw new Error(`There is no starter called ${id}. There are: ${Object.keys(STARTERS).join(', ')}`);
  return STARTERS[id].make();
}
