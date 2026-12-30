// Makes the pictures and moving pictures for the site, in docs/media/, by using the studio and the demos in a real
// browser the way a person would: a pointer moves to each button, words are typed one key at a time, and keys pressed
// on glasses and headsets are shown on screen. Run it after a build: npm run media. It builds the front page again
// at the end, so the page knows the size of each picture. To make only some of them: npm run media -- omni-layers say
// (the names are those in want() below).
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pngjs from 'pngjs';
import gifenc from 'gifenc';
import { cannotRun, launch, profiles, startStudio } from './browser.js';
import { zip } from '../src/build/zip.js';
import { sampleProject } from './sample-project.js';

const { PNG } = pngjs, { GIFEncoder, quantize, applyPalette } = gifenc; // both are CommonJS packages

const why = await cannotRun(); if (why) { console.error(`The pictures can't be made here: ${why}`); process.exit(1); }
const out = (f) => fileURLToPath(new URL(`../docs/media/${f}`, import.meta.url));
mkdirSync(out(''), { recursive: true });
const browser = await launch(), studio = await startStudio(), P = await profiles();
const made = [], only = process.argv.slice(2), want = (name) => !only.length || only.includes(name);

// ---------- moving pictures ----------
/** Writes a GIF. Frames that look the same are joined, and each frame after the first keeps only what changed. */
function writeGif(file, shots) {
  const frames = [];
  for (const s of shots) { const p = PNG.sync.read(s.png), last = frames.at(-1); if (last && Buffer.compare(last.data, p.data) === 0) last.ms += s.ms; else frames.push({ data: p.data, width: p.width, height: p.height, ms: s.ms }); }
  const gif = GIFEncoder();
  frames.forEach((f, i) => {
    const { data, width, height } = f, n = width * height;
    if (i === 0) { const palette = quantize(data, 256); gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: f.ms, repeat: 0, dispose: 1 }); return; }
    const before = frames[i - 1].data, changed = new Uint8Array(n); let count = 0;
    for (let q = 0, p = 0; q < n; q++, p += 4) if (data[p] !== before[p] || data[p + 1] !== before[p + 1] || data[p + 2] !== before[p + 2]) { changed[q] = 1; count++; }
    const only = new Uint8Array(count * 4); for (let q = 0, k = 0; q < n; q++) if (changed[q]) { only.set(data.subarray(q * 4, q * 4 + 4), k * 4); k++; }
    const colours = quantize(only, 255), index = applyPalette(data, colours);
    for (let q = 0; q < n; q++) if (!changed[q]) index[q] = 255;
    const palette = [...colours]; while (palette.length < 256) palette.push([0, 0, 0]);
    gif.writeFrame(index, width, height, { palette, delay: f.ms, transparent: true, transparentIndex: 255, dispose: 1 });
  });
  gif.finish(); writeFileSync(out(file), gif.bytes());
  made.push(`${file} (${frames.length} frames, ${Math.round(gif.bytes().length / 1024)} KB)`);
}

/** Films a page while act() runs. The last frame is kept as a still, for people who asked for less motion. */
async function film(page, file, act, { hold = 2600 } = {}) {
  const shots = []; let on = true;
  const loop = (async () => { while (on) { const t = Date.now(); const png = await page.screenshot(); shots.push({ t, png }); const spent = Date.now() - t; if (spent < 80) await page.waitForTimeout(80 - spent); } })();
  await page.waitForTimeout(700); await act(); await page.evaluate(() => globalThis.__pointer?.(false)); await page.waitForTimeout(900); on = false; await loop;
  const list = shots.map((s, i) => ({ png: s.png, ms: i + 1 < shots.length ? shots[i + 1].t - s.t : hold }));
  writeGif(file, list); writeFileSync(out(file.replace(/\.gif$/, '-still.png')), shots.at(-1).png);
}

// ---------- a person at the page ----------
// A round pointer that follows the mouse, since a browser without a screen draws none. Each key pressed on glasses or a
// headset shows for a moment at the bottom.
const HELPERS = () => addEventListener('DOMContentLoaded', () => {
  const p = document.createElement('div');
  Object.assign(p.style, { position: 'fixed', left: '0', top: '0', width: '26px', height: '26px', margin: '-13px 0 0 -13px', borderRadius: '50%', background: 'rgba(11,97,86,.30)', border: '2.5px solid #0b6156', boxShadow: '0 0 0 3px rgba(255,255,255,.75)', zIndex: '2147483647', pointerEvents: 'none', transform: 'translate(-80px,-80px)' });
  document.documentElement.append(p);
  addEventListener('mousemove', (e) => { p.style.opacity = '1'; p.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, true);
  globalThis.__pointer = (on) => { p.style.opacity = on ? '1' : '0'; };
  addEventListener('mousedown', () => { p.style.background = 'rgba(11,97,86,.8)'; p.style.width = p.style.height = '20px'; p.style.margin = '-10px 0 0 -10px'; }, true);
  addEventListener('mouseup', () => { p.style.background = 'rgba(11,97,86,.30)'; p.style.width = p.style.height = '26px'; p.style.margin = '-13px 0 0 -13px'; }, true);
  const k = document.createElement('div');
  Object.assign(k.style, { position: 'fixed', left: '50%', bottom: '18px', transform: 'translateX(-50%)', padding: '8px 18px', borderRadius: '999px', background: 'rgba(5,20,24,.82)', color: '#fff', font: '600 18px system-ui,sans-serif', zIndex: '2147483647', pointerEvents: 'none', opacity: '0', transition: 'opacity .15s', border: '1px solid rgba(255,255,255,.35)' });
  document.documentElement.append(k); let hide;
  globalThis.__showKey = (t) => { k.textContent = t; k.style.opacity = '1'; clearTimeout(hide); hide = setTimeout(() => { k.style.opacity = '0'; }, 700); };
});
async function page(device, path, more = {}) {
  const context = await browser.newContext({ ...P[device], ...more, bypassCSP: true, serviceWorkers: 'block', reducedMotion: 'no-preference', colorScheme: 'light' });
  await context.addInitScript(HELPERS); const p = await context.newPage(); await p.goto(studio.url + path); return p;
}
const into = async (p, locator) => { await locator.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' })); await p.waitForTimeout(650); };
async function point(p, locator) { await locator.waitFor({ state: 'visible', timeout: 15000 }); await into(p, locator); const b = await locator.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + Math.min(b.height / 2, 22), { steps: 16 }); await p.waitForTimeout(160); }
async function tap(p, locator) { await point(p, locator); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(350); }
/** Like tap, where the page must stay where it is: the pointer goes to the button, and nothing scrolls. */
async function press(p, locator) { const b = await locator.boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 14 }); await p.waitForTimeout(140); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(300); }
async function write(p, locator, words, delay = 24) { await tap(p, locator); await locator.pressSequentially(words, { delay }); await p.waitForTimeout(250); }
async function key(p, k, label, wait = 650) { await p.evaluate((t) => globalThis.__showKey?.(t), label); await p.keyboard.press(k); await p.waitForTimeout(wait); }
const top = async (p) => { await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await p.waitForTimeout(600); };

const DESK = { viewport: { width: 1000, height: 640 } };
const SENTENCE = 'Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.';

try {
  // 1. A business starter, picked from the studio.
  if (want('starter')) { const p = await page('desktop', '/studio.html', DESK); await p.locator('#words').waitFor();
    await film(p, 'starter.gif', async () => {
      await into(p, p.locator('.starters')); await point(p, p.locator('button[data-starter="clinic"]')); await p.waitForTimeout(300);
      await tap(p, p.locator('button[data-starter="salon"]')); await top(p); await p.waitForTimeout(1400);
      await into(p, p.getByRole('button', { name: 'Check it next' })); await tap(p, p.getByRole('button', { name: 'Check it next' })); await p.waitForTimeout(1600);
    }); await p.context().close(); }

  // 2 to 5. Words become an app; it is checked and approved; two people use it; it is taken away.
  if (want('say')) { const p = await page('desktop', '/studio.html', { viewport: { width: 1000, height: 680 } }); await p.locator('#words').waitFor();
    await film(p, 'say.gif', async () => { await write(p, p.locator('#words'), SENTENCE, 16); await tap(p, p.getByRole('button', { name: 'Turn it into JSON' })); await p.locator('.heard li').first().waitFor(); await p.waitForTimeout(1800); });
    await p.getByRole('button', { name: 'Check it next' }).click(); await top(p);
    await film(p, 'check.gif', async () => {
      await p.waitForTimeout(900); await into(p, p.locator('form.approve'));
      const gaps = p.locator('label.tick input'); if (await gaps.count()) await tap(p, gaps);
      await write(p, p.locator('#by'), 'Asha', 90); await tap(p, p.getByRole('button', { name: 'Approve this JSON' })); await p.getByText('Approved by Asha.').waitFor(); await p.waitForTimeout(1200);
    });
    await p.locator('.approved').getByRole('button', { name: 'Use it' }).click(); const one = p.locator('.stage').nth(0), two = p.locator('.stage').nth(1);
    await one.locator('form.of-form').first().waitFor(); await into(p, p.locator('.stages'));
    const code = (await p.locator('.codes code').first().textContent()).trim();
    await film(p, 'use.gif', async () => {
      const f = one.locator('form.of-form').first();
      await write(p, f.locator('input[name=name]'), 'Meena Iyer', 40); await write(p, f.locator('input[type=tel]'), '98400 12345', 40);
      await tap(p, f.locator('label.of-choice').filter({ has: p.locator('input:not([disabled])') }).nth(1)); await tap(p, f.locator('label.of-check').last()); await tap(p, f.locator('button[type=submit]'));
      await one.getByText(/saved/).waitFor(); await p.waitForTimeout(700);
      await tap(p, two.getByRole('button', { name: 'Sign in' })); await write(p, two.locator('.of-sign-open input[type=password]'), code, 40); await tap(p, two.locator('.of-sign-open .of-main'));
      await tap(p, two.getByRole('button', { name: 'Bookings' })); await two.getByText('Meena Iyer').first().waitFor(); await into(p, two.getByText('Meena Iyer').first()); await p.waitForTimeout(1500);
    });
    await p.locator('nav button', { hasText: 'Take it with you' }).click(); await p.locator('pre.code').first().waitFor(); await top(p); await p.locator('#lang').selectOption('sql'); await p.waitForTimeout(500);
    await p.screenshot({ path: out('take.png') }); made.push('take.png'); await p.context().close(); }

  // 6. Old COBOL code moves to Omnifrax, and still writes the same.
  if (want('old-code')) { const p = await page('desktop', '/studio.html#old', DESK); const pick = p.locator('select').filter({ has: p.locator('option[value="payroll.cob"]') }); await pick.waitFor();
    await film(p, 'old-code.gif', async () => {
      await point(p, pick); await pick.selectOption('payroll.cob'); await p.waitForTimeout(900);
      await tap(p, p.getByRole('button', { name: 'Turn it into JSON' })); await p.getByText(/Read as COBOL/).waitFor(); await p.waitForTimeout(1300);
      await tap(p, p.getByRole('button', { name: 'Run the new one and compare' })); await p.getByText(/The same/).first().waitFor(); await into(p, p.getByText(/The same/).first()); await p.waitForTimeout(1500);
    }); await p.context().close(); }

  // 7. A whole project comes in as a .zip and rises through the Omni layers as it is read; then it is seen as a map,
  // played again in time, turned into its new documents, and turned by hand.
  if (want('omni-layers')) { const dir = mkdtempSync(join(tmpdir(), 'omnifrax-media-')), file = join(dir, 'corner-tasks.zip'); writeFileSync(file, zip(sampleProject()));
    const p = await page('desktop', '/studio.html#project', { viewport: { width: 760, height: 780 } }), input = p.locator('input[type=file][accept*=zip]'); await input.waitFor({ state: 'attached' });
    try {
      await film(p, 'omni-layers.gif', async () => {
        await point(p, p.getByText('Or open a .zip')); await p.waitForTimeout(300); await input.setInputFiles(file);
        const omni = p.locator('section.omni'); await omni.waitFor(); await omni.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'start' }));
        await p.locator('canvas[data-omni][data-done=yes]').waitFor({ timeout: 60000 }); await p.waitForTimeout(1500);
        await press(p, p.getByRole('button', { name: '2D map' })); await p.waitForTimeout(1600);
        await press(p, p.getByRole('button', { name: '4D replay' })); await p.waitForTimeout(9400);
        await press(p, p.getByRole('button', { name: '5D old → new' })); await p.waitForTimeout(3300);
        const c = await p.locator('canvas[data-omni]').boundingBox();
        await p.mouse.move(c.x + c.width * 0.45, c.y + c.height * 0.6, { steps: 10 }); await p.mouse.down(); await p.mouse.move(c.x + c.width * 0.7, c.y + c.height * 0.55, { steps: 26 }); await p.mouse.up(); await p.waitForTimeout(700);
        await press(p, p.getByRole('button', { name: '3D layers' })); await p.waitForTimeout(1800);
      });
    } finally { await p.context().close(); rmSync(dir, { recursive: true, force: true }); } }

  // 8. Glasses: only up, down, choose and back.
  if (want('glasses')) { const p = await page('glasses', '/glasses.html'); await p.locator('.og-card').first().waitFor();
    const focused = () => p.evaluate(() => document.activeElement?.textContent?.trim() || '');
    await film(p, 'glasses.gif', async () => {
      await key(p, 'ArrowDown', '↓  Down'); await key(p, 'ArrowUp', '↑  Up');
      for (let i = 0; i < 8 && !(await focused()).startsWith('Book'); i++) await key(p, 'ArrowDown', '↓  Down', 450);
      await key(p, 'Enter', '⏎  Choose', 900); await p.keyboard.type('Ravi', { delay: 110 }); await p.waitForTimeout(400);
      for (let i = 0; i < 4 && !(await focused()).startsWith('Next'); i++) await key(p, 'ArrowDown', '↓  Down', 450);
      await key(p, 'Enter', '⏎  Choose', 1000); await key(p, 'Escape', '⎋  Back', 1100);
    }); await p.context().close(); }

  // 9. Floating panels on a headset, turned with the arrows.
  if (want('holo')) { const p = await page('headset', '/holo.html', DESK); await p.locator('.oh-panel').first().waitFor(); await p.waitForTimeout(600);
    await film(p, 'holo.gif', async () => { for (const [k, t] of [['ArrowRight', '→  Turn right'], ['ArrowRight', '→  Turn right'], ['ArrowLeft', '←  Turn left'], ['ArrowLeft', '←  Turn left'], ['ArrowLeft', '←  Turn left']]) await key(p, k, t, 1300); }); await p.context().close(); }

  // 10. The app a customer sees on a phone, and 11. the same app drawn three ways.
  const app = async (p, { target, role, size, starter }) => p.evaluate(async ({ target, role, size, starter }) => {
    for (const l of document.querySelectorAll('link[rel=stylesheet]')) l.remove();
    document.body.innerHTML = ''; Object.assign(document.body.style, { margin: '0', background: target.startsWith('glasses') ? '#000' : '#fbfcfc', minHeight: '100vh', display: 'grid', placeItems: size ? 'center' : 'stretch' });
    const F = await import('./omnifrax_frontend.js'), B = await import('./omnifrax_backend.js'), S = await import('./omnifrax_studio.js');
    const doc = starter ? await S.approve(await (await fetch(`./starters/${starter}.omnifrax`)).json(), { by: 'The pictures', acceptGaps: true }) : await (await fetch('./holo-demo.json')).json();
    const b = await B.createBackend(doc, { adapter: B.memoryAdapter(), codes: { staff: 'demo-staff-code', owner: 'demo-owner-code' } });
    if (!starter) for (const [table, items, amount, status] of [[4, 'Soup of the day, grilled fish', 24.5, 'Paid'], [7, 'Vegetable curry x2', 25, 'Served'], [2, 'Lemon tart, coffee', 8.5, 'Cooking'], [9, 'Grilled fish x3', 54, 'New']]) await b.store.collection('orders').insert({ table, items, amount, status });
    const client = F.localClient(b, 'picture'); if (role) await client.send('POST', '/sign-in', { role, code: `demo-${role}-code` });
    const box = document.createElement('div'); if (size) Object.assign(box.style, { width: `${size}px`, height: `${size}px`, overflow: 'hidden' }); document.body.append(box);
    F.mount(box, { client, target, viewId: role ? `${role}_${{ web: 'web', glasses_meta: 'glasses', holographic: 'holographic' }[target]}` : undefined });
  }, { target, role, size, starter });
  if (want('phone')) { const p = await page('iphone', '/glasses.html', { deviceScaleFactor: 2 }); await app(p, { target: 'web', starter: 'clinic' }); await p.locator('form.of-form').first().waitFor(); await p.waitForTimeout(400);
    await p.screenshot({ path: out('phone.png') }); made.push('phone.png'); await p.context().close(); }
  if (want('frontend')) { const shots = [];
    const label = (p, t) => p.evaluate((t) => { const l = document.createElement('div'); l.textContent = t; Object.assign(l.style, { position: 'fixed', right: '16px', bottom: '14px', padding: '6px 14px', borderRadius: '999px', background: '#0b6156', color: '#fff', font: '600 16px system-ui,sans-serif', zIndex: '99' }); document.body.append(l); }, t);
    for (const [target, role, size, words] of [['web', 'owner', 0, 'On the web and phones'], ['glasses_meta', 'owner', 600, 'On display glasses'], ['holographic', 'owner', 0, 'As floating panels']]) {
      const p = await page('desktop', '/glasses.html', DESK); await app(p, { target, role, size }); await p.locator('.of-app, .og-app, .oh-app').first().waitFor();
      if (target === 'web') { const d = p.getByRole('button', { name: 'Dashboard' }); if (await d.count()) await d.first().click(); }
      await p.evaluate(() => globalThis.__pointer?.(false)); await p.waitForTimeout(700); await label(p, words); shots.push({ png: await p.screenshot(), ms: 2300 }); await p.context().close();
    }
    writeGif('frontend.gif', shots); writeFileSync(out('frontend-still.png'), shots[0].png); }

  // 12. "Test this device", after it has run.
  if (want('test')) { const p = await page('desktop', '/studio.html#test', { viewport: { width: 1000, height: 900 } }); await p.getByRole('button', { name: 'Start the test' }).click(); await p.locator('[data-result]').waitFor({ timeout: 90000 }); await p.waitForTimeout(300);
    await p.locator('main').screenshot({ path: out('test.png') }); made.push('test.png'); await p.context().close(); }
} finally { await browser.close(); }

// The front page again, now that it knows each picture's size, and then its picture for links shared elsewhere.
execFileSync(process.execPath, [fileURLToPath(new URL('./build.js', import.meta.url))], { stdio: 'inherit' });
if (want('og')) { const b = await launch(), c = await b.newContext({ viewport: { width: 1200, height: 630 }, serviceWorkers: 'block', colorScheme: 'light' }), p = await c.newPage(); await p.goto(studio.url + '/'); await p.waitForTimeout(800);
  await p.screenshot({ path: out('og.png') }); made.push('og.png'); await b.close(); }
await studio.stop();
console.log(`Made docs/media/:\n  ${made.join('\n  ')}`);
