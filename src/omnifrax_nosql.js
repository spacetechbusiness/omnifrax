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
export function matches(record, filter = {}) {
  return Object.entries(filter).every(([k, want]) => {
    if (k === '$or') return want.some((f) => matches(record, f));
    if (k === '$and') return want.every((f) => matches(record, f));
    if (k[0] === '$') throw new Error(`${k} isn't a way to search`);
    const v = Object.hasOwn(record, k) ? record[k] : undefined;
    if (want === null || typeof want !== 'object') return (v ?? null) === want;
    return Object.entries(want).every(([op, x]) => { if (!Object.hasOwn(TESTS, op)) throw new Error(`${op} isn't a way to search`); return TESTS[op](v, x); });
  });
}

// ---- where the data is kept ----
export const memoryAdapter = (start = null) => { let saved = start && structuredClone(start); return { load: async () => saved, save: async (all) => { saved = structuredClone(all); } }; };
export const browserAdapter = (key = 'omnifrax', storage = globalThis.localStorage) => ({
  load: async () => { const s = storage.getItem(key); return s ? JSON.parse(s) : null; },
  save: async (all) => storage.setItem(key, JSON.stringify(all)),
});
/** For Node: fileAdapter(fs, 'data/app.json') with fs from 'node:fs/promises'. A crash while saving leaves the old file whole. */
export const fileAdapter = (fs, path) => {
  let queue = Promise.resolve();
  return {
    load: async () => { try { return JSON.parse(await fs.readFile(path, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw new Error(`${path} can't be read as saved data, so nothing was changed: ${e.message}`); } },
    save: (all) => {
      const text = JSON.stringify(all);
      const go = async () => {
        const dir = path.replace(/[^/\\]*$/, ''); if (dir) await fs.mkdir(dir, { recursive: true });
        await fs.writeFile(path + '.new', text, { mode: 0o600 }); await fs.rename(path + '.new', path);
      };
      return (queue = queue.then(go, go));
    },
  };
};

export async function createStore({ data = {}, adapter = memoryAdapter(), now = () => new Date(), startWith = true } = {}) {
  const saved = await adapter.load();
  const all = saved?.collections || {}, meta = saved?.meta || {};
  const newId = () => crypto.randomUUID();
  const save = () => adapter.save({ omnifrax: '0.1', collections: all, meta });
  const open = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => k[0] !== '_'));
  const collections = {};

  for (const [name, layout] of Object.entries(data)) {
    const first = !Object.hasOwn(all, name);
    const rows = all[name] ||= [];
    let columns = {};
    const changed = async (undo) => { columns = {}; try { await save(); } catch (e) { undo(); columns = {}; throw e; } };
    const clash = (record, skip) => (layout.one_per || []).filter((keys) => keys.every((k) => record[k] !== undefined && record[k] !== null)
      && rows.some((r) => r.id !== skip && keys.every((k) => r[k] === record[k]))).map((keys) => ({ field: keys[0], text: `${keys.map((k) => labelOf(k, layout.fields[k])).join(' and ')} ${keys.length > 1 ? 'are' : 'is'} already taken`, taken: true }));
    const c = collections[name] = {
      layout,
      async insert(input, hidden = {}) {
        const { record, problems } = checkRecord(layout, input);
        if (!problems.length) problems.push(...clash(record));
        if (problems.length) throw new DataError(problems);
        const row = { id: newId(), created: now().toISOString(), ...record };
        for (const [k, v] of Object.entries(hidden)) row['_' + k] = v;
        rows.push(row);
        await changed(() => { const i = rows.indexOf(row); if (i >= 0) rows.splice(i, 1); });
        return open(row);
      },
      find(filter = {}, { sort, down = false, limit = 1000, skip = 0 } = {}) {
        let out = rows.filter((r) => matches(open(r), filter));
        if (sort) out = out.slice().sort((a, b) => (compare(a[sort], b[sort]) || 0) * (down ? -1 : 1));
        return out.slice(skip, skip + Math.min(limit, 10000)).map((r) => structuredClone(open(r)));
      },
      get: (id) => { const r = rows.find((x) => x.id === id); return r ? structuredClone(open(r)) : null; },
      hidden: (id, key) => rows.find((x) => x.id === id)?.['_' + key],
      count: (filter = {}) => rows.filter((r) => matches(open(r), filter)).length,
      async update(id, changes) {
        const i = rows.findIndex((x) => x.id === id); if (i < 0) return null;
        const { record, problems } = checkRecord(layout, changes, { partial: true });
        const old = rows[i], next = { ...old, ...record };
        for (const k of Object.keys(record)) if (record[k] === null) delete next[k];
        if (!problems.length) problems.push(...clash(next, id));
        if (problems.length) throw new DataError(problems);
        rows[i] = next; await changed(() => { const j = rows.indexOf(next); if (j >= 0) rows[j] = old; });
        return open(next);
      },
      async remove(id) {
        const i = rows.findIndex((x) => x.id === id); if (i < 0) return false;
        const [old] = rows.splice(i, 1); await changed(() => rows.splice(Math.min(i, rows.length), 0, old)); return true;
      },
      /** Removes records older than keep_days. Gives how many went. */
      async tidy() {
        if (!layout.keep_days) return 0;
        const edge = now().getTime() - layout.keep_days * DAY, before = rows.slice();
        const keep = rows.filter((r) => Date.parse(r.created) >= edge), gone = rows.length - keep.length;
        if (gone) { rows.splice(0, rows.length, ...keep); await changed(() => rows.splice(0, rows.length, ...before)); }
        return gone;
      },
      /** One number field as an OmniColumn, in the order the records were added. Money is counted in hundredths. */
      column(field) {
        const f = layout.fields[field]; if (!f || !['number', 'whole', 'money', 'rating'].includes(f.type)) throw new Error(`${field} isn't a number field`);
        return columns[field] ||= new OmniColumn(rows.map((r) => r[field]).filter((v) => typeof v === 'number').map((v) => f.type === 'money' ? Math.round(v * 100) : v));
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
