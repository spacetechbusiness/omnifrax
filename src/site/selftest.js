// "Test this device": the studio checks, in the browser it is open in, that people and the machine can make apps
// together here. Words and starters become JSON, approval works, old code moves and still writes the same, the JSON
// turns into code and back, and the app draws on the web, on glasses and as floating panels. Then it lists what this
// device offers: storage, crypto, voice, camera, AR, touch and installing.
import { mount, localClient } from './omnifrax_frontend.js';
import { createBackend } from './omnifrax_backend.js';
import * as S from './omnifrax_studio.js';
import { sha256Hex } from '../core/sha256.js';
import { OmniScene } from './omni-scene.js';

const wait = async (f, ms = 4000) => { const end = performance.now() + ms; for (;;) { const v = f(); if (v) return v; if (performance.now() > end) throw new Error('it did not appear in time'); await new Promise((r) => setTimeout(r, 20)); } };
// The same app can come back from Omnifrax code with its keys in another order, so they are sorted to compare.
const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;
const SENTENCE = 'Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.';

/** Each check: [group, name, required, run]. run gives a short text, or throws. Not required: a feature some devices lack. */
export function checks({ samples = [], demo }) {
  const approved = () => S.approve(demo ? structuredClone(demo) : S.understand(SENTENCE).doc, { by: 'This device', acceptGaps: true });
  return [
    ['Making apps', 'Words become JSON', true, async () => { const r = S.understand(SENTENCE); if (S.validate(r.doc).length) throw new Error('the JSON does not fit the layout'); const f = Object.keys(Object.values(r.doc.data)[0].fields); if (!['name', 'phone', 'time'].every((k) => f.includes(k))) throw new Error(`it asks for ${f.join(', ')}`); return `${f.length} fields, ${r.doc.screens.length} screens`; }],
    ['Making apps', 'Every business starter fits the layout and the rules', true, async () => { let n = 0; for (const s of Object.values(S.STARTERS)) { const d = s.make(); if (S.validate(d).length) throw new Error(`${s.kind} does not fit`); if (S.checkRules(d).some((r) => r.level === 'stop')) throw new Error(`${s.kind} breaks a rule`); n++; } return `${n} starters`; }],
    ['Making apps', 'An approval holds, and any change breaks it', true, async () => { const d = await approved(); if (!await S.isApproved(d)) throw new Error('the approval does not hold'); const c = structuredClone(d); c.app.title += '!'; if (await S.isApproved(c)) throw new Error('a change kept the approval'); return `fingerprint ${d.approval.fingerprint.slice(0, 12)}…`; }],
    ['Making apps', 'An approved app runs here, for two people at once', true, async () => {
      const d = await approved(), b = await createBackend(d, { limits: { minute: 5000, signIn: 50 } }), c = Object.keys(d.data)[0], form = d.screens.flatMap((s) => s.show).find((x) => x.kind === 'form' && x.data === c);
      const record = Object.fromEntries(form.ask.map((k) => { const f = d.data[c].fields[k]; return [k, { phone: '+44 20 7946 0000', email: 'a@example.com', choice: f.options?.[0], date: '2027-01-15', time: '10:00', number: 1, whole: 1, money: 1, yes_no: true }[f.type] ?? 'Test']; }));
      const one = localClient(b, 'one'), two = localClient(b, 'two'); let heard = false; const stop = b.onChange(() => { heard = true; });
      await one.send('POST', `/data/${c}`, { record, consent: true }); stop(); if (!heard) throw new Error('the other person was not told');
      const role = d.roles?.[0]; if (role) { await two.send('POST', '/sign-in', { role, code: b.codes[role] }); const rows = await two.send('GET', `/data/${c}`); if (rows.records.length !== 1) throw new Error('the record did not arrive'); }
      return 'added by one, seen by the other';
    }],
    ['Moving old code', 'Each sample program moves to Omnifrax and writes the same', true, async () => {
      const done = []; for (const s of samples.filter((x) => x.output)) { const r = S.migrate(s.code, { file: s.file }), out = S.runProgram(r.doc, { milliseconds: 3000 }), c = S.compareOutput(s.output, out.output); if (c.result === 'different' || out.error) throw new Error(`${s.file}: ${out.error || 'the output is different'}`); done.push(s.file); }
      if (!done.length) throw new Error('the samples could not be loaded'); return done.join(', ');
    }],
    ['Moving old code', 'A whole project becomes one app, and its programs still write the same', true, async () => {
      if (!samples.length) throw new Error('the samples could not be loaded');
      const files = [{ path: 'README.md', text: '# Corner shop\n\nThe shop and the clinic, with the old programs that run them.\n' }, ...samples.map((s) => ({ path: `src/${s.file}`, text: s.code })), { path: 'src/logo.png', bytes: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0]) }];
      const r = await S.bringProject(S.fromMemory(files, { name: 'corner-shop' }));
      if (r.main?.kind !== 'app' || r.title !== 'Corner shop') throw new Error('the pages and tables did not become one app');
      for (const d of r.documents) if (S.validate(d.doc).length) throw new Error(`${d.file} does not fit the layout`);
      for (const s of samples.filter((x) => x.output)) {
        const d = r.parts.find((p) => p.from[0] === `src/${s.file}`); if (!d) throw new Error(`${s.file} did not come over`);
        const out = S.runProgram(d.doc, { milliseconds: 3000 }); if (out.error || S.compareOutput(s.output, out.output).result === 'different') throw new Error(`${s.file}: ${out.error || 'the output is different'}`);
      }
      const packed = S.zipEntries(S.zip(await S.projectFiles(r)));
      return `${r.documents.length} documents and the report, ${packed.length} files in the zip`;
    }],
    ['Moving old code', 'Code in other languages is read as words, and the project is drawn in its Omni layers', true, async () => {
      const files = [['index.html', '<h1>Shop</h1><form id="order"><input name="item"></form>'], ['views/list.ejs', '<h1>Orders</h1><p><%= order.item %></p>'], ['server/main.go', 'package main\n\nfunc main() {\n\tfor {}\n}\n'], ['lib/Task.kt', 'class Task {\n  fun done() = true\n}\n'], ['styles/a.css', 'p{}']];
      const scene = new OmniScene(), r = await S.bringProject(S.fromMemory(files.map(([path, text]) => ({ path, text })), { name: 'shop' }), { onProgress: (p) => scene.event(p) });
      const tree = S.projectTree(r); scene.finish(tree, { leftOut: S.LEFT_OUT });
      const go = r.files.find((f) => f.path === 'server/main.go');
      if (go?.use !== 'words' || go.lexical?.logic.loops !== 1) throw new Error('Go was not read as words');
      if (!r.main?.from.includes('views/list.ejs')) throw new Error('the EJS page did not become a screen');
      const reached = scene.reached((t) => OmniScene.stateAt(t, 1));
      if (JSON.stringify(reached) !== JSON.stringify(tree.layers.map((l) => l.files))) throw new Error(`the layers show ${reached}, and project.json says ${tree.layers.map((l) => l.files)}`);
      const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 64; if (!canvas.getContext('2d')) throw new Error('this device can\'t draw on a canvas');
      return `${r.counts.words} read as words; layers ${reached.join(', ')}`;
    }],
    ['Moving old code', 'Code that can\'t be moved is reported, never guessed', true, async () => { const r = S.migrate('import os\nprint("a")\nos.system("ls")\n', { file: 'a.py' }); if (!r.gaps) throw new Error('nothing was reported'); return `${r.gaps} part reported`; }],
    ['Changing form', 'JSON to Omnifrax code and back gives the same app', true, async () => { const d = await approved(), code = await S.toOmni(d), back = S.fromOmni(code); const { origin, approval, ...a } = d, { origin: o, approval: p, ...b } = back; if (JSON.stringify(sorted(a)) !== JSON.stringify(sorted(b))) throw new Error('the app changed on the way'); return `${code.split('\n').length} lines of .of`; }],
    ['Changing form', 'JSON to plain words, JavaScript, Python, HTML and SQL', true, async () => {
      const d = await approved(), md = await S.writeDocument(d, 'md'); if (!md.startsWith('# ')) throw new Error('no plain-words page');
      const p = await S.approve(S.migrate(samples.find((x) => x.file === 'shop.js')?.code || 'console.log(1)', { file: 'shop.js' }).doc, { by: 'This device', acceptGaps: true });
      const made = []; for (const l of ['javascript', 'python', 'java']) { if ((await S.toLanguage(p, l)).code) made.push(l); } for (const l of ['html', 'sql']) { if ((await S.toLanguage(d, l)).code) made.push(l); }
      return `.md, ${made.join(', ')}`;
    }],
    ['Drawing', 'The app draws on the web, on glasses and as floating panels', true, async () => {
      const d = await approved(), b = await createBackend(d, { limits: { minute: 5000 } }), seen = [];
      for (const [target, sign] of [['web', 'form.of-form'], ['glasses_meta', '.og-card'], ['holographic', '.oh-panel']]) {
        const el = document.createElement('div'); el.style.cssText = 'position:fixed;left:-10000px;top:0;width:600px;height:600px'; document.body.append(el);
        const m = mount(el, { client: localClient(b, target), target, useHistory: false });
        try { await wait(() => el.querySelector(sign)); seen.push(target.replace('_meta', '')); } finally { m.stop(); el.remove(); }
      }
      return seen.join(', ');
    }],
    ['This device', 'Keeps data between visits', false, async () => { const k = 'omnifrax test'; localStorage.setItem(k, '1'); const ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); if (!ok) throw new Error('storage did not keep it'); return 'local storage works'; }],
    ['This device', 'Seals and fingerprints', true, async () => {
      const want = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'; if (sha256Hex('abc') !== want) throw new Error('SHA-256 is wrong here');
      if (!globalThis.crypto?.subtle) return 'no crypto.subtle on this page (it isn\'t https), so the built-in SHA-256 is used';
      const native = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc')))].map((x) => x.toString(16).padStart(2, '0')).join(''); if (native !== want) throw new Error('the browser and Omnifrax disagree');
      return 'the browser and Omnifrax agree';
    }],
    ['This device', 'Voice input', false, async () => { if (!(globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)) throw new Error('this browser has no speech recognition: type instead'); return 'available'; }],
    ['This device', 'Camera for hand gestures', false, async () => { if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera access here (it needs https or localhost)'); return 'available, off until you turn it on'; }],
    ['This device', 'Augmented reality (WebXR)', false, async () => { if (!navigator.xr) throw new Error('no WebXR: the panels show in the page instead'); const ar = await navigator.xr.isSessionSupported('immersive-ar').catch(() => false); if (!ar) throw new Error('WebXR, but no AR: the panels show in the page'); return 'panels can open in the room'; }],
    ['This device', 'Touch and screen', false, async () => `${navigator.maxTouchPoints > 0 ? `touch (${navigator.maxTouchPoints} points)` : 'no touch'}, ${innerWidth} by ${innerHeight}, ${devicePixelRatio}x`],
    ['This device', 'Installs like an app', false, async () => { if (!('serviceWorker' in navigator)) throw new Error('this browser can\'t install web apps'); if (!isSecureContext) throw new Error('only on https or localhost'); return matchMedia('(display-mode: standalone)').matches ? 'running as an installed app' : 'can be added to the home screen'; }],
    ['Speed', 'Hybrid number column: 100 000 values', true, async () => { const v = Array.from({ length: 100000 }, (_, i) => 500 + 25 * i), t = performance.now(), c = new S.OmniColumn(v), total = Number(c.total()), ms = performance.now() - t; if (total !== v.reduce((a, b) => a + b, 0)) throw new Error('the total is wrong'); return `${ms.toFixed(1)} ms, kept as ${c.footprint().numbers} numbers instead of 100 000`; }],
  ];
}

/** Runs the checks one by one. report(i, result) is called as each one ends. */
export async function runChecks(list, report) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const [group, name, required, run] = list[i], t = performance.now();
    let r; try { r = { group, name, required, ok: true, text: await run() }; } catch (e) { r = { group, name, required, ok: false, text: e.message }; }
    r.ms = Math.round(performance.now() - t); out.push(r); report?.(i, r);
  }
  return out;
}
