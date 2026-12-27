// The studio page and the apps it shows, in a simulated browser (jsdom). It has no real screen, camera or layout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

// The simulated browser (jsdom 31) is made for Node 22 and newer, though the libraries themselves run in Node 20.
let JSDOM; if (Number(process.versions.node.split('.')[0]) >= 22) try { ({ JSDOM } = await import('jsdom')); } catch { /* skipped below */ }
const docs = new URL('../docs/', import.meta.url), skip = !JSDOM ? 'jsdom needs a newer Node' : !existsSync(new URL('studio.js', docs)) && 'run npm run build first';
const wait = async (f, what) => { for (let i = 0; i < 300; i++) { const v = f(); if (v) return v; await new Promise((r) => setTimeout(r, 10)); } throw new Error(`Never happened: ${what}\n${document.body.textContent.slice(0, 1500)}`); };
let F, B, S;
const errors = [];
if (!skip) {
  const w = new JSDOM(readFileSync(new URL('studio.html', docs), 'utf8'), { url: 'http://localhost/', pretendToBeVisual: true }).window; w.scrollTo = () => {};
  for (const k of ['window', 'document', 'location', 'history', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLIFrameElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'MutationObserver', 'getComputedStyle', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame', 'scrollTo', 'addEventListener', 'removeEventListener', 'navigator']) Object.defineProperty(globalThis, k, { value: k === 'window' ? w : ['requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'addEventListener', 'removeEventListener'].includes(k) ? w[k].bind(w) : w[k], configurable: true, writable: true });
  const real = globalThis.fetch; globalThis.fetch = async (u, ...r) => String(u).startsWith('./') ? new Response(readFileSync(new URL(u, docs))) : real(u, ...r);
  const say = console.error; console.error = (...a) => { errors.push(a.join(' ')); say(...a); };
  F = await import(new URL('omnifrax_frontend.js', docs)); B = await import(new URL('omnifrax_backend.js', docs)); S = await import(new URL('omnifrax_studio.js', docs));
}
const $ = (s, at = document) => at.querySelector(s), all = (s, at = document) => [...at.querySelectorAll(s)];
const button = (t, at = document) => all('button', at).find((b) => b.textContent.trim() === t || b.textContent.trim().endsWith(t) && /^\d/.test(b.textContent));
const type = (el, v) => { const p = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : el.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement; Object.getOwnPropertyDescriptor(p.prototype, 'value').set.call(el, v); el.dispatchEvent(new window.Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };
const press = (el, key) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const clinic = () => JSON.parse(readFileSync(new URL('demo.json', docs), 'utf8'));
const place = () => { const d = document.createElement('div'); document.body.append(d); return d; };

test('the web app: a visitor books, staff see it at once, and only what each may see is drawn', { skip }, async () => {
  const b = await B.createBackend(clinic(), { limits: { minute: 5000 } }), visitor = place(), desk = place(); F.mount(visitor, { client: F.localClient(b), target: 'web' }); F.mount(desk, { client: F.localClient(b), target: 'web' });
  await wait(() => $('form.of-form', visitor), 'the form'); assert.equal(all('nav button', visitor).length, 0); assert.match(visitor.textContent, /Only staff can see this/);
  (await wait(() => button('Sign in', desk), 'the sign-in button')).click(); await wait(() => $('.of-sign-open', desk), 'sign in'); type($('.of-sign-open input', desk), b.codes.staff); await wait(() => $('.of-sign-open input', desk).value, 'typed'); $('.of-sign-open .of-main', desk).click(); await wait(() => /Signed in as staff/.test(desk.textContent), 'signed in'); await wait(() => /Nothing here yet/.test(desk.textContent), 'an empty list');
  const inputs = all('input', $('form.of-form', visitor)); type(inputs[0], 'Asha <b>x</b>'); type(inputs[1], '9840000000'); inputs.find((i) => i.value === '10:00').click(); all('input[type=checkbox]', visitor)[0].click(); await wait(() => $('input[value="10:00"]', visitor).checked, 'a time'); button('Book', visitor).click();
  await wait(() => /Your booking is saved/.test(visitor.textContent), 'the thank you'); await wait(() => /Asha <b>x<\/b>/.test(desk.textContent) && /9840000000/.test(desk.textContent), 'the booking at the desk'); assert.equal($('td b', desk), null);
  button('Add another', visitor).click(); await wait(() => $('input[value="10:00"]', visitor)?.disabled, 'the time is taken');
  // The person's own details, opened with their code.
  button('Remove', desk).click(); await wait(() => /for good/.test(desk.textContent), 'the question'); $('.of-danger', desk).click(); await wait(() => /Nothing here yet/.test(desk.textContent), 'it is gone'); visitor.remove(); desk.remove();
});
test('the glasses app: the same booking with only the arrow keys, Enter and Back', { skip }, async () => {
  const b = await B.createBackend(clinic(), { limits: { minute: 5000 } }), g = place(); F.mount(g, { client: F.localClient(b), target: 'glasses_meta', useHistory: false }); const now = () => document.activeElement;
  await wait(() => $('.og-card', g) && g.contains(now()), 'focus on the first card'); assert.ok(all('button', g).length <= 7);
  const choose = async (t) => { for (let i = 0; i < 12 && !now().textContent.startsWith(t); i++) press(now(), 'ArrowDown'); assert.ok(now().textContent.startsWith(t), `${t} can be reached with the arrows: ${g.textContent}`); now().click(); await new Promise((r) => setTimeout(r, 20)); };
  await choose('Book'); await wait(() => /1 of 4/.test(g.textContent), 'the first question'); const card = () => g.textContent;
  type($('input', g), 'Ravi'); await wait(() => $('input', g).value === 'Ravi', 'typed'); await choose('Next'); assert.match(card(), /2 of 4/); await choose('Skip'); assert.match(card(), /3 of 4/); await choose('11:00'); await wait(() => /Agree and save/.test(card()), 'the agreement'); await choose('Agree and save'); await wait(() => /booking is saved/.test(card()), 'saved');
  assert.equal(b.store.collection('bookings').find()[0].time, '11:00'); press(now(), 'Escape'); await wait(() => !/booking is saved/.test(card()), 'back'); assert.ok(g.contains(now())); g.remove();
});
test('one backend, two views: the dentist on glasses hears about a web booking at once', { skip }, async () => {
  const b = await B.createBackend(clinic(), { limits: { minute: 5000 } }), c = F.localClient(b), g = place(); await c.send('POST', '/sign-in', { role: 'staff', code: b.codes.staff }); F.mount(g, { client: c, target: 'glasses_meta', useHistory: false });
  await wait(() => $('button', g), 'the menu'); all('button', g).find((x) => /Bookings/.test(x.textContent)).click(); await wait(() => /Nothing here yet/.test(g.textContent), 'the empty list'); await F.localClient(b).send('POST', '/data/bookings', { record: { name: 'Meena', time: '12:00' }, consent: true }); await wait(() => /Meena/.test(g.textContent), 'Meena on the glasses'); g.remove();
});
test('the studio page: say it, check it, approve it, use it, take it', { skip }, async () => {
  await import(new URL('studio.js', docs)); await wait(() => $('#words'), 'the studio'); type($('#words'), 'Make a booking app where people give their name and phone and pick a time. Only staff can see the phone'); await wait(() => $('#words').value, 'typed'); button('Turn it into JSON').click();
  await wait(() => /Only staff can see phone/.test(document.body.textContent), 'plain words'); button('Use it').click(); await wait(() => /A person has to approve/.test($('main').textContent), 'the gate'); button('Check it').click();
  await wait(() => $('#by'), 'the approval'); const j = $('textarea.json'), good = j.value; type(j, good.replace('"text"', '"nonsense"')); await wait(() => !button('Use this JSON').disabled, 'a change'); assert.equal(button('Approve this JSON').disabled, true); button('Use this JSON').click(); await wait(() => $('.stops'), 'the mistake'); button('Put it back').click(); await wait(() => $('textarea.json').value === good, 'back');
  type($('#by'), 'Asha'); await wait(() => $('#by').value, 'a name'); button('Approve this JSON').click(); await wait(() => /Approved by Asha/.test($('main').textContent), 'approved'); all('nav button').find((b) => /Use it/.test(b.textContent)).click();
  await wait(() => all('.stage .of-app, .stage .og-app').length === 2, 'two people'); assert.match($('.codes').textContent, /staff [A-Z0-9]{4}-/); all('nav button').find((b) => /Take it/.test(b.textContent)).click(); await wait(() => /app "/.test($('.code')?.textContent || ''), 'Omnifrax code'); type($('#lang'), 'sql'); await wait(() => /CREATE TABLE/i.test($('.code').textContent), 'SQL');
});
test('the studio page: old code comes in, is compared, and waits for approval', { skip }, async () => {
  button('Bring old code').click(); const pick = await wait(() => all('select').find((s) => all('option', s).some((o) => o.value === 'library.py')), 'samples'); type(pick, 'library.py'); await wait(() => /fine/i.test($('#oldcode').value), 'the sample'); button('Turn it into JSON').click(); await wait(() => /Read as Python/.test($('main').textContent), 'the conversion'); button('Run the new one and compare').click(); await wait(() => /The same, all 18 lines/.test($('main').textContent), 'the comparison'); button('Check and approve it').click(); await wait(() => $('#by'), 'the approval');
});
test('the studio page: the lessons run, and hands build', { skip }, async () => {
  button('Learn').click(); await wait(() => $('#lesson'), 'lessons'); button('Run').click(); await wait(() => /Hello from Omnifrax/.test($('.code').textContent), 'the output'); all('nav button')[0].click(); await wait(() => $('.gestures'), 'gestures'); button('Start again').click(); await wait(() => /Kind of app/.test($('.hands').textContent), 'the tray'); all('.gestures button').find((b) => /Pinch/.test(b.textContent)).click(); await wait(() => /Piece to add/.test($('.hands').textContent), 'an app from a pinch'); assert.match($('.hands .code').textContent, /"gesture":"pinch"/);
});
test('nothing on the way was reported as an error', { skip }, () => { assert.deepEqual(errors, []); });
test('the pages load nothing from other places until the camera is turned on', () => {
  // A plain link to another site loads nothing until someone follows it; scripts, styles, pictures and frames would.
  for (const f of ['index.html', 'studio.html', 'glasses.html', 'holo.html']) { const page = readFileSync(new URL(f, docs), 'utf8'); assert.doesNotMatch(page, /<(script|link|img|iframe|video|audio|source|object|embed)\b[^>]*\b(src|href|srcset|data)="(https?:)?\/\//i, f); assert.match(page, /default-src 'none'/, f); }
});
