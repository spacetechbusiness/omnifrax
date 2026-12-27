// omnifrax_frontend.js: draws an Omnifrax app with React, from the same JSON: on the web and phones, on glasses,
// and as floating panels for headsets and holographic displays.
import React, { createElement as h, Fragment, useCallback, useEffect, useMemo, useRef, useState, useId } from 'react';
import { createRoot } from 'react-dom/client';
import css from './omnifrax_style.js';
import { startCamera } from './understand/gesture.js';
/** React itself, so your own pages can use the copy in this file. */
export { React, createRoot };
export { readPose, createGestureReader, startCamera, startVoice, GESTURES } from './understand/gesture.js';

/** Which way of drawing works for each target today. */
export const TARGETS = {
  web: { ready: true, draws: 'web' },
  glasses_meta: { ready: true, draws: 'glasses' },
  glasses_google: { ready: true, draws: 'glasses', note: 'Shown here as a preview. On the glasses themselves it runs as an Android app' },
  holographic: { ready: true, draws: 'holo', note: 'Floating 3D panels in any browser, headset browsers included. Where the browser offers WebXR AR with the page laid over the room, the panels can open in the room' },
};

// ---------- talking to the backend ----------
/** Over the network: the app's own /api. */
export function createClient(base = '') {
  const send = async (method, path, body, receipt) => {
    let r; try { r = await fetch(`${base}/api${path}`, { method, credentials: 'same-origin', headers: { ...(method !== 'GET' && { 'Content-Type': 'application/json' }), ...(receipt && { 'X-Receipt': receipt }) }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) }); } catch { throw new Error('The server can\'t be reached. Check the connection and try again'); }
    const json = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(json.error || 'Something went wrong'), { problems: json.problems, field: json.field, status: r.status }); return json;
  };
  return { send, onChange(f) { if (typeof EventSource === 'undefined') return () => {}; const e = new EventSource(`${base}/api/live`); e.onmessage = (m) => { try { f(JSON.parse(m.data)); } catch { /* a line we can't read changes nothing */ } }; return () => e.close(); } };
}
/** Inside the page: a backend from omnifrax_backend.js running right here. Every client is a different person. */
export function localClient(backend, address = 'page') {
  let token = '';
  return {
    async send(method, path, body, receipt) { const r = await backend.handle({ method, path: `/api${path}`, body: structuredClone(body), token, receipt, address }); if (r.setToken !== undefined) token = r.setToken; if (r.status >= 400) throw Object.assign(new Error(r.json.error), { problems: r.json.problems, field: r.json.field, status: r.status }); return structuredClone(r.json); },
    onChange: (f) => backend.onChange(f),
  };
}

// ---------- shared pieces ----------
const labelOf = (k, f) => f?.label || (k.charAt(0).toUpperCase() + k.slice(1)).replaceAll('_', ' ');
const shown = (v, f) => v === undefined || v === null || v === '' ? '' : f?.type === 'yes_no' ? (v ? 'Yes' : 'No') : f?.type === 'money' ? Number(v).toFixed(2) : f?.type === 'date_time' ? String(v).replace('T', ' ') : String(v);
const roleWord = (r) => r.replaceAll('_', ' ');
const safeUrl = (u) => /^(https?:|mailto:|tel:|#|\.{0,2}\/|[A-Za-z0-9_-][^:]*$)/i.test(u) ? u : '#';
const fromInput = (f, v) => v === '' || v === undefined ? undefined : ['number', 'whole', 'money', 'rating'].includes(f.type) ? (Number.isFinite(Number(v)) ? Number(v) : v) : v;
const tidy = (fields, ask, values) => Object.fromEntries(ask.map((k) => [k, fromInput(fields[k], values[k])]).filter(([, v]) => v !== undefined));
const firstValues = (fields, ask, start = {}) => Object.fromEntries(ask.map((k) => [k, start[k] ?? fields[k].default ?? (fields[k].type === 'yes_no' ? false : '')]));

function useData(client, load, about, deps) {
  const [state, set] = useState({ loading: true });
  const again = useCallback(() => { let on = true; load().then((v) => on && set({ value: v }), (e) => on && set({ error: e.message })); return () => { on = false; }; }, deps);
  useEffect(() => again(), [again]);
  useEffect(() => client.onChange((c) => { if (!about || c.data === about) again(); }), [client, about, again]);
  return [state, again];
}
function consentText(doc) { return `I agree that ${doc.app.title} keeps these details${doc.rules.purpose ? `. Why: ${doc.rules.purpose}` : ''}`; }

// ---------- web ----------
function Field({ id, name, f, value, set, error, taken = [] }) {
  const label = labelOf(name, f), help = [f.only && !f.only.includes('anyone') && `Only ${f.only.map(roleWord).join(' and ')} can see this.`, f.help].filter(Boolean).join(' ');
  const about = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const common = { id, name, required: !!f.required, 'aria-invalid': error ? true : undefined, 'aria-describedby': about };
  const need = f.required ? null : h('span', { className: 'of-optional' }, ' (optional)');
  const more = h(Fragment, null, help && h('p', { id: `${id}-help`, className: 'of-help' }, help), error && h('p', { id: `${id}-error`, className: 'of-error' }, error));
  if (f.type === 'choice' && f.options.length <= 12) return h('fieldset', { className: 'of-field', 'aria-describedby': about }, h('legend', null, label, need),
    h('div', { className: 'of-choices' }, f.options.map((o, i) => h('label', { key: o, className: 'of-choice' }, h('input', { type: 'radio', name: `${id}-${name}`, value: o, checked: value === o, disabled: taken.includes(o), required: !!f.required && i === 0, onChange: () => set(o) }), h('span', null, o, taken.includes(o) && h('span', { className: 'of-taken' }, ' taken'))))), more);
  if (f.type === 'yes_no') return h('div', { className: 'of-field' }, h('label', { className: 'of-check' }, h('input', { ...common, type: 'checkbox', checked: !!value, onChange: (e) => set(e.target.checked) }), h('span', null, label, need)), more);
  const change = (e) => set(e.target.value);
  let control;
  if (f.type === 'choice') control = h('select', { ...common, value: value ?? '', onChange: change }, h('option', { value: '' }, 'Choose one'), f.options.map((o) => h('option', { key: o, value: o, disabled: taken.includes(o) }, o)));
  else if (f.type === 'long_text') control = h('textarea', { ...common, rows: 4, maxLength: f.maxLength ?? 5000, value: value ?? '', onChange: change });
  else control = h('input', { ...common, value: value ?? '', onChange: change, type: { number: 'number', whole: 'number', money: 'number', rating: 'number', date: 'date', time: 'time', date_time: 'datetime-local', email: 'email', phone: 'tel', link: 'url' }[f.type] || 'text',
    step: { number: 'any', whole: 1, money: 0.01, rating: 1 }[f.type], min: f.min ?? (f.type === 'rating' ? 1 : undefined), max: f.max ?? (f.type === 'rating' ? 5 : undefined), maxLength: f.type === 'text' ? f.maxLength ?? 500 : undefined, autoComplete: { email: 'email', phone: 'tel' }[f.type] || (name === 'name' ? 'name' : undefined) });
  return h('div', { className: 'of-field' }, h('label', { htmlFor: id }, label, need), control, more);
}
/** Which choices are gone, for data that allows one record per choice. */
function useTaken(client, data, fields, on = true) {
  const has = on && Object.values(fields).some((f) => f.type === 'choice');
  const [s] = useData(client, () => has ? client.send('GET', `/data/${data}/taken`) : Promise.resolve({ taken: {} }), data, [client, data, has]);
  return s.value?.taken || {};
}
function Form({ doc, client, block, start, onDone, save }) {
  const c = doc.data[block.data], ask = block.ask.filter((k) => c.fields[k]), id = useId();
  const [values, setValues] = useState(() => firstValues(c.fields, ask, start)), [consent, setConsent] = useState(false);
  const [state, setState] = useState({}), taken = useTaken(client, block.data, c.fields, !save), box = useRef(null);
  const needsConsent = !save && doc.rules?.consent && doc.personal?.includes(block.data);
  useEffect(() => { if (state.done || state.error) box.current?.focus(); }, [state]);
  async function send(e) {
    e.preventDefault(); if (state.busy) return; setState({ busy: true });
    try {
      const record = tidy(c.fields, ask, values);
      if (save) { for (const k of ask) if (record[k] === undefined && start[k] !== undefined) record[k] = null; await save(record); setState({}); return onDone?.(); }
      const r = await client.send('POST', `/data/${block.data}`, { record, ...(needsConsent && { consent }) });
      setState({ done: true, code: `${block.data}.${r.record.id}.${r.receipt}` }); setValues(firstValues(c.fields, ask)); setConsent(false);
    } catch (err) { setState({ error: err.message, problems: Object.fromEntries((err.problems || []).map((p) => [p.field, p.text])) }); }
  }
  if (state.done) return h('div', { className: 'of-done', ref: box, tabIndex: -1, role: 'status' }, h('p', { className: 'of-big' }, block.thanks || 'Thank you. It\'s saved.'),
    needsConsent && h(Fragment, null, h('p', null, 'Keep this code. With it you can see or delete your details later.'), h('code', { className: 'of-code' }, state.code)), h('button', { type: 'button', className: 'of-quiet', onClick: () => setState({}) }, 'Add another'));
  return h('form', { className: 'of-form', onSubmit: send, noValidate: false, 'aria-label': block.button || c.title || block.data },
    state.error && h('p', { className: 'of-error of-box', ref: box, tabIndex: -1, role: 'alert' }, state.error),
    ask.map((k) => h(Field, { key: k, id: `${id}${k}`, name: k, f: c.fields[k], value: values[k], error: state.problems?.[k], taken: taken[k], set: (v) => setValues((o) => ({ ...o, [k]: v })) })),
    needsConsent && h('label', { className: 'of-check' }, h('input', { type: 'checkbox', checked: consent, required: true, onChange: (e) => setConsent(e.target.checked) }), h('span', null, consentText(doc))),
    h('div', { className: 'of-actions' }, h('button', { type: 'submit', className: 'of-main', disabled: !!state.busy }, state.busy ? 'Saving' : save ? 'Save changes' : block.button || 'Save'), save && h('button', { type: 'button', className: 'of-quiet', onClick: onDone }, 'Keep it as it was')));
}
function List({ doc, client, block }) {
  const c = doc.data[block.data], [s] = useData(client, () => client.send('GET', `/data/${block.data}`), block.data, [client, block.data]);
  const [edit, setEdit] = useState(null), [ask, setAsk] = useState(null), [error, setError] = useState('');
  const shows = block.shows.filter((k) => c.fields[k]), rows = s.value?.records || [], canChange = c.can.change.length > 0, canRemove = c.can.remove.length > 0;
  const remove = async (id) => { try { await client.send('DELETE', `/data/${block.data}/${id}`); setAsk(null); setError(''); } catch (e) { setError(e.message); } };
  return h('section', { className: 'of-list' }, h('h3', null, block.title || c.title || labelOf(block.data)),
    error && h('p', { className: 'of-error', role: 'alert' }, error),
    s.error ? h('p', { className: 'of-error' }, s.error) : s.loading ? h('p', { className: 'of-help' }, 'Loading') : !rows.length ? h('p', { className: 'of-help' }, 'Nothing here yet.')
      : h('div', { className: 'of-table' }, h('table', null, h('thead', null, h('tr', null, shows.map((k) => h('th', { key: k, scope: 'col' }, labelOf(k, c.fields[k]))), (canChange || canRemove) && h('th', { scope: 'col' }, h('span', { className: 'of-hidden' }, 'Actions')))),
        h('tbody', null, rows.map((r) => edit === r.id ? h('tr', { key: r.id }, h('td', { colSpan: shows.length + 1 }, h(Form, { doc, client, block: { data: block.data, ask: Object.keys(c.fields) }, start: r, onDone: () => setEdit(null), save: (record) => client.send('PATCH', `/data/${block.data}/${r.id}`, { record }) })))
          : h('tr', { key: r.id }, shows.map((k) => h('td', { key: k, 'data-label': labelOf(k, c.fields[k]), className: ['number', 'whole', 'money'].includes(c.fields[k].type) ? 'of-num' : undefined }, c.fields[k].type === 'link' && r[k] ? h('a', { href: safeUrl(r[k]), rel: 'noopener noreferrer' }, r[k]) : shown(r[k], c.fields[k]))),
            (canChange || canRemove) && h('td', { className: 'of-row-actions' }, ask === r.id ? h(Fragment, null, h('span', null, 'Remove this for good?'), h('button', { type: 'button', className: 'of-danger', onClick: () => remove(r.id) }, 'Remove'), h('button', { type: 'button', className: 'of-quiet', onClick: () => setAsk(null) }, 'Keep'))
              : h(Fragment, null, canChange && h('button', { type: 'button', className: 'of-quiet', onClick: () => setEdit(r.id) }, 'Change'), canRemove && h('button', { type: 'button', className: 'of-quiet', onClick: () => setAsk(r.id) }, 'Remove')))))))));
}
function Total({ doc, client, block }) {
  const f = doc.data[block.data].fields[block.field], [s] = useData(client, () => client.send('GET', `/total/${block.data}/${block.field}`), block.data, [client, block.data, block.field]);
  return h('div', { className: 'of-total' }, h('span', null, block.title || `Total ${labelOf(block.field, f).toLowerCase()}`), h('strong', null, s.error || (s.value ? shown(s.value.total, f) : '')));
}
const guess = (v) => { const t = String(v).trim(); return t !== '' && /^-?(\d+\.?\d*|\.\d+)$/.test(t) && Number.isSafeInteger(Math.trunc(Number(t))) ? Number(t) : /^[[{]/.test(t) ? (() => { try { return JSON.parse(t); } catch { return v; } })() : v; };
function Run({ client, block }) {
  const id = useId(), [values, setValues] = useState({}), [state, setState] = useState({});
  const go = async (e) => { e.preventDefault(); setState({ busy: true }); try { setState({ answer: await client.send('POST', `/run/${block.function}`, { with: block.ask.map((k) => guess(values[k] ?? '')) }) }); } catch (err) { setState({ error: err.message }); } };
  return h('section', { className: 'of-run' }, h('h3', null, block.title || labelOf(block.function)), h('form', { className: 'of-form', onSubmit: go },
    block.ask.map((k) => h('div', { className: 'of-field', key: k }, h('label', { htmlFor: id + k }, labelOf(k)), h('input', { id: id + k, value: values[k] ?? '', required: true, onChange: (e) => setValues({ ...values, [k]: e.target.value }) }))),
    h('div', { className: 'of-actions' }, h('button', { className: 'of-main', disabled: !!state.busy }, block.button || 'Work it out'))),
  h('div', { 'aria-live': 'polite' }, state.error && h('p', { className: 'of-error' }, state.error), state.answer && h('pre', { className: 'of-answer' }, (state.answer.output + (state.answer.value === null ? '' : state.answer.text)) || 'Done')));
}
function Ai({ doc, client, block }) {
  const a = doc.ai.find((x) => x.id === block.use), id = useId(), [q, setQ] = useState(''), [state, setState] = useState({}), [checked, setChecked] = useState(false);
  if (!a) return null;
  const go = async (e) => { e.preventDefault(); setState({ busy: true }); setChecked(false); try { setState({ answer: await client.send('POST', `/ai/${a.id}`, { question: q }) }); } catch (err) { setState({ error: err.message }); } };
  return h('section', { className: 'of-ai' }, h('h3', null, a.title || labelOf(a.id)), h('form', { className: 'of-form', onSubmit: go }, a.does !== 'summarise' && h('div', { className: 'of-field' }, h('label', { htmlFor: id }, 'Your question'), h('input', { id, value: q, onChange: (e) => setQ(e.target.value) })), h('div', { className: 'of-actions' }, h('button', { className: 'of-main', disabled: !!state.busy }, state.busy ? 'Working' : labelOf(a.does)))),
    h('div', { 'aria-live': 'polite' }, state.error && h('p', { className: 'of-error' }, state.error), state.answer && h('div', { className: 'of-answer' }, h('p', { className: 'of-tag' }, state.answer.label), h('p', null, state.answer.text), state.answer.hidden > 0 && h('p', { className: 'of-help' }, `${state.answer.hidden} personal or hidden ${state.answer.hidden === 1 ? 'field was' : 'fields were'} left out.`),
      state.answer.person_checks && (checked ? h('p', { className: 'of-help' }, 'You checked this answer.') : h('button', { type: 'button', className: 'of-quiet', onClick: () => setChecked(true) }, 'I checked this answer')))));
}
function Block({ doc, client, block: b, go }) {
  switch (b.kind) {
    case 'heading': return h(`h${Math.max(2, Math.min(6, b.level || 2))}`, null, b.text);
    case 'text': return h('p', null, b.text);
    case 'bullets': return h(b.ordered ? 'ol' : 'ul', null, b.items.map((x, i) => h('li', { key: i }, x)));
    case 'table': return h('div', { className: 'of-table' }, h('table', null, b.columns && h('thead', null, h('tr', null, b.columns.map((x, i) => h('th', { key: i, scope: 'col' }, x)))), h('tbody', null, b.rows.map((r, i) => h('tr', { key: i }, r.map((x, j) => h('td', { key: j, 'data-label': b.columns?.[j] }, x)))))));
    case 'image': return h('img', { src: safeUrl(b.src), alt: b.alt, loading: 'lazy' });
    case 'link': return h('p', null, h('a', { href: safeUrl(b.to), rel: 'noopener noreferrer' }, b.text));
    case 'form': return h(Form, { doc, client, block: b });
    case 'list': return h(List, { doc, client, block: b });
    case 'total': return h(Total, { doc, client, block: b });
    case 'run': return h(Run, { client, block: b });
    case 'go': return h('p', null, h('button', { type: 'button', className: 'of-quiet', onClick: () => go(b.screen) }, b.text));
    case 'ai': return h(Ai, { doc, client, block: b });
    default: return null;
  }
}
function SignIn({ doc, client, role, onRole }) {
  const id = useId(), [open, setOpen] = useState(false), [want, setWant] = useState(doc.roles[0] || ''), [code, setCode] = useState(''), [error, setError] = useState('');
  if (!doc.roles.length) return null;
  if (role !== 'anyone') return h('div', { className: 'of-sign' }, h('span', null, `Signed in as ${roleWord(role)}`), h('button', { type: 'button', className: 'of-quiet', onClick: async () => { await client.send('POST', '/sign-out'); onRole(); } }, 'Sign out'));
  if (!open) return h('div', { className: 'of-sign' }, h('button', { type: 'button', className: 'of-quiet', onClick: () => setOpen(true) }, 'Sign in'));
  return h('form', { className: 'of-sign of-sign-open', onSubmit: async (e) => { e.preventDefault(); try { await client.send('POST', '/sign-in', { role: want, code }); setCode(''); setError(''); setOpen(false); onRole(); } catch (err) { setError(err.message); } } },
    doc.roles.length > 1 && h(Fragment, null, h('label', { htmlFor: `${id}r` }, 'I am'), h('select', { id: `${id}r`, value: want, onChange: (e) => setWant(e.target.value) }, doc.roles.map((r) => h('option', { key: r, value: r }, roleWord(r))))),
    h('label', { htmlFor: `${id}c` }, `Code for ${roleWord(want)}`), h('input', { id: `${id}c`, type: 'password', autoComplete: 'current-password', value: code, required: true, onChange: (e) => setCode(e.target.value) }), h('button', { className: 'of-main' }, 'Sign in'), h('button', { type: 'button', className: 'of-quiet', onClick: () => setOpen(false) }, 'Not now'), error && h('p', { className: 'of-error', role: 'alert' }, error));
}
function MyDetails({ doc, client }) {
  const id = useId(), [code, setCode] = useState(''), [state, setState] = useState({}), parts = code.trim().split('.');
  const send = async (method) => { try { if (parts.length !== 3) throw new Error('That code isn\'t complete'); const r = await client.send(method, `/mine/${parts[0]}/${parts[1]}`, undefined, parts[2]); setState(r.removed ? { gone: true } : { record: r.record }); } catch (e) { setState({ error: e.message }); } };
  const fields = doc.data[parts[0]]?.fields || {};
  return h('details', { className: 'of-mine' }, h('summary', null, 'See or delete my details'), h('form', { className: 'of-form', onSubmit: (e) => { e.preventDefault(); send('GET'); } }, h('div', { className: 'of-field' }, h('label', { htmlFor: id }, 'The code you were given'), h('input', { id, value: code, required: true, onChange: (e) => setCode(e.target.value) })), h('div', { className: 'of-actions' }, h('button', { className: 'of-quiet' }, 'Show my details'))),
    state.error && h('p', { className: 'of-error', role: 'alert' }, state.error), state.gone && h('p', { role: 'status' }, 'Your details are deleted.'),
    state.record && h('div', null, h('dl', null, Object.entries(state.record).filter(([k]) => k !== 'id').map(([k, v]) => h('div', { key: k }, h('dt', null, k === 'created' ? 'Added' : labelOf(k, fields[k])), h('dd', null, k === 'created' ? new Date(v).toLocaleString() : shown(v, fields[k]))))), h('button', { type: 'button', className: 'of-danger', onClick: () => send('DELETE') }, 'Delete my details')),
    doc.rules?.contact && h('p', { className: 'of-help' }, `Questions about your details: ${doc.rules.contact}`));
}
function WebApp({ doc, client, role, view, reload }) {
  const screens = view ? view.screens.map((id) => doc.screens.find((s) => s.id === id)).filter(Boolean) : doc.screens, [at, setAt] = useState(screens[0]?.id), head = useRef(null), moved = useRef(false);
  const screen = screens.find((s) => s.id === at) || screens[0], go = (id) => { moved.current = true; setAt(id); };
  useEffect(() => { if (moved.current) head.current?.focus(); }, [at]);
  return h('div', { className: 'of-app', lang: doc.app.language },
    h('header', { className: 'of-head' }, h('h1', null, doc.app.title), h(SignIn, { doc, client, role, onRole: reload })),
    screens.length > 1 && h('nav', { className: 'of-nav', 'aria-label': 'Screens' }, screens.map((s) => h('button', { key: s.id, type: 'button', 'aria-current': s.id === screen?.id ? 'page' : undefined, onClick: () => go(s.id) }, s.title))),
    h('main', { className: 'of-main-area' }, screen ? h(Fragment, null, screen.title !== doc.app.title && h('h2', { ref: head, tabIndex: -1 }, screen.title), screen.show.map((b, i) => h(Block, { key: `${screen.id}${i}`, doc, client, block: b, go }))) : h('p', null, 'There is nothing here for you to see.'),
      doc.rules?.consent && doc.personal?.length > 0 && h(MyDetails, { doc, client })));
}

// ---------- glasses: one thing at a time, large, on black (black is see-through on these displays) ----------
const PAGE = 4;
function Card({ title, step, children, actions, note }) {
  const box = useRef(null);
  useEffect(() => { const f = box.current?.querySelector('[data-first],button,input,textarea,a[href]'); f?.focus({ preventScroll: true }); }, [title, step]);
  return h('div', { className: 'og-card', ref: box }, step && h('p', { className: 'og-step' }, step), h('h1', null, title), h('div', { className: 'og-body' }, children), note && h('p', { className: 'og-note', role: 'status' }, note), actions && h('div', { className: 'og-actions' }, actions));
}
const Go = ({ children, ...p }) => h('button', { type: 'button', className: 'og-button', ...p }, children);
function Options({ items, render, extra }) {
  const [page, setPage] = useState(0), pages = Math.max(1, Math.ceil(items.length / PAGE)), p = Math.min(page, pages - 1);
  return h('div', { className: 'og-options', key: p }, items.slice(p * PAGE, p * PAGE + PAGE).map(render), pages > 1 && h(Go, { onClick: () => setPage((p + 1) % pages) }, `More (${p + 1} of ${pages})`), extra);
}
function GlassForm({ doc, client, block, done }) {
  const c = doc.data[block.data], ask = block.ask.filter((k) => c.fields[k]), taken = useTaken(client, block.data, c.fields), [i, setI] = useState(0), [values, setValues] = useState(() => firstValues(c.fields, ask)), [state, setState] = useState({});
  const consent = doc.rules?.consent && doc.personal?.includes(block.data), k = ask[i], f = c.fields[k];
  const next = (v) => { const all = v === undefined ? values : { ...values, [k]: v }; setValues(all); if (f.required && (all[k] === '' || all[k] === undefined || f.type === 'yes_no' && !all[k])) return setState({ error: `${labelOf(k, f)} is needed` }); setState({}); setI(i + 1); };
  const save = async () => { setState({ busy: true }); try { await client.send('POST', `/data/${block.data}`, { record: tidy(c.fields, ask, values), ...(consent && { consent: true }) }); setState({ done: true }); } catch (e) { const bad = ask.indexOf(e.problems?.[0]?.field); setState({ error: e.message }); if (bad >= 0) setI(bad); } };
  if (state.done) return h(Card, { title: block.thanks || 'Saved', step: 'Done' }, consent && h('p', { key: 't' }, `To change or delete this later, ask ${doc.rules.contact || 'the people who run this app'}.`), h(Go, { key: 'o', onClick: done }, 'OK'));
  const step = `${Math.min(i + 1, ask.length + 1)} of ${ask.length + 1}`, back = i > 0 && h(Go, { key: 'p', onClick: () => { setState({}); setI(i - 1); } }, 'Previous');
  if (i >= ask.length) return h(Card, { title: consent ? 'Agree and save?' : 'Save this?', step, note: state.error, actions: [h(Go, { key: 's', onClick: save, 'data-first': true, disabled: !!state.busy }, consent ? 'Agree and save' : block.button || 'Save'), back] }, consent ? h('p', null, consentText(doc)) : ask.slice(0, 4).map((x) => h('p', { key: x }, `${labelOf(x, c.fields[x])}: ${shown(fromInput(c.fields[x], values[x]), c.fields[x]) || 'empty'}`)));
  const only = f.only && !f.only.includes('anyone') ? `Only ${f.only.map(roleWord).join(' and ')} can see this.` : f.help;
  if (f.type === 'choice') return h(Card, { title: labelOf(k, f), step, note: state.error }, h(Options, { items: f.options.filter((o) => !(taken[k] || []).includes(o)), render: (o) => h(Go, { key: o, 'aria-pressed': values[k] === o, onClick: () => next(o) }, o), extra: [!f.required && h(Go, { key: 'skip', onClick: () => next('') }, 'Skip'), back] }));
  if (f.type === 'yes_no') return h(Card, { title: labelOf(k, f), step, note: state.error }, h('div', { className: 'og-options' }, h(Go, { onClick: () => next(true) }, 'Yes'), h(Go, { onClick: () => next(false) }, 'No'), back));
  return h(Card, { title: labelOf(k, f), step, note: state.error || only, actions: [h(Go, { key: 'n', onClick: () => next() }, f.required || values[k] !== '' ? 'Next' : 'Skip'), back] },
    h('input', { className: 'og-input', 'aria-label': labelOf(k, f), value: values[k] ?? '', type: { number: 'number', whole: 'number', money: 'number', rating: 'number', date: 'date', time: 'time', date_time: 'datetime-local', email: 'email', phone: 'tel', link: 'url' }[f.type] || 'text', step: 'any', placeholder: 'Pinch to write or speak', onChange: (e) => setValues({ ...values, [k]: e.target.value }), onKeyDown: (e) => { if (e.key === 'Enter' && values[k] !== '') { e.preventDefault(); next(); } } }));
}
function GlassList({ doc, client, block }) {
  const c = doc.data[block.data], [s] = useData(client, () => client.send('GET', `/data/${block.data}`), block.data, [client, block.data]), [i, setI] = useState(0), rows = s.value?.records || [], r = rows[Math.min(i, rows.length - 1)], title = block.title || c.title || labelOf(block.data);
  if (!r) return h(Card, { title }, h('p', { tabIndex: -1, 'data-first': true }, s.error || (s.loading ? 'Loading' : 'Nothing here yet.')));
  const at = Math.min(i, rows.length - 1);
  return h(Card, { title, step: `${at + 1} of ${rows.length}`, actions: rows.length > 1 && [h(Go, { key: 'n', onClick: () => setI((at + 1) % rows.length) }, 'Next'), h(Go, { key: 'p', onClick: () => setI((at + rows.length - 1) % rows.length) }, 'Previous')] }, block.shows.slice(0, 5).map((k) => h('p', { key: k }, h('span', { className: 'og-label' }, `${labelOf(k, c.fields[k])} `), shown(r[k], c.fields[k]) || 'empty')));
}
function GlassAnswer({ title, load }) { const [t, set] = useState('Working'); useEffect(() => { load().then(set, (e) => set(e.message)); }, []); return h(Card, { title }, h('p', { tabIndex: -1, 'data-first': true, className: 'og-text' }, t)); }
function GlassRun({ client, block }) {
  const [i, setI] = useState(0), [values, setValues] = useState([]), k = block.ask[i], title = block.title || labelOf(block.function);
  if (i >= block.ask.length) return h(GlassAnswer, { title, load: async () => { const r = await client.send('POST', `/run/${block.function}`, { with: values.map(guess) }); return (r.output + (r.value === null ? '' : r.text)).slice(0, 300) || 'Done'; } });
  return h(Card, { title: labelOf(k), step: `${title}, ${i + 1} of ${block.ask.length}`, actions: h(Go, { onClick: () => values[i] && setI(i + 1) }, 'Next') }, h('input', { className: 'og-input', key: k, 'aria-label': labelOf(k), value: values[i] ?? '', placeholder: 'Pinch to write or speak', onChange: (e) => setValues(Object.assign([...values], { [i]: e.target.value })) }));
}
/** Up, down, left and right move between the things on the card; Enter chooses. That is how the wristband arrives. */
function moveFocus(box, key) {
  const all = [...box.querySelectorAll('button:not([disabled]),input,textarea,select,a[href]')].filter((el) => !el.closest('[inert]')); if (!all.length) return;
  const at = all.indexOf(document.activeElement), step = key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1;
  all[at < 0 ? 0 : (at + step + all.length) % all.length].focus();
}
function GlassesApp({ doc, client, role, view, reload, useHistory }) {
  const [at, setAt] = useState([]), box = useRef(null), top = at.at(-1);
  const open = (x) => { const next = [...at, x]; setAt(next); if (useHistory) history.pushState({ omnifrax: next }, ''); };
  const back = () => { if (!at.length) return; if (useHistory) history.back(); else setAt(at.slice(0, -1)); };
  useEffect(() => { if (!useHistory) return undefined; const f = (e) => setAt(e.state?.omnifrax || []); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, [useHistory]);
  const keys = (e) => { const typing = e.target.matches?.('input,textarea') && ['ArrowLeft', 'ArrowRight'].includes(e.key); if (e.key.startsWith('Arrow') && !typing) { e.preventDefault(); moveFocus(box.current, e.key); } else if (e.key === 'Escape') { e.preventDefault(); back(); } };
  const screens = view ? view.screens.map((id) => doc.screens.find((s) => s.id === id)).filter(Boolean) : doc.screens;
  const entries = screens.flatMap((s) => s.show.map((b, i) => ({ b, id: { s: s.id, i }, text: { form: b.button || doc.data[b.data]?.title, list: b.title || doc.data[b.data]?.title || labelOf(b.data || ''), run: b.title || labelOf(b.function || ''), ai: doc.ai.find((a) => a.id === b.use)?.title || labelOf(b.use || ''), total: b.title || `Total ${labelOf(b.field || '').toLowerCase()}`, bullets: 'Read the list', text: b.text?.length > 28 ? `${b.text.slice(0, 26).trimEnd()}…` : b.text }[b.kind] })).filter((e) => e.text));
  const find = (id) => screens.find((s) => s.id === id.s)?.show[id.i], b = top && find(top), key = JSON.stringify(top);
  let card;
  if (top?.sign) card = h(GlassSign, { doc, client, done: () => { back(); reload(); } });
  else if (!b) card = h(Card, { title: doc.app.title }, h(Options, { items: entries, render: (e) => h(Go, { key: JSON.stringify(e.id), onClick: () => open(e.id) }, e.text), extra: doc.roles.length > 0 && h(Go, { key: 'sign', onClick: () => role === 'anyone' ? open({ sign: true }) : client.send('POST', '/sign-out').then(reload) }, role === 'anyone' ? 'Sign in' : 'Sign out') }));
  else if (b.kind === 'form') card = h(GlassForm, { key, doc, client, block: b, done: back });
  else if (b.kind === 'list') card = h(GlassList, { key, doc, client, block: b });
  else if (b.kind === 'run') card = h(GlassRun, { key, client, block: b });
  else if (b.kind === 'ai') card = h(GlassAnswer, { key, title: labelOf(b.use), load: async () => { const r = await client.send('POST', `/ai/${b.use}`, {}); return `${r.label}\n${r.text}`.slice(0, 400); } });
  else if (b.kind === 'total') card = h(GlassAnswer, { key, title: b.title || labelOf(b.field), load: async () => shown((await client.send('GET', `/total/${b.data}/${b.field}`)).total, doc.data[b.data].fields[b.field]) });
  else card = h(Card, { key, title: screens.find((s) => s.id === top.s).title }, h('p', { tabIndex: -1, 'data-first': true, className: 'og-text' }, b.kind === 'bullets' ? b.items.slice(0, 6).join('\n') : b.text.slice(0, 400)));
  return h('div', { className: 'og-app', ref: box, onKeyDown: keys, lang: doc.app.language }, card);
}
function GlassSign({ doc, client, done }) {
  const [role, setRole] = useState(doc.roles.length === 1 ? doc.roles[0] : null), [code, setCode] = useState(''), [error, setError] = useState('');
  if (!role) return h(Card, { title: 'I am' }, h(Options, { items: doc.roles, render: (r) => h(Go, { key: r, onClick: () => setRole(r) }, roleWord(r)) }));
  return h(Card, { title: `Code for ${roleWord(role)}`, note: error, actions: h(Go, { onClick: () => client.send('POST', '/sign-in', { role, code }).then(done, (e) => setError(e.message)) }, 'Sign in') }, h('input', { className: 'og-input', type: 'password', 'aria-label': `Code for ${roleWord(role)}`, value: code, onChange: (e) => setCode(e.target.value) }));
}

// ---------- holographic: the screens as panels floating in space, for headsets, 3D displays and any browser ----------
/** WebXR AR with the page laid over the room, where the browser offers it. Gives a function that ends it. */
async function enterRoom(root, onEnd) {
  const session = await navigator.xr.requestSession('immersive-ar', { optionalFeatures: ['dom-overlay', 'local'], domOverlay: { root } });
  if (!session.domOverlayState) { await session.end().catch(() => {}); throw new Error('This device opens AR, but can\'t lay the page over the room. The panels stay here'); }
  const gl = document.createElement('canvas').getContext('webgl', { xrCompatible: true, alpha: true });
  await gl.makeXRCompatible?.();
  session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
  const space = await session.requestReferenceSpace('local').catch(() => session.requestReferenceSpace('viewer'));
  // Nothing is drawn: each frame is cleared to clear glass, so the room shows through and the page floats in it.
  const frame = (t, f) => { f.getViewerPose(space); gl.bindFramebuffer(gl.FRAMEBUFFER, session.renderState.baseLayer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); session.requestAnimationFrame(frame); };
  session.requestAnimationFrame(frame); session.addEventListener('end', onEnd, { once: true });
  return () => session.end().catch(() => {});
}
function Room({ box }) {
  const [can, setCan] = useState(false), [end, setEnd] = useState(null), [note, setNote] = useState('');
  useEffect(() => { let live = true; globalThis.navigator?.xr?.isSessionSupported?.('immersive-ar').then((x) => live && setCan(!!x), () => {}); return () => { live = false; }; }, []);
  useEffect(() => () => end?.(), [end]);
  if (!can) return null;
  const toggle = async () => { if (end) return end(); try { setNote('Opening'); const stop = await enterRoom(box.current, () => { setEnd(null); setNote(''); }); setEnd(() => stop); setNote('The panels are in the room. Press the button again to leave.'); } catch (e) { setNote(e.message); } };
  return h('div', { className: 'oh-room' }, h('button', { type: 'button', className: 'of-quiet', onClick: toggle }, end ? 'Leave the room' : 'Open in the room (AR)'), h('span', { 'aria-live': 'polite' }, note));
}
function HoloApp({ doc, client, role, view, reload }) {
  const screens = view ? view.screens.map((id) => doc.screens.find((s) => s.id === id)).filter(Boolean) : doc.screens;
  const [at, setAt] = useState(0), box = useRef(null), touch = useRef(null), n = screens.length, front = Math.min(at, Math.max(0, n - 1));
  const turn = (step) => setAt((front + step + n) % n), go = (id) => { const i = screens.findIndex((s) => s.id === id); if (i >= 0) setAt(i); };
  const keys = (e) => {
    if (e.target.matches?.('input,textarea,select')) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (step && n > 1) { e.preventDefault(); turn(step); } else if (e.key === 'Home') { e.preventDefault(); setAt(0); }
  };
  const swipe = { onTouchStart: (e) => { touch.current = e.touches[0].clientX; }, onTouchEnd: (e) => { const dx = e.changedTouches[0].clientX - (touch.current ?? e.changedTouches[0].clientX); touch.current = null; if (Math.abs(dx) > 60 && n > 1) turn(dx < 0 ? 1 : -1); } };
  // When nothing has the focus yet, as when the page has just opened, the arrows still turn the panels, as long as
  // these are the only panels on the page.
  useEffect(() => { const on = (e) => { if (!e.defaultPrevented && document.activeElement === document.body && document.querySelectorAll('.oh-app').length === 1) keys(e); }; document.addEventListener('keydown', on); return () => document.removeEventListener('keydown', on); });
  // A side panel is inert, so it can't be reached by mistake, and an inert element gets no clicks: find it by where the click was.
  const pick = (e) => { if (e.target.closest?.('.oh-panel:not([inert])')) return; let best = -1, near = Infinity; box.current.querySelectorAll('.oh-panel').forEach((p, i) => { const r = p.getBoundingClientRect(), d = Math.abs(i - front); if (i !== front && d < near && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { best = i; near = d; } }); if (best >= 0) setAt(best); };
  return h('div', { className: 'oh-app of-app', ref: box, onKeyDown: keys, lang: doc.app.language, ...swipe },
    h('header', { className: 'oh-head' }, h('h1', null, doc.app.title), h(SignIn, { doc, client, role, onRole: reload }), h(Room, { box })),
    !n ? h('p', null, 'There is nothing here for you to see.') : h('div', { className: 'oh-stage', role: 'group', 'aria-roledescription': 'panels', 'aria-label': `${n} ${n === 1 ? 'panel' : 'panels'}. Left and right turn them.`, onClick: pick },
      screens.map((s, i) => { const d = i - front; return h('section', { key: s.id, className: 'oh-panel', style: { '--i': d, '--d': Math.abs(d) }, 'aria-label': s.title, inert: d !== 0, 'aria-hidden': d !== 0 || undefined },
        h('h2', null, s.title), h('div', { className: 'of-main-area' }, s.show.map((b, j) => h(Block, { key: `${s.id}${j}`, doc, client, block: b, go })))); })),
    n > 1 && h('nav', { className: 'oh-dots', 'aria-label': 'Panels' }, h('button', { type: 'button', className: 'oh-dot', 'aria-label': 'The panel to the left', onClick: () => turn(-1) }, '‹'),
      screens.map((s, i) => h('button', { key: s.id, type: 'button', className: 'oh-dot', 'aria-current': i === front ? 'true' : undefined, onClick: () => setAt(i) }, s.title)),
      h('button', { type: 'button', className: 'oh-dot', 'aria-label': 'The panel to the right', onClick: () => turn(1) }, '›')),
    doc.rules?.consent && doc.personal?.length > 0 && h('div', { className: 'oh-mine' }, h(MyDetails, { doc, client })));
}

// ---------- the app ----------
/** ?on=glasses_meta picks a target. Without it, a headset browser gets the panels, and a small square window counts as glasses. */
export function detectTarget(where = globalThis.location, size = globalThis, agent = globalThis.navigator?.userAgent || '') {
  const on = new URLSearchParams(where?.search || '').get('on'); if (on && Object.hasOwn(TARGETS, on)) return on;
  if (/OculusBrowser|Quest|Pico|Wolvic|MagicLeap/i.test(agent)) return 'holographic';
  return size?.innerWidth && size.innerWidth <= 640 && Math.abs(size.innerWidth - size.innerHeight) <= 8 ? 'glasses_meta' : 'web';
}
/** Props: client, target, viewId (which parallel view), useHistory (glasses: the Back gesture steps browser history). */
export function OmnifraxApp({ client, target = 'web', viewId, useHistory = false }) {
  const [state, set] = useState(null);
  const load = useCallback(() => client.send('GET', '/app').then((r) => set(r), (e) => set({ error: e.message })), [client]);
  useEffect(() => { load(); }, [load]);
  const view = useMemo(() => { const v = state?.doc?.views; if (!v) return null; return v.find((x) => x.id === viewId) || v.find((x) => x.on === target) || null; }, [state, viewId, target]);
  if (!state) return h('p', { className: 'of-help' }, 'Loading');
  if (state.error) return h('p', { className: 'of-error', role: 'alert' }, state.error);
  const T = TARGETS[target] || TARGETS.web, props = { doc: state.doc, client, role: state.role, view, reload: load };
  const App = { glasses: GlassesApp, holo: HoloApp }[T.draws] || WebApp;
  return h(Fragment, null, h(App, { key: state.role, ...props, useHistory }), state.doc.input?.gestures && T.draws !== 'glasses' && h(GestureControl, { map: state.doc.input.gestures, panels: T.draws === 'holo' }));
}
/** Lets a hand move through the page: the same moves as the keyboard. The camera is off until someone presses the button. */
function GestureControl({ map, panels = false }) {
  const [on, setOn] = useState(false), [note, setNote] = useState(''), video = useRef(null), cam = useRef(null);
  useEffect(() => () => cam.current?.stop(), []);
  const act = ({ gesture }) => { const m = map[gesture]; setNote(`${gesture.replace('_', ' ')}: ${m || 'nothing'}`); const root = video.current.closest('.of-root') || document.body; const turn = (key) => root.querySelector('.oh-app')?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    if (m === 'next') panels ? turn('ArrowRight') : moveFocus(root, 'ArrowDown'); if (m === 'back') panels ? turn('ArrowLeft') : moveFocus(root, 'ArrowUp'); if (['choose', 'open', 'yes'].includes(m)) document.activeElement?.click?.(); if (['close', 'no'].includes(m)) document.activeElement?.blur?.(); };
  const toggle = async () => { if (on) { cam.current?.stop(); return; } setNote('Starting the camera'); try { cam.current = await startCamera(video.current, act, { onStop: () => { setOn(false); setNote(''); } }); setOn(true); setNote('Show a hand'); } catch (e) { setNote(e.message); } };
  return h('div', { className: 'of-hands' }, h('button', { type: 'button', className: 'of-quiet', onClick: toggle }, on ? 'Turn the camera off' : 'Use hand gestures'), h('span', { 'aria-live': 'polite' }, note), h('video', { ref: video, hidden: !on, 'aria-label': 'Your camera. The picture stays on this device', muted: true, playsInline: true }));
}
let styled = false;
export function addStyle(root = document) {
  if (styled && root === document) return; styled = true;
  try { const s = new CSSStyleSheet(); s.replaceSync(css); root.adoptedStyleSheets = [...root.adoptedStyleSheets, s]; } catch { const s = document.createElement('style'); s.textContent = css; (root.head || root).append(s); }
}
/** Puts an app into an element: mount(document.getElementById('root'), { client: createClient() }). Gives { stop }. */
export function mount(element, { client = createClient(), target = detectTarget(), viewId, useHistory = TARGETS[target]?.draws === 'glasses' } = {}) {
  addStyle(); element.classList.add('of-root', { glasses: 'og-root', holo: 'oh-root' }[TARGETS[target]?.draws] || 'of-web');
  const root = createRoot(element); root.render(h(OmnifraxApp, { client, target, viewId, useHistory })); return { stop: () => root.unmount() };
}
