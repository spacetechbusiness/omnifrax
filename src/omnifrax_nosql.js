// omnifrax_nosql.js: a small document store whose layout is the "data" part of the Omnifrax JSON.
// Runs in Node and in the browser. Checks every record, keeps "one per" promises, and totals number
// fields with Kumaran Kanniappan's hybrid data structures.
import { OmniColumn } from './core/dsa.js';

export { OmniColumn };
export class DataError extends Error { constructor(problems) { super(problems.map((p) => p.text).join('. ')); this.name = 'DataError'; this.problems = problems; } }

const DAY = 86400000;
const realDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().startsWith(s);
const realTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const TYPES = {
  text: [String, (v, f) => v.length <= (f.maxLength ?? 500) || `can have at most ${f.maxLength ?? 500} letters`],
  long_text: [String, (v, f) => v.length <= (f.maxLength ?? 5000) || `can have at most ${f.maxLength ?? 5000} letters`],
  number: [Number, (v) => Number.isFinite(v) || 'should be a number'],
  whole: [Number, (v) => Number.isSafeInteger(v) || 'should be a whole number'],
  money: [Number, (v) => Number.isFinite(v) && Math.abs(v) < 1e12 && Math.abs(Math.round(v * 100) - v * 100) < 1e-4 || 'should be an amount with at most 2 decimals'],
  yes_no: [Boolean, () => true],
  date: [String, (v) => realDate(v) || 'should be a date like 2026-12-31'],
  time: [String, (v) => realTime(v) || 'should be a time like 14:30'],
  date_time: [String, (v) => { const [d, t] = v.split('T'); return realDate(d) && realTime(t || '') || 'should be a date and time like 2026-12-31T14:30'; }],
  email: [String, (v) => v.length <= 254 && /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\.]{2,}$/.test(v) || 'should be an email address'],
  phone: [String, (v) => /^\+?[0-9 ()./-]{5,24}$/.test(v) && v.replace(/\D/g, '').length >= 5 || 'should be a phone number'],
  link: [String, (v) => v.length <= 2000 && /^https?:\/\/[^\s"<>]+$/i.test(v) || 'should be a web address that starts with https://'],
  choice: [String, (v, f) => f.options.includes(v) || `should be one of: ${f.options.join(', ')}`],
  rating: [Number, (v, f) => Number.isInteger(v) && v >= (f.min ?? 1) && v <= (f.max ?? 5) || `should be from ${f.min ?? 1} to ${f.max ?? 5}`],
};
const labelOf = (k, f) => f.label || (k.charAt(0).toUpperCase() + k.slice(1)).replaceAll('_', ' ');

/** Checks and tidies what someone typed. Gives { record, problems }. Unknown fields are refused, not ignored. */
export function checkRecord(collection, input, { partial = false } = {}) {
  const problems = [], record = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { record, problems: [{ field: null, text: 'A record should be a set of names and values' }] };
  const bad = (k, text) => problems.push({ field: k, text });
  for (const k of Object.keys(input)) if (!Object.hasOwn(collection.fields, k)) bad(String(k).slice(0, 50), `${String(k).slice(0, 50)} isn't a field here`);
  for (const [k, f] of Object.entries(collection.fields)) {
    const label = labelOf(k, f);
    let v = Object.hasOwn(input, k) ? input[k] : partial ? undefined : f.default;
    if (v === undefined && partial) continue;
    if (typeof v === 'string') v = v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
    if (v === undefined || v === null || v === '') { if (f.required) bad(k, `${label} is needed`); else if (partial) record[k] = null; continue; }
    const [Kind, test] = TYPES[f.type];
    if (typeof v !== Kind.name.toLowerCase()) { bad(k, `${label} should be ${{ String: 'text', Number: 'a number', Boolean: 'yes or no' }[Kind.name]}`); continue; }
    if (f.type === 'yes_no' && f.required && v !== true) { bad(k, `${label} has to be ticked`); continue; }
    const ok = test(v, f);
    if (ok !== true) { bad(k, `${label} ${ok}`); continue; }
    if (typeof v === 'number') {
      if (f.min !== undefined && v < f.min) { bad(k, `${label} should be at least ${f.min}`); continue; }
      if (f.max !== undefined && v > f.max) { bad(k, `${label} should be at most ${f.max}`); continue; }
    }
    record[k] = v;
  }
  return { record, problems };
}

// ---- finding ----
const compare = (a, b) => typeof a === typeof b && a !== null && b !== null ? (a < b ? -1 : a > b ? 1 : 0) : NaN;
const TESTS = {
  $is: (v, x) => v === x, $not: (v, x) => v !== x,
  $gt: (v, x) => compare(v, x) > 0, $gte: (v, x) => compare(v, x) >= 0, $lt: (v, x) => compare(v, x) < 0, $lte: (v, x) => compare(v, x) <= 0,
  $in: (v, x) => Array.isArray(x) && x.includes(v), $has: (v, x) => typeof v === 'string' && typeof x === 'string' && v.toLowerCase().includes(x.toLowerCase()),
  $there: (v, x) => (v !== undefined && v !== null) === x,
};
/** Filters look like { status: 'open', price: { $gte: 10 } }, or { $or: [filter, filter] }. */
export function matches(record, filter = {}) { return test(record, filter, false); }
// hide: names that start with _ are kept by the server for itself, so a filter never sees them.
function test(record, filter = {}, hide = false) {
  return Object.entries(filter).every(([k, want]) => {
    if (k === '$or') return want.some((f) => test(record, f, hide));
    if (k === '$and') return want.every((f) => test(record, f, hide));
    if (k[0] === '$') throw new Error(`${k} isn't a way to search`);
    const v = (hide && k[0] === '_') || !Object.hasOwn(record, k) ? undefined : record[k];
    if (want === null || typeof want !== 'object') return (v ?? null) === want;
    return Object.entries(want).every(([op, x]) => { if (!Object.hasOwn(TESTS, op)) throw new Error(`${op} isn't a way to search`); return TESTS[op](v, x); });
  });
}
const noFilter = (f) => f && typeof f === 'object' && Object.keys(f).length === 0;
/** A copy of a record without the parts the server keeps for itself. Values are plain, so this is a full copy. */
const visible = (r) => { const o = {}; for (const k of Object.keys(r)) if (k[0] !== '_') { const v = r[k]; o[k] = v !== null && typeof v === 'object' ? structuredClone(v) : v; } return o; };
/** Sorts by one field as a stable sort does, but a list that is already in order (records by date, say) isn't sorted again. */
function sortBy(list, key, down) {
  let i = 1; while (i < list.length && compare(list[i - 1][key], list[i][key]) <= 0) i++;
  if (i < list.length) return list.sort((a, b) => (compare(a[key], b[key]) || 0) * (down ? -1 : 1));
  if (!down) return list;
  list.reverse(); // newest first, but records with the same value keep the order they had
  for (let s = 0; s < list.length;) {
    let e = s + 1; while (e < list.length && compare(list[s][key], list[e][key]) === 0) e++;
    for (let a = s, b = e - 1; a < b; a++, b--) [list[a], list[b]] = [list[b], list[a]];
    s = e;
  }
  return list;
}

// ---- where the data is kept ----
/** Keeps the data in memory. The copy is made when it is loaded, so saving costs nothing. */
export const memoryAdapter = (start = null) => { let saved = start && structuredClone(start); return { load: async () => saved && structuredClone(saved), save: async (all) => { saved = all; } }; };
export const browserAdapter = (key = 'omnifrax', storage = globalThis.localStorage) => ({
  load: async () => { const s = storage.getItem(key); return s ? JSON.parse(s) : null; },
  save: async (all) => storage.setItem(key, JSON.stringify(all)),
});
/**
 * For Node: fileAdapter(fs, 'data/app.json') with fs from 'node:fs/promises'. A crash while saving leaves the old
 * file whole. Saves that come while one is being written are written together, once, with the newest data.
 */
export const fileAdapter = (fs, path) => {
  let writing = false, waiting = null;
  const dir = path.replace(/[^/\\]*$/, '');
  // Windows can hold a file for a moment (a virus check, a search index), so a rename is tried again.
  const rename = async (from, to) => { for (let k = 0; ; k++) { try { return await fs.rename(from, to); } catch (e) { if (k >= 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await new Promise((r) => setTimeout(r, 15 * 2 ** k)); } } };
  const put = (text) => fs.writeFile(path + '.new', text, { mode: 0o600 });
  const write = async (all) => {
    const text = JSON.stringify(all);
    try { await put(text); } catch (e) { if (e.code !== 'ENOENT' || !dir) throw e; await fs.mkdir(dir, { recursive: true }); await put(text); }
    await rename(path + '.new', path);
  };
  const next = () => { writing = false; if (waiting) { const w = waiting; waiting = null; run(w.all).then(w.done, w.failed); } };
  // After a failed write the next one waits a moment, so the change that failed is taken back before it is written.
  const run = (all) => { writing = true; const p = write(all); p.then(next, () => setTimeout(next, 0)); return p; };
  return {
    load: async () => { try { return JSON.parse(await fs.readFile(path, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw new Error(`${path} can't be read as saved data, so nothing was changed: ${e.message}`); } },
    save(all) {
      if (!writing) return run(all);
      if (!waiting) { let done, failed; const promise = new Promise((a, b) => { done = a; failed = b; }); waiting = { all, promise, done, failed }; } else waiting.all = all;
      return waiting.promise;
    },
  };
};

const NUMBER_TYPES = ['number', 'whole', 'money', 'rating'];
// crypto.randomUUID needs a secure page (https or localhost). Elsewhere, such as a phone that opens
// http://192.168.1.5:4000, a version 4 UUID is made from getRandomValues, which every browser has.
const uuid = () => { const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80; const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
const newId = () => typeof globalThis.crypto?.randomUUID === 'function' ? crypto.randomUUID() : uuid();

export async function createStore({ data = {}, adapter = memoryAdapter(), now = () => new Date(), startWith = true } = {}) {
  const saved = await adapter.load();
  const all = saved?.collections || {}, meta = saved?.meta || {};
  const save = () => adapter.save({ omnifrax: '0.1', collections: all, meta });
  const collections = {};

  for (const [name, layout] of Object.entries(data)) {
    const first = !Object.hasOwn(all, name);
    const rows = all[name] ||= [];
    // Kept up to date as records change, instead of being worked out again for every question:
    const byId = new Map();                       // id -> record
    const columns = new Map();                    // number field -> OmniColumn, made when first asked for
    const unique = (layout.one_per || []).map((keys) => ({ keys, counts: null })); // "one per" values -> how many records have them
    const remember = () => { byId.clear(); for (const r of rows) if (!byId.has(r.id)) byId.set(r.id, r); for (const u of unique) u.counts = null; columns.clear(); };
    remember();
    const keyOf = (keys, r) => { const v = []; for (const k of keys) { if (r[k] === undefined || r[k] === null) return null; v.push(r[k]); } return JSON.stringify(v); };
    const counts = (u) => { if (!u.counts) { u.counts = new Map(); for (const r of rows) { const k = keyOf(u.keys, r); if (k !== null) u.counts.set(k, (u.counts.get(k) || 0) + 1); } } return u.counts; };
    const reindex = (gone, come) => { for (const u of unique) if (u.counts) {
      const a = gone && keyOf(u.keys, gone), b = come && keyOf(u.keys, come);
      if (a) { const n = u.counts.get(a) - 1; if (n > 0) u.counts.set(a, n); else u.counts.delete(a); }
      if (b) u.counts.set(b, (u.counts.get(b) || 0) + 1);
    } };
    const clash = (record, self) => unique.filter((u) => { const k = keyOf(u.keys, record); if (k === null) return false; let n = counts(u).get(k) || 0; if (self && keyOf(u.keys, self) === k) n--; return n > 0; })
      .map(({ keys }) => ({ field: keys[0], text: `${keys.map((k) => labelOf(k, layout.fields[k])).join(' and ')} ${keys.length > 1 ? 'are' : 'is'} already taken`, taken: true }));
    const numberOf = (f, v) => f.type === 'money' ? Math.round(v * 100) : v;
    const forget = (fields) => { for (const k of fields) columns.delete(k); };
    // also(record) runs after a change is made and before it is saved, so a note about it goes in the same save.
    // It can give back a function, which is called if the save fails.
    const c = collections[name] = {
      layout,
      async insert(input, hidden = {}, also) {
        const { record, problems } = checkRecord(layout, input);
        if (!problems.length) problems.push(...clash(record, null));
        if (problems.length) throw new DataError(problems);
        const row = { id: newId(), created: now().toISOString(), ...record };
        for (const [k, v] of Object.entries(hidden)) row['_' + k] = v;
        rows.push(row); if (!byId.has(row.id)) byId.set(row.id, row); reindex(null, row);
        for (const [k, col] of columns) if (typeof row[k] === 'number') col.append(numberOf(layout.fields[k], row[k]));
        const shown = visible(row); let undo;
        try { undo = also?.(shown); await save(); } catch (e) { const i = rows.indexOf(row); if (i >= 0) rows.splice(i, 1); remember(); undo?.(); throw e; }
        return shown;
      },
      find(filter = {}, { sort, down = false, limit = 1000, skip = 0 } = {}) {
        let out = noFilter(filter) ? rows.slice() : rows.filter((r) => test(r, filter, true));
        if (sort) out = sortBy(out, sort, down);
        return out.slice(skip, skip + Math.min(limit, 10000)).map(visible);
      },
      get: (id) => { const r = byId.get(id); return r ? visible(r) : null; },
      hidden: (id, key) => byId.get(id)?.['_' + key],
      count: (filter = {}) => { if (noFilter(filter)) return rows.length; let n = 0; for (const r of rows) if (test(r, filter, true)) n++; return n; },
      async update(id, changes, also) {
        const old = byId.get(id); if (!old) return null;
        const { record, problems } = checkRecord(layout, changes, { partial: true });
        const next = { ...old, ...record };
        for (const k of Object.keys(record)) if (record[k] === null) delete next[k];
        if (!problems.length) problems.push(...clash(next, old));
        if (problems.length) throw new DataError(problems);
        const i = rows.indexOf(old); rows[i] = next; byId.set(id, next); reindex(old, next); forget(Object.keys(record));
        const shown = visible(next); let undo;
        try { undo = also?.(shown); await save(); } catch (e) { const j = rows.indexOf(next); if (j >= 0) rows[j] = old; remember(); undo?.(); throw e; }
        return shown;
      },
      async remove(id, also) {
        const old = byId.get(id); if (!old) return false;
        const i = rows.indexOf(old); rows.splice(i, 1); byId.delete(id);
        const twin = rows.find((r) => r.id === id); if (twin) byId.set(id, twin);
        reindex(old, null); forget(Object.keys(old)); let undo;
        try { undo = also?.(); await save(); } catch (e) { rows.splice(Math.min(i, rows.length), 0, old); remember(); undo?.(); throw e; }
        return true;
      },
      /** Every value one field has, in the order the records were added, without copying the records. */
      values(field) { const out = []; if (typeof field !== 'string' || field[0] === '_') return out; for (const r of rows) if (r[field] !== undefined) out.push(r[field]); return out; },
      /** Removes records older than keep_days. Gives how many went. */
      async tidy() {
        if (!layout.keep_days) return 0;
        const edge = now().getTime() - layout.keep_days * DAY, before = rows.slice();
        const keep = rows.filter((r) => Date.parse(r.created) >= edge), gone = rows.length - keep.length;
        const put = (list) => { rows.length = 0; for (const r of list) rows.push(r); remember(); }; // no spread: it fails on very long lists
        if (gone) { put(keep); try { await save(); } catch (e) { put(before); throw e; } }
        return gone;
      },
      /** One number field as an OmniColumn, in the order the records were added. Money is counted in hundredths. */
      column(field) {
        const f = layout.fields[field]; if (!f || !NUMBER_TYPES.includes(f.type)) throw new Error(`${field} isn't a number field`);
        let col = columns.get(field);
        if (!col) { const values = []; for (const r of rows) if (typeof r[field] === 'number') values.push(numberOf(f, r[field])); columns.set(field, col = new OmniColumn(values)); }
        return col;
      },
      total(field) { const t = c.column(field).total(); return layout.fields[field].type === 'money' ? Number(t) / 100 : Number(t); },
    };
    if (first && startWith) for (const r of layout.start_with || []) await c.insert(r);
  }
  return {
    collection(name) { if (!Object.hasOwn(collections, name)) throw new Error(`There is no data called ${name}`); return collections[name]; },
    names: Object.keys(collections),
    meta, saveMeta: save,
    tidy: async () => { let n = 0; for (const c of Object.values(collections)) n += await c.tidy(); return n; },
  };
}

// ---- the same layout for other databases ----
/** One collection as a plain JSON Schema (draft 2020-12). */
export function toJSONSchema(collection, title) {
  const one = (f) => {
    const s = { type: { String: 'string', Number: 'number', Boolean: 'boolean' }[TYPES[f.type][0].name] };
    if (f.label) s.title = f.label;
    if (['whole', 'rating'].includes(f.type)) s.type = 'integer';
    if (f.type === 'rating') { s.minimum = f.min ?? 1; s.maximum = f.max ?? 5; }
    if (f.min !== undefined) s.minimum = f.min; if (f.max !== undefined) s.maximum = f.max;
    if (f.type === 'choice') s.enum = f.options;
    if (f.type === 'text' || f.type === 'long_text') s.maxLength = f.maxLength ?? (f.type === 'text' ? 500 : 5000);
    const format = { email: 'email', link: 'uri', date: 'date' }[f.type]; if (format) s.format = format;
    if (f.type === 'time') s.pattern = '^([01][0-9]|2[0-3]):[0-5][0-9]$';
    return s;
  };
  return { $schema: 'https://json-schema.org/draft/2020-12/schema', title: title || collection.title, type: 'object',
    properties: { id: { type: 'string' }, created: { type: 'string', format: 'date-time' }, ...Object.fromEntries(Object.entries(collection.fields).map(([k, f]) => [k, one(f)])) },
    required: ['id', 'created', ...Object.entries(collection.fields).filter(([, f]) => f.required).map(([k]) => k)], additionalProperties: false };
}
/** The rule set MongoDB takes in db.createCollection(name, options). */
export function toMongoOptions(collection) {
  const { $schema, ...s } = toJSONSchema(collection);
  const mongo = (n) => { const { type, format, ...rest } = n; return { ...rest, bsonType: { string: 'string', number: ['int', 'long', 'double', 'decimal'], integer: ['int', 'long'], boolean: 'bool' }[type] }; };
  const properties = Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, mongo(v)]));
  return { validator: { $jsonSchema: { bsonType: 'object', ...(s.title && { title: s.title }), required: s.required, properties: { _id: {}, ...properties }, additionalProperties: false } } };
}
