// Shared by the code converters: building logic JSON, following types, and keeping notes on what didn't fit.
import { WORDS } from '../core/logic.js';

const types = new WeakMap();
export const t = (node, type) => { if (type) types.set(node, type); return node; };
export const ty = (node) => types.get(node) || 'unknown';
export const val = (v) => t({ value: v }, v === null ? 'nothing' : typeof v === 'string' ? 'text' : typeof v === 'boolean' ? 'bool' : Number.isInteger(v) ? 'int' : 'float');
export const whole = (s) => { s = String(s); return Number.isSafeInteger(Number(s)) ? val(Number(s)) : t({ big: s }, 'int'); };
export const nm = (n, type) => t({ name: n }, type);
export const call = (w, args, type) => t({ call: w, with: args }, type);
const numeric = (x) => x === 'int' || x === 'float';
export function op(o, left, right) {
  const a = ty(left), b = ty(right);
  const type = ['is', 'is not', '<', '<=', '>', '>=', 'in'].includes(o) ? 'bool' : o === '+' && (a === 'text' || b === 'text' || a === 'char' || b === 'char') ? 'text' : o === '+' && a === 'list' && b === 'list' ? 'list' : o === '/' ? 'float'
    : a === 'float' || b === 'float' ? 'float' : a === 'int' && b === 'int' ? 'int' : o === 'and' || o === 'or' ? (a === b ? a : undefined) : undefined;
  return t({ do: o, left, right }, type);
}
export const not = (e) => t('not' in e && ty(e.not) === 'bool' ? e.not : { not: e }, 'bool');
export const minus = (e) => 'value' in e && typeof e.value === 'number' && e.value > 0 ? val(-e.value) : t({ minus: e }, ty(e));
export const isNumber = (e) => numeric(ty(e));
/** Cheap and safe to write twice: no calls inside. */
export const simple = (e) => 'value' in e || 'name' in e || 'big' in e || ('item' in e && simple(e.item) && simple(e.at)) || ('field' in e && simple(e.of)) || ('do' in e && simple(e.left) && simple(e.right));
export const mentions = (node, name) => { if (!node || typeof node !== 'object') return false; if (Array.isArray(node)) return node.some((n) => mentions(n, name)); if (node.name === name || node.for === name || node.call === name) return true; return Object.values(node).some((n) => mentions(n, name)); };
/** Swaps names for other values, leaving inner functions that reuse the name alone. */
export function swap(node, map) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map((n) => swap(n, map));
  if ('name' in node && Object.hasOwn(map, node.name)) return map[node.name];
  if ('given' in node) map = Object.fromEntries(Object.entries(map).filter(([k]) => !node.given.includes(k)));
  return t(Object.fromEntries(Object.entries(node).map(([k, v]) => [k, typeof v === 'object' ? swap(v, map) : v])), ty(node));
}
const TAKEN = new Set([...Object.keys(WORDS), 'my', '__proto__', 'constructor', 'prototype']);

export class Halt extends Error {}
export class Converter {
  constructor(source, from) { this.source = source; this.lines = source.split('\n'); this.from = from; this.known = { returns: {}, takes: {}, fields: {} }; }
  /** Converts a few times, so types learned late (what a function gives back) help earlier lines. */
  convert(passes = 3) {
    for (let i = 0; i < passes; i++) {
      this.notes = []; this.seen = new Set(); this.logic = { functions: {}, kinds: {}, start: [] }; this.scopes = [new Map()]; this.fn = null; this.fnTypes = this.known; this.hoist = null; this.temp = 0; this.globals = new Set(); this.bases = {};
      this.go(); this.inherit();
    }
    for (const k of ['functions', 'kinds']) if (!Object.keys(this.logic[k]).length) delete this.logic[k];
    if (!this.logic.start.length) delete this.logic.start;
    return { logic: this.logic, notes: this.notes };
  }
  note(level, text, line, source) { const key = `${level}${text}${line}`; if (this.seen.has(key)) return; this.seen.add(key); this.notes.push({ level, text, ...(line && { line }), ...(source && { source: String(source).slice(0, 1000) }) }); }
  once(level, text) { if (!this.seen.has(text)) { this.seen.add(text); this.notes.push({ level, text }); } }
  gapExpr(why, source, line) { this.note('gap', why, line, source); return { todo: String(source).slice(0, 500), ...(line && { line }) }; }
  gapStep(why, source, line) { this.note('gap', why, line, source); return [{ todo: String(source).slice(0, 1000), ...(line && { line }) }]; }
  id(n) { n = n.replace(/\$/g, '').replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1') || '_'; if (n.length > 90) n = n.slice(0, 90); while (TAKEN.has(n)) n += '_'; return n; }

  // ---- names, with block scopes flattened: an inner variable that hides an outer one gets its own name ----
  push() { this.scopes.push(new Map()); } pop() { this.scopes.pop(); }
  find(n) { for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(n)) return this.scopes[i].get(n); return null; }
  declare(n, type) {
    const top = this.scopes.at(-1), have = top.get(n);
    if (have) { have.type = have.type === type || !type ? have.type : have.type && have.type !== 'unknown' && type && type !== 'unknown' ? mix(have.type, type) : type || have.type; return have; }
    let own = this.id(n); const taken = (x) => this.scopes.some((s, i) => i >= (this.fn?.base ?? 0) && [...s.values()].some((v) => v.id === x)) || (this.fn && Object.hasOwn(this.logic.functions, x) && false);
    if (this.fn?.base !== undefined || this.scopes.length > 1) while (taken(own)) own += '_2';
    const v = { id: own, type: type || 'unknown' }; top.set(n, v); return v;
  }
  /** For languages without declarations: the function's own scope. */
  assign(n, type) {
    const v = this.find(n);
    if (v && !(this.fn && this.scopes[0].get(n) === v && !this.fn.shares.has(n))) { if (type && type !== 'unknown') v.type = v.type === 'unknown' ? type : v.type === type ? type : mix(v.type, type); return v; }
    const scope = this.fn ? this.scopes[this.fn.base] : this.scopes[0]; const have = scope.get(n); if (have) return have;
    const made = { id: this.id(n), type: type || 'unknown' }; scope.set(n, made); return made;
  }
  inFunction(name, params, body, extra = {}) {
    const old = this.fn, scopes = this.scopes; this.scopes = [scopes[0], new Map()]; this.fn = { name, base: 1, shares: new Set(), returns: null, ...extra };
    const takes = params.map((p, i) => this.declare(p.name, p.type || this.known.takes[name]?.[i]).id);
    const steps = body(); const shared = [...this.fn.shares].map((n) => this.scopes[0].get(n)?.id || this.id(n));
    if (shared.length) steps.unshift({ share: shared });
    if (this.fn.returns) this.known.returns[name] = this.fn.returns;
    this.fn = old; this.scopes = scopes; return { takes, do: steps };
  }
  gives(type) { if (!this.fn) return; this.fn.returns = !this.fn.returns || this.fn.returns === type ? type : mix(this.fn.returns, type); }
  called(name, args) { const k = this.known.takes[name] ||= []; args.forEach((a, i) => { const y = ty(a); if (y !== 'unknown') k[i] = !k[i] || k[i] === y ? y : mix(k[i], y); }); }

  /** Remembers what kind of value lives under a name in records, across the whole program. */
  keyType(k, type) { if (typeof k !== 'string' || !type || type === 'unknown') return; const all = this.known.keys ||= Object.create(null); all[k] = !all[k] || all[k] === type ? type : mix(all[k], type); }

  // ---- a++ inside a bigger statement ----
  withHoist(make) {
    const old = this.hoist; this.hoist = { before: [], after: [], names: [] };
    let steps = make(); const h = this.hoist; this.hoist = old;
    for (const n of h.names) if (count(steps, n) > 1) { this.note('check', `${n} changes and is used in the same statement. Check that this line still does the same`); }
    return [...h.before, ...steps, ...h.after];
  }
  /** A test that also changes something, such as while (n--). Gives { first, when, then }: steps before, the test, steps after it. */
  testing(make) {
    const old = this.hoist; this.hoist = { before: [], after: [], names: [] }; const when = make(), h = this.hoist; this.hoist = old;
    if (!h.before.length && !h.after.length) return { first: [], when };
    const ok = this.declare(`test${++this.temp > 1 ? this.temp : ''}`, 'bool').id; return { first: [...h.before, { set: nm(ok), to: when }, ...h.after], when: nm(ok, 'bool') };
  }
  loop(test, body, more = {}) { return test.first.length ? { while: val(true), do: [...test.first, { if: [{ when: not(test.when), do: [{ stop: 'loop' }] }] }, ...body], ...more } : { while: test.when, do: body, ...more }; }
  oneMore(e, step) { return ty(e) === 'char' ? call('letter_of', [op(step > 0 ? '+' : '-', call('code_of', [e], 'int'), val(1))], 'char') : op(step > 0 ? '+' : '-', e, val(1)); }
  bump(target, step, prefix, source, line) {
    const s = { set: target, to: this.oneMore(target, step) };
    if (!this.hoist || !('name' in target)) return this.gapExpr('A value changes inside a bigger calculation', source, line);
    this.hoist[prefix ? 'before' : 'after'].push(s); this.hoist.names.push(target.name); return target;
  }
  line(n) { return (this.lines[n - 1] || '').trim(); }

  // ---- classes that build on other classes: the inherited parts are copied in, and super calls get names of their own ----
  builds(child, base, line, source) { this.bases[child] = { base, line, source }; }
  /** Finds the class that holds a method: the class itself or one it builds on. */
  owner(kind, has) { for (let k = kind, n = 0; k && n < 50; k = this.bases[k]?.base, n++) if (has(k)) return k; return kind; }
  parentCall(m, args) { const b = this.fn && this.bases[this.fn.kind]; if (!b) throw new Halt('super has no meaning here'); return t({ method: this.id(`from_${b.base}_${m}`), on: nm('my', `kind:${this.fn.kind}`), with: args }); }
  inherit() {
    const kinds = this.logic.kinds, done = new Set(), late = ['java', 'javascript'].includes(this.from), upper = (b) => `from_${this.id(b)}_`;
    const fill = (name) => {
      const k = kinds[this.id(name)], b = this.bases[name]; if (!k || done.has(name)) return k; done.add(name); if (!b) return k;
      const p = fill(b.base); if (!p) { this.note('gap', `${name} builds on ${b.base}, which isn't in this code. Its own parts were converted, the inherited ones weren't`, b.line, b.source); return k; }
      const own = k.can, up = upper(b.base), start = `${up}create`, calls = (s) => s.run?.method === start; k.can = { ...p.can };
      for (const [m, f] of Object.entries(p.can)) if (!m.startsWith('from_')) k.can[up + m] = f;
      const bare = p.first || []; // Python and PHP set these before any of the start methods runs, so the copy leaves them out
      k.can[start] = p.create ? { takes: p.create.takes, ...(p.create.defaults && { defaults: p.create.defaults }), do: late ? p.create.do : p.create.do.filter((s) => !bare.includes(s)) } : { takes: [], do: [] };
      Object.assign(k.can, own); const first = k.first || [], from = p.create || { takes: [], do: [] };
      if (!k.create || k.create.bare) { const run = { run: { method: start, on: { name: 'my' }, with: from.takes.map((x) => ({ name: x })) } }; k.create = { takes: from.takes, ...(from.defaults && { defaults: from.defaults }), do: late ? [run, ...first] : [...bare, ...first, run] }; }
      else {
        const list = k.create.do, at = list.findIndex(calls);
        if (late && at > 0 && !mentions(list[at].run.with, 'my')) list.unshift(...list.splice(at, 1));
        if (at < 0) { if (this.from === 'java' && !from.takes.length) list.unshift({ run: { method: start, on: { name: 'my' }, with: [] } }); }
        if (!late) list.unshift(...bare);
      }
      k.first = [...(p.first || []), ...first]; return k;
    };
    Object.keys(this.bases).forEach(fill);
    // Copies nobody asks for are left out again.
    for (const k of Object.values(kinds)) { for (let more = true; more;) { more = false; const text = JSON.stringify([k.create, Object.entries(k.can)]); for (const m of Object.keys(k.can)) if (m.startsWith('from_') && !text.includes(`"method":"${m}"`)) { delete k.can[m]; more = true; } } delete k.first; if (k.create) delete k.create.bare; }
  }
  /** Values a class gives its fields before anything else happens. */
  startWith(k, first) { if (!first.length) return; k.first = first; if (k.create) k.create.do.unshift(...first); else k.create = { takes: [], do: [...first], bare: true }; }
}
export const mix = (a, b) => a === b ? a : [a, b].every((x) => x === 'int' || x === 'float') ? 'float' : 'mixed';
const count = (node, name) => { if (!node || typeof node !== 'object') return 0; if (Array.isArray(node)) return node.reduce((n, x) => n + count(x, name), 0); return (node.name === name ? 1 : 0) + Object.values(node).reduce((n, x) => n + count(x, name), 0); };

/** Turns switch arms [{ tests: [expr], body, falls }] into if steps. Gives null when an arm runs into the next. */
export function arms(subject, list) {
  if (list.length === 1 && list[0].other) return null;
  const out = { if: [] };
  for (const a of list) {
    if (a.falls) return null;
    if (a.other) out.otherwise = a.body; else out.if.push({ when: a.tests.map((x) => subject.value === true && ty(x) === 'bool' ? x : op('is', subject, x)).reduce((x, y) => op('or', x, y)), do: a.body });
  }
  return out.if.length ? out : null;
}
export const PI = Math.PI, E_ = Math.E;
/** Splits "%d items\n" so that a line end at the end becomes show. */
export const showFormat = (pattern, args) => {
  if ('value' in pattern && typeof pattern.value === 'string') {
    const ends = pattern.value.endsWith('\n'), text = ends ? pattern.value.slice(0, -1) : pattern.value;
    const value = args.length ? call('format', [val(text), ...args], 'text') : val(text.replaceAll('%%', '%'));
    return text === '' && ends ? { show: [val('')] } : ends ? { show: [value] } : { write: [value] };
  }
  return { write: [call('format', [pattern, ...args], 'text')] };
};
