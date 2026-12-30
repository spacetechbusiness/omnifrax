// Python 3 to Omnifrax logic. Has its own reader for the parts of the language listed in guides/moving-old-code.md.
import { Converter, Halt, t, ty, val, whole, nm, call, op, not, minus, simple, mix, isNumber } from './common.js';

const KEY = new Set('and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None'.split(' '));
const TOK = /[ \t\f]+|\\\r?\n|(#[^\n]*)|([rRbBuUfF]{0,2})("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*')|(0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?j?)|([A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*)|(\*\*=|\/\/=|>>=|<<=|->|:=|\*\*|\/\/|<<|>>|<=|>=|==|!=|[-+*/%@&|^]=|[-+*/%@&|^~<>()[\]{},:.;=])/y;
const unescape = (s) => s.replace(/\\(\r?\n|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|[\s\S])/g, (a, c, u, x) => u || x ? String.fromCharCode(parseInt(u || x, 16)) : /^\r?\n$/.test(c) ? '' : { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', 0: '\0', a: '\x07', b: '\b' }[c] ?? a);

function read(src) {
  const out = [], stack = [0]; let at = 0, line = 1, deep = 0, fresh = true;
  const add = (k, v, more) => out.push({ k, v, line, ...more });
  while (at < src.length) {
    if (fresh && !deep) {
      const m = /[ \t]*/y; m.lastIndex = at; const w = m.exec(src)[0], next = src[at + w.length];
      if (next === '\n' || next === '\r' || next === '#' || next === undefined) { const e = src.indexOf('\n', at); at = e < 0 ? src.length : e + 1; line++; continue; }
      const n = w.replace(/\t/g, '        ').length; at += w.length;
      if (n > stack.at(-1)) { stack.push(n); add('in'); } while (n < stack.at(-1)) { stack.pop(); add('out'); }
      fresh = false;
    }
    if (src[at] === '\n' || src[at] === '\r') { if (src[at] === '\n') { if (!deep && !fresh) { add('end'); fresh = true; } line++; } at++; continue; }
    TOK.lastIndex = at; const m = TOK.exec(src); if (!m) { add('odd', src[at]); at++; continue; }
    if (m[3] !== undefined) add('str', m[3], { pre: m[2].toLowerCase(), start: at });
    else if (m[4] !== undefined) add('num', m[4]); else if (m[5] !== undefined) add(KEY.has(m[5]) ? 'key' : 'name', m[5]);
    else if (m[6] !== undefined) { if ('([{'.includes(m[6])) deep++; if (')]}'.includes(m[6])) deep--; add('op', m[6]); }
    out.length && (out.at(-1).from ??= at, out.at(-1).to ??= TOK.lastIndex); line += (m[0].match(/\n/g) || []).length; at = TOK.lastIndex;
  }
  if (!fresh) add('end'); while (stack.length > 1) { stack.pop(); add('out'); } add('eof'); return out;
}

export class Python extends Converter {
  constructor(source) { super(source.replace(/\r\n/g, '\n').replace(/^\uFEFF/, ''), 'python'); }
  go() {
    this.t = read(this.source); this.i = 0; this.kindNames = {}; this.mods = {};
    for (let i = 0; i < this.t.length; i++) if (this.t[i].v === 'class' && this.t[i + 1]?.k === 'name') this.kindNames[this.t[i + 1].v] = new Set();
    this.names = new Set(this.t.flatMap((x, i) => x.v === 'def' && x.k === 'key' ? [this.t[i + 1].v] : []));
    while (this.now.k !== 'eof') this.logic.start.push(...this.stmt());
    for (const [k, v] of this.scopes[0]) this.known.fields[k] = v.type;
  }
  get now() { return this.t[this.i]; } get next() { return this.t[this.i + 1] || this.now; }
  is(v) { const n = this.now; return (n.k === 'op' || n.k === 'key') && n.v === v; }
  take(v) { if (this.is(v)) { this.i++; return true; } return false; }
  need(v) { if (!this.take(v)) this.bad(`expected ${v}`); }
  name() { if (this.now.k !== 'name') this.bad('expected a name'); return this.t[this.i++].v; }
  bad(why) { throw Object.assign(new Halt(why), { line: this.now.line }); }
  textFrom(i) { const a = this.t[i], b = this.t[Math.max(i, this.i - 1)]; return this.source.slice(a.from ?? 0, b.to ?? a.to); }

  /** Skips a statement that couldn't be read, with the block under it. */
  skip(from) {
    this.i = from; while (!['end', 'eof'].includes(this.now.k)) this.i++; if (this.now.k === 'end') this.i++;
    if (this.now.k === 'in') { let d = 0; do { if (this.now.k === 'in') d++; if (this.now.k === 'out') d--; this.i++; } while (d && this.now.k !== 'eof'); }
    let z = Math.max(from, this.i - 1); while (z > from && ['in', 'out', 'end', 'eof'].includes(this.t[z].k)) z--; const a = this.t[from].line, b = this.t[z].line; return this.lines.slice(a - 1, Math.max(a, b)).join('\n').trim();
  }
  block() {
    this.need(':'); if (this.now.k !== 'end') return this.simpleLine();
    this.i++; if (this.now.k !== 'in') this.bad('expected an indented block'); this.i++; const out = []; while (this.now.k !== 'out' && this.now.k !== 'eof') out.push(...this.stmt()); if (this.now.k === 'out') this.i++; return out;
  }
  stmt() {
    const from = this.i, line = this.now.line, state = [this.scopes.slice(), this.fn, this.hoist];
    try {
      if (this.now.k === 'in') this.bad('unexpected indent'); if (this.now.k === 'end') { this.i++; return []; }
      const v = this.now.k === 'key' ? this.now.v : '';
      if (v === 'def') return this.def(); if (v === 'class') return this.kind(); if (v === 'if') return this.if_();
      if (v === 'while') { this.i++; const w = this.expr(), d = this.block(); if (this.is('else')) this.bad('else after a loop isn\'t supported'); return [{ while: w, do: d }]; }
      if (v === 'for') return this.for_(); if (v === 'try') return this.try_();
      if (['with', 'async'].includes(v) || this.is('@')) this.bad(`${v === '' ? 'Decorators aren\'t' : `${v} isn't`} supported`);
      return this.simpleLine();
    } catch (e) { if (!(e instanceof Halt)) throw e; [this.scopes, this.fn, this.hoist] = state; const text = this.skip(from); return this.gapStep(/supported|match|can't/.test(e.message) ? cap(e.message) : `This couldn't be read (${e.message})`, text, line); }
  }
  simpleLine() { const out = []; do { if (this.now.k === 'end') break; out.push(...this.small()); } while (this.take(';')); if (this.now.k !== 'end' && this.now.k !== 'eof') this.bad(`didn't expect ${this.now.v}`); if (this.now.k === 'end') this.i++; return out; }
  small() {
    const line = this.now.line, from = this.i;
    if (this.take('pass')) return []; if (this.take('break')) return [{ stop: 'loop' }]; if (this.take('continue')) return [{ stop: 'turn' }];
    if (this.take('return')) { if (['end', 'eof'].includes(this.now.k) || this.is(';')) { this.gives('nothing'); return [{ stop: 'function' }]; } const e = this.many(); this.gives(ty(e)); return [{ give: e }]; }
    if (this.take('global')) { do { const n = this.name(); this.fn?.shares.add(n); if (!this.scopes[0].has(n)) this.scopes[0].set(n, { id: this.id(n), type: 'unknown' }); } while (this.take(',')); return []; }
    if (this.take('nonlocal')) this.bad('nonlocal isn\'t supported');
    if (this.take('raise')) { if (this.now.k === 'end') this.bad('Raising the same error again isn\'t supported'); if (this.now.k === 'name' && !this.find(this.now.v)) { const n = this.name(); if (this.take('(')) { const a = this.args(); return [{ fail: a.list[0] || val(n) }]; } return [{ fail: val(n) }]; } return [{ fail: this.expr() }]; }
    if (this.take('del')) { const e = this.expr(); if (!('item' in e)) this.bad('del isn\'t supported here'); return [{ run: call(ty(e.item) === 'list' ? 'remove_at' : 'remove_key', [e.item, e.at]) }]; }
    if (this.take('assert')) { const w = this.expr(), m = this.take(',') ? this.expr() : val('A check failed'); return [{ if: [{ when: not(w), do: [{ fail: m }] }] }]; }
    if (this.is('import') || this.is('from')) return this.import_(line);
    if (this.is('yield') || this.is('await')) this.bad(`${this.now.v} isn't supported`);
    // An expression, or one or more targets followed by =
    const e = this.many(), o = this.now;
    if (o.k === 'op' && o.v === ':') { this.i++; this.expr(); if (!this.take('=')) return []; return this.set(e, this.many(), from); }
    if (o.k === 'op' && o.v === '=') { const targets = [e]; let v; while (this.take('=')) { v = this.many(); if (this.is('=')) targets.push(v); } const out = this.set(targets.at(-1), v, from); for (const x of targets.slice(0, -1).reverse()) out.push(...this.set(x, targets.at(-1), from)); return out; }
    if (o.k === 'op' && /^(\*\*|\/\/|>>|<<|[-+*/%&|^])=$/.test(o.v)) { this.i++; const r = this.many(), s = o.v.slice(0, -1); if (s === '+' && ty(e) === 'list') return [{ run: call('add_all', [e, r]) }]; return this.set(e, this.math(s, e, r), from, true); }
    if (e.printed) return [e.printed]; if (e.step) return Array.isArray(e.step) ? e.step : [e.step]; if ('value' in e) return [];
    return [{ run: e }];
  }
  set(target, value, from, again) {
    if (value.step || value.printed) this.bad('That gives nothing back in Python');
    if ('list' in target) return [{ set: { list: target.list.map((x, i) => this.place(x, value.list ? ty(value.list[i]) : 'unknown')) }, to: value }];
    if (!again && 'name' in target && 'name' in value && ['list', 'record', 'set'].includes(ty(value))) this.once('info', 'Two names can point at the same list, in Python and in Omnifrax');
    return [{ set: this.place(target, ty(value)), to: value }];
  }
  place(e, type) {
    if ('name' in e && e.raw) { const v = this.assign(e.raw, type); return nm(v.id, v.type); }
    if ('item' in e) this.keyType(e.at.value, type); if ('field' in e) this.keyType(e.field, type); if ('item' in e || 'field' in e) return e; if (e.call === 'part') this.bad('Changing a slice of a list isn\'t supported'); return this.bad('That can\'t be given a value');
  }
  if_() {
    const s = { if: [] }; this.i++; let main = this.now.v === '__name__';
    if (main) { while (!this.is(':')) this.i++; const b = this.block(); if (this.is('else')) this.bad('else isn\'t supported here'); return b; }
    s.if.push({ when: this.expr(), do: this.block() }); while (this.take('elif')) s.if.push({ when: this.expr(), do: this.block() }); if (this.take('else')) s.otherwise = this.block(); return [s];
  }
  for_() {
    this.i++; const targets = this.targets(); this.need('in'); const list = this.many(); let step;
    const items = ty(list) === 'record' ? call('keys', [list], 'list') : list, inner = innerType(list);
    if (targets.length === 1 && typeof targets[0] === 'string') { const v = this.assign(targets[0], inner); step = { for: v.id, in: items, do: this.block() }; }
    else { const pair = `pair${++this.temp > 1 ? this.temp : ''}`; const put = (l) => t({ list: l.map((n, i) => Array.isArray(n) ? put(n) : nm(this.assign(n, inner === 'numbered' && i === 0 ? 'int' : 'unknown').id)) }); const first = { set: put(targets), to: nm(pair) }; step = { for: pair, in: items, do: [first, ...this.block()] }; }
    if (this.is('else')) this.bad('else after a loop isn\'t supported'); return [step];
  }
  targets() { const l = []; do { if (this.is('in')) break; if (this.take('(')) { l.push(this.targets()); this.need(')'); } else l.push(this.name()); } while (this.take(',')); return l; }
  try_() {
    this.i++; const s = { try: this.block(), failed: [] }, kinds = []; let after = null, last = null;
    while (this.is('except')) {
      const line = this.now.line; this.i++; let as = null; if (!this.is(':')) { const f = this.i; this.expr(); kinds.push(this.textFrom(f)); if (this.take('as')) as = this.name(); }
      if (last) { this.note('gap', 'Only the first except part was converted. It catches every error', line, this.line(line)); this.push(); if (as) this.assign(as); this.block(); this.pop(); continue; }
      if (as) { const v = this.assign(as, 'error'); s.as = v.id; } s.failed = this.block(); last = s;
    }
    if (kinds.length && !kinds.every((k) => k === 'Exception')) this.once('check', `Omnifrax catches every error, not only ${kinds.join(', ')}`);
    if (this.take('else')) this.bad('else after try isn\'t supported');
    if (this.is('finally')) { this.note('gap', 'The finally part was moved after the try. It won\'t run if the try gives back a value', this.now.line, 'finally:'); this.i++; after = this.block(); }
    return [s, ...(after || [])];
  }
  import_(line) {
    const src = this.line(line), from = this.take('from'); let m = [];
    if (from) { const mod = this.name(); while (this.take('.')) this.name(); this.need('import'); const p = this.take('('); if (this.take('*')) this.bad('import * isn\'t supported'); do { if (this.is(')')) break; const n = this.name(), as = this.take('as') ? this.name() : n; this.mods[as] = `${mod}.${n}`; } while (this.take(',')); if (p) this.need(')'); m = [mod]; }
    else { this.need('import'); do { let n = this.name(); while (this.take('.')) n += '.' + this.name(); this.mods[this.take('as') ? this.name() : n] = n; m.push(n); } while (this.take(',')); }
    const odd = m.filter((x) => !['math', 'random', 'typing', '__future__', 'collections', 'dataclasses'].includes(x)); if (odd.length) this.note('gap', `This file uses ${odd.join(', ')}, which wasn't converted`, line, src); return [];
  }
  params() {
    const out = [], defaults = {}; while (!this.is(')')) { if (this.is('*') || this.is('**') || this.is('/')) this.bad('* in the values a function takes isn\'t supported'); const n = this.name(); let type; if (this.take(':')) type = hint(this.typeText()); if (this.take('=')) { const e = this.expr(); defaults[this.id(n)] = e; if ('list' in e || 'record' in e) this.once('check', 'Python keeps one list for all calls when it is a default value. Omnifrax makes a new one each time'); type ||= ty(e) === 'unknown' ? undefined : ty(e); } out.push({ name: n, type }); if (!this.take(',')) break; }
    this.need(')'); if (this.take('->')) this.typeText(); return [out, defaults];
  }
  typeText() { let s = '', d = 0; while (d || !(this.is(',') || this.is('=') || this.is(')') || this.is(':'))) { if (this.now.k === 'end') break; if (this.is('[') || this.is('(')) d++; if (this.is(']') || this.is(')')) d--; s += this.now.v; this.i++; } return s; }
  def(kind) {
    const line = this.now.line; this.i++; const n = this.name(); if (this.fn && !kind) this.bad('A function inside a function isn\'t supported'); this.need('('); const [params, defaults] = this.params(), key = kind ? `${kind}.${n}` : n; let me; if (kind) { me = params.shift(); if (!me) this.bad('Methods without self aren\'t supported'); }
    const f = this.inFunction(key, params, () => { if (me) this.fn.me = me.name; const b = this.block(); return b; }, { kind }); if (Object.keys(defaults).length) f.defaults = defaults;
    if (kind) return [n, f]; if (Object.hasOwn(this.logic.functions, this.id(n))) this.note('check', `${n} is written twice. The last one counts`, line); this.logic.functions[this.id(n)] = f; return [];
  }
  kind() {
    const line = this.now.line; this.i++; const n = this.name(), k = { can: {} }, first = []; if (this.fn) this.bad('A class inside a function isn\'t supported');
    if (this.take('(')) { const f = this.i; while (!this.is(')')) this.i++; const base = this.textFrom(f); this.i++; if (base && base !== 'object') this.builds(n, base, line, this.line(line)); }
    this.need(':'); if (this.now.k === 'end') this.i++; if (this.now.k !== 'in') this.bad('expected an indented block'); this.i++;
    while (this.now.k !== 'out' && this.now.k !== 'eof') {
      const at = this.i, l = this.now.line;
      try {
        if (this.is('def')) { const [m, f] = this.def(n); this.kindNames[n].add(m); if (m === '__init__') k.create = f; else if (/^__/.test(m)) { k.can[this.id(m.replace(/^_+|_+$/g, '') + '_text')] = f; this.note('gap', `${m} works on its own in Python. In Omnifrax, ask for ${m.replace(/^_+|_+$/g, '')}_text()`, l, this.line(l)); } else k.can[this.id(m)] = f; }
        else if (this.is('pass')) { this.i++; if (this.now.k === 'end') this.i++; } else if (this.now.k === 'str') { this.i++; if (this.now.k === 'end') this.i++; }
        else if (this.now.k === 'name') { const p = this.name(); if (this.take(':')) this.typeText(); this.need('='); first.push({ set: { field: this.id(p), of: { name: 'my' } }, to: this.many() }); if (this.now.k === 'end') this.i++; } else this.bad('This part of a class isn\'t supported');
      } catch (e) { if (!(e instanceof Halt)) throw e; this.gapStep(cap(e.message), this.skip(at), l); }
    }
    if (this.now.k === 'out') this.i++; this.startWith(k, first); this.logic.kinds[this.id(n)] = k; return [];
  }

  // ---------- expressions ----------
  many() { const e = this.expr(); if (!this.is(',')) return e; const l = [e]; while (this.take(',')) { if (['end', 'eof'].includes(this.now.k) || this.is('=') || this.is(')')) break; l.push(this.expr()); } return t({ list: l }, 'list'); }
  expr() {
    if (this.is('lambda')) { this.i++; const p = []; while (!this.is(':')) { p.push(this.name()); if (this.is('=')) this.bad('A lambda with a default value isn\'t supported'); this.take(','); } this.need(':'); return this.little(p, () => this.expr()); }
    const e = this.or(); if (this.take('if')) { const when = this.or(); this.need('else'); const other = this.expr(); return t({ when, then: e, else: other }, ty(e) === ty(other) ? ty(e) : isNumber(e) && isNumber(other) ? 'float' : undefined); }
    if (this.is(':=')) this.bad(':= isn\'t supported'); return e;
  }
  little(p, body, types = []) { const old = this.scopes; this.scopes = [...old, new Map()]; const given = p.map((n, i) => { const v = { id: this.id(n), type: types[i] || 'unknown' }; this.scopes.at(-1).set(n, v); return v.id; }); try { return t({ given, give: body() }, 'function'); } finally { this.scopes = old; } }
  or() { let e = this.and(); while (this.take('or')) { const r = this.and(); e = op('or', e, r); } return e; }
  and() { let e = this.no(); while (this.take('and')) { const r = this.no(); e = op('and', e, r); } return e; }
  no() { return this.take('not') ? not(this.no()) : this.compare(); }
  compare() {
    let left = this.bits(), out = null;
    for (;;) {
      const o = this.now; let w = null; if (!['op', 'key'].includes(o.k)) break;
      if (['<', '>', '<=', '>='].includes(o.v)) w = o.v; else if (o.v === '==') w = 'is'; else if (o.v === '!=') w = 'is not'; else if (o.v === 'in') w = 'in'; else if (o.v === 'is') { w = 'is'; if (this.next.v === 'not') { this.i++; w = 'is not'; } } else if (o.v === 'not' && this.next.v === 'in') { this.i++; w = 'not in'; } else break;
      this.i++; const right = this.bits(); let c = w === 'not in' ? not(op('in', left, right)) : op(w, left, right);
      if (out && !simple(left)) this.bad('This chain of comparisons isn\'t supported'); out = out ? op('and', out, c) : c; left = right;
    }
    return out || left;
  }
  bits() { let e = this.shift(); while (this.is('|') || this.is('&') || this.is('^')) { const o = this.now.v; this.i++; e = this.math(o, e, this.shift()); } return e; }
  shift() { let e = this.sum(); while (this.is('<<') || this.is('>>')) { const o = this.now.v; this.i++; e = this.math(o, e, this.sum()); } return e; }
  sum() { let e = this.product(); while (this.is('+') || this.is('-')) { const o = this.now.v; this.i++; e = this.math(o, e, this.product()); } return e; }
  product() { let e = this.sign(); while (this.is('*') || this.is('/') || this.is('//') || this.is('%')) { const o = this.now.v; this.i++; e = this.math(o, e, this.sign()); } if (this.is('@')) this.bad('@ isn\'t supported'); return e; }
  sign() { if (this.take('-')) return minus(this.sign()); if (this.take('+')) return this.sign(); if (this.is('~')) this.bad('~ isn\'t supported'); const e = this.after(this.atom()); if (this.take('**')) return this.math('**', e, this.sign()); return e; }
  math(o, a, b) {
    const x = ty(a), y = ty(b), ints = x === 'int' && y === 'int', num = isNumber(a) && isNumber(b);
    if (o === '%') { if (x === 'text') return call('format', [a, ...('list' in b ? b.list : [b])], 'text'); return call('modulo', [a, b], ints ? 'int' : num ? 'float' : undefined); }
    if (o === '//') return call('divide_floor', [a, b], ints ? 'int' : num ? 'float' : undefined); if (o === '**') return t(op('^', a, b), ints && b.value >= 0 ? 'int' : num ? (ints ? undefined : 'float') : undefined);
    if (o === '*') { if (x === 'text' || y === 'text') return x === 'text' ? call('repeat_text', [a, b], 'text') : call('repeat_text', [b, a], 'text'); if (x === 'list' || y === 'list') return x === 'list' ? call('repeat_list', [a, b], 'list') : call('repeat_list', [b, a], 'list'); }
    if (o === '+' && x === 'text' && isNumber(b)) this.note('check', 'Python refuses to join text and a number. Omnifrax joins them', this.now.line);
    if (o === '<<') return op('*', a, op('^', val(2), b)); if (o === '>>') return call('divide_floor', [a, op('^', val(2), b)], 'int');
    if ('|&^'.includes(o)) { if (x === 'set') this.bad('| & and ^ on sets aren\'t supported'); return call({ '&': 'bits_and', '|': 'bits_or', '^': 'bits_xor' }[o], [a, b], 'int'); }
    if ((x === 'set' || y === 'set') && o === '-') return call('filter', [a, { given: ['x'], give: not(op('in', nm('x'), b)) }], 'set');
    return op(o, a, b);
  }
  args() { const list = [], named = {}; while (!this.is(')')) { if (this.is('*') || this.is('**')) { if (this.is('*') && this.next.k === 'name' && this.t[this.i + 2].v === ')') { this.i++; named['*'] = this.expr(); break; } this.bad('* in a call isn\'t supported'); } if (this.now.k === 'name' && this.next.k === 'op' && this.next.v === '=') { const n = this.name(); this.i++; named[n] = this.expr(); } else { const e = this.expr(); list.push(this.is('for') ? this.loop(e, 'list') : e); } if (!this.take(',')) break; } this.need(')'); return { list, named, any: Object.keys(named).length }; }
  after(e) {
    for (;;) {
      if (e.step && (this.is('.') || this.is('[') || this.is('('))) this.bad('That gives nothing back in Python');
      // A name from a module is only called or followed further: request.form, from Flask, is the web server's own.
      if (e.module && !this.is('.') && !this.is('(')) this.bad(`This uses ${e.module}, which isn't supported here`);
      if (this.take('[')) {
        let a = null, slice = false; if (!this.is(':')) a = this.expr(); let b = null, s = null; if (this.take(':')) { slice = true; if (!this.is(']') && !this.is(':')) b = this.expr(); if (this.take(':') && !this.is(']')) s = this.expr(); } if (this.is(',')) this.bad('Two places at once aren\'t supported'); this.need(']');
        const y = ty(e); if (!slice) { e = t({ item: e, at: a }, y === 'text' ? 'text' : typeof a.value === 'string' ? this.known.keys?.[a.value] : innerType(e)); continue; }
        if (s && s.value === -1 && !a && !b) e = call('reversed', [e], y); else if (s && s.value !== 1) this.bad('This slice isn\'t supported'); else e = call('part', b ? [e, a || val(0), b] : [e, a || val(0)], y);
      } else if (this.take('.')) {
        const m = this.name(); if (e.module) { e = this.fromModule(`${e.module}.${m}`); continue; }
        if (this.take('(')) e = this.method(e, m, this.args()); else e = t({ field: this.id(m), of: e }, this.known.keys?.[m]);
      } else if (this.is('(') && (e.raw || e.fn)) { this.i++; e = this.called_(e.fn || e.raw, this.args(), e); }
      else return e;
    }
  }
  fromModule(n) {
    if (n === 'math.pi') return val(Math.PI); if (n === 'math.e') return val(Math.E); if (n === 'math.inf') this.bad('Infinity has no match in Omnifrax');
    return { fn: n, value: null, module: n };
  }
  atom() {
    const x = this.now; this.i++;
    if (x.k === 'num') { const s = x.v.replaceAll('_', ''); if (/j$/.test(s)) this.bad('Complex numbers aren\'t supported'); if (/^0[xXbBoO]/.test(s)) return whole(BigInt(s)); return /^\d+$/.test(s) ? whole(BigInt(s)) : val2(Number(s)); }
    if (x.k === 'str') { let e = this.string(x); while (this.now.k === 'str') { const n = this.string(this.t[this.i++]); e = 'value' in e && 'value' in n ? val(e.value + n.value) : op('+', e, n); } return e; }
    if (x.k === 'key') { if (x.v === 'True' || x.v === 'False') return val(x.v === 'True'); if (x.v === 'None') return val(null); this.i--; return this.bad(`${x.v} isn't supported here`); }
    if (x.k === 'name') {
      const v = this.find(x.v); if (this.fn?.me === x.v) return nm('my', `kind:${this.fn.kind}`); if (v) return raw(nm(v.id, v.type), x.v);
      if (this.mods[x.v]) return { module: this.mods[x.v], fn: this.mods[x.v], value: null };
      return raw(nm(this.id(x.v), this.names.has(x.v) ? 'function' : undefined), x.v);
    }
    if (x.k === 'op') {
      if (x.v === '(') { if (this.take(')')) return t({ list: [] }, 'list'); const e = this.expr(); if (this.is('for')) { const l = this.loop(e, 'list'); this.need(')'); return l; } if (this.is(',')) { const l = [e]; while (this.take(',')) { if (this.is(')')) break; l.push(this.expr()); } this.need(')'); this.once('info', 'Tuples became lists. They print with [ ] instead of ( )'); return t({ list: l }, 'list'); } this.need(')'); return e; }
      if (x.v === '[') { if (this.take(']')) return t({ list: [] }, 'list'); const l = []; do { if (this.is(']')) break; if (this.is('*')) this.bad('* in a list isn\'t supported'); l.push(this.expr()); if (this.is('for')) { const r = this.loop(l[0], 'list'); this.need(']'); return r; } } while (this.take(',')); this.need(']'); return t({ list: l }, 'list'); }
      if (x.v === '{') {
        if (this.take('}')) return t({ record: [] }, 'record'); const k = this.expr();
        if (this.take(':')) { const l = [{ key: k, value: this.expr() }]; if (this.is('for')) { const r = this.loop(t({ list: [k, l[0].value] }, 'list'), 'list'); this.need('}'); return call('reduce', [r, { given: ['all', 'x'], give: call('merge', [nm('all'), { record: [{ key: { item: nm('x'), at: val(0) }, value: { item: nm('x'), at: val(1) } }] }]) }, { record: [] }], 'record'); } while (this.take(',')) { if (this.is('}')) break; const a = this.expr(); this.need(':'); l.push({ key: a, value: this.expr() }); } this.need('}'); l.forEach((p) => this.keyType(p.key.value, ty(p.value))); return t({ record: l }, 'record'); }
        if (this.is('for')) { const r = this.loop(k, 'list'); this.need('}'); return call('unique', [r], 'set'); } const l = [k]; while (this.take(',')) { if (this.is('}')) break; l.push(this.expr()); } this.need('}'); return call('unique', [{ list: l }], 'set');
      }
    }
    this.i--; return this.bad(x.k === 'odd' ? `${x.v} can't be read` : `didn't expect ${x.v ?? 'the end of the line'}`);
  }
  /** [f(x) for x in list if test]. The part before "for" was read first, so it is read again with the loop's names known. */
  loop(_first, type) {
    const from = this.startOf(this.i), at = this.i; this.need('for'); const names = this.targets(); if (names.some(Array.isArray)) this.bad('This kind of loop variable isn\'t supported'); this.need('in'); let list = this.or(); if (ty(list) === 'record') list = call('keys', [list], 'list');
    const inner = innerType(list), one = names.length === 1, types = one ? [inner] : names.map((n, i) => inner === 'numbered' && i === 0 ? 'int' : undefined);
    const make = (read) => { const f = this.little(names, read, types); if (one) return f; return { given: ['x_'], give: sw(f.give, Object.fromEntries(f.given.map((g, i) => [g, { item: nm('x_'), at: val(i) }]))) }; };
    let end = this.i; while (this.is('if')) { this.i++; const f = make(() => this.or()); list = call('filter', [list, f], 'list'); end = this.i; } if (this.is('for')) this.bad('Two loops in one list isn\'t supported');
    this.i = from; const f = make(() => { const e = this.expr(); if (this.i !== at && this.is(':')) { this.i++; return t({ list: [e, this.expr()] }, 'list'); } return e; }); if (this.i !== at) this.bad('This list isn\'t supported'); this.i = end;
    if (one && f.give.name === f.given[0]) return t(list, type); const r = call('map', [list, f], type); inners.set(r, ty(f.give)); return r;
  }
  startOf(i) { let d = 0; for (let k = i - 1; k >= 0; k--) { const x = this.t[k]; if (x.k === 'op' && ')]}'.includes(x.v)) d++; else if (x.k === 'op' && '([{'.includes(x.v)) { if (!d) return k + 1; d--; } else if (!d && x.k === 'op' && x.v === ',') return k + 1; } return 0; }
  string(x) {
    const q = x.v.startsWith('"""') || x.v.startsWith("'''") ? 3 : 1, body = x.v.slice(q, -q); if (x.pre.includes('b')) this.bad('Bytes aren\'t supported'); const raw_ = x.pre.includes('r'), fix = (s) => raw_ ? s : unescape(s);
    if (!x.pre.includes('f')) return val(fix(body)); let e = null, text = ''; const add = (p) => { e = e ? op('+', e, p) : p; };
    for (let i = 0; i < body.length;) {
      if (body.startsWith('{{', i) || body.startsWith('}}', i)) { text += body[i]; i += 2; continue; } if (body[i] !== '{') { text += body[i++]; continue; }
      let d = 0, k = i + 1, quote = ''; for (; k < body.length; k++) { const c = body[k]; if (quote) { if (c === quote) quote = ''; continue; } if (c === '"' || c === "'") quote = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { if (!d) break; d--; } else if (!d && (c === ':' || (c === '!' && body[k + 1] !== '='))) break; }
      let inside = body.slice(i + 1, k), spec = '', show = ''; if (body[k] === '!') { show = body[k + 1]; k += 2; } if (body[k] === ':') { const z = body.indexOf('}', k); spec = body.slice(k + 1, z); k = z; } if (spec.includes('{') || show) this.bad('This part of an f-string isn\'t supported'); if (/=$/.test(inside) && !/[=!<>]=$/.test(inside)) this.bad('{name=} in an f-string isn\'t supported');
      if (text || !e) { add(val(fix(text))); text = ''; } const v = this.sub(inside, x.line), w = this.spec(v, spec); if (e.value === '' && ty(w) === 'text') e = w; else add(w); i = k + 1;
    }
    if (text || !e) add(val(fix(text))); return t(e, 'text');
  }
  sub(code, line) { const keep = [this.t, this.i]; this.t = read(code.trim()).map((x) => ({ ...x, line })); this.i = 0; try { const e = this.expr(); if (this.now.k !== 'end') this.bad('This part of an f-string isn\'t supported'); return e; } finally { [this.t, this.i] = keep; } }
  spec(v, s) {
    if (!s) return this.shown(v); const m = /^(?:(.)?([<>^]))?([+])?(0)?(\d+)?(,)?(?:\.(\d+))?([dfs%])?$/.exec(s); if (!m) this.bad(`The format ${s} isn't supported`);
    const [, fill, side, plus, zero, width, comma, prec, kind] = m; let e = v;
    if (kind === '%') e = op('+', call('decimals_even', [op('*', v, val(100)), val(Number(prec ?? 6))], 'text'), val('%')); else if (prec !== undefined && kind !== 's') { if (!kind) this.bad(`The format ${s} isn't supported`); e = call('decimals_even', [v, val(Number(prec))], 'text'); } else if (kind === 'f') e = call('decimals_even', [v, val(6)], 'text'); else if (prec !== undefined) e = call('part', [v, val(0), val(Number(prec))], 'text');
    if (comma) e = call('with_commas', [e], 'text'); if (plus) e = op('+', { when: op('>=', v, val(0)), then: val('+'), else: val('') }, e);
    if (width) { const text = ty(v) === 'text' || kind === 's'; const args = [ty(e) === 'text' ? e : this.shown(e), val(Number(width))]; const f = zero ? '0' : fill; if (f) args.push(val(f)); const way = side || (text ? '<' : ty(v) === 'unknown' && !kind && !zero ? null : '>'); if (!way) { this.note('check', `The width in {:${s}} puts text at the left and numbers at the right. Omnifrax took it as a number`, this.now?.line); } if (way === '^') { if (f) this.bad(`The format ${s} isn't supported`); return call('pad_center', args, 'text'); } return call(way === '<' ? 'pad_right' : 'pad_left', args, 'text'); }
    return t(e, 'text');
  }
  shown(e) { const y = ty(e); if (y === 'float') return call('as_decimal', [e], 'text'); if ('value' in e && e.value !== null && y !== 'bool' || ['text', 'int', 'error'].includes(y)) return e; return ['bool', 'list', 'record', 'set', 'nothing', 'mixed'].includes(y) || y === 'unknown' && !('call' in e && ['modulo', 'divide_floor'].includes(e.call)) ? call('old_text', [e, val('python')], 'text') : e; }

  called_(n, a, e) {
    const l = a.list, one = l[0], line = this.now.line, only = (...k) => { const odd = Object.keys(a.named).filter((x) => !k.includes(x)); if (odd.length) this.bad(`${odd[0]}= in ${n}() isn't supported`); };
    if (n === 'super' && !l.length) return t({ name: 'my' }, 'super');
    if (this.find(n) && !this.names.has(n)) { only(); return call(this.find(n).id, l); }
    if (this.kindNames[n]) { this.called(`${n}.__init__`, l); return t({ new: this.id(n), with: this.byName(`${n}`, a, true) }, `kind:${n}`); }
    if (this.names.has(n) && !n.includes('.')) { const all = this.byName(n, a); this.called(n, all); return call(this.id(n), all, this.known.returns[n]); }
    switch (n) {
      case 'print': {
        only('sep', 'end', 'flush', '*'); const end = a.named.end, sep = a.named.sep; let show = l.map((x) => this.shown(x));
        if (a.named['*']) { if (l.length || end) this.bad('* in this print isn\'t supported'); return { printed: { show: [call('join', [call('map', [a.named['*'], { given: ['x'], give: call('old_text', [nm('x'), val('python')]) }]), sep || val(' ')], 'text')] }, value: null }; }
        if (sep && show.length > 1) show = [show.reduce((x, y) => op('+', op('+', x === show[0] ? text0(x) : x, sep), y))];
        if (!end) return { printed: { show }, value: null }; const parts = show.flatMap((x, i) => i ? [val(' '), x] : [x]); return { printed: { write: end.value === '' ? parts : [...parts, end] }, value: null };
      }
      case 'input': only(); return call('ask', l, 'text');
      case 'len': return call('length', l, 'int'); case 'str': only(); return l.length ? (ty(this.shown(one)) === 'text' ? this.shown(one) : call('to_text', [one], 'text')) : val(''); case 'repr': return this.bad('repr() isn\'t supported');
      case 'int': only(); if (!l.length) return val(0); if (l.length > 1) this.bad('Reading numbers in another base isn\'t supported'); return ty(one) === 'text' || ty(one) === 'unknown' ? call('to_whole', l, 'int') : ty(one) === 'bool' ? t({ when: one, then: val(1), else: val(0) }, 'int') : call('whole', l, 'int');
      case 'float': only(); return l.length ? call('to_number', l, 'float') : val2(0); case 'bool': return t({ not: { not: one } }, 'bool');
      case 'abs': return call('abs', l, ty(one)); case 'pow': if (l.length > 2) this.bad('pow with three values isn\'t supported'); return this.math('**', ...l); case 'divmod': return t({ list: [this.math('//', ...l), this.math('%', ...l)] }, 'list');
      case 'round': return l.length > 1 ? call('round_even', l, 'float') : call('round_even', l, 'int');
      case 'min': case 'max': { const w = n === 'min' ? 'smallest' : 'largest'; only('key', 'default'); if (a.named.default) this.bad('default= isn\'t supported'); if (a.named.key) return t({ item: call('sorted', [l.length > 1 ? { list: l } : one, a.named.key, ...(n === 'max' ? [val(true)] : [])], 'list'), at: val(0) }); return call(w, l, l.length > 1 ? l.map(ty).reduce(mix) : innerType(one)); }
      case 'sum': only('start'); return a.named.start || l[1] ? op('+', call('sum', [one]), a.named.start || l[1]) : call('sum', l, innerType(one) === 'float' ? 'float' : innerType(one) === 'int' ? 'int' : undefined);
      case 'range': { const r = call('range', l, 'list'); inners.set(r, 'int'); return r; } case 'enumerate': { only('start'); const r = call('numbered', a.named.start ? [one, a.named.start] : l, 'list'); inners.set(r, 'numbered'); return r; }
      case 'zip': if (l.length !== 2) this.bad('zip works with two lists here'); return call('pairs', l, 'list'); case 'reversed': return call('reversed', l, 'list');
      case 'sorted': { only('key', 'reverse'); const r = call('sorted', [this.asList(one), ...this.order(a)], 'list'); inners.set(r, innerType(one)); return r; }
      case 'list': case 'tuple': return l.length ? call('to_list', [one], 'list') : t({ list: [] }, 'list'); case 'set': return l.length ? call('unique', l, 'set') : t({ list: [] }, 'set'); case 'dict': if (l.length || !a.any) { if (l.length) return call('copy', l, 'record'); return t({ record: [] }, 'record'); } return t({ record: Object.entries(a.named).map(([k, v]) => ({ key: val(k), value: v })) }, 'record');
      case 'map': case 'filter': { let f = l[0]; if (f.raw && ['int', 'float', 'str', 'len', 'abs'].includes(f.raw)) { const r = this.called_(f.raw, { list: [nm('x')], named: {} }); f = { given: ['x'], give: r }; } if (n === 'filter' && f.value === null) f = { given: ['x'], give: nm('x') }; const r = call(n, [this.asList(l[1]), f], 'list'); if (f.give) inners.set(r, n === 'map' ? ty(f.give) : innerType(l[1])); return r; }
      case 'any': case 'all': return call(n, l, 'bool'); case 'ord': return call('code_of', l, 'int'); case 'chr': return call('letter_of', l, 'text'); case 'type': return this.bad('type() isn\'t supported');
      case 'isinstance': { const k = { int: 'number', float: 'number', str: 'text', bool: 'yes_no', list: 'list', dict: 'record' }[l[1]?.raw]; if (!k) this.bad('This isinstance() isn\'t supported'); if (k === 'number') this.once('check', 'Omnifrax has one kind of number, so isinstance with int or float says yes to both'); return op('is', call('kind_of', [one], 'text'), val(k)); }
      case 'math.sqrt': case 'math.log10': case 'math.exp': case 'math.sin': case 'math.cos': case 'math.tan': case 'math.atan': return call({ sqrt: 'square_root', log10: 'log10', exp: 'exp', sin: 'sine', cos: 'cosine', tan: 'tangent', atan: 'arc_tangent' }[n.slice(5)], l, 'float');
      case 'math.log': return l.length > 1 ? op('/', call('log', [one], 'float'), call('log', [l[1]], 'float')) : call('log', l, 'float'); case 'math.floor': return call('floor', l, 'int'); case 'math.ceil': return call('ceiling', l, 'int'); case 'math.trunc': return call('whole', l, 'int'); case 'math.pow': return t(op('^', ...l), 'float'); case 'math.fabs': return call('abs', l, 'float');
      case 'random.random': case 'random.randint': case 'random.choice': this.note('check', 'This uses chance, so old and new can\'t be compared by their output', line); return n.endsWith('random') ? call('random', [], 'float') : n.endsWith('randint') ? call('random_whole', l, 'int') : { item: one, at: call('random_whole', [val(0), op('-', call('length', [one], 'int'), val(1))]) };
      default: return n === 'open' ? this.bad('Reading and writing files isn\'t supported') : this.bad(`Omnifrax has no match for ${n}()`);
    }
  }
  asList(e) { return ty(e) === 'record' ? call('keys', [e], 'list') : e; }
  order(a) { const k = a.named.key, r = a.named.reverse; let f = k; if (k?.raw && ['len', 'str', 'abs'].includes(k.raw)) f = { given: ['x'], give: this.called_(k.raw, { list: [nm('x')], named: {} }) }; return r && !(r.value === false) ? [f || val(null), r] : f ? [f] : []; }
  byName(n, a, kind) { const takes = kind ? this.logic.kinds[this.id(n)]?.create?.takes : this.logic.functions[this.id(n)]?.takes; if (a.named['*']) this.bad('* in a call isn\'t supported'); if (!a.any) return a.list; if (!takes) { this.known.wait = true; return [...a.list, ...Object.values(a.named)]; } const out = a.list.slice(), d = (kind ? this.logic.kinds[this.id(n)].create : this.logic.functions[this.id(n)]).defaults || {}; const last = Math.max(...Object.keys(a.named).map((k) => takes.indexOf(this.id(k)))); for (let i = out.length; i <= last; i++) { const k = Object.keys(a.named).find((x) => this.id(x) === takes[i]); out.push(k ? a.named[k] : d[takes[i]] || this.bad(`${takes[i]} is missing`)); } return out; }
  method(o, m, a) {
    if (ty(o) === 'super') { if (a.any) this.bad('Naming the values in this call isn\'t supported'); return this.parentCall(m === '__init__' ? 'create' : m, a.list); }
    const y = ty(o), l = a.list, k = y.startsWith('kind:') ? this.owner(y.slice(5), (c) => this.kindNames[c]?.has(m)) : !['text', 'list', 'record', 'set'].includes(y) ? Object.keys(this.kindNames).find((c) => this.kindNames[c].has(m)) : null, line = this.now.line;
    if (k && (this.kindNames[k].has(m) || y.startsWith('kind:'))) { if (a.any) this.bad('Naming the values in this call isn\'t supported'); this.called(`${k}.${m}`, l); return t({ method: this.id(m), on: o, with: l }, this.known.returns[`${k}.${m}`]); }
    const step = (w, ...args) => ({ step: { run: call(w, args) }, value: null });
    switch (m) {
      case 'append': return step('add', o, l[0]); case 'extend': return step('add_all', o, l[0]); case 'insert': return step('insert_at', o, ...l); case 'reverse': return step('reverse', o); case 'clear': return step('empty', o); case 'sort': return step('sort', o, ...this.order(a)); case 'remove': return step('remove_value', o, l[0]);
      case 'add': return { step: { if: [{ when: not(op('in', l[0], o)), do: [{ run: call('add', [o, l[0]]) }] }] }, value: null }; case 'discard': return { step: { if: [{ when: op('in', l[0], o), do: [{ run: call('remove_value', [o, l[0]]) }] }] }, value: null };
      case 'update': if (y !== 'record' && y !== 'unknown') this.bad('update isn\'t supported here'); return { step: { for: 'pair', in: call('entries', l), do: [{ set: { item: o, at: { item: nm('pair'), at: val(0) } }, to: { item: nm('pair'), at: val(1) } }] }, value: null };
      case 'pop': if (y === 'record') return l.length === 1 ? this.bad('pop on a dict isn\'t supported') : this.bad('pop on a dict isn\'t supported'); return l.length ? call('remove_at', [o, l[0]]) : call('remove_last', [o]);
      case 'copy': return call('copy', [o], y); case 'keys': case 'values': return call(m, [o], 'list'); case 'items': return call('entries', [o], 'list'); case 'get': return t(call('value_or', [o, ...l]), l[1] ? ty(l[1]) === 'int' ? 'number' : ty(l[1]) : undefined); case 'setdefault': return this.bad('setdefault isn\'t supported');
      case 'index': case 'find': if (m === 'index') this.note('check', 'index() stops with an error when nothing is found. Omnifrax gives -1', line, this.line(line)); return call('position', [o, ...l], 'int'); case 'rfind': return call('last_position', [o, ...l], 'int'); case 'count': return call('count_of', [o, ...l], 'int');
      case 'join': return call('join', [l[0], o], 'text'); case 'format': return this.fill(o, a);
      case 'split': if (l.length > 1) this.bad('split with a limit isn\'t supported'); { const r = call('split', [o, ...l], 'list'); inners.set(r, 'text'); return r; } case 'splitlines': return call('split', [o, val('\n')], 'list');
      default: { const w = { upper: 'upper', lower: 'lower', strip: 'trim', lstrip: 'trim_start', rstrip: 'trim_end', title: 'title_case', capitalize: 'capital', startswith: 'starts_with', endswith: 'ends_with', replace: 'replace', zfill: 'pad_left', ljust: 'pad_right', rjust: 'pad_left', center: 'pad_center', isdigit: 'is_digits', isnumeric: 'is_digits', isalpha: 'is_letters', isalnum: 'is_letters_or_digits', isspace: 'is_spaces', isupper: 'is_capitals', islower: 'is_small_letters' };
        if (!Object.hasOwn(w, m) || a.any || (/strip/.test(m) && l.length)) this.bad(`Omnifrax has no match for .${m}()`); return call(w[m], [o, ...l, ...(m === 'zfill' ? [val('0')] : [])], /^is|with$/.test(m) ? 'bool' : 'text'); }
    }
  }
  fill(o, a) { if (typeof o.value !== 'string') this.bad('format() is supported only on written text'); let i = 0, e = null, last = 0; const add = (p) => { e = e ? op('+', e, p) : p; }; for (const m of o.value.matchAll(/\{\{|\}\}|\{([^{}:]*)(?::([^{}]*))?\}/g)) { const text = o.value.slice(last, m.index) + (m[1] === undefined ? m[0][0] : ''); if (text || !e) add(val(text)); last = m.index + m[0].length; if (m[1] === undefined) continue; const v = m[1] === '' ? a.list[i++] : /^\d+$/.test(m[1]) ? a.list[+m[1]] : a.named[m[1]]; if (!v) this.bad('This format() isn\'t supported'); add(this.spec(v, m[2] || '')); } const rest = o.value.slice(last); if (rest || !e) add(val(rest)); return t(e, 'text'); }
}
const inners = new WeakMap();
const innerType = (e) => inners.get(e) || (ty(e) === 'text' ? 'text' : 'list' in e && e.list.length ? e.list.map(ty).reduce(mix) : e.with && ['sorted', 'reversed', 'to_list', 'filter', 'part', 'copy', 'unique'].includes(e.call) ? innerType(e.with[0]) : undefined);
const raw = (node, n) => { Object.defineProperty(node, 'raw', { value: n, enumerable: false }); return node; };
const val2 = (n) => t({ value: n }, 'float');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const text0 = (e) => ty(e) === 'text' ? e : op('+', val(''), e);
const hint = (s) => ({ int: 'int', float: 'float', str: 'text', bool: 'bool', list: 'list', dict: 'record', List: 'list', Dict: 'record', set: 'set' })[/^\w+/.exec(s)?.[0]];
const sw = (node, map) => { if (!node || typeof node !== 'object') return node; if (Array.isArray(node)) return node.map((x) => sw(x, map)); if ('name' in node && Object.hasOwn(map, node.name)) return map[node.name]; return t(Object.fromEntries(Object.entries(node).map(([k, v]) => [k, typeof v === 'object' ? sw(v, map) : v])), ty(node)); };
