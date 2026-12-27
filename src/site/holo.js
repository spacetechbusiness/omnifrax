// The holographic page: a restaurant made from the business starter, seen by its owner as panels floating in space.
// Left and right (or a swipe, or the buttons) turn the panels. On a headset or phone with WebXR AR, they open in the room.
import { mount, localClient } from './omnifrax_frontend.js';
import { createBackend, memoryAdapter } from './omnifrax_backend.js';

const root = document.getElementById('app');
const CODES = { staff: 'demo-staff-code', owner: 'demo-owner-code' };
async function start() {
  const doc = await (await fetch('./holo-demo.json')).json();
  const backend = await createBackend(doc, { adapter: memoryAdapter(), codes: CODES });
  // A few made-up records, so the owner's panels have something to show.
  const orders = backend.store.collection('orders'), bookings = backend.store.collection('reservations');
  for (const [table, items, amount, status] of [[4, 'Soup of the day, grilled fish', 24.5, 'Paid'], [7, 'Vegetable curry x2', 25, 'Served'], [2, 'Lemon tart, coffee', 8.5, 'Cooking'], [9, 'Grilled fish x3', 54, 'New'], [5, 'Soup of the day x4', 26, 'Paid']]) await orders.insert({ table, items, amount, status });
  for (const [name, time, people] of [['Asha', '19:00', 4], ['Ravi', '20:00', 2], ['Mei', '13:00', 6]]) await bookings.insert({ name, phone: '+44 20 7946 0000', date: '2027-01-15', time, people });
  const client = localClient(backend, 'owner');
  await client.send('POST', '/sign-in', { role: 'owner', code: CODES.owner });
  root.textContent = '';
  mount(root, { client, target: 'holographic', viewId: new URLSearchParams(location.search).get('view') || 'owner_holographic' });
}
start().catch((e) => { root.textContent = `The demo can't start: ${e.message}`; });
