// The studio page: say it (or start from a business), check it, use it, take it with you, bring old code, and test
// this device. Everything runs inside the page.
import { React, createRoot, mount, localClient } from './omnifrax_frontend.js';
import { createBackend } from './omnifrax_backend.js';
import * as S from './omnifrax_studio.js';
import { checks, runChecks } from './selftest.js';
import { OmniLayers, OmniScene } from './layers.js';

const { createElement: h, Fragment, useEffect, useMemo, useRef, useState } = React;
const TABS = [['say', 'Say it', 1], ['check', 'Check it', 2], ['use', 'Use it', 3], ['take', 'Take it with you', 4], ['old', 'Bring old code'], ['learn', 'Learn'], ['test', 'Test this device']];
const EXAMPLES = [
  'Make a booking app for my dentist clinic where people give their name and phone and pick a free time. Only staff can see the phone. Keep records for 90 days.',
  'I want to track my expenses with item, amount and date.',
  'Build an RSVP page for a wedding. Guests say if they are coming, how many people and their food allergies. Only the host can see allergies. Also on my smart glasses.',
  'Create a complaints app for our apartment building with title, description and priority. Ask AI to summarise them for staff.',
];
const HANDS = { point: ['☝', 'Point', 'next piece'], peace: ['✌', 'Peace', 'other tray'], pinch: ['🤏', 'Pinch', 'add it'], horns: ['🤘', 'Horns', 'take out the last'], fist: ['✊', 'Fist', 'undo'], thumbs_up: ['👍', 'Thumbs up', 'go and check it'] };
const LEVEL = { gap: 'Not understood', check: 'Please check', info: 'Note', stop: 'Must be fixed', warn: 'Warning', good: 'Good' };
const DEVICES = { web: 'Web page or phone', glasses_meta: 'Meta\'s display glasses', glasses_google: 'Google\'s display glasses (preview)', holographic: 'Headset or holographic display' };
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
      !doc && h(Fragment, null, h(Starters, { setDoc, setR }), h('h3', null, 'Or start from one of these sentences'), h('ul', { className: 'examples' }, EXAMPLES.map((e) => h('li', { key: e }, h('button', { type: 'button', onClick: () => send(e, true) }, e))))),
      h(OpenFile, { setDoc, setNote }), h(Hands, { doc, setDoc, go })),
    h('section', null, h('h2', null, 'What Omnifrax understood'), !doc ? h('p', { className: 'soft' }, 'Nothing yet. No AI model is used here: a small search engine matches your words with the pieces it knows, and it tells you what it didn\'t understand.')
      : h(Fragment, null, r && h('ul', { className: 'heard' }, r.heard.map((x, i) => h('li', { key: i }, x.did))), r && h(Notes, { list: r.notes }), h(Plain, { doc }), h(Button, { onClick: () => go('check') }, 'Check it next'))));
}
/** Ready-made apps for a kind of business: customers on their phones, staff at the desk, the owner on glasses or panels. */
function Starters({ setDoc, setR }) {
  return h('section', { className: 'starters', 'aria-labelledby': 'starters-title' }, h('h3', { id: 'starters-title' }, 'Start from your kind of business'),
    h('p', { className: 'soft' }, 'Each one is a whole app: customers use it on their phone, staff at the desk, and you see the business on glasses or as floating panels. Change anything before you approve it.'),
    h('ul', { className: 'cards' }, Object.values(S.STARTERS).map((s) => h('li', { key: s.id }, h('button', { type: 'button', 'data-starter': s.id, onClick: () => { setR(null); setDoc(s.make()); } }, h('strong', null, s.kind), h('span', null, s.about), h('span', { className: 'soft' }, `For ${s.for.charAt(0).toLowerCase()}${s.for.slice(1)}`))))));
}
/** Opens an app kept as a .omnifrax (JSON) or .of (Omnifrax code) file, or a file from 0.1.0. */
function OpenFile({ setDoc, setNote }) {
  const open = async (file) => { if (!file) return; try { if (file.size > 5e6) throw new Error('This file is too large'); const d = S.readDocument(await file.text(), file.name), bad = S.validate(d); if (bad.length) throw new Error(`${file.name} doesn't fit the Omnifrax layout: ${bad[0].path} ${bad[0].text}`); setDoc(d); setNote(`Opened ${file.name}${S.formatOf(file.name) === 'of' ? '. Omnifrax code keeps no approval, so approve it again' : ''}`); } catch (e) { setNote(e.message); } };
  return h('p', { className: 'open' }, h('label', null, 'Open a saved app (.omnifrax or .of) ', h('input', { type: 'file', accept: '.omnifrax,.of,.omni,.json,application/json', onChange: (e) => open(e.target.files[0]) })));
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
  const [device, setDevice] = useState(first), box = useRef(null), glasses = device.startsWith('glasses');
  useEffect(() => { const el = document.createElement('div'); box.current.append(el); const m = mount(el, { client: localClient(backend, `person ${n}`), target: device, useHistory: false }); return () => { m.stop(); el.remove(); }; }, [backend, device]);
  const press = (key) => { const at = box.current.querySelector('.og-app'); const to = at?.contains(document.activeElement) ? document.activeElement : at?.querySelector('[data-first],button,input') || at; if (!to) return; if (key === 'Enter') to.click?.(); else to.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); };
  return h('section', { className: 'stage' }, h('div', { className: 'row' }, h('h3', null, `Person ${n}`), h('label', null, h('span', { className: 'hide' }, `Device of person ${n}`), h('select', { value: device, onChange: (e) => setDevice(e.target.value) }, Object.entries(DEVICES).map(([k, t]) => h('option', { key: k, value: k }, t))))),
    h('div', { className: glasses ? 'lens' : device === 'holographic' ? 'window holo-window' : 'window', ref: box }),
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
  useEffect(() => { let on = true; (what === 'omnifrax' ? S.toOmni(doc).then((code) => ({ code, file: S.fileName(doc, 'of'), missing: [] })) : S.toLanguage(doc, what)).then((x) => on && setR(x), (e) => on && setR({ code: e.message, missing: [] })); return () => { on = false; }; }, [doc, what]);
  const project = async () => {
    setNote('Packing');
    try {
      const [be, fe] = await Promise.all(['omnifrax_backend.js', 'omnifrax_frontend.js'].map(async (n) => { const x = await fetch(`./${n}`); if (!x.ok) throw new Error(`${n} can't be fetched`); return x.text(); }));
      const icons = Object.fromEntries((await Promise.all(['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'].map(async (n) => { try { const x = await fetch(`./icons/${n}`); return x.ok ? [n, new Uint8Array(await x.arrayBuffer())] : null; } catch { return null; } }))).filter(Boolean));
      const p = await S.buildProject(doc, { libraries: { 'omnifrax_backend.js': be, 'omnifrax_frontend.js': fe }, assets: icons }); save(`${p.folder}.zip`, p.zip(), 'application/zip'); setNote('Unzip it, then run npm install and npm start. Its README has the steps.');
    } catch (e) { setNote(e.message); }
  };
  const keep = async (format) => save(S.fileName(doc, format), await S.writeDocument(doc, format), S.FORMATS[format].type);
  return h('div', { className: 'two' },
    h('section', null, h('h2', null, 'The whole app'), h('p', null, 'An Express server, a web page that installs on phones, a glasses page and floating panels, made from your approved JSON.'), h(Button, { onClick: project }, 'Download the app as a zip'), h('p', { role: 'status', className: 'soft' }, note),
      h('h2', null, 'The app as files'), h('p', null, 'One app, three ways to read it. Open any of them in the studio again later.'),
      h('ul', { className: 'formats' }, h('li', null, h(Button, { quiet: true, onClick: () => keep('omnifrax') }, `Download ${S.fileName(doc, 'omnifrax')}`), ' the JSON: for machines, AI and JSON Schema tools, with your approval in it'),
        h('li', null, h(Button, { quiet: true, onClick: () => keep('of') }, `Download ${S.fileName(doc, 'of')}`), ' Omnifrax code: for people who read code'),
        h('li', null, h(Button, { quiet: true, onClick: () => keep('md') }, `Download ${S.fileName(doc, 'md')}`), ' plain words: to share with anyone'))),
    h('section', null, h('h2', null, 'The same app in another language'), h('label', { htmlFor: 'lang' }, 'Write it in'), h('select', { id: 'lang', value: what, onChange: (e) => setWhat(e.target.value) }, h('option', { value: 'omnifrax' }, 'Omnifrax'), Object.entries(S.TARGET_LANGUAGES).map(([k, t]) => h('option', { key: k, value: k }, t.title))),
      r?.missing?.length > 0 && h('p', { className: 'soft' }, `Left out, because it has no place there: ${r.missing.join('; ')}.`), r && h(Code, { text: r.code, label: 'The code' }), r?.file && h(Button, { quiet: true, onClick: () => save(r.file, r.code) }, `Download ${r.file}`)));
}

// ---------- old code: one file, or a whole project ----------
function Old({ mode, setMode, ...rest }) {
  const pick = (m) => { setMode(m); history.replaceState(null, '', m === 'project' ? '#project' : '#old'); };
  return h(Fragment, null,
    h('div', { className: 'row modes', role: 'group', 'aria-label': 'What to bring' }, [['file', 'One file'], ['project', 'A whole project']].map(([m, name]) => h('button', { key: m, type: 'button', className: 'quiet', 'aria-pressed': mode === m, onClick: () => pick(m) }, name))),
    mode === 'project' ? h(Project, rest) : h(OneFile, rest));
}
/** Hosts the studio may ask for a project. A company's own host is reached with a .zip, or from the command line. */
const WEB_HOSTS = ['https://github.com', 'https://gitlab.com', 'https://bitbucket.org', 'https://codeberg.org', 'https://gitea.com'];
const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
const madeFrom = (d) => d.kind === 'app' ? `The app: pages and tables, from ${many(d.from.length, 'file')}` : d.kind === 'program' ? `A program in ${S.LANGUAGES[d.language]?.title || d.language}, from ${d.from[0]}` : d.kind === 'page' ? `A page that stays apart, from ${d.from[0]}` : d.kind === 'table' ? `Tables, from ${d.from[0]}` : `Already an Omnifrax document: ${d.from[0]}`;
const STEPS = { list: 'Listed', read: 'Reading', words: 'Reading as words', convert: 'Converting' };
function Project({ setDoc, go, project, setProject }) {
  const [address, setAddress] = useState(''), [busy, setBusy] = useState(false), [status, setStatus] = useState(''), [error, setError] = useState(''), [scene, setScene] = useState(project?.scene || null);
  const r = project?.r, files = project?.files, tree = useMemo(() => (files ? JSON.parse(files['project.json']) : null), [files]);
  const bring = async (open) => {
    setBusy(true); setError(''); setProject(null); setStatus('Opening the project');
    // The Omni layers follow it as it is brought: each file rises as it is read, read as words and converted.
    const live = new OmniScene(); setScene(live);
    try {
      const source = await open(); let last = 0;
      const x = await S.bringProject(source, { onProgress: (p) => { live.event(p); const now = performance.now(); if (now - last > 80 || p.done === p.total) { last = now; setStatus(p.step === 'list' ? `${many(p.total, 'file')} listed` : `${STEPS[p.step] || p.step} ${p.done} of ${p.total}`); } } });
      const made = await S.projectFiles(x);
      live.finish(JSON.parse(made['project.json']), { leftOut: S.LEFT_OUT });
      setProject({ r: x, files: made, scene: live }); setStatus('');
    } catch (e) { setError(e.message); setStatus(''); if (!live.tiles.length) setScene(null); }
    setBusy(false);
  };
  const fromHost = (e) => {
    e.preventDefault(); const a = S.parseAddress(address, { bare: true });
    if (!a) return setError('That isn\'t the address of a project. It looks like https://github.com/owner/project');
    if (a.kind === 'zip' || !WEB_HOSTS.includes(a.origin)) return setError('Here the studio asks GitHub, GitLab, Bitbucket and Codeberg. For a project somewhere else, download it as a .zip and open that below, or bring it with the command line: omnifrax migrate and its address');
    bring(() => S.fromGitHost(address));
  };
  const fromFolder = (e) => { const list = [...e.target.files]; e.target.value = ''; if (list.length) bring(async () => S.fromFileList(list)); };
  const fromZip = (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 100e6) return setError('This .zip is too large to open here. Unpack it and open the folder, or use the command line'); bring(async () => S.fromZip(new Uint8Array(await f.arrayBuffer()), { name: f.name.replace(/\.zip$/i, '') })); };
  const everything = () => save(`${r.folder}.zip`, S.zip(Object.fromEntries(Object.entries(files).map(([p, c]) => [`${r.folder}/${p}`, c]))), 'application/zip');
  const folders = typeof HTMLInputElement !== 'undefined' && 'webkitdirectory' in HTMLInputElement.prototype;
  return h('div', { className: 'two' },
    h('section', null, h('h2', null, 'Bring a whole project'),
      h('p', null, 'All of its code and its description. Its pages and SQL tables become one app, each program becomes a document of its own, and a report says what came over and why the rest didn\'t. The code is only read, never run.'),
      h('form', { onSubmit: fromHost }, h('label', { htmlFor: 'repo' }, 'The address of a public project on GitHub, GitLab, Bitbucket or Codeberg'),
        h('input', { id: 'repo', value: address, inputMode: 'url', autoComplete: 'url', autoCapitalize: 'none', spellCheck: false, placeholder: 'https://github.com/owner/project', onChange: (e) => setAddress(e.target.value) }),
        h('div', { className: 'row' }, h('button', { className: 'main', disabled: busy || !address.trim() }, 'Bring it'))),
      h('p', { className: 'soft' }, 'The studio asks that host for the project, and nothing else is sent anywhere. A folder of a project works too, as in https://github.com/owner/project/tree/main/web.'),
      h('div', { className: 'row' },
        folders && h('label', null, 'Or open a folder', h('input', { type: 'file', webkitdirectory: '', multiple: true, disabled: busy, onChange: fromFolder })),
        h('label', null, 'Or open a .zip', h('input', { type: 'file', accept: '.zip,application/zip', disabled: busy, onChange: fromZip }))),
      h('p', { role: 'status', className: 'soft' }, status), h('p', { role: 'alert', className: 'bad' }, error)),
    h('section', null, h('h2', null, 'What came out'),
      scene && h(OmniLayers, { scene, project: tree, text: tree ? S.treeText(tree) : '' }),
      !r ? h('p', { className: 'soft', 'aria-live': 'polite' }, busy ? 'Bringing it in. Nothing is approved yet.' : 'Nothing is approved yet. You read each document, then approve it, before anything is built from it.')
        : h('div', { 'aria-live': 'polite' },
          h('p', null, h('strong', null, r.title), r.about ? `: ${r.about.length > 300 ? `${r.about.slice(0, 300)}…` : r.about}` : ''),
          h('p', { 'data-project': r.folder }, `${many(r.counts.files, 'file')}. ${r.counts.brought} came over${r.counts.words ? `, ${r.counts.words} ${r.counts.words === 1 ? 'was' : 'were'} read as words` : ''}${r.counts.about ? `, ${r.counts.about} gave the name and description` : ''}${r.counts.left ? `, ${r.counts.left} ${r.counts.left === 1 ? 'was' : 'were'} left out` : ''}${r.counts.failed ? `, ${r.counts.failed} couldn't be read or converted` : ''}. Not converted: ${r.counts.gaps}. Please check: ${r.counts.checks}.`),
          h(Notes, { list: r.notes }),
          r.documents.length ? h('ul', { className: 'formats docs' }, r.documents.slice(0, 40).map((d) => h('li', { key: d.file }, h('code', null, d.file), h('span', { className: 'soft' }, ` ${madeFrom(d)}. Not converted: ${d.gaps}. Please check: ${d.checks}. `), h(Button, { quiet: true, onClick: () => { setDoc(d.doc); go('check'); }, 'aria-label': `Check ${d.file}` }, 'Check it'))))
            : h('p', null, 'Nothing in it is code that Omnifrax reads yet. The report says what it holds.'),
          r.documents.length > 40 && h('p', { className: 'soft' }, `And ${many(r.documents.length - 40, 'more document')}, in the zip.`),
          r.words?.length > 0 && h('details', null, h('summary', null, `Read as words: ${many(r.counts.words, 'file')}`), h('ul', { className: 'notes' }, r.words.map((g) => h('li', { key: g.key }, h('strong', null, `${g.language}, ${g.files.length}${g.defines ? `, defining ${g.defines}` : ''}.`), ` ${g.why}.`)))),
          r.left.length > 0 && h('details', null, h('summary', null, `Left out: ${many(r.counts.left, 'file')}`), h('ul', { className: 'notes' }, r.left.map((g) => h('li', { key: g.key }, h('strong', null, `${g.title}, ${g.files.length || g.folders.length}.`), ` ${g.why}.`)))),
          h('div', { className: 'row' }, h(Button, { onClick: everything }, 'Download everything (.zip)'), h(Button, { quiet: true, onClick: () => save('MIGRATION.md', files['MIGRATION.md'], 'text/markdown') }, 'Download the report'),
            h(Button, { quiet: true, onClick: () => save('project.json', files['project.json'], 'application/json') }, 'Download project.json')),
          h('details', null, h('summary', null, 'Read the report'), h(Code, { text: files['MIGRATION.md'], label: 'The report' })))));
}
function OneFile({ setDoc, go, samples }) {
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

// ---------- test this device ----------
function Test({ samples }) {
  const [rows, setRows] = useState([]), [busy, setBusy] = useState(false), [done, setDone] = useState(null);
  const go = async () => { setBusy(true); setRows([]); setDone(null); let demo; try { demo = await (await fetch('./demo.json')).json(); } catch { /* the checks make their own */ }
    const all = await runChecks(checks({ samples: samples || [], demo }), (i, r) => setRows((x) => [...x, r])); setDone(all); setBusy(false); };
  const passed = done?.filter((r) => r.ok).length, failed = done?.filter((r) => !r.ok && r.required).length, missing = done?.filter((r) => !r.ok && !r.required).length;
  return h('div', null, h('h2', null, 'Test this device'), h('p', null, 'Checks, in this browser, that you and Omnifrax can make apps together here: from words and starters, from old code, into other forms, and drawn on every kind of screen. Then it lists what this device offers. Nothing is sent anywhere.'),
    h('div', { className: 'row' }, h(Button, { onClick: go, disabled: busy }, busy ? 'Testing' : done ? 'Test again' : 'Start the test'), done && h(Button, { quiet: true, onClick: () => save('omnifrax-device-test.json', JSON.stringify({ at: new Date().toISOString(), agent: navigator.userAgent, screen: [innerWidth, innerHeight, devicePixelRatio], results: done }, null, 2), 'application/json') }, 'Download the report')),
    done && h('p', { className: failed ? 'bad' : 'good', role: 'status', 'data-result': failed ? 'failed' : 'passed' }, failed ? `${failed} ${failed === 1 ? 'check' : 'checks'} failed.` : `All ${passed} checks this device can do passed.`, missing ? ` ${missing} ${missing === 1 ? 'feature isn\'t' : 'features aren\'t'} on this device.` : ''),
    rows.length > 0 && h('table', { className: 'tests' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Check'), h('th', { scope: 'col' }, 'Result'), h('th', { scope: 'col' }, 'Time'))),
      h('tbody', null, rows.map((r) => h('tr', { key: r.name, className: r.ok ? 'is-good' : r.required ? 'is-stop' : 'is-info' }, h('td', null, h('span', { className: 'soft' }, `${r.group}: `), r.name), h('td', null, h('strong', null, r.ok ? 'Passed' : r.required ? 'Failed' : 'Not here'), ' ', r.text), h('td', { className: 'num' }, `${r.ms} ms`))))));
}

// ---------- the page ----------
function Studio() {
  const start = location.hash.slice(1), asked = new URLSearchParams(location.search).get('starter'), [tab, setTab] = useState(start === 'project' ? 'old' : TABS.some(([t]) => t === start) ? start : 'say');
  const [doc, setDocState] = useState(() => asked && Object.hasOwn(S.STARTERS, asked) ? S.STARTERS[asked].make() : null), [ok, setOk] = useState(false), [samples, setSamples] = useState(null), body = useRef(null);
  // A brought project stays while its documents are checked one by one in the other tabs.
  const [oldMode, setOldMode] = useState(start === 'project' ? 'project' : 'file'), [project, setProject] = useState(null);
  const go = (t) => { setTab(t); history.replaceState(null, '', `#${t === 'old' && oldMode === 'project' ? 'project' : t}`); requestAnimationFrame(() => { body.current?.focus({ preventScroll: true }); scrollTo(0, 0); }); };
  const setDoc = (d) => { setOk(false); setDocState(d); };
  useEffect(() => { let on = true; if (doc) S.isApproved(doc).then((x) => on && setOk(x)); return () => { on = false; }; }, [doc]);
  useEffect(() => { fetch('./samples.json').then((r) => r.json()).then(setSamples, () => {}); }, []);
  // Opened from a .omnifrax or .of file, where the studio is installed as an app.
  useEffect(() => { globalThis.launchQueue?.setConsumer(async (p) => { const f = await p.files?.[0]?.getFile(); if (!f) return; try { setDoc(S.readDocument(await f.text(), f.name)); go('check'); } catch { /* a file it can't read opens nothing */ } }); }, []);
  const none = h('div', null, h('p', null, 'There is no app yet.'), h(Button, { onClick: () => go('say') }, 'Say what you want'));
  const wait = h('div', null, h('p', null, 'A person has to approve the JSON before it becomes an app or code.'), h(Button, { onClick: () => go('check') }, 'Check it'));
  const view = { say: () => h(Say, { doc, setDoc, go }), check: () => doc ? h(Check, { doc, setDoc, ok, go }) : none, use: () => !doc ? none : ok ? h(Use, { doc }) : wait, take: () => !doc ? none : ok ? h(Take, { doc }) : wait, old: () => h(Old, { setDoc, go, samples, mode: oldMode, setMode: setOldMode, project, setProject }), learn: () => h(Learn), test: () => h(Test, { samples }) }[tab];
  return h(Fragment, null, h('nav', { 'aria-label': 'Studio' }, TABS.map(([t, name, n]) => h('button', { key: t, type: 'button', 'aria-current': tab === t ? 'page' : undefined, onClick: () => go(t) }, n && h('span', { className: 'n', 'aria-hidden': true }, n), name))),
    h('main', { ref: body, tabIndex: -1 }, view()));
}
const root = document.getElementById('studio'); root.textContent = ''; createRoot(root).render(h(Studio));
// Installs as an app, and opens again without a connection. Browsers allow this on https and on localhost.
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
