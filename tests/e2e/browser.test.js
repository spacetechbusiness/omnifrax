// End to end, in a real browser: Chrome or Edge, driven by playwright-core. The front page on phones, a desktop,
// glasses and a headset. In the studio: a person makes an app from words, from a business starter and from old code,
// approves it, uses it with a second person, takes it away as files and opens it again, and tests the device.
// Then the app the studio makes, on its own server: a customer books on a phone, staff see it at the desk, and the
// owner sees the business on floating panels and on glasses.
// Run it with: npm run test:e2e   (it is skipped where no Chrome or Edge is installed)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cannotRun, launch, profiles, startStudio, serve } from '../../scripts/browser.js';
import { validate } from '../../src/core/validate.js';
import { approve, isApproved } from '../../src/core/approve.js';
import { fromOmni } from '../../src/core/omni.js';
import { starter } from '../../src/understand/starters.js';
import { buildProject } from '../../src/build/project.js';
import { ICON_PNGS } from '../../src/build/pwa.js';
import { zip } from '../../src/build/zip.js';

const root = fileURLToPath(new URL('../../', import.meta.url)), skip = await cannotRun();
const temps = [], temp = () => { const d = mkdtempSync(join(tmpdir(), 'omnifrax-e2e-')); temps.push(d); return d; };
let browser, studio, P;
before(async () => { if (skip) return; browser = await launch(); studio = await startStudio(); P = await profiles(); });
after(async () => { await browser?.close(); await studio?.stop(); for (const d of temps) rmSync(d, { recursive: true, force: true }); });

/** A page on one of the devices. done() closes it, and fails the test if the page reported an error. */
async function open(device, url, { allow = /^$/ } = {}) {
  const context = await browser.newContext({ ...P[device], acceptDownloads: true }), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(`${device}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !allow.test(m.text())) errors.push(`${device}: ${m.text()}`); });
  await page.goto(url.startsWith('http') ? url : studio.url + url);
  return { page, context, done: async () => { await context.close(); assert.deepEqual(errors, []); } };
}
const visible = (locator) => locator.waitFor({ state: 'visible', timeout: 15000 });
const text = (page, what, timeout = 15000) => page.getByText(what).first().waitFor({ timeout });

/** Fills a form of the app the way a person would, with a sensible value for each kind of field. */
async function fillForm(form, name = 'Asha Rao') {
  for (const field of await form.locator('input, textarea, select').all()) {
    if (!await field.isVisible() || await field.isDisabled()) continue;
    const type = (await field.getAttribute('type')) || await field.evaluate((e) => e.tagName.toLowerCase());
    if (type === 'radio' || type === 'checkbox') continue;
    if (type === 'select') { const values = await field.locator('option').evaluateAll((o) => o.map((x) => x.value).filter(Boolean)); if (values.length) await field.selectOption(values[0]); continue; }
    await field.fill({ tel: '+44 20 7946 0000', email: 'asha@example.com', date: '2027-01-15', time: '10:00', number: '2', password: 'x' }[type] ?? name);
  }
  const groups = new Set(await form.locator('input[type=radio]').evaluateAll((r) => r.map((x) => x.name)));
  for (const g of groups) await form.locator(`input[type=radio][name="${g}"]:not([disabled])`).first().check();
  for (const box of await form.locator('input[type=checkbox]').all()) await box.check();
}
const submit = (form) => form.locator('button[type=submit]').first().click();

/** Downloads what a button gives, keeping the file's own name. */
async function download(page, button, into) {
  const [d] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = join(into, d.suggestedFilename()); await d.saveAs(path); return path;
}

test('the front page reads well on phones, a desktop, glasses and a headset, and every picture is there', { skip, timeout: 180000 }, async () => {
  for (const device of ['iphone', 'android', 'desktop', 'glasses', 'headset']) {
    const { page, done } = await open(device, '/');
    // Scroll through, so every picture that waits to be seen is fetched.
    const r = await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo(0, y); await new Promise((s) => setTimeout(s, 60)); }
      await Promise.all([...document.images].map((i) => i.decode().catch(() => null)));
      return { wide: document.documentElement.scrollWidth, broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')), starters: document.querySelectorAll('.starter').length, h1: document.querySelector('h1').textContent };
    });
    // A phone zooms out to fit a page that is too wide, so the width is measured against the device's own.
    const width = P[device].viewport.width; assert.equal(r.wide <= width + 1, true, `${device}: the page is ${r.wide - width} pixels wider than the screen`);
    assert.deepEqual(r.broken, [], `${device}: pictures that didn't load`);
    assert.ok(r.starters >= 13, `${device}: ${r.starters} starters`); assert.match(r.h1, /business/);
    if (device === 'iphone' || device === 'desktop') {
      await page.locator('a[href="studio.html?starter=salon"]').click();
      await text(page, 'Change Salon bookings, or start again');
      // The studio has to fit the screen too, its header links included.
      const studioWide = await page.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(studioWide <= width + 1, `${device}: the studio is ${studioWide - width} pixels wider than the screen`);
    }
    await done();
  }
});

test('in the studio, words become an app; a person approves it; two people use it; it is taken away and opened again', { skip, timeout: 180000 }, async () => {
  const { page, done } = await open('desktop', '/studio.html'), into = temp();
  await page.fill('#words', 'Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.');
  await page.getByRole('button', { name: 'Turn it into JSON' }).click();
  await visible(page.locator('.heard li').first()); await text(page, 'Only staff can see phone');
  await page.getByRole('button', { name: 'Check it next' }).click();
  // A change to the JSON has to be put back, or used, before it can be approved.
  const json = page.locator('textarea.json'), good = await json.inputValue();
  await json.fill(good.replace(/"title": "([^"]+)"/, '"title": "$1, changed"')); assert.notEqual(await json.inputValue(), good); assert.equal(await page.getByRole('button', { name: 'Approve this JSON' }).isDisabled(), true);
  await page.getByRole('button', { name: 'Put it back' }).click(); assert.equal(await json.inputValue(), good);
  await page.fill('#by', 'Asha'); const gaps = page.locator('label.tick input'); if (await gaps.count()) await gaps.check();
  await page.getByRole('button', { name: 'Approve this JSON' }).click(); await text(page, 'Approved by Asha.');
  await page.locator('.approved').getByRole('button', { name: 'Use it' }).click();

  // Person 1 books as a visitor; person 2 signs in as staff with the code shown, and sees the booking.
  const one = page.locator('.stage').nth(0), two = page.locator('.stage').nth(1);
  const form = one.locator('form.of-form').first(); await visible(form); await fillForm(form, 'Meena Iyer'); await submit(form);
  await visible(one.getByText(/saved|Thank you/i).first());
  const code = (await page.locator('.codes code').first().textContent()).trim();
  await two.getByRole('button', { name: 'Sign in' }).click(); await two.locator('.of-sign-open input[type=password]').fill(code); await two.locator('.of-sign-open .of-main').click();
  await visible(two.getByText(/Signed in as staff/)); await two.getByRole('button', { name: 'Bookings' }).click(); await visible(two.getByText('Meena Iyer').first());

  // Taken away as files: the JSON keeps the approval, the code reads back, the plain words read well.
  await page.locator('nav button', { hasText: 'Take it with you' }).click();
  const asJson = await download(page, page.locator('.formats').getByRole('button', { name: /^Download .+\.omnifrax$/ }), into), doc = JSON.parse(readFileSync(asJson, 'utf8'));
  assert.deepEqual(validate(doc), []); assert.equal(await isApproved(doc), true);
  const asCode = await download(page, page.locator('.formats').getByRole('button', { name: /^Download .+\.of$/ }), into); assert.equal(fromOmni(readFileSync(asCode, 'utf8')).app.title, doc.app.title);
  const asWords = await download(page, page.locator('.formats').getByRole('button', { name: /^Download .+\.md$/ }), into); assert.match(readFileSync(asWords, 'utf8'), /^# .+\n[\s\S]*Approved by Asha/);
  const zip = await download(page, page.getByRole('button', { name: 'Download the app as a zip' }), into); const z = readFileSync(zip);
  assert.equal(z.subarray(0, 2).toString(), 'PK'); for (const f of ['app.omnifrax', 'app.of', 'app.md', 'server.js', 'public/manifest.webmanifest', 'public/sw.js', 'public/icon-192.png']) assert.ok(z.includes(Buffer.from(f)), f);
  // This app keeps data and has no program, so SQL has tables, and Python says what it left out.
  await page.locator('#lang').selectOption('sql'); await visible(page.locator('pre.code', { hasText: 'CREATE TABLE' }).first());
  await page.locator('#lang').selectOption('python'); await text(page, 'there is no logic in this app');

  // Opened again from the Omnifrax code file, which needs a new approval.
  await page.locator('nav button', { hasText: 'Say it' }).click(); await page.getByRole('button', { name: 'Start again' }).click();
  await page.locator('input[type=file][accept*=".of"]').setInputFiles(asCode);
  await text(page, /Opened .+\.of\. Omnifrax code keeps no approval/);
  await done();
});

test('a business starter opens from a link, is approved on a phone, and its owner sees the bookings', { skip, timeout: 120000 }, async () => {
  const { page, done } = await open('iphone', '/studio.html?starter=salon');
  await text(page, 'Change Salon bookings, or start again');
  await page.locator('nav button', { hasText: 'Check it' }).click(); await page.fill('#by', 'Priya');
  const gaps = page.locator('label.tick input'); if (await gaps.count()) await gaps.check();
  await page.getByRole('button', { name: 'Approve this JSON' }).click(); await text(page, 'Approved by Priya.');
  await page.locator('.approved').getByRole('button', { name: 'Use it' }).click();
  const one = page.locator('.stage').nth(0), two = page.locator('.stage').nth(1);
  const form = one.locator('form.of-form').first(); await visible(form); await fillForm(form, 'Lee Chen'); await submit(form); await visible(one.getByText('Booked. See you soon.'));
  await two.locator('select').first().selectOption('web');
  const code = (await page.locator('.codes span', { hasText: 'owner' }).locator('code').textContent()).trim();
  await two.getByRole('button', { name: 'Sign in' }).click(); await two.locator('.of-sign-open select').selectOption('owner'); await two.locator('.of-sign-open input[type=password]').fill(code); await two.locator('.of-sign-open .of-main').click();
  await visible(two.getByText(/Signed in as owner/)); await two.getByRole('button', { name: 'The day' }).click(); await visible(two.getByText('Lee Chen').first());
  await done();
});

test('old COBOL code moves to Omnifrax, and the new program writes the same', { skip, timeout: 120000 }, async () => {
  const { page, done } = await open('desktop', '/studio.html#old');
  const pick = page.locator('select').filter({ has: page.locator('option[value="payroll.cob"]') });
  await visible(pick); await pick.selectOption('payroll.cob');
  await page.getByRole('button', { name: 'Turn it into JSON' }).click(); await text(page, /Read as COBOL/);
  await page.getByRole('button', { name: 'Run the new one and compare' }).click(); await text(page, /The same/);
  await page.getByRole('button', { name: 'Check and approve it' }).click(); await visible(page.locator('#by'));
  await done();
});

test('a whole project comes in as a .zip, rises through the Omni layers in 2D to 5D, and its app is checked', { skip, timeout: 180000 }, async () => {
  const dir = temp(), file = join(dir, 'corner-shop.zip');
  writeFileSync(file, zip({
    'corner-shop/README.md': '# Corner Shop\n\nOrders for a small corner shop, taken on the web and kept by the staff.\n',
    'corner-shop/index.html': '<!doctype html><title>Order</title><h1>Order</h1><a href="about.html">About</a><form id="order"><input name="item" required><input name="quantity" type="number"><button>Send</button></form><script src="js/total.js"></script>',
    'corner-shop/about.html': '<h1>About the shop</h1><p>Open every day.</p>',
    'corner-shop/js/total.js': 'function total(price, n) { return price * n; }\nconsole.log(total(3, 4));\n',
    'corner-shop/views/list.ejs': '<h1>Orders</h1><% orders.forEach((o) => { %><p><%= o.item %></p><% }) %>',
    'corner-shop/db/schema.sql': 'CREATE TABLE stock (item TEXT NOT NULL, count INTEGER);\n',
    'corner-shop/server/main.go': 'package main\n\nfunc main() {\n\tfor i := 0; i < 3; i++ {}\n}\n',
    'corner-shop/tools/report.py': 'print(sum([1, 2, 3]))\n',
    'corner-shop/styles/site.css': 'body { margin: 0 }',
    'corner-shop/.env': 'KEY=1',
  }));
  for (const device of ['desktop', 'android']) {
    const { page, done } = await open(device, '/studio.html#project');
    await page.locator('input[type=file][accept*=zip]').setInputFiles(file);
    const canvas = page.locator('canvas[data-omni]');
    await page.locator('[data-project]').waitFor({ timeout: 30000 }); await canvas.and(page.locator('[data-done=yes]')).waitFor();
    // Something was drawn, in each of the four views, and the replay and the change from old to new can be moved through.
    const inked = () => canvas.evaluate((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i]) n++; return n; });
    for (const [name, view] of [['3D layers', '3d'], ['2D map', '2d'], ['4D replay', '4d'], ['5D old → new', '5d']]) {
      await page.getByRole('button', { name, exact: true }).click(); assert.equal(await canvas.getAttribute('data-omni'), view);
      await page.waitForTimeout(400); assert.ok(await inked() > 500, `${device}: ${name} drew nothing`);
    }
    const when = page.getByRole('slider').first(); await when.fill('500'); assert.match(await page.locator('.omni .time').first().textContent(), /When: (Reading|Converting)/);
    await page.getByRole('button', { name: '2D map', exact: true }).click();
    const box = await canvas.boundingBox(); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await visible(page.locator('.omni .tip code')); assert.match(await page.locator('.omni .tip').textContent(), /Converted|Read as words|Left out|Name and description/);
    await page.getByRole('button', { name: '3D layers', exact: true }).click(); await canvas.focus(); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp');
    assert.match(await canvas.getAttribute('aria-label'), /reached the words layer/);
    await page.getByText('The same, as text and a table').click();
    assert.match(await page.locator('.omni pre').textContent(), /index\.html {2}→ corner_shop\.omnifrax/); assert.ok(await page.locator('.omni table.langs tbody tr').count() >= 4);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${device}: the page is wider than the screen`);
    await page.getByRole('button', { name: 'Check corner_shop.omnifrax' }).click(); await visible(page.locator('#by'));
    await done();
  }
});

test('"Test this device" passes on a desktop, phones, glasses and a headset', { skip, timeout: 240000 }, async () => {
  for (const device of ['desktop', 'iphone', 'android', 'glasses', 'headset']) {
    const { page, done } = await open(device, '/studio.html#test');
    await page.getByRole('button', { name: 'Start the test' }).click();
    const result = page.locator('[data-result]'); await result.waitFor({ timeout: 90000 });
    const failed = await page.locator('tr.is-stop').allTextContents();
    assert.deepEqual(failed, [], `${device}: ${failed.join('; ')}`); assert.equal(await result.getAttribute('data-result'), 'passed');
    await done();
  }
});

test('the glasses page works with only up, down, choose and back', { skip, timeout: 60000 }, async () => {
  const { page, done } = await open('glasses', '/glasses.html');
  await visible(page.locator('.og-card').first());
  const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim() || '');
  const first = await focused(); await page.keyboard.press('ArrowDown'); assert.notEqual(await focused(), first, 'down moves to the next thing');
  for (let i = 0; i < 12 && !(await focused()).startsWith('Book'); i++) await page.keyboard.press('ArrowDown');
  assert.ok((await focused()).startsWith('Book'), 'the booking can be reached with the arrows'); await page.keyboard.press('Enter');
  await text(page, /1 of \d/); await page.keyboard.press('Escape'); await visible(page.locator('.og-card').first());
  await done();
});

test('the floating panels open on a headset, and turn with keys, dots and a swipe', { skip, timeout: 60000 }, async () => {
  const { page, done } = await open('headset', '/holo.html');
  await visible(page.locator('.oh-panel').first()); const now = () => page.locator('.oh-dot[aria-current="true"]').textContent();
  // Nothing has the focus when the page opens, and the arrows turn the panels all the same.
  const start = await now(); await page.keyboard.press('ArrowRight'); const next = await now(); assert.notEqual(next, start);
  await page.locator('.oh-dot', { hasText: start }).click(); assert.equal(await now(), start);
  const box = await page.locator('.oh-stage').boundingBox(), y = box.y + box.height / 2;
  await page.locator('.oh-app').dispatchEvent('touchstart', { touches: [{ identifier: 1, clientX: box.x + box.width * 0.75, clientY: y }] });
  await page.locator('.oh-app').dispatchEvent('touchend', { changedTouches: [{ identifier: 1, clientX: box.x + box.width * 0.25, clientY: y }] });
  assert.notEqual(await now(), start, 'a swipe to the left turns to the next panel');
  assert.equal(await page.locator('.oh-panel[inert]').count() > 0, true, 'the side panels can\'t be reached by mistake');
  // A click on a side panel brings it to the front.
  const before = await now(), side = await page.locator('.oh-panel[inert]').first().boundingBox(); await page.mouse.click(side.x + side.width / 2, side.y + side.height / 2); assert.notEqual(await now(), before);
  await done();
});

test('the studio opens again without a connection, once it has been opened', { skip, timeout: 60000 }, async () => {
  const { page, context, done } = await open('android', '/studio.html', { allow: /Failed to load resource|ERR_INTERNET_DISCONNECTED/ });
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await page.reload(); await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true); await page.reload(); await visible(page.locator('#words'));
  await page.getByRole('button', { name: /Clinic or practice/ }).click(); await text(page, 'Change Clinic appointments, or start again');
  await context.setOffline(false); await done();
});

test('the app the studio makes: a customer books on a phone, staff see it at the desk, the owner on panels and glasses', { skip, timeout: 180000 }, async () => {
  const lib = (n) => readFileSync(join(root, 'docs', n), 'utf8'), icons = Object.fromEntries(ICON_PNGS.map((n) => [n, readFileSync(join(root, 'docs/icons', n))]));
  const doc = await approve(starter('clinic'), { by: 'The tests', acceptGaps: true });
  const p = await buildProject(doc, { libraries: { 'omnifrax_backend.js': lib('omnifrax_backend.js'), 'omnifrax_frontend.js': lib('omnifrax_frontend.js') }, assets: icons }), at = join(temp(), p.folder);
  for (const [path, body] of Object.entries(p.files)) { mkdirSync(dirname(join(at, path)), { recursive: true }); writeFileSync(join(at, path), body); }
  symlinkSync(join(root, 'node_modules'), join(at, 'node_modules'), 'junction');
  const app = await serve(['server.js'], { cwd: at, env: { ...process.env, PORT: '0', CODE_STAFF: 'staff-code-for-tests', CODE_OWNER: 'owner-code-for-tests' }, ready: /is running at http:\/\/localhost:\d+/ });
  try {
    // The customer, on a phone: the page installs as an app, and the booking is saved.
    const phone = await open('iphone', app.url), f = phone.page.locator('form.of-form').first();
    await visible(f); assert.equal(await phone.page.locator('link[rel=manifest]').count(), 1); await phone.page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await fillForm(f, 'Ravi Kumar'); await submit(f); await text(phone.page, 'Thank you. Your appointment is saved.'); await phone.done();
    // Staff at the desk sign in and see it, with the phone number only they may see.
    const desk = await open('desktop', app.url), d = desk.page;
    await d.getByRole('button', { name: 'Sign in' }).click(); await d.locator('.of-sign-open select').selectOption('staff'); await d.locator('.of-sign-open input[type=password]').fill('staff-code-for-tests'); await d.locator('.of-sign-open .of-main').click();
    await text(d, /Signed in as staff/); await d.getByRole('button', { name: 'Today' }).click(); await text(d, 'Ravi Kumar'); await text(d, '+44 20 7946 0000'); await desk.done();
    // The owner, on a headset: floating panels, with the dashboard among them.
    const holo = await open('headset', app.url), o = holo.page;
    await visible(o.locator('.oh-panel').first()); await o.getByRole('button', { name: 'Sign in' }).first().click(); await o.locator('.of-sign-open select').selectOption('owner'); await o.locator('.of-sign-open input[type=password]').fill('owner-code-for-tests'); await o.locator('.of-sign-open .of-main').click();
    await text(o, /Signed in as owner/); await visible(o.locator('.oh-dot', { hasText: 'Dashboard' })); await o.locator('.oh-dot', { hasText: 'Dashboard' }).click(); await text(o, 'Money taken'); await holo.done();
    // And on glasses: one card at a time.
    const g = await open('glasses', app.url); await visible(g.page.locator('.og-card').first()); await g.done();
  } finally { await app.stop(); }
});
