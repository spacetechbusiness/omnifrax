// The studio page: say it, check it, use it, take it with you, and bring old code. Everything runs inside the page.
import { React, createRoot, mount, localClient } from './omnifrax_frontend.js';
import { createBackend } from './omnifrax_backend.js';
import * as S from './omnifrax_studio.js';

const { createElement: h, Fragment, useEffect, useMemo, useRef, useState } = React;
const TABS = [['say', 'Say it', 1], ['check', 'Check it', 2], ['use', 'Use it', 3], ['take', 'Take it with you', 4], ['old', 'Bring old code'], ['learn', 'Learn']];
const EXAMPLES = [
  'Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.',
  'I want to track my expenses with item, amount and date.',
  'Build an RSVP page for a wedding. Guests say if they are coming, how many people and their food allergies. Only the host can see allergies. Also on my smart glasses.',
  'Create a complaints app for our apartment building with title, description and priority. Ask AI to summarise them for staff.',
];
const HANDS = { point: ['☝', 'Point', 'next piece'], peace: ['✌', 'Peace', 'other tray'], pinch: ['🤏', 'Pinch', 'add it'], horns: ['🤘', 'Horns', 'take out the last'], fist: ['✊', 'Fist', 'undo'], thumbs_up: ['👍', 'Thumbs up', 'go and check it'] };
const LEVEL = { gap: 'Not understood', check: 'Please check', info: 'Note', stop: 'Must be fixed', warn: 'Warning', good: 'Good' };
const DEVICES = { web: 'Web page', glasses_meta: 'Meta\'s display glasses', glasses_google: 'Google\'s display glasses (preview)' };
const pretty = (d) => JSON.stringify(d, null, 2);
function save(name, content, type = 'text/plain') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

const Button = ({ quiet, ...p }) => h('button', { type: 'button', className: quiet ? 'quiet' : 'main', ...p });
const Notes = ({ list }) => list.length ? h('ul', { className: 'notes' }, list.map((n, i) => h('li', { key: i, className: `is-${n.level}` }, h('strong', null, LEVEL[n.level] + (n.line ? `, line ${n.line}` : '')), ' ', n.text, n.fix && h('span', { className: 'soft' }, ` ${n.fix}.`), n.law && h('span', { className: 'soft' }, ` (${n.law})`), n.source && n.line && h('code', null, n.source)))) : null;
const Plain = ({ doc }) => h('div', { className: 'plain' }, S.describe(doc).map((s) => h('section', { key: s.about }, h('h3', null, s.about), h('ul', null, s.lines.map((l, i) => h('li', { key: i }, l))))));
const Code = ({ text, label }) => h('pre', { className: 'code', tabIndex: 0, 'aria-label': label }, text);

// ---------- 1. say it ----------
function Say({ doc, setDoc, go }) {
  const [text, setText] = useState(''), [r, setR] = useState(null), [listening, setListening] = useState(null), [note, setNote] = useState('');
  const send = (t = text, fresh = false) => { const x = S.understand(t, fresh ? undefined : doc || undefined); if (!x.doc) return setNote('Write what the app is for'); setNote(''); setR(x); setDoc(x.doc); setText(''); };
  const talk = () => { if (listening) return listening.stop(); try { setListening(S.startVoice((t) => setText(t), { onEnd: (e) => { setListening(null); setNote(e ? 'The browser couldn\'t listen. Type it instead' : ''); } })); setNote('Listening. Some browsers send your voice to their maker to do this.'); } catch (e) { setNote(e.message); } };
  return h('div', { className: 'two' },
    h('section', null, h('h2', null, doc ? `Change ${doc.app.title}, or start again` : 'What should your app do?'),
      h('form', { onSubmit: (e) => { e.preventDefault(); send(); } }, h('label', { htmlFor: 'words' }, doc ? 'Say one change, such as "Also ask for their email"' : 'Write it the way you would tell a person'),
        h('textarea', { id: 'words', rows: 5, value: text, onChange: (e) => setText(e.target.value) }),
        h('div', { className: 'row' }, h('button', { className: 'main' }, doc ? 'Change the app' : 'Turn it into JSON'), h(Button, { quiet: true, onClick: talk }, listening ? 'Stop listening' : 'Speak'), doc && h(Button, { quiet: true, onClick: () => { setDoc(null); setR(null); } }, 'Start again')),
        h('p', { role: 'status', className: 'soft' }, note)),
      !doc && h(Fragment, null, h('h3', null, 'Or start from one of these'), h('ul', { className: 'examples' }, EXAMPLES.map((e) => h('li', { key: e }, h('button', { type: 'button', onClick: () => send(e, true) }, e))))),
      h(Hands, { doc, setDoc, go })),
    h('section', null, h('h2', null, 'What Omnifrax understood'), !doc ? h('p', { className: 'soft' }, 'Nothing yet. No AI model is used here: a small search engine matches your words with the pieces it knows, and it tells you what it didn\'t understand.')
      : h(Fragment, null, r && h('ul', { className: 'heard' }, r.heard.map((x, i) => h('li', { key: i }, x.did))), r && h(Notes, { list: r.notes }), h(Plain, { doc }), h(Button, { onClick: () => go('check') }, 'Check it next'))));
}
function Hands({ doc, setDoc, go }) {
  const [state, setState] = useState(undefined), [last, setLast] = useState(null), [on, setOn] = useState(false), [note, setNote] = useState(''), video = useRef(null), cam = useRef(null), now = useRef({});
  now.current = { doc, state };
  useEffect(() => () => cam.current?.stop(), []);
  const act = (g) => { if (g === 'thumbs_up' && now.current.doc) return go('check'); const x = S.buildByHand(now.current.doc || undefined, now.current.state, g); now.current = { doc: x.doc, state: x.state }; setState(x.state); setLast(x.event); if (x.doc !== doc) setDoc(x.doc || null); };
  const camera = async () => { if (on) return cam.current?.stop(); setNote('Starting. The hand reader is fetched from jsDelivr and Google. The picture stays on this device.'); try { cam.current = await S.startCamera(video.current, (e) => act(e.gesture), { onStop: () => setOn(false) }); setOn(true); setNote('Hold one hand in view'); } catch (e) { setNote(e.message); } };
  const tray = S.trayOf(state, doc || undefined), at = (state?.at || 0) % tray.length;
  return h('details', { className: 'hands' }, h('summary', null, 'Build with your hands'),
    h('p', { className: 'soft' }, 'Turn the camera on, or press the buttons. Each gesture becomes one line of JSON and changes the app by one step.'),
    h('p', null, state?.tray === 'fields' || (doc && !state) ? 'Piece to add: ' : 'Kind of app: ', h('strong', null, tray[at].replaceAll('_', ' ')), h('span', { className: 'soft' }, `, ${at + 1} of ${tray.length}`)),
    h('div', { className: 'gestures' }, Object.entries(HANDS).map(([g, [sign, name, does]]) => h('button', { key: g, type: 'button', onClick: () => act(g) }, h('span', { 'aria-hidden': true, className: 'sign' }, sign), h('strong', null, name), h('span', null, does)))),
    h('div', { className: 'row' }, h(Button, { quiet: true, onClick: camera }, on ? 'Turn the camera off' : 'Turn the camera on'), h('span', { role: 'status', className: 'soft' }, note)),
    h('video', { ref: video, hidden: !on, muted: true, playsInline: true, 'aria-label': 'Your camera' }), last && h(Code, { text: JSON.stringify(last), label: 'The last gesture as JSON' }));
}

// ---------- 2. check it ----------
function Check({ doc, setDoc, ok, go }) {
  const [text, setText] = useState(pretty(doc)), [error, setError] = useState([]), [name, setName] = useState(''), [gaps, setGaps] = useState(false), [note, setNote] = useState('');
  useEffect(() => { setText(pretty(doc)); setError([]); }, [doc]);
  const use = () => { let d; try { d = JSON.parse(text); } catch (e) { return setError([`This isn't valid JSON: ${e.message}`]); } const bad = S.validate(d); if (bad.length) return setError(bad.slice(0, 8).map((b) => `${b.path || 'The document'}: ${b.text}`)); return setDoc(d); };
  const missing = S.gapsOf(doc), stops = S.blockers(doc, { acceptGaps: gaps }), changed = text !== pretty(doc);
  const approve = async (e) => { e.preventDefault(); try { setDoc(await S.approve(doc, { by: name, acceptGaps: gaps })); setNote(''); } catch (x) { setNote(x.message); } };
  return h('div', { className: 'two' },
    h('section', null, h('h2', null, 'What it says, in plain words'), h(Plain, { doc }), h('h2', null, 'Checks'), h(Notes, { list: [...(doc.origin?.notes || []), ...S.checkRules(doc)] }), h('p', { className: 'soft' }, 'These checks help. They aren\'t legal advice.'),
      ok ? h('div', { className: 'approved' }, h('p', null, h('strong', null, `Approved by ${doc.approval.by}.`), ' Any change to the JSON cancels this.'), h(Button, { onClick: () => go('use') }, 'Use it'))
        : h('form', { className: 'approve', onSubmit: approve }, h('h2', null, 'Approve'), h('p', null, 'No app and no Omnifrax code is made before a person approves this exact JSON.'),
          missing.length > 0 && h('label', { className: 'tick' }, h('input', { type: 'checkbox', checked: gaps, onChange: (e) => setGaps(e.target.checked) }), h('span', null, `I know that ${missing.length} ${missing.length === 1 ? 'part is' : 'parts are'} missing, and I accept that`)),
          h('label', { htmlFor: 'by' }, 'Your name'), h('input', { id: 'by', value: name, required: true, maxLength: 120, autoComplete: 'name', onChange: (e) => setName(e.target.value) }),
          stops.length > 0 && h('ul', { className: 'stops' }, stops.map((s) => h('li', { key: s }, s))), changed && h('p', { className: 'bad' }, 'You changed the JSON. Press "Use this JSON" first.'),
          h('div', { className: 'row' }, h('button', { className: 'main', disabled: stops.length > 0 || changed }, 'Approve this JSON')), h('p', { role: 'alert', className: 'bad' }, note))),
    h('section', null, h('h2', { id: 'jt' }, 'The JSON'), h('textarea', { className: 'json', 'aria-labelledby': 'jt', spellCheck: false, value: text, onChange: (e) => setText(e.target.value) }),
      error.length > 0 && h('ul', { className: 'stops', role: 'alert' }, error.map((e) => h('li', { key: e }, e))),
      h('div', { className: 'row' }, h(Button, { onClick: use, disabled: !changed }, 'Use this JSON'), h(Button, { quiet: true, onClick: () => setText(pretty(doc)), disabled: !changed }, 'Put it back'))));
}

// ---------- 3. use it ----------
function Stage({ backend, n, first }) {
  const [device, setDevice] = useState(first), box = useRef(null), glasses = device !== 'web';
  useEffect(() => { const el = document.createElement('div'); box.current.append(el); const m = mount(el, { client: localClient(backend, `person ${n}`), target: device, useHistory: false }); return () => { m.stop(); el.remove(); }; }, [backend, device]);
  const press = (key) => { const at = box.current.querySelector('.og-app'); const to = at?.contains(document.activeElement) ? document.activeElement : at?.querySelector('[data-first],button,input') || at; if (!to) return; if (key === 'Enter') to.click?.(); else to.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); };
  return h('section', { className: 'stage' }, h('div', { className: 'row' }, h('h3', null, `Person ${n}`), h('label', null, h('span', { className: 'hide' }, `Device of person ${n}`), h('select', { value: device, onChange: (e) => setDevice(e.target.value) }, Object.entries(DEVICES).map(([k, t]) => h('option', { key: k, value: k }, t))))),
    h('div', { className: glasses ? 'lens' : 'window', ref: box }),
    glasses && h('div', { className: 'pad', role: 'group', 'aria-label': 'Wristband' }, [['ArrowUp', 'Up'], ['ArrowDown', 'Down'], ['Enter', 'Choose'], ['Escape', 'Back']].map(([k, t]) => h('button', { key: k, type: 'button', onMouseDown: (e) => e.preventDefault(), onClick: () => press(k) }, t))));
}
function Program({ doc }) {
  const [r, setR] = useState(null);
  return h('section', null, h('h3', null, 'Run the program'), h(Button, { onClick: () => setR(S.runProgram(doc, { milliseconds: 3000 })) }, 'Run'), r && h(Code, { text: r.output + (r.error ? `\nStopped: ${r.error}` : '') || 'It wrote nothing.', label: 'What the program wrote' }));
}
function Use({ doc }) {
  const [b, setB] = useState(null), [error, setError] = useState(''), [round, setRound] = useState(0);
  useEffect(() => { let on = true; setB(null); createBackend(doc, { limits: { minute: 5000, signIn: 50 } }).then((x) => on && setB(x), (e) => on && setError(e.message)); return () => { on = false; }; }, [doc, round]);
  if (error) return h('p', { className: 'bad', role: 'alert' }, error);
  if (!b) return h('p', { role: 'status' }, 'Starting the app');
  const codes = Object.entries(b.codes);
  return h(Fragment, null, h('h2', null, `${doc.app.title}, seen by two people at the same moment`),
    h('p', null, 'Both use the same live data. What one person adds, the other sees at once, on their own device and with their own permissions. It runs inside this page, and nothing is sent anywhere.'),
    codes.length > 0 && h('p', { className: 'codes' }, 'To see the other side, sign in with: ', codes.map(([r, c]) => h('span', { key: r }, `${r.replaceAll('_', ' ')} `, h('code', null, c), ' '))),
    h('div', { className: 'stages' }, h(Stage, { backend: b, n: 1, first: 'web' }), h(Stage, { backend: b, n: 2, first: doc.targets.find((t) => t in DEVICES && t !== 'web') || 'web' })),
    doc.logic?.start?.length > 0 && h(Program, { doc }), h('p', null, h(Button, { quiet: true, onClick: () => setRound(round + 1) }, 'Empty it and start again')));
}

// ---------- 4. take it with you ----------
function Take({ doc }) {
  const [what, setWhat] = useState('omnifrax'), [r, setR] = useState(null), [note, setNote] = useState('');
  useEffect(() => { let on = true; (what === 'omnifrax' ? S.toOmni(doc).then((code) => ({ code, file: `${doc.app.name}.omni`, missing: [] })) : S.toLanguage(doc, what)).then((x) => on && setR(x), (e) => on && setR({ code: e.message, missing: [] })); return () => { on = false; }; }, [doc, what]);
  const project = async () => { setNote('Packing'); try { const [be, fe] = await Promise.all(['omnifrax_backend.js', 'omnifrax_frontend.js'].map(async (n) => { const x = await fetch(`./${n}`); if (!x.ok) throw new Error(`${n} can't be fetched`); return x.text(); })); const p = await S.buildProject(doc, { libraries: { 'omnifrax_backend.js': be, 'omnifrax_frontend.js': fe } }); save(`${p.folder}.zip`, p.zip(), 'application/zip'); setNote('Unzip it, then run npm install and npm start. Its README has the steps.'); } catch (e) { setNote(e.message); } };
  return h('div', { className: 'two' },
    h('section', null, h('h2', null, 'The whole app'), h('p', null, 'An Express server, a web page and a glasses page, made from your approved JSON.'), h(Button, { onClick: project }, 'Download the app as a zip'), h('p', { role: 'status', className: 'soft' }, note),
      h('h2', null, 'The JSON'), h('p', null, 'The one file everything is made from.'), h(Button, { quiet: true, onClick: () => save(`${doc.app.name}.omnifrax.json`, pretty(doc), 'application/json') }, 'Download the JSON')),
    h('section', null, h('h2', null, 'The same app in another language'), h('label', { htmlFor: 'lang' }, 'Write it in'), h('select', { id: 'lang', value: what, onChange: (e) => setWhat(e.target.value) }, h('option', { value: 'omnifrax' }, 'Omnifrax'), Object.entries(S.TARGET_LANGUAGES).map(([k, t]) => h('option', { key: k, value: k }, t.title))),
      r?.missing?.length > 0 && h('p', { className: 'soft' }, `Left out, because it has no place there: ${r.missing.join('; ')}.`), r && h(Code, { text: r.code, label: 'The code' }), r?.file && h(Button, { quiet: true, onClick: () => save(r.file, r.code) }, `Download ${r.file}`)));
}

// ---------- old code ----------
function Old({ setDoc, go, samples }) {
  const [code, setCode] = useState(''), [file, setFile] = useState(''), [lang, setLang] = useState(''), [r, setR] = useState(null), [error, setError] = useState(''), [old, setOld] = useState(''), [cmp, setCmp] = useState(null);
  const pick = (f) => { const s = samples?.find((x) => x.file === f); setCode(s?.code || ''); setFile(s ? f : ''); setLang(''); setR(null); setCmp(null); setOld(s?.output || ''); };
  const convert = () => { setCmp(null); try { setR(S.migrate(code, { file, language: lang || undefined })); setError(''); } catch (e) { setR(null); setError(e.message); } };
  const compare = () => { const x = S.runProgram(r.doc, { milliseconds: 3000 }); setCmp({ ...S.compareOutput(old, x.output), error: x.error }); };
  return h('div', { className: 'two' },
    h('section', null, h('h2', null, 'Bring old code'), h('p', null, `Omnifrax reads ${Object.entries(S.LANGUAGES).filter(([k]) => k !== 'omnifrax').map(([, l]) => l.title).join(', ')}. Your code is only read, never run.`),
      h('div', { className: 'row' }, samples && h('label', null, 'Try a sample', h('select', { value: samples.some((s) => s.file === file) ? file : '', onChange: (e) => pick(e.target.value) }, h('option', { value: '' }, 'None'), samples.map((s) => h('option', { key: s.file, value: s.file }, s.file)))),
        h('label', null, 'Open a file', h('input', { type: 'file', onChange: async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 2e6) return setError('This file is too large. Convert it in parts'); setCode(await f.text()); setFile(f.name); setOld(''); setR(null); } })),
        h('label', null, 'Language', h('select', { value: lang, onChange: (e) => setLang(e.target.value) }, h('option', { value: '' }, 'Work it out'), Object.entries(S.LANGUAGES).map(([k, l]) => h('option', { key: k, value: k }, l.title))))),
      h('label', { htmlFor: 'oldcode' }, 'The old code'), h('textarea', { id: 'oldcode', className: 'json', spellCheck: false, value: code, onChange: (e) => { setCode(e.target.value); setR(null); } }), h(Button, { onClick: convert, disabled: !code.trim() }, 'Turn it into JSON'), h('p', { role: 'alert', className: 'bad' }, error)),
    h('section', { 'aria-live': 'polite' }, h('h2', null, 'What came out'), !r ? h('p', { className: 'soft' }, 'First comes JSON, with a list of everything that couldn\'t be converted. Omnifrax code comes only after you approve it.')
      : h(Fragment, null, h('p', null, h('strong', null, `Read as ${S.LANGUAGES[r.language].title}. ${r.gaps ? `${r.gaps} ${r.gaps === 1 ? 'part was' : 'parts were'} not converted.` : 'Every line was converted.'}`)), h(Notes, { list: r.notes.slice(0, 60) }), h(Plain, { doc: r.doc }),
        h('div', { className: 'row' }, h(Button, { onClick: () => { setDoc(r.doc); go('check'); } }, 'Check and approve it')),
        r.doc.logic?.start?.length > 0 && h(Fragment, null, h('h3', null, 'Does it still do the same?'), h('label', { htmlFor: 'oldout' }, 'What the old program wrote'), h('textarea', { id: 'oldout', rows: 6, value: old, onChange: (e) => setOld(e.target.value) }), h(Button, { quiet: true, onClick: compare, disabled: !old.trim() }, 'Run the new one and compare'),
          cmp && h('div', null, h('p', null, h('strong', null, cmp.result === 'same' ? `The same, all ${cmp.total} lines.` : cmp.result === 'different' ? 'Some lines are different.' : 'The same values, written a little differently.')), cmp.error && h('p', { className: 'bad' }, cmp.error), cmp.lines.length > 0 && h(Code, { text: cmp.lines.slice(0, 20).map((l) => `line ${l.line}\n  old: ${l.old ?? ''}\n  new: ${l.new ?? ''}`).join('\n'), label: 'Lines that differ' }))))));
}

// ---------- learn ----------
const LESSONS = [
  ['Show something', 'app "Lesson one"\n\nwhen started\n  show "Hello from Omnifrax"\n  show 6 * 7\nend\n', 'show writes a line. Sums work the way you write them.'],
  ['Remember and repeat', 'app "Lesson two"\n\nwhen started\n  set total to 0\n  for each n in range(1, 6)\n    set total to total + n\n    show n, total\n  end\nend\n', 'set keeps a value under a name. for each goes through a list. range(1, 6) is 1 to 5.'],
  ['Choose', 'app "Lesson three"\n\nwhen started\n  for each mark in [35, 62, 91]\n    if mark >= 80\n      show mark, "very good"\n    otherwise if mark >= 40\n      show mark, "passed"\n    otherwise\n      show mark, "try again"\n    end\n  end\nend\n', 'if checks something. otherwise covers the rest.'],
  ['Make your own word', 'app "Lesson four"\n\nto price_with_tax with price, percent = 18\n  give back round(price * (100 + percent) / 100, 2)\nend\n\nwhen started\n  show price_with_tax(100)\n  show price_with_tax(250, 5)\nend\n', 'to makes a function. give back is its answer.'],
];
function Learn() {
  const [code, setCode] = useState(LESSONS[0][1]), [at, setAt] = useState(0), [out, setOut] = useState(null), [q, setQ] = useState('people give a phone number and pick a time slot');
  const run = () => { try { const d = S.fromOmni(code), r = S.runProgram(d, { milliseconds: 2000 }); setOut({ text: r.output + (r.error ? `Stopped: ${r.error}` : ''), json: pretty(d.logic || {}) }); } catch (e) { setOut({ text: e.message }); } };
  const found = useMemo(() => S.search(q), [q]);
  return h('div', { className: 'two' }, h('section', null, h('h2', null, 'Four short lessons'), h('div', { className: 'row' }, LESSONS.map(([t], i) => h('button', { key: t, type: 'button', className: 'quiet', 'aria-pressed': at === i, onClick: () => { setAt(i); setCode(LESSONS[i][1]); setOut(null); } }, `${i + 1}. ${t}`))),
    h('p', null, LESSONS[at][2]), h('label', { htmlFor: 'lesson' }, 'Change it and run it'), h('textarea', { id: 'lesson', className: 'json short', spellCheck: false, value: code, onChange: (e) => setCode(e.target.value) }), h(Button, { onClick: run }, 'Run'),
    out && h(Code, { text: out.text || 'It wrote nothing.', label: 'What it wrote' }), out?.json && h('details', null, h('summary', null, 'The same program as JSON'), h(Code, { text: out.json, label: 'JSON' }))),
  h('section', null, h('h2', null, 'How words become JSON'), h('p', null, 'This is the search engine inside Omnifrax. It ranks the pieces it knows against your words.'), h('label', { htmlFor: 'find' }, 'Words'), h('input', { id: 'find', value: q, onChange: (e) => setQ(e.target.value) }), h(Code, { text: found.map((f) => JSON.stringify(f)).join('\n') || 'Nothing matched.', label: 'What the search engine found' }),
    h('h2', null, 'Words you can use in logic'), h('p', { className: 'words' }, Object.keys(S.WORDS).filter((w) => !/^(js_|php_|old_|basic_|cobol_)/.test(w)).join('  '))));
}

// ---------- the page ----------
function Studio() {
  const start = location.hash.slice(1), [tab, setTab] = useState(TABS.some(([t]) => t === start) ? start : 'say'), [doc, setDocState] = useState(null), [ok, setOk] = useState(false), [samples, setSamples] = useState(null), body = useRef(null);
  const go = (t) => { setTab(t); history.replaceState(null, '', `#${t}`); requestAnimationFrame(() => { body.current?.focus({ preventScroll: true }); scrollTo(0, 0); }); };
  const setDoc = (d) => { setOk(false); setDocState(d); };
  useEffect(() => { let on = true; if (doc) S.isApproved(doc).then((x) => on && setOk(x)); return () => { on = false; }; }, [doc]);
  useEffect(() => { fetch('./samples.json').then((r) => r.json()).then(setSamples, () => {}); }, []);
  const none = h('div', null, h('p', null, 'There is no app yet.'), h(Button, { onClick: () => go('say') }, 'Say what you want'));
  const wait = h('div', null, h('p', null, 'A person has to approve the JSON before it becomes an app or code.'), h(Button, { onClick: () => go('check') }, 'Check it'));
  const view = { say: () => h(Say, { doc, setDoc, go }), check: () => doc ? h(Check, { doc, setDoc, ok, go }) : none, use: () => !doc ? none : ok ? h(Use, { doc }) : wait, take: () => !doc ? none : ok ? h(Take, { doc }) : wait, old: () => h(Old, { setDoc, go, samples }), learn: () => h(Learn) }[tab];
  return h(Fragment, null, h('nav', { 'aria-label': 'Studio' }, TABS.map(([t, name, n]) => h('button', { key: t, type: 'button', 'aria-current': tab === t ? 'page' : undefined, onClick: () => go(t) }, n && h('span', { className: 'n', 'aria-hidden': true }, n), name))),
    h('main', { ref: body, tabIndex: -1 }, view()));
}
const root = document.getElementById('studio'); root.textContent = ''; createRoot(root).render(h(Studio));
