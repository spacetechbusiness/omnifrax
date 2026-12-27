// Words and hands to JSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { understand, buildByHand, search, understandWithAI, readPose, createGestureReader } from '../src/omnifrax_studio.js';
import { validate } from '../src/core/validate.js';

test('a sentence becomes a booking app with its rules', () => {
  const { doc, notes } = understand('Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.');
  assert.deepEqual(validate(doc), []); const b = doc.data.bookings;
  assert.deepEqual(Object.keys(b.fields), ['name', 'phone', 'time']); assert.deepEqual(b.fields.phone.only, ['staff']); assert.equal(b.keep_days, 90); assert.deepEqual(b.one_per, [['time']]); assert.deepEqual(b.can.add, ['anyone']); assert.deepEqual(b.can.see, ['staff']); assert.equal(doc.rules.consent, true);
  assert.equal(notes.filter((n) => n.level === 'gap').length, 0);
});
test('a second sentence changes the app and cancels the approval', () => {
  const first = understand('I want to track my expenses with item, amount and date').doc; first.approval = { by: 'a', at: 'b', fingerprint: 'c' };
  const { doc } = understand('Also ask for the category', first); assert.ok(doc.data.expenses.fields.category); assert.equal(doc.approval, undefined); assert.ok(first.approval);
});
test('what it can\'t do is said, not hidden', () => {
  for (const s of ['Make a booking app. Send an SMS reminder to every customer', 'Make a shop app. Take card payments']) assert.ok(understand(s).notes.some((n) => n.level === 'gap'), s);
});
test('each person and device can have its own view', () => {
  const { doc } = understand('Make a booking app where people give their name and pick a time. Staff see it on glasses and customers see it on the web');
  assert.deepEqual(validate(doc), []); assert.ok(doc.views.length >= 2); assert.ok(doc.targets.includes('glasses_meta'));
});
test('headsets and holographic displays are understood by their everyday names', () => {
  const start = 'Make a booking app where people give their name and pick a time. ';
  for (const s of ['Also on a holographic display', 'The owner sees it on a headset', 'Staff see it on HoloLens', 'Also on my Vision Pro', 'It should work on a Meta Quest 3', 'It should work in mixed reality', 'Also on a 3D display']) {
    const { doc, notes } = understand(start + s);
    assert.deepEqual(validate(doc), [], s); assert.ok(doc.targets.includes('holographic'), s); assert.ok(doc.targets.includes('web'), s);
    assert.ok(!notes.some((n) => /planned|for now|later/i.test(n.text) || n.level === 'gap'), s);
  }
  // Two people, two devices: the owner gets floating panels, everyone else the web.
  const { doc } = understand(start + 'Customers use it on their phone and the owner sees it on a headset');
  assert.deepEqual(validate(doc), []); assert.deepEqual(doc.views.map((v) => [v.for, v.on]), [['anyone', 'web'], ['owner', 'holographic']]);
  // Words that only look alike change nothing.
  for (const s of ['Make a quest log app where people give their name and a request', 'Make a booking app where people give their name. Also on AR glasses']) assert.ok(!understand(s).doc.targets.includes('holographic'), s);
});
test('the search engine finds pieces, joins word forms and forgives a wrong letter', () => {
  assert.equal(search('bookings', { kind: 'app' })[0].id, 'booking'); assert.equal(search('mobile number', { kind: 'field' })[0].id, 'phone'); assert.equal(search('expences', { kind: 'app' })[0].id, 'expenses'); assert.deepEqual(search('zzzz'), []);
});
test('gestures build an app step by step, and can be undone', () => {
  let r = buildByHand(undefined, undefined, 'pinch'); assert.deepEqual(validate(r.doc), []); const before = JSON.stringify(r.doc);
  r = buildByHand(r.doc, r.state, 'point'); r = buildByHand(r.doc, r.state, 'pinch'); assert.equal(r.event.input, 'gesture'); assert.notEqual(JSON.stringify(r.doc), before); assert.deepEqual(validate(r.doc), []);
  r = buildByHand(r.doc, r.state, 'fist'); assert.equal(JSON.stringify(r.doc), before);
});

// A made-up hand: 21 points, fingers up or folded. This tests the maths, not a camera.
function hand({ index, middle, ring, pinky, thumb = 'in' }) {
  const p = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.8 })); p[0] = { x: 0.5, y: 0.9 };
  [[5, 0.42, index], [9, 0.48, middle], [13, 0.54, ring], [17, 0.6, pinky]].forEach(([i, x, up]) => { p[i] = { x, y: 0.65 }; p[i + 1] = { x, y: 0.55 }; p[i + 2] = { x, y: up ? 0.45 : 0.62 }; p[i + 3] = { x, y: up ? 0.35 : 0.7 }; });
  p[1] = { x: 0.42, y: 0.82 }; p[2] = { x: 0.38, y: 0.75 }; p[3] = { x: 0.4, y: 0.7 };
  p[4] = { in: { x: 0.5, y: 0.7 }, up: { x: 0.3, y: 0.45 }, down: { x: 0.28, y: 1.05 }, pinch: { x: 0.43, y: 0.37 } }[thumb]; if (thumb !== 'in' && thumb !== 'pinch') p[3] = { x: 0.36, y: thumb === 'up' ? 0.6 : 0.9 };
  return p;
}
test('hand shapes are read from 21 points', () => {
  const up = true;
  assert.equal(readPose(hand({ index: up })), 'point'); assert.equal(readPose(hand({ index: up, middle: up })), 'peace'); assert.equal(readPose(hand({ index: up, pinky: up })), 'horns'); assert.equal(readPose(hand({ index: up, middle: up, ring: up, pinky: up })), 'open'); assert.equal(readPose(hand({})), 'fist');
  assert.equal(readPose(hand({ thumb: 'up' })), 'thumbs_up'); assert.equal(readPose(hand({ thumb: 'down' })), 'thumbs_down'); assert.equal(readPose(hand({ index: up, thumb: 'pinch' })), 'pinch'); assert.equal(readPose(null), 'none');
});
test('a gesture counts once, after it is held', () => {
  const got = [], r = createGestureReader((e) => got.push(e.gesture), { hold: 3 });
  ['fist', 'fist', 'point', 'fist', 'fist', 'fist', 'fist', 'none', 'fist', 'fist', 'fist'].forEach((p) => r.pose(p)); assert.deepEqual(got, ['fist', 'fist']);
});
test('an AI model is optional, and its answer is checked like anything else', async () => {
  const good = understand('I want to track my expenses with item, amount and date').doc; delete good.origin;
  const r = await understandWithAI('expenses', { ask: async () => '```json\n' + JSON.stringify(good) + '\n```' }); assert.deepEqual(validate(r.doc), []); assert.equal(r.doc.origin.from, 'ai'); assert.equal(r.doc.approval, undefined);
  await assert.rejects(understandWithAI('x', { ask: async () => '{"omnifrax":"9"}' }));
});
