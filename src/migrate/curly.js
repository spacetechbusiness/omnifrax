// Java, C and PHP to Omnifrax logic. The three share one reader for { } languages; each adds its own words.
import { Converter, Halt, t, ty, val, whole, nm, call, op, not, minus, simple, mix, arms, isNumber, showFormat } from './common.js';

const POWER = { '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5, '==': 6, '!=': 6, '===': 6, '!==': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, '<<': 8, '>>': 8, '>>>': 8, '+': 9, '-': 9, '.': 9, '*': 10, '/': 10, '%': 10, '**': 11 };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const float = (n) => t({ value: n }, 'float');
const inner = new WeakMap(); // what a list holds, for typed languages
const of = (e, kind) => { if (kind) inner.set(e, kind); return e; };
const TOK = /\s+|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|("""[\s\S]*?"""|"(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*')|(0[xX][0-9a-fA-F_]+[lLuU]*|(?:\d[\d_]*\.?[\d_]*|\.\d+)(?:[eE][+-]?\d+)?[fFdDlLuU]*)|(\$?[A-Za-z_][A-Za-z0-9_]*)|(>>>=|<<=|>>=|\*\*=|\.\.\.|===|!==|<=>|\?\?=|\?->|>>>|=>|->|::|\+\+|--|&&|\|\||\?\?|\*\*|<=|>=|==|!=|<<|>>|[-+*/%.&|^]=|[-+*/%.&|^~!<>()[\]{},:;?=@#\\])/y;
const ESC = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', 0: '\0', b: '\b', f: '\f', a: '\x07', v: '\v', s: ' ' };
const unescape = (s) => s.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (a, c) => /^[ux]./.test(c) ? String.fromCharCode(parseInt(c.slice(1), 16)) : ESC[c] ?? a);

class Curly extends Converter {
  read(src, hash) {
    const out = []; let line = 1; TOK.lastIndex = 0; let at = 0;
    while (at < src.length) {
      if (hash && src[at] === '#' && src[at + 1] !== '[') { const e = src.indexOf('\n', at); at = e < 0 ? src.length : e; continue; }
      TOK.lastIndex = at; const m = TOK.exec(src); if (!m) { out.push({ k: 'odd', v: src[at], line, from: at, to: at + 1 }); at++; continue; }
      const p = { line, from: at, to: TOK.lastIndex }; if (m[1] !== undefined) out.push({ k: 'str', v: m[1], ...p }); else if (m[2] !== undefined) out.push({ k: 'num', v: m[2], ...p }); else if (m[3] !== undefined) out.push({ k: 'word', v: m[3], ...p }); else if (m[4] !== undefined) out.push({ k: 'op', v: m[4], ...p });
      line += (m[0].match(/\n/g) || []).length; at = TOK.lastIndex;
    }
    out.push({ k: 'eof', v: '', line, from: src.length, to: src.length }); return out;
  }
  get now() { return this.t[this.i]; } look(n = 1) { return this.t[Math.min(this.i + n, this.t.length - 1)]; }
  is(v) { return this.now.v === v && this.now.k !== 'str'; } take(v) { if (this.is(v)) { this.i++; return true; } return false; }
  need(v) { if (!this.take(v)) this.bad(`expected ${v} before ${this.now.v || 'the end'}`); }
  word() { if (this.now.k !== 'word') this.bad(`expected a name instead of ${this.now.v || 'the end'}`); return this.t[this.i++].v; }
  bad(why) { throw new Halt(why); }
  between(a, b) { return this.source.slice(this.t[a].from, this.t[Math.max(a, b)].to); }
  why(m) { return /supported|match|can't/.test(m) ? cap(m) : `This couldn't be read (${m})`; }
  /** Moves past one statement: to its ; or over its { }. */
  skip(from) { this.i = from; let d = 0; for (;;) { const x = this.now; if (x.k === 'eof') break; this.i++; if (x.k === 'op') { if ('([{'.includes(x.v)) d++; if (')]}'.includes(x.v)) { d--; if (d < 0) { this.i--; break; } if (!d && x.v === '}' && !['else', 'catch', 'finally', 'while'].includes(this.now.v)) break; } if (x.v === ';' && !d) break; } } if (this.i === from) this.i++; return this.between(from, this.i - 1); }
  safe(make) {
    const from = this.i, line = this.now.line, keep = [this.scopes.slice(), this.fn, this.hoist];
    try { return make(); } catch (e) { if (!(e instanceof Halt)) throw e; [this.scopes, this.fn, this.hoist] = keep; return this.gapStep(this.why(e.message), this.skip(from), line); }
  }
  block() { this.push(); let out; if (this.take('{')) { out = []; while (!this.is('}') && this.now.k !== 'eof') out.push(...this.stmt()); this.need('}'); } else out = this.stmt(); this.pop(); return out; }
  cond() { this.need('('); const e = this.yes(this.expr()); this.need(')'); return e; }
  yes(e) { return e; }

  stmt() { return this.safe(() => this.one()); }
  one() {
    const v = this.now.k === 'word' ? this.now.v.toLowerCase() === this.now.v ? this.now.v : '' : this.now.k === 'op' ? this.now.v : '';
    if (v === '{') return this.block(); if (this.take(';')) return [];
    if (v === 'if') { const s = { if: [] }; let before = []; for (;;) { this.i++; const q = this.testing(() => this.cond()); if (q.first.length) { if (s.if.length) { const rest = { if: [{ when: q.when, do: this.block() }] }; if (this.take('else')) rest.otherwise = this.block(); s.otherwise = [...q.first, rest]; return [...before, s]; } before = q.first; } s.if.push({ when: q.when, do: this.block() }); if (this.is('elseif')) continue; if (!this.take('else')) return [...before, s]; if (this.is('if')) continue; s.otherwise = this.block(); return [...before, s]; } }
    if (v === 'while') { this.i++; const q = this.testing(() => this.cond()); return [this.loop(q, this.block())]; }
    if (v === 'do') { this.i++; const d = this.block(); this.need('while'); const w = this.cond(); this.need(';'); return [{ while: w, do: d, first: true }]; }
    if (v === 'for') { this.i++; this.need('('); this.push(); const each = this.forEach(); if (each) { this.pop(); return each; }
      const start = this.is(';') ? (this.i++, []) : this.simple(); const w = this.is(';') ? val(true) : this.yes(this.expr()); this.need(';'); const step = []; while (!this.is(')')) { step.push(...this.change()); if (!this.take(',')) break; } this.need(')'); const s = { while: w, do: this.block() }; if (step.length) s.each = step; this.pop(); return [...start, s]; }
    if (v === 'switch') return this.switch_();
    if (v === 'break' || v === 'continue') { this.i++; if (!this.is(';')) this.bad('Jumping out of more than one loop isn\'t supported'); this.i++; return [{ stop: v === 'break' ? 'loop' : 'turn' }]; }
    if (v === 'return') { this.i++; if (this.take(';')) return [{ stop: this.fn && !this.fn.main ? 'function' : 'program' }]; const from = this.i; const out = this.withHoist(() => { let e = this.expr(); if (this.fn?.main) return [{ stop: 'program' }]; e = this.fit(e, this.fn?.gives); this.gives(this.fn?.gives || ty(e)); return [{ give: e }]; }); if (out.at(-1).give === undefined && out.length > 1) this.bad(`${this.between(from, this.i - 1)} gives a value and changes it. That isn't supported`); this.need(';'); return out; }
    if (v === 'try') { this.i++; const s = { try: this.block(), failed: [] }; let n = 0, after = []; while (this.is('catch')) { const line = this.now.line; this.i++; this.need('('); let kind = ''; while (!this.is(')')) kind = kind + ' ' + this.t[this.i++].v; this.need(')'); const p = kind.trim().split(' '); this.push(); if (/^\$?[a-z]/.test(p.at(-1)) ) { const x = this.declare(p.at(-1), 'error'); if (!n) s.as = x.id; } const b = this.block(); this.pop(); if (n++) this.note('gap', 'Only the first catch part was converted. It catches every error', line, this.line(line)); else { s.failed = b; if (!/^\\?(Exception|Throwable|Error)\b/.test(p[0])) this.once('check', `Omnifrax catches every error, not only ${p[0]}`); } } if (this.is('finally')) { this.note('gap', 'The finally part was moved after the try. It won\'t run if the try gives back a value', this.now.line, 'finally'); this.i++; after = this.block(); } return [s, ...after]; }
    if (v === 'throw') { this.i++; const e = this.take('new') ? (this.name(), this.need('('), this.is(')') ? val('Error') : this.expr()) : this.expr(); while (!this.is(';')) this.i++; this.need(';'); return [{ fail: e }]; }
    if (v === 'goto') this.bad('goto isn\'t supported');
    return this.simple();
  }
  name() { let n = this.take('\\') ? this.word() : this.word(); while (this.is('.') || this.is('\\')) { this.i++; n = this.word(); } if (this.is('<')) this.skipTypes(); return n; }
  skipTypes() { let d = 0; do { if (this.is('<')) d++; if (this.is('>')) d--; if (this.is('>>')) d -= 2; if (this.is('>>>')) d -= 3; this.i++; } while (d > 0 && this.now.k !== 'eof'); }
  forEach() { return null; }
  simple() { const s = this.local() || this.change(); this.need(';'); return s; }
  local() { return null; }
  switch_() {
    this.i++; this.need('('); const subject = this.expr(); this.need(')'); this.need('{'); const list = []; let tests = []; this.push();
    while (!this.take('}')) {
      if (this.take('case')) { const c = this.now.k === 'word' && this.enums?.has(this.now.v) ? val(this.word()) : this.expr(); tests.push(c); while (this.take(',')) tests.push(this.expr()); } else if (this.take('default')) tests.push(null); else this.bad('This switch isn\'t supported');
      if (this.take('->')) { list.push({ other: tests.includes(null), tests, body: this.block() }); tests = []; continue; } this.need(':'); if (this.is('case') || this.is('default')) continue;
      const body = []; let ends = false; while (!this.is('case') && !this.is('default') && !this.is('}')) { if (this.is('break') && this.look().v === ';') { this.i += 2; ends = true; break; } if (this.is('{') ) { this.i++; while (!this.is('}')) { if (this.is('break') && this.look().v === ';') { this.i += 2; ends = true; break; } body.push(...this.stmt()); } this.need('}'); continue; } const s = this.stmt(); body.push(...s); const l = s.at(-1); if (l && ('give' in l || 'fail' in l || l.stop)) ends = true; else ends = false; }
      if (!this.is('case') && !this.is('default') && !this.is('}')) this.bad('This switch stops in the middle of a case, which isn\'t supported');
      list.push({ other: tests.includes(null), tests: tests.filter(Boolean), body, falls: !ends && !this.is('}') }); tests = [];
    }
    this.pop(); let first = [], on = subject; if (!simple(subject)) { on = nm(this.declare(`choice${++this.temp > 1 ? this.temp : ''}`, ty(subject)).id, ty(subject)); first = [{ set: on, to: subject }]; } const s = arms(on, list); if (!s) this.bad('This switch runs from one case into the next, which isn\'t supported'); return [...first, s];
  }

  /** A statement that changes something, or a call. */
  change() {
    return this.withHoist(() => {
      if (this.is('++') || this.is('--')) { const s = this.now.v === '++' ? 1 : -1; this.i++; const e = this.place(this.unary()); return [{ set: e, to: this.oneMore(e, s) }]; }
      const e = this.expr(), o = this.now;
      if (o.v === '++' || o.v === '--') { this.i++; return [{ set: this.place(e), to: this.oneMore(e, o.v === '++' ? 1 : -1) }]; }
      if (o.v === '=') { this.i++; let v = this.expr(); if (this.is('=')) { const m = e; const all = [m, v]; while (this.take('=')) { v = this.expr(); if (this.is('=')) all.push(v); } return all.reverse().flatMap((x, i) => { const put = this.give(x, i ? all[i - 1] : v); return put; }); } return this.give(e, v); }
      if (o.k === 'op' && /^(>>>?|<<|\*\*|[-+*/%&|^.])=$/.test(o.v)) { this.i++; const v = this.expr(), to = this.place(e); return [{ set: to, to: this.fit(this.math(o.v.slice(0, -1), e, v), ty(e)) }]; }
      if (o.v === '??=') { this.i++; const v = this.expr(); return [{ if: [{ when: op('is', this.soft(e), val(null)), do: [{ set: this.place(e), to: v }] }] }]; }
      if (e.step) return [].concat(e.step); if (e.touched) { return []; } if ('value' in e || 'name' in e) return []; return [{ run: e }];
    });
  }
  soft(e) { return 'item' in e ? call('value_or', [e.item, e.at]) : e; }
  asNumber(e) { return e; }
  give(target, value) { if (value.step) this.bad('That gives nothing back'); if (target.adds) return [{ run: call('add', [target.adds, value]) }]; const to = this.place(target, value); return [{ set: to, to: this.fit(value, ty(target)) }]; }
  place(e) { if ('name' in e && e.name !== 'my' || 'item' in e || 'field' in e) return e; return this.bad('That can\'t be given a value'); }
  /** Makes a value fit a declared type, the way the old language does it. */
  fit(e, type) { const y = ty(e); if (type === 'int' && y === 'float') return call('whole', [e], 'int'); if (type === 'int' && y === 'char') return call('code_of', [e], 'int'); if (type === 'char' && y === 'int') return call('letter_of', [e], 'char'); if (type === 'float' && 'value' in e && y === 'int') return float(e.value); return type === 'float' && y === 'int' ? t({ ...e }, 'float') : e; }

  expr() { return this.ternary(); }
  ternary() {
    const e = this.binary(1);
    if (this.is('??')) { this.i++; const d = this.ternary(); if ('item' in e) return t(call('value_or', [e.item, e.at, d]), ty(d)); if (!simple(e)) this.bad('This use of ?? isn\'t supported'); return { when: op('is not', e, val(null)), then: e, else: d }; }
    if (!this.take('?')) return e; if (this.take(':')) { const d = this.ternary(); if (!simple(e)) this.bad('This use of ?: isn\'t supported'); return { when: this.yes(e), then: e, else: d }; }
    const a = this.ternary(); this.need(':'); const b = this.ternary(), x = ty(a), y = ty(b), type = x === y ? x : isNumber(a) && isNumber(b) ? 'float' : undefined; return t({ when: this.yes(e), then: this.fit(a, type), else: this.fit(b, type) }, type);
  }
  binary(min) {
    let e = this.unary();
    for (;;) {
      const o = this.now; if (o.k === 'word' && o.v === 'instanceof') this.bad('instanceof isn\'t supported'); if (o.k !== 'op' || !Object.hasOwn(POWER, o.v) || POWER[o.v] < min || (o.v === '.' && this.from !== 'php')) return e;
      this.i++; const r = this.binary(o.v === '**' ? POWER[o.v] : POWER[o.v] + 1); e = this.math(o.v, e, r);
    }
  }
  math(o, a, b) {
    if (a.step || b.step) this.bad('That gives nothing back');
    if (o === '&&' || o === '||') return t(op(o === '&&' ? 'and' : 'or', this.yes(a), this.yes(b)), 'bool');
    const eq = { '==': 'is', '===': 'is', '!=': 'is not', '!==': 'is not' }[o];
    if (eq || POWER[o] === 7) { if (ty(a) !== ty(b)) { if (ty(a) === 'char' && ty(b) === 'int') a = call('code_of', [a], 'int'); else if (ty(b) === 'char' && ty(a) === 'int') b = call('code_of', [b], 'int'); } return op(eq || o, a, b); }
    if (o === '.') return t(op('+', this.printed(a), this.printed(b)), 'text');
    if (o === '+' && (ty(a) === 'text' || ty(b) === 'text') && this.from === 'java') return t(op('+', this.printed(a), this.printed(b)), 'text');
    [a, b] = [a, b].map((x) => ty(x) === 'char' ? call('code_of', [x], 'int') : x); const ints = ty(a) === 'int' && ty(b) === 'int', type = ints ? 'int' : isNumber(a) && isNumber(b) ? 'float' : undefined;
    if (ints && this.from !== 'php' && (o === '*' || o === '<<')) this.once('check', `${this.from === 'c' ? 'C' : 'Java'} whole numbers start again from the bottom when they grow too large. Omnifrax keeps the true number`);
    if (o === '/') return ints ? this.wholeDivide(a, b) : op('/', a, b); if (o === '%') return call('remainder', [a, b], type); if (o === '**') return t(op('^', a, b), type);
    if (o === '<<') return op('*', a, op('^', val(2), b)); if (o === '>>') return call('divide_floor', [a, op('^', val(2), b)], 'int'); if (o === '>>>') this.bad('>>> isn\'t supported');
    if ('&|^'.includes(o)) { if (ty(a) === 'bool') return op(o === '&' ? 'and' : o === '|' ? 'or' : 'is not', a, b); return call({ '&': 'bits_and', '|': 'bits_or', '^': 'bits_xor' }[o], [a, b], 'int'); }
    return op(o, a, b);
  }
  wholeDivide(a, b) { return call('divide_whole', [a, b], 'int'); }
  printed(e) { return e; }
  unary() {
    const o = this.now, line = o.line;
    if (o.k === 'op') {
      if (this.take('!')) return not(this.yes(this.unary())); if (this.take('-')) return minus(this.asNumber(this.unary())); if (this.take('+')) return this.unary(); if (this.is('~')) this.bad('~ isn\'t supported');
      if (this.is('++') || this.is('--')) { const from = this.i; this.i++; const e = this.place(this.unary()); return this.bump(e, o.v === '++' ? 1 : -1, true, this.between(from, this.i - 1), line); }
      if (this.is('&') || this.is('*')) this.bad(this.from === 'c' ? 'Pointers aren\'t supported' : `${o.v} isn't supported here`); if (this.take('@')) return this.unary();
      if (this.is('(')) { const c = this.cast(); if (c) return this.castTo(c, this.unary()); }
    }
    let e = this.after(this.atom());
    while ((this.is('++') || this.is('--')) && 'name' in e) { const s = this.now.v === '++' ? 1 : -1; this.i++; e = this.bump(this.place(e), s, false, `${e.name || ''}${s > 0 ? '++' : '--'}`, line); }
    return e;
  }
  castTo(type, e) { const y = ty(e); if (type === 'int') return y === 'char' ? call('code_of', [e], 'int') : y === 'int' ? e : call(y === 'text' ? 'to_whole' : 'whole', [e], 'int'); if (type === 'float') return 'value' in e && typeof e.value === 'number' ? float(e.value) : y === 'text' ? call('to_number', [e], 'float') : t({ ...e }, 'float'); if (type === 'char') return y === 'int' || y === 'unknown' ? call('letter_of', [e], 'char') : e; if (type === 'text') return this.printed(e) === e && y !== 'text' ? call('to_text', [e], 'text') : this.printed(e); return t({ ...e }, type || y); }
  cast() { return null; }
  args() { this.need('('); const l = []; while (!this.is(')')) { if (this.is('...')) this.bad('... in a call isn\'t supported'); l.push(this.arg()); if (!this.take(',')) break; } this.need(')'); return l; }
  arg() { return this.expr(); }
  number(s) { s = s.replaceAll('_', ''); if (/^0x/i.test(s)) return whole(BigInt(s.replace(/[lu]+$/i, ''))); const f = /[fFdD]$/.test(s) || /[.eE]/.test(s); s = s.replace(/[fFdDlLuU]+$/, ''); return f ? float(Number(s)) : /^0\d/.test(s) ? this.bad('Numbers in base 8 aren\'t supported') : whole(BigInt(s)); }
}

// ---------- Java ----------
const JTYPE = { int: 'int', long: 'int', short: 'int', byte: 'int', Integer: 'int', Long: 'int', double: 'float', float: 'float', Double: 'float', Float: 'float', Number: 'float', boolean: 'bool', Boolean: 'bool', String: 'text', CharSequence: 'text', char: 'char', Character: 'char', StringBuilder: 'builder', StringBuffer: 'builder', void: 'nothing', List: 'list', ArrayList: 'list', LinkedList: 'list', Collection: 'list', Iterable: 'list', Stack: 'list', Deque: 'list', ArrayDeque: 'list', Queue: 'list', Map: 'record', HashMap: 'record', LinkedHashMap: 'record', TreeMap: 'record', Set: 'set', HashSet: 'set', LinkedHashSet: 'set', TreeSet: 'set' };
export class Java extends Curly {
  constructor(s) { super(s.replace(/\r\n/g, '\n'), 'java'); }
  go() {
    this.t = this.read(this.source); this.i = 0; this.classes = {}; this.statics = new Set(); this.inners = {}; this.enums = new Set(); const mains = [], starts = [];
    for (let i = 0, d = 0; i < this.t.length; i++) { const x = this.t[i]; if (x.v === '{') d++; if (x.v === '}') d--; if (x.k === 'word' && ['class', 'record', 'enum', 'interface'].includes(x.v) && this.t[i + 1].k === 'word') this.classes[this.t[i + 1].v] = { fields: {}, methods: {}, statics: {} }; }
    this.scan();
    while (this.now.k !== 'eof') {
      const line = this.now.line, from = this.i;
      if (this.is('package') || this.is('import')) { const imp = this.is('import'); const s = this.skip(from); if (imp && !/^import\s+(static\s+)?java\.(util|lang|text|math)\b/.test(s)) this.note('gap', 'This file uses a package that wasn\'t converted', line, s); continue; }
      try { this.classOf(mains, starts); } catch (e) { if (!(e instanceof Halt)) throw e; this.gapStep(this.why(e.message), this.skip(from), line); }
    }
    this.logic.start = [...starts, ...mains];
  }
  /** First look: which methods and fields every class has, and their types. */
  scan() {
    for (let i = 0; i < this.t.length; i++) if (this.t[i].v === 'class' && this.classes[this.t[i + 1]?.v]) { let k = i + 2; while (this.t[k] && !['extends', '{'].includes(this.t[k].v)) k++; const b = this.t[k]?.v === 'extends' && this.classes[this.t[k + 1].v], c = this.classes[this.t[i + 1].v]; if (b && b !== c) for (const p of ['fields', 'methods']) Object.setPrototypeOf(c[p], b[p]); }
    for (let i = 0; i < this.t.length; i++) if (['class', 'record'].includes(this.t[i].v) && this.classes[this.t[i + 1]?.v]) { const c = this.classes[this.t[i + 1].v]; let k = i + 2, d = 0; while (this.t[k].v !== '{') k++; for (; k < this.t.length; k++) { const x = this.t[k]; if (x.v === '{') d++; else if (x.v === '}') { d--; if (!d) break; } else if (d === 1 && x.k === 'word' && this.t[k + 1].v === '(' ) { let b = k - 1, st = false; for (let j = b; j > i && !';{}'.includes(this.t[j].v); j--) if (this.t[j].v === 'static') st = true; const type = this.typeBack(b); (st ? c.statics : c.methods)[x.v] = type; let q = 0; do { if (this.t[k + 1].v === '(') q++; if (this.t[k + 1].v === ')') q--; k++; } while (q); } } } }
  typeBack(b) { if (this.t[b].v === ']') return ['list', this.typeBack(b - 2)[0]]; if (this.t[b].v === '>' || this.t[b].v === '>>') { let d = 0, k = b; do { if (this.t[k].v === '>') d++; if (this.t[k].v === '>>') d += 2; if (this.t[k].v === '<') d--; k--; } while (d > 0 && k > 0); const args = this.t.slice(k + 2, b).filter((x) => x.k === 'word').map((x) => JTYPE[x.v] || `kind:${x.v}`); return [JTYPE[this.t[k].v] || 'unknown', args.at(-1)]; } const n = this.t[b].v; return [JTYPE[n] || (this.classes[n] ? `kind:${n}` : 'unknown')]; }
  mods() { const m = new Set(); for (;;) { if (this.is('@')) { this.i++; this.word(); if (this.is('(')) { let d = 0; do { if (this.is('(')) d++; if (this.is(')')) d--; this.i++; } while (d); } continue; } if (this.now.k === 'word' && ['public', 'private', 'protected', 'static', 'final', 'abstract', 'synchronized', 'default', 'sealed', 'transient', 'volatile'].includes(this.now.v)) { m.add(this.now.v); this.i++; continue; } return m; } }
  /** Reads a type. Gives [kind, inner kind] or null, leaving the place unchanged. */
  type() {
    const from = this.i; if (this.now.k !== 'word') return null; if (this.is('var')) { this.i++; return ['']; } let n = this.word(); while (this.is('.') && this.look().k === 'word') { this.i++; n = this.word(); } let inside;
    if (this.is('<')) { const a = this.i; this.skipTypes(); const w = this.t.slice(a + 1, this.i - 1).filter((x) => x.k === 'word'); inside = w.length ? this.kindOf(w.at(-1).v) : undefined; if (this.t.slice(a + 1, this.i - 1).filter((x) => x.v === '<').length) inside = this.kindOf(w[JTYPE[n] === 'record' ? 1 : 0]?.v); } let kind = this.kindOf(n);
    while (this.is('[') && this.look().v === ']') { this.i += 2; inside = kind; kind = 'list'; } if (this.now.k !== 'word') { this.i = from; return null; } return [kind, inside];
  }
  kindOf(n) { return JTYPE[n] || (this.classes[n] ? `kind:${n}` : 'unknown'); }
  classOf(mains, starts) {
    this.mods(); const line = this.now.line, what = this.word(); if (what === 'interface') { const at = this.i - 1, s = this.skip(at); if (/\b(default|static)\b/.test(s)) { this.gapStep('Methods written in an interface aren\'t supported', s, line); } else this.note('info', 'An interface only lists what classes must have, so it was left out', line, this.line(line)); return; } if (!['class', 'record'].includes(what)) this.bad(`${cap(what)} isn't supported`); const n = this.word(), c = this.classes[n], k = { can: {} }, first = []; let parts = [];
    if (what === 'record') { this.need('('); while (!this.is(')')) { const ty_ = this.type(), p = this.word(); parts.push({ name: p, type: ty_[0] }); c.fields[p] = ty_[0]; this.take(','); } this.need(')'); k.create = { takes: parts.map((p) => this.id(p.name)), do: parts.map((p) => ({ set: { field: this.id(p.name), of: { name: 'my' } }, to: nm(this.id(p.name)) })) }; for (const p of parts) { k.can[this.id(p.name)] = null; c.methods[p.name] = [p.type]; } }
    if (this.is('<')) this.skipTypes(); if (this.take('extends')) this.builds(n, this.word(), line, this.line(line)); while (!this.is('{')) this.i++; this.need('{');
    if (Object.keys(c.methods).length || Object.keys(c.fields).length || !Object.keys(c.statics).length) this.kinds = true;
    this.cls = n; const seenMethods = {};
    // Fields first, wherever they stand in the class.
    const body = this.i; for (const pass of [1, 2]) { this.i = body; while (!this.is('}')) {
      const from = this.i, l = this.now.line;
      try {
        const m = this.mods(); if (this.take(';')) continue; if (this.is('class') || this.is('record') || this.is('interface') || this.is('enum')) { if (pass === 1) this.skip(from); else { const keep = this.cls; this.i = from; this.classOf(mains, starts); this.cls = keep; } continue; }
        if (this.is('{')) { if (pass === 2) this.bad('A start block in a class isn\'t supported'); this.skip(from); continue; }
        const make = this.now.v === n && this.look().v === '('; let ty_ = make ? ['nothing'] : null; if (this.is('<')) this.skipTypes(); if (make) this.i++; else { ty_ = this.type(); if (!ty_) this.bad('This part of a class isn\'t supported'); } const name = make ? n : this.word();
        if (make || this.is('(')) {
          if (pass === 1 || m.has('abstract')) { this.i = from; this.skip(from); if (pass === 2) this.note('info', `${name} has no steps here. Each class that builds on ${n} has its own`, l, this.line(l)); continue; }
          this.need('('); const params = []; while (!this.is(')')) { this.mods(); const p = this.type(); if (!p) this.bad('This way of taking values isn\'t supported'); if (this.is('...')) this.bad('... in the values a method takes isn\'t supported'); params.push({ name: this.word(), type: p[0], inside: p[1] }); if (!this.take(',')) break; } this.need(')'); if (this.take('throws')) while (!this.is('{')) this.i++;
          const st = m.has('static'), main = st && name === 'main', key = st ? `${n}.${name}` : `${n}#${name}`; if (seenMethods[key] && !make) this.note('gap', `${name} is written more than once with different values. Only the last one was kept`, l, this.line(l)); if (make && k.create && what === 'class') this.note('gap', `${n} can be made in more than one way. Only the last one was kept`, l, this.line(l)); seenMethods[key] = true;
          const f = this.inFunction(key, params, () => { params.forEach((p) => { this.find(p.name).inside = p.inside; }); this.fn.gives = ty_[0] === 'nothing' ? null : ty_[0]; this.need('{'); const out = []; while (!this.is('}')) out.push(...this.stmt()); this.need('}'); return out; }, { kind: st ? null : n, main, cls: n });
          if (main) { mains.push(...f.do.filter((s) => !s.share)); } else if (make) k.create = f; else if (st) { const id = this.fnId(n, name); this.logic.functions[id] = f; } else k.can[this.id(name)] = f; continue;
        }
        for (let nme = name; ; nme = this.word()) {
          let kind = ty_[0], inside = ty_[1]; while (this.is('[')) { this.i += 2; inside = kind; kind = 'list'; }
          if (pass === 1) { if (m.has('static')) { this.scopes[0].set(`${n}.${nme}`, { id: this.id(nme), type: kind, inside }); } else { c.fields[nme] = kind; (c.inside ||= {})[nme] = inside; } }
          const has = this.take('='); if (pass === 1) { let d = 0; while (d || !(this.is(',') || this.is(';'))) { if ('([{'.includes(this.now.v) && this.now.k === 'op') d++; if (')]}'.includes(this.now.v) && this.now.k === 'op') d--; this.i++; } }
          else { const zero = kind === 'int' ? val(0) : kind === 'float' ? float(0) : kind === 'bool' ? val(false) : val(null); const v = has ? this.is('{') ? this.list(inside) : this.fit(this.expr(), kind) : zero; if (m.has('static')) starts.push({ set: nm(this.id(nme)), to: v }); else first.push({ set: { field: this.id(nme), of: { name: 'my' } }, to: v }); }
          if (!this.take(',')) break;
        }
        this.need(';');
      } catch (e) { if (!(e instanceof Halt)) throw e; const s = this.skip(from); if (pass === 2) this.gapStep(this.why(e.message), s, l); }
    } }
    this.need('}'); for (const [m, f] of Object.entries(k.can)) if (!f) k.can[m] = { takes: [], do: [{ give: { field: m, of: { name: 'my' } } }] };
    this.startWith(k, first); if (k.create || Object.keys(k.can).length || this.bases[n]) this.logic.kinds[this.id(n)] = k; else if (!Object.keys(c.statics).length) this.logic.kinds[this.id(n)] = k;
  }
  fnId(c, n) { const others = Object.entries(this.classes).filter(([k, v]) => k !== c && v.statics[n]); return this.id(others.length && !this.classes[c].statics.main ? `${c}_${n}` : n); }
  isType() { const from = this.i, r = this.type(); const ok = r && this.now.k === 'word' && ['=', ';', ':', ',', '['].includes(this.look().v); this.i = from; return ok; }
  local() {
    const from = this.i; this.take('final'); if (!this.isType()) { this.i = from; return null; } const [kind, inside] = this.type(), out = [];
    do { const n = this.word(); let k = kind, i = inside; while (this.is('[')) { this.i += 2; i = k; k = 'list'; } if (!this.take('=')) { const v = this.declare(n, k); v.inside = i; out.push({ set: nm(v.id), to: k === 'builder' ? val('') : val(null) }); continue; }
      out.push(...this.withHoist(() => { const e = this.is('{') ? this.list(i) : this.expr(); const v = this.declare(n, k || ty(e)); v.type = k || ty(e); v.inside = i || inner.get(e); return [{ set: nm(v.id), to: this.fit(e, k) }]; })); } while (this.take(',')); return out;
  }
  list(kind) { this.need('{'); const l = []; while (!this.is('}')) { l.push(this.is('{') ? this.list() : this.fit(this.expr(), kind)); if (!this.take(',')) break; } this.need('}'); return of(t({ list: l }, 'list'), kind || (l[0] && ty(l[0]))); }
  forEach() { const from = this.i; this.take('final'); const k = this.type(); if (!k || this.look().v !== ':') { this.i = from; return null; } const n = this.word(); this.need(':'); const list = this.expr(); this.need(')'); const v = this.declare(n, k[0] || inner.get(list)); v.inside = k[1]; if (ty(list) === 'entries') v.type = 'entry'; return [{ for: v.id, in: list, do: this.block() }]; }
  cast() { const a = this.look(), b = this.look(2); if (a.k === 'word' && b.v === ')' && (['int', 'long', 'short', 'byte', 'double', 'float', 'char', 'boolean'].includes(a.v) || (/^[A-Z]/.test(a.v) && (this.classes[a.v] || JTYPE[a.v]) && (this.look(3).k !== 'op' || this.look(3).v === '(')))) { this.i += 3; return this.kindOf(a.v); } return null; }
  printed(e) { const y = ty(e); return y === 'float' ? call('as_decimal', [e], 'text') : ['list', 'record', 'set', 'nothing', 'unknown'].includes(y) || ('value' in e && e.value === null) ? call('old_text', [e, val('java')], 'text') : y.startsWith('kind:') && this.classes[y.slice(5)]?.methods.toString ? t({ method: 'toString', on: e, with: [] }, 'text') : e; }
  lambda() { // (a, b) -> value, or x -> value
    const from = this.i, p = []; if (this.take('(')) { while (!this.is(')')) { if (this.now.k !== 'word') { this.i = from; return null; } p.push(this.word()); if (!this.take(',') && !this.is(')')) { this.i = from; return null; } } this.i++; } else if (this.now.k === 'word' && this.look().v === '->') p.push(this.word()); else return null;
    if (!this.take('->')) { this.i = from; return null; } if (this.is('{')) this.bad('Functions of more than one line inside a call aren\'t supported'); return p;
  }
  fnValue(types = []) {
    if (this.now.k === 'word' && this.look().v === '::') { const c = this.word(); this.i++; const m = this.word(); const x = nm('x', types[0]); this.scopes.push(new Map([['x', { id: 'x', type: types[0] || 'unknown' }]])); const keep = [this.t, this.i]; let r; if (m === 'new') this.bad('::new isn\'t supported'); if (this.classes[c]?.statics[m]) r = call(this.fnId(c, m), [x], this.classes[c].statics[m][0]); else if (['Integer', 'Double', 'String', 'Math', 'Character'].includes(c) && !['toUpperCase', 'toLowerCase', 'length', 'trim', 'intValue', 'doubleValue'].includes(m)) { if (m === 'compare' || m === 'sum') this.bad(`${c}::${m} isn't supported here`); r = this.stat(c, m, [x]); } else r = this.on(nm('x', c === 'String' ? 'text' : this.classes[c] ? `kind:${c}` : types[0]), m, []); [this.t, this.i] = keep; this.scopes.pop(); return t({ given: ['x'], give: r }, 'function'); }
    const p = this.lambda(); if (!p) this.bad('This way of handing over a function isn\'t supported'); this.push(); const given = p.map((n, i) => this.declare(n, types[i]).id), give = this.expr(); this.pop(); return t({ given, give }, 'function');
  }
  atom() {
    const x = this.now; if (x.k === 'num') { this.i++; return this.number(x.v); }
    if (x.k === 'str') { this.i++; if (x.v.startsWith('"""')) this.bad('Text blocks aren\'t supported'); const s = unescape(x.v.slice(1, -1)); return x.v[0] === "'" ? t({ value: s }, 'char') : val(s); }
    if (this.take('(')) { const e = this.expr(); this.need(')'); return e; } if (x.k !== 'word') this.bad(`didn't expect ${x.v || 'the end'}`);
    if (x.v === 'new') return this.make(); if (this.look().v === '->') this.bad('This way of handing over a function isn\'t supported'); this.i++;
    if (x.v === 'true' || x.v === 'false') return val(x.v === 'true'); if (x.v === 'null') return val(null); if (x.v === 'this') { if (this.is('(')) this.bad('this(...) isn\'t supported'); return nm('my', `kind:${this.fn.kind}`); } if (x.v === 'super') { if (this.is('(')) return this.parentCall('create', this.args()); this.need('.'); const m = this.word(); if (!this.is('(')) return t({ field: this.id(m), of: nm('my', `kind:${this.fn.kind}`) }, this.classes[this.fn.kind]?.fields[m]); const c = this.classes[this.bases[this.fn.kind]?.base]; return t(this.parentCall(m, this.args()), c?.methods[m]?.[0]); }
    if (this.is('(')) { const c = this.classes[this.cls]; if (c.statics[x.v]) { const a = this.args(); return of(call(this.fnId(this.cls, x.v), a, c.statics[x.v][0]), c.statics[x.v][1]); } if (c.methods[x.v]) return of(t({ method: this.id(x.v), on: nm('my', `kind:${this.cls}`), with: this.args() }, c.methods[x.v][0]), c.methods[x.v][1]); this.bad(`Omnifrax has no match for ${x.v}()`); }
    const v = this.find(x.v); if (v) return of(nm(v.id, v.type), v.inside); const c = this.classes[this.cls]; if (this.fn?.kind && x.v in c.fields) return of(t({ field: this.id(x.v), of: nm('my', `kind:${this.cls}`) }, c.fields[x.v]), c.inside?.[x.v]); const s = this.scopes[0].get(`${this.cls}.${x.v}`) || Object.keys(this.classes).map((k) => this.scopes[0].get(`${k}.${x.v}`)).find(Boolean); if (s) { if (this.fn && !this.fn.main) this.fn.reads = true; return Object.assign(of(nm(s.id, s.type), s.inside)); }
    if (this.classes[x.v] || /^[A-Z]/.test(x.v)) return { outer: x.v, value: null }; return this.bad(`${x.v} comes from outside this code, which isn't supported`);
  }
  place(e) { if ('name' in e && this.fn && !this.fn.main) for (const [k, s] of this.scopes[0]) if (s.id === e.name && ![...this.scopes.slice(1)].some((m) => [...m.values()].some((v) => v.id === e.name))) this.fn.shares.add(k); return super.place(e); }
  make() {
    this.i++; let n = this.word(); while (this.take('.')) n = this.word(); let inside; if (this.is('<')) { const a = this.i; this.skipTypes(); const w = this.t.slice(a + 1, this.i - 1).filter((x) => x.k === 'word'); inside = w.length ? this.kindOf(w.at(-1).v) : undefined; }
    if (this.is('[')) { const sizes = []; while (this.is('[')) { this.i++; if (this.is(']')) sizes.push(null); else sizes.push(this.expr()); this.need(']'); } const k = this.kindOf(n); if (this.is('{')) return this.list(sizes.length === 1 ? k : 'list'); const zero = k === 'int' ? val(0) : k === 'float' ? float(0) : k === 'bool' ? val(false) : k === 'char' ? val('\0') : val(null); return of(t(sizes.reverse().reduce((e, s) => s ? call('fill', [e, s], 'list') : val(null), zero), 'list'), sizes.length === 1 ? k : 'list'); }
    if (this.classes[n]) return t({ new: this.id(n), with: this.args() }, `kind:${n}`); const a = this.args(), k = JTYPE[n]; if (this.is('{')) this.bad('A class written inside a statement isn\'t supported');
    if (n === 'Scanner') return { scanner: true, value: null }; if (k === 'builder' ) return t(a.length ? (ty(a[0]) === 'text' ? a[0] : val('')) : val(''), 'builder'); if (k === 'text') return a[0] || val('');
    if (k === 'list' || k === 'set') return of(a.length && !isNumber(a[0]) ? call(k === 'set' ? 'unique' : 'copy', a, k) : t({ list: [] }, k), inside || inner.get(a[0])); if (k === 'record') { if (n === 'TreeMap') this.once('check', 'A TreeMap keeps its names in order. Omnifrax keeps them in the order they were added'); if (n === 'HashMap') this.once('check', 'A HashMap lists its names in an order of its own. Omnifrax keeps the order they were added'); return of(a.length ? call('copy', a, 'record') : t({ record: [] }, 'record'), inside); }
    return this.bad(`Omnifrax has no match for new ${n}`);
  }
  after(e) {
    for (;;) {
      if (this.take('[')) { const at = this.expr(); this.need(']'); const k = inner.get(e); e = t({ item: e, at }, k || undefined); continue; }
      if (!this.is('.')) return e; this.i++; if (this.is('<')) this.skipTypes(); const m = this.word();
      if (e.outer) { if (this.is('(')) { const c = this.classes[e.outer]; if (c) { if (!c.statics[m]) this.bad(`Omnifrax has no match for ${e.outer}.${m}()`); e = of(call(this.fnId(e.outer, m), this.args(), c.statics[m][0]), c.statics[m][1]); } else e = this.stat(e.outer, m); continue; }
        if (e.outer === 'System' && m === 'out') { this.need('.'); const w = this.word(); const a = this.args(); return { step: this.print(w, a), value: null }; } if (e.outer === 'System') this.bad(`System.${m} isn't supported`); if (e.outer === 'Math') { e = val(m === 'PI' ? Math.PI : Math.E); continue; } const lim = { 'Integer.MAX_VALUE': 2147483647, 'Integer.MIN_VALUE': -2147483648, 'Double.MAX_VALUE': Number.MAX_VALUE }[`${e.outer}.${m}`]; if (lim !== undefined) { e = val(lim); continue; } if (e.outer === 'Long') { e = whole(m === 'MAX_VALUE' ? '9223372036854775807' : '-9223372036854775808'); continue; }
        const s = this.scopes[0].get(`${e.outer}.${m}`); if (!s) this.bad(`${e.outer}.${m} isn't supported`); e = of(nm(s.id, s.type), s.inside); continue; }
      if (this.is('(')) { e = this.on(e, m); if (e.step) return e; continue; }
      if (m === 'length') { e = call('length', [e], 'int'); continue; } const c = ty(e).startsWith('kind:') ? this.classes[ty(e).slice(5)] : null; e = of(t({ field: this.id(m), of: e }, c?.fields[m]), c?.inside?.[m]);
    }
  }
  print(w, a) {
    if (w === 'println') return a.length ? { show: [this.printed(a[0])] } : { show: [val('')] }; if (w === 'print') { const e = this.printed(a[0]); return { write: [e] }; } if (w === 'printf' || w === 'format') return showFormat(...this.formats(a)); return this.bad(`System.out.${w} isn't supported`);
  }
  formats(a) { let p = a[0]; if (!('value' in p)) this.bad('A format that isn\'t written out isn\'t supported'); let s = p.value.replaceAll('%n', '\n'); const list = a.slice(1); let k = 0; const marks = [...s.matchAll(/%([-+ 0,#]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])/g)]; for (const m of marks) { if (m[4] === '%') continue; const e = list[k]; if (m[4] === 'f' && e) { const v = call('decimals_written', [e, val(Number(m[3] ?? 6))], 'text'); list[k] = m[1].includes(',') ? call('with_commas', [v], 'text') : v; if (m[1].includes('0') || m[1].includes('+')) this.bad(`The format ${m[0]} isn't supported`); s = s.replace(m[0], `%${m[1].includes('-') ? '-' : ''}${m[2] || ''}s`); } else if (m[4] === 's' && e) list[k] = this.printed(e); k++; } return [val(s), list]; }
  stat(c, m, given) {
    const a = given || this.args(), y = ty(a[0] || val(null)); const M = { sqrt: ['square_root', 'float'], floor: ['floor', 'float'], ceil: ['ceiling', 'float'], abs: ['abs', y], log: ['log', 'float'], log10: ['log10', 'float'], exp: ['exp', 'float'], sin: ['sine', 'float'], cos: ['cosine', 'float'], tan: ['tangent', 'float'], atan: ['arc_tangent', 'float'], round: ['round_half_up', 'int'], signum: ['sign', 'float'], floorMod: ['modulo', 'int'], floorDiv: ['divide_floor', 'int'], min: ['smallest', a.map(ty).reduce(mix, y)], max: ['largest', a.map(ty).reduce(mix, y)] };
    if (c === 'Math') { if (m === 'pow') return t(op('^', ...a), 'float'); if (m === 'random') { this.note('check', 'This uses chance, so old and new can\'t be compared by their output', this.now.line); return call('random', [], 'float'); } if (Object.hasOwn(M, m)) return call(M[m][0], a, M[m][1]); }
    const k = `${c}.${m}`;
    if (['Integer.parseInt', 'Integer.valueOf', 'Long.parseLong'].includes(k)) return y === 'int' ? a[0] : call('to_whole', a, 'int'); if (['Double.parseDouble', 'Double.valueOf'].includes(k)) return y === 'text' ? call('to_number', a, 'float') : t({ ...a[0] }, 'float'); if (['String.valueOf', 'Integer.toString', 'Double.toString', 'Long.toString', 'Character.toString', 'Objects.toString'].includes(k)) { const p = this.printed(a[0]); return ty(p) === 'text' ? p : call('to_text', [p], 'text'); }
    if (k === 'String.format') { const [p, l] = this.formats(a); return call('format', [p, ...l], 'text'); } if (k === 'String.join') return call('join', [a.length === 2 ? a[1] : { list: a.slice(1) }, a[0]], 'text');
    if (k === 'Arrays.toString' || k === 'Arrays.deepToString') { const i = inner.get(a[0]); return i === 'float' ? op('+', op('+', val('['), call('join', [call('map', [a[0], { given: ['x'], give: call('as_decimal', [nm('x')]) }]), val(', ')], 'text')), val(']')) : call('old_text', [a[0], val('java')], 'text'); }
    if (['Arrays.asList', 'List.of', 'Set.of'].includes(k)) return of(a.length === 1 && y === 'list' ? a[0] : t({ list: a }, c === 'Set' ? 'set' : 'list'), a.length ? a.map(ty).reduce(mix) : undefined); if (k === 'Map.of') return of(t({ record: a.flatMap((x, i) => i % 2 ? [] : [{ key: x, value: a[i + 1] }]) }, 'record'), a[1] && ty(a[1])); if (k === 'Arrays.sort' || k === 'Collections.sort') { if (a.length > 1) this.bad('Sorting with a comparison isn\'t supported here'); return { step: { run: call('sort', a) }, value: null }; }
    if (k === 'Collections.reverse') return { step: { run: call('reverse', a) }, value: null }; if (k === 'Collections.max' || k === 'Collections.min') return call(m === 'max' ? 'largest' : 'smallest', a, inner.get(a[0])); if (k === 'Arrays.fill') return { step: { for: 'place', in: call('range', [call('length', [a[0]])]), do: [{ set: { item: a[0], at: nm('place') }, to: a[1] }] }, value: null }; if (k === 'Arrays.copyOf') this.bad('Arrays.copyOf isn\'t supported');
    if (c === 'Character') { const w = { isDigit: 'is_digits', isLetter: 'is_letters', isLetterOrDigit: 'is_letters_or_digits', isUpperCase: 'is_capitals', isLowerCase: 'is_small_letters', isWhitespace: 'is_spaces', toUpperCase: 'upper', toLowerCase: 'lower' }[m]; if (w) return call(w, a, m.startsWith('to') ? 'char' : 'bool'); if (m === 'getNumericValue') return call('to_whole', a, 'int'); }
    if (k === 'System.exit') return { step: { stop: 'program' }, value: null }; if (k === 'System.currentTimeMillis' || k === 'System.nanoTime') { this.note('check', 'This uses the time, so old and new can\'t be compared by their output', this.now.line); return call('now', [], 'int'); } if (k === 'Integer.compare') this.bad('Integer.compare isn\'t supported here');
    return this.bad(`Omnifrax has no match for ${k}()`);
  }
  on(o, m, given) {
    const y = ty(o), inside = inner.get(o), step = (w, ...a) => ({ step: { run: call(w, a) }, value: null });
    if (o.scanner || y === 'unknown' && o.name && this.find(o.name)?.type === 'scanner') { this.args(); if (m === 'close') return { touched: true, step: [], value: null }; return m === 'nextLine' || m === 'next' ? call('ask', [], 'text') : m === 'nextInt' || m === 'nextLong' ? call('to_whole', [call('ask', [], 'text')], 'int') : m === 'nextDouble' ? call('to_number', [call('ask', [], 'text')], 'float') : this.bad(`Scanner.${m} isn't supported`); }
    if (['removeIf', 'forEach', 'sort', 'stream', 'computeIfAbsent', 'merge', 'computeIfPresent'].includes(m)) return this.many(o, m, inside);
    const a = given || this.args();
    if (y.startsWith('kind:')) { const c = this.classes[y.slice(5)]; if (!c.methods[m]) this.bad(`Omnifrax has no match for .${m}()`); return of(t({ method: this.id(m), on: o, with: a }, c.methods[m][0]), c.methods[m][1]); }
    if (y === 'builder') { if (m === 'append') { let to = op('+', o, this.printed(a[0])); while (this.is('.') && this.look().v === 'append') { this.i += 2; to = op('+', to, this.printed(this.args()[0])); } return { step: { set: this.place(o), to: t(to, 'text') }, value: null }; } if (m === 'toString') return t({ ...o }, 'text'); if (m === 'reverse') { const r = call('reversed', [o], 'builder'); return 'name' in o && this.is(';') ? { step: { set: o, to: r }, value: null } : r; } if (m === 'length') return call('length', [o], 'int'); if (m === 'charAt') return t({ item: o, at: a[0] }, 'char'); if (m === 'setLength' && a[0].value === 0) return { step: { set: o, to: val('') }, value: null }; this.bad(`Omnifrax has no match for .${m}() on a StringBuilder`); }
    if (m === 'getMessage' || m === 'toString' && y === 'text') return t({ ...o }, 'text'); if (m === 'toString') return this.printed(o); if (m === 'equals') return op('is', o, a[0]); if (m === 'intValue') return call('whole', [o], 'int'); if (m === 'doubleValue') return t({ ...o }, 'float');
    if (y === 'text' || y === 'char') { const w = { length: ['length', 'int'], toUpperCase: ['upper', 'text'], toLowerCase: ['lower', 'text'], trim: ['trim', 'text'], strip: ['trim', 'text'], contains: ['contains', 'bool'], startsWith: ['starts_with', 'bool'], endsWith: ['ends_with', 'bool'], indexOf: ['position', 'int'], lastIndexOf: ['last_position', 'int'], substring: ['part', 'text'], replace: ['replace', 'text'], repeat: ['repeat_text', 'text'], toCharArray: ['letters', 'list'], concat: null }[m]; if (w) return of(call(w[0], [o, ...a], w[1]), m === 'toCharArray' ? 'char' : undefined); if (m === 'charAt') return t({ item: o, at: a[0] }, 'char'); if (m === 'isEmpty' || m === 'isBlank') return op('is', m === 'isBlank' ? call('trim', [o], 'text') : o, val('')); if (m === 'equalsIgnoreCase') return op('is', call('lower', [o], 'text'), call('lower', a, 'text')); if (m === 'split' && a.length === 1 && typeof a[0].value === 'string') { const s = a[0].value; if (s === '\\s+' || s === ' +') return of(call('split', [o], 'list'), 'text'); const p = s.replace(/\\\\?([.|])/g, '$1'); if (/^[^.*+?^${}()|[\]\\]*$/.test(s) || p !== s) return of(call('split', [o, val(p)], 'list'), 'text'); this.bad('This text pattern isn\'t supported'); } this.bad(`Omnifrax has no match for .${m}() on text`); }
    if (y === 'entry') { if (m === 'getKey') return t({ item: o, at: val(0) }, undefined); if (m === 'getValue') return t({ item: o, at: val(1) }, this.find(o.name)?.inside); }
    if (y === 'record') { if (m === 'put') return { step: { set: { item: o, at: a[0] }, to: this.fit(a[1], inside) }, value: null }; if (m === 'get') return of(t(call('value_or', [o, a[0]]), inside), undefined); if (m === 'getOrDefault') return t(call('value_or', [o, ...a]), inside); if (m === 'containsKey') return call('has_key', [o, ...a], 'bool'); if (m === 'keySet') return call('keys', [o], 'list'); if (m === 'values') return of(call('values', [o], 'list'), inside); if (m === 'entrySet') return of(call('entries', [o], 'entries'), inside); if (m === 'size') return call('length', [o], 'int'); if (m === 'isEmpty') return op('is', call('length', [o], 'int'), val(0)); if (m === 'remove') return step('remove_key', o, a[0]); if (m === 'clear') return step('empty', o); this.bad(`Omnifrax has no match for .${m}() on a Map`); }
    if (['list', 'set'].includes(y)) {
      if (y === 'set' && m === 'add') return { step: { if: [{ when: not(op('in', a[0], o)), do: [{ run: call('add', [o, a[0]]) }] }] }, value: null }; const f = (e) => this.fit(e, inside);
      switch (m) { case 'add': case 'addLast': case 'offer': return a.length === 2 ? step('insert_at', o, a[0], f(a[1])) : step('add', o, f(a[0])); case 'push': return this.source.match(/new\s+(?:java\.util\.)?Stack\b/) ? step('add', o, f(a[0])) : step('insert_at', o, val(0), f(a[0])); case 'addAll': return step('add_all', o, a[0]); case 'get': return t({ item: o, at: a[0] }, inside); case 'set': return { step: { set: { item: o, at: a[0] }, to: f(a[1]) }, value: null }; case 'size': return call('length', [o], 'int'); case 'isEmpty': case 'empty': return op('is', call('length', [o], 'int'), val(0)); case 'contains': return op('in', a[0], o); case 'indexOf': return call('position', [o, a[0]], 'int'); case 'clear': return step('empty', o);
        case 'remove': if (!a.length) return call('remove_first', [o], inside); return ty(a[0]) === 'int' && y === 'list' ? call('remove_at', [o, a[0]], inside) : { step: { if: [{ when: op('in', a[0], o), do: [{ run: call('remove_value', [o, a[0]]) }] }] }, value: null }; case 'removeLast': case 'pollLast': return call('remove_last', [o], inside); case 'removeFirst': case 'poll': case 'pollFirst': return call('remove_first', [o], inside); case 'pop': return call(this.source.match(/new\s+(?:java\.util\.)?Stack\b/) ? 'remove_last' : 'remove_first', [o], inside); case 'peek': case 'peekFirst': case 'getFirst': return t({ item: o, at: this.source.match(/new\s+(?:java\.util\.)?Stack\b/) && m === 'peek' ? val(-1) : val(0) }, inside); case 'peekLast': case 'getLast': return t({ item: o, at: val(-1) }, inside); case 'subList': return of(call('part', [o, ...a], 'list'), inside); default: this.bad(`Omnifrax has no match for .${m}() on a list`); }
    }
    return this.bad(`Omnifrax has no match for .${m}()`);
  }
  many(o, m, inside) {
    if (m === 'forEach') { this.need('('); if (ty(o) === 'record') this.bad('forEach on a Map isn\'t supported'); const from = this.i; const p = this.lambda(); if (!p) { this.i = from; if (this.is('System')) { this.i += 5; this.need(')'); return { step: { for: 'x', in: o, do: [{ show: [this.printed(nm('x', inside))] }] }, value: null }; } this.bad('This forEach isn\'t supported'); } this.push(); const v = this.declare(p[0], inside), d = this.change(); this.pop(); this.need(')'); return { step: { for: v.id, in: o, do: d }, value: null }; }
    if (m === 'stream') { this.need('('); this.need(')'); return this.stream(o, inside); } this.need('('); if (m === 'removeIf') { const f = this.fnValue([inside]); this.need(')'); return { step: { set: this.place(o), to: call('filter', [o, { given: f.given, give: not(f.give) }], ty(o)) }, value: null }; }
    if (m === 'sort') { const s = this.comparator(inside); this.need(')'); return { step: { run: call('sort', [o, ...s]) }, value: null }; }
    if (m === 'merge') { const k = this.expr(); this.need(','); const v = this.expr(); this.need(','); const a = this.t.slice(this.i, this.i + 3).map((x) => x.v).join(''); if (a !== 'Integer::sum' && a !== 'Double::sum') this.bad('This merge isn\'t supported'); this.i += 3; this.need(')'); return { step: { set: { item: o, at: k }, to: op('+', t(call('value_or', [o, k, val(0)]), inside), v) }, value: null }; } return this.bad(`Omnifrax has no match for .${m}()`);
  }
  comparator(inside) {
    if (this.is('null')) { this.i++; return []; } if (this.is('Comparator') || this.is('Collections')) { this.i++; this.need('.'); const w = this.word(); if (w === 'naturalOrder') { this.args(); return []; } if (w === 'reverseOrder') { this.args(); return [val(null), val(true)]; } if (/^comparing(Int|Double|Long)?$/.test(w)) { this.need('('); const f = this.fnValue([inside]); this.need(')'); if (this.take('.')) { if (this.word() !== 'reversed') this.bad('Sorting by more than one thing isn\'t supported'); this.args(); return [f, val(true)]; } return [f]; } }
    const f = this.fnValue([inside, inside]), [a, b] = f.given, e = f.give; if (!('do' in e) || e.do !== '-') this.bad('This sort isn\'t supported'); const s = (x, n) => JSON.parse(JSON.stringify(x).replaceAll(`{"name":"${n}"}`, '{"name":"x"}')); if (JSON.stringify(s(e.left, a)) === JSON.stringify(s(e.right, b))) return [{ given: ['x'], give: s(e.left, a) }]; if (JSON.stringify(s(e.left, b)) === JSON.stringify(s(e.right, a))) return [{ given: ['x'], give: s(e.left, b) }, val(true)]; return this.bad('This sort isn\'t supported');
  }
  stream(e, k) {
    while (this.take('.')) { const m = this.word(); this.need('('); let f; switch (m) {
      case 'filter': f = this.fnValue([k]); e = call('filter', [e, f], 'list'); break; case 'map': case 'mapToInt': case 'mapToDouble': case 'mapToObj': f = this.fnValue([k]); k = ty(f.give) === 'unknown' ? undefined : ty(f.give); e = call('map', [e, f], 'list'); break; case 'boxed': break; case 'distinct': e = call('unique', [e], 'list'); break; case 'sorted': e = call('sorted', [e, ...(this.is(')') ? [] : this.comparator(k))], 'list'); break; case 'limit': e = call('part', [e, val(0), this.expr()], 'list'); break; case 'skip': e = call('part', [e, this.expr()], 'list'); break;
      case 'sum': this.need(')'); return call('sum', [e], k); case 'count': this.need(')'); return call('length', [e], 'int'); case 'anyMatch': f = this.fnValue([k]); this.need(')'); return call('any', [e, f], 'bool'); case 'allMatch': f = this.fnValue([k]); this.need(')'); return call('all', [e, f], 'bool'); case 'toList': case 'toArray': this.need(')'); return of(e, k); case 'reduce': { const s = this.expr(); this.need(','); const a = this.t.slice(this.i, this.i + 3).map((x) => x.v).join(''); if (a === 'Integer::sum') { this.i += 3; this.need(')'); return op('+', s, call('sum', [e], k)); } f = this.fnValue([ty(s), k]); this.need(')'); return call('reduce', [e, f, s], ty(s)); }
      case 'collect': { this.need('Collectors'); this.need('.'); const w = this.word(), a = this.args(); this.need(')'); if (w === 'toList') return of(e, k); if (w === 'toSet') return of(call('unique', [e], 'set'), k); if (w === 'joining') return call('join', [e, a[0] || val('')], 'text'); return this.bad(`Collectors.${w} isn't supported`); } default: this.bad(`Omnifrax has no match for .${m}() on a stream`);
    } this.need(')'); } return this.bad('This stream isn\'t supported');
  }
}

// ---------- C ----------
const CTYPE = { int: 'int', long: 'int', short: 'int', unsigned: 'int', signed: 'int', size_t: 'int', char: 'char', float: 'float', double: 'float', void: 'nothing', bool: 'bool', _Bool: 'bool' };
export class C extends Curly {
  constructor(s) { super(s.replace(/\r\n/g, '\n').replace(/\\\n/g, ' '), 'c'); }
  go() {
    let src = this.source; const defines = []; src = src.replace(/^[ \t]*#[ \t]*(\w+)([^\n]*)/gm, (all, w, rest) => { if (w === 'include') { const f = rest.trim(); if (!/<(stdio|stdlib|string|math|stdbool|ctype|limits|stdint)\.h>/.test(f)) defines.push(['gap', f]); } else if (w === 'define') defines.push(['define', rest.trim()]); else defines.push(['gap', all.trim()]); return ' '.repeat(all.length); });
    this.t = this.read(src); this.i = 0; this.gives_ = {}; const starts = [];
    for (let i = 0, d = 0; i < this.t.length; i++) { if (this.t[i].v === '{') d++; if (this.t[i].v === '}') d--; if (!d && this.t[i].k === 'word' && this.t[i + 1].v === '(' && i) { let k = i - 1, star = false; while (this.t[k].v === '*') { star = true; k--; } this.gives_[this.t[i].v] = star ? (CTYPE[this.t[k].v] === 'char' ? 'text' : 'pointer') : CTYPE[this.t[k].v] || 'unknown'; } }
    for (const [k, s] of defines) { if (k === 'gap') { this.note('gap', 'This line for the C preprocessor isn\'t supported', undefined, s); continue; } const m = /^(\w+)\s+(.+?)(?:\/\/.*|\/\*.*)?$/.exec(s); const keep = [this.t, this.i, this.source]; try { if (!m) throw new Halt('This #define isn\'t supported'); this.source = m[2]; this.t = this.read(m[2]); this.i = 0; const e = this.expr(); if (this.now.k !== 'eof') throw new Halt('This #define isn\'t supported'); starts.push({ set: nm(this.declare(m[1], ty(e)).id), to: e }); } catch (e) { if (!(e instanceof Halt)) throw e; this.note('gap', 'This #define isn\'t supported', undefined, `#define ${s}`); } [this.t, this.i, this.source] = keep; }
    let main = []; while (this.now.k !== 'eof') {
      const from = this.i, line = this.now.line;
      try {
        if (this.is('typedef') || this.is('struct') || this.is('union') || this.is('enum')) this.bad(`${this.now.v} isn't supported`); const k = this.type(); if (!k) this.bad(`didn't expect ${this.now.v}`); const n = this.word();
        if (!this.is('(')) { this.i = from; starts.push(...this.local()); this.need(';'); continue; }
        this.i++; const params = []; while (!this.is(')')) { const p = this.type(); if (this.is(')') && p[0] === 'nothing') break; if (p[0] === 'pointer') this.bad('Pointers aren\'t supported'); const name = this.word(); let kind = p[0], inside; while (this.take('[')) { while (!this.is(']')) this.i++; this.i++; inside = kind; kind = kind === 'char' ? 'text' : 'list'; } params.push({ name, type: kind, inside }); if (!this.take(',')) break; } this.need(')'); if (this.take(';')) continue;
        const f = this.inFunction(n, params, () => { params.forEach((p) => { this.find(p.name).inside = p.inside; }); this.fn.gives = k[0] === 'nothing' ? null : k[0]; this.need('{'); const out = []; while (!this.is('}') && this.now.k !== 'eof') out.push(...this.stmt()); this.need('}'); return out; }, { main: n === 'main' }); if (n === 'main') main = f.do.filter((s) => !s.share); else this.logic.functions[this.id(n)] = f;
      } catch (e) { if (!(e instanceof Halt)) throw e; this.gapStep(this.why(e.message), this.skip(from), line); }
    }
    if (main.at(-1)?.stop === 'program') main.pop(); this.logic.start = [...starts, ...main];
  }
  type() { const from = this.i; let k = null; while (this.now.k === 'word' && (CTYPE[this.now.v] || ['const', 'static', 'register', 'extern', 'inline'].includes(this.now.v))) { const y = CTYPE[this.now.v]; if (y) k = k && k !== 'int' ? k : y; this.i++; } if (!k) { this.i = from; return null; } let star = 0; while (this.take('*')) star++; if (star) k = k === 'char' && star === 1 ? 'text' : 'pointer'; return [k]; }
  local() {
    if (this.is('struct') || this.is('FILE')) this.bad(`${this.now.v} isn't supported`); const k = this.type(); if (!k) return null; const out = []; let kind = k[0];
    do { if (this.is('*')) this.bad('Pointers aren\'t supported'); const n = this.word(), sizes = []; while (this.take('[')) { sizes.push(this.is(']') ? null : this.expr()); this.need(']'); } if (kind === 'pointer') this.bad('Pointers aren\'t supported');
      if (sizes.length) { const text = kind === 'char' && sizes.length === 1; const v = this.declare(n, text ? 'text' : 'list'); v.inside = sizes.length > 1 ? 'list' : kind; v.deep = kind; const zero = () => kind === 'float' ? float(0) : kind === 'char' ? val('') : val(0); let e; if (this.take('=')) { if (text) { e = this.is('{') ? this.bad('Text as a list of letters isn\'t supported') : this.expr(); } else { e = this.list(kind); if (sizes[0]?.value > e.list.length && e.list.length <= 1000 && sizes[0].value <= 1000) { while (e.list.length < sizes[0].value) e.list.push(sizes.length > 1 ? { list: Array.from({ length: sizes[1].value }, zero) } : zero()); } } } else e = text ? val('') : sizes.slice().reverse().reduce((x, s) => call('fill', [x, s], 'list'), zero()); out.push({ set: nm(v.id), to: e }); continue; }
      if (!this.take('=')) { const v = this.declare(n, kind); out.push({ set: nm(v.id), to: kind === 'int' ? val(0) : kind === 'float' ? float(0) : kind === 'text' || kind === 'char' ? val('') : val(false) }); continue; }
      out.push(...this.withHoist(() => { const e = this.expr(), v = this.declare(n, kind); return [{ set: nm(v.id), to: this.fit(e, kind) }]; })); } while (this.take(',')); return out;
  }
  list(k) { this.need('{'); const l = []; while (!this.is('}')) { l.push(this.is('{') ? this.list(k) : this.fit(this.expr(), k)); if (!this.take(',')) break; } this.need('}'); return t({ list: l }, 'list'); }
  cast() { const from = this.i; this.i++; const k = this.type(); if (k && this.take(')')) return k[0]; this.i = from; return null; }
  yes(e) { return ty(e) === 'char' ? op('is not', e, val('')) : e; }
  place(e) { if ('name' in e && this.fn && !this.fn.main) for (const [k, s] of this.scopes[0]) if (s.id === e.name && !this.scopes.slice(1).some((m) => [...m.values()].some((v) => v === s || v.id === e.name))) this.fn.shares.add(k); if ('item' in e && ty(e.item) === 'text') this.bad('Changing one letter of a text isn\'t supported'); return super.place(e); }
  asNumber(e) { return ty(e) === 'char' ? call('code_of', [e], 'int') : e; }
  change() { if (this.now.k === 'word' && this.look().v === '(' && ['printf', 'puts', 'putchar', 'scanf', 'exit', 'srand', 'free', 'fflush'].includes(this.now.v)) { const n = this.word(); if (n === 'scanf') this.bad('scanf isn\'t supported. Ask for values with a screen'); if (n === 'free' || n === 'srand' || n === 'fflush') { this.i--; this.bad(`${n} isn't supported`); } const a = this.withArgs(); if (n === 'exit') return [{ stop: 'program' }]; if (n === 'puts') return [{ show: a.list }]; if (n === 'putchar') return [...a.before, { write: [ty(a.list[0]) === 'int' ? (a.list[0].value === 10 ? val('\n') : call('letter_of', a.list, 'text')) : a.list[0]] }, ...a.after]; if (typeof a.list[0].value !== 'string') this.bad('A format that isn\'t written out isn\'t supported'); const marks = [...a.list[0].value.matchAll(/%[-+ 0#]*\d*(?:\.\d+)?(?:l|ll|h|z)?([a-zA-Z%])/g)].map((m) => m[1]).filter((m) => m !== '%'); const l = a.list.slice(1).map((e, i) => marks[i] === 'c' && ty(e) === 'int' ? call('letter_of', [e], 'text') : 'di'.includes(marks[i]) && ty(e) === 'char' ? call('code_of', [e], 'int') : e); return [...a.before, showFormat(val(a.list[0].value.replace(/%([-+ 0#]*\d*(?:\.\d+)?)(?:ll|l|h|z)([a-zA-Z])/g, '%$1$2')), l), ...a.after]; } return super.change(); }
  withArgs() { const old = this.hoist; this.hoist = { before: [], after: [], names: [] }; const list = this.args(); const h = this.hoist; this.hoist = old; return { list, before: h.before, after: h.after }; }
  atom() {
    const x = this.now; if (x.k === 'num') { this.i++; return this.number(x.v); } if (x.k === 'str') { this.i++; let s = unescape(x.v.slice(1, -1)); if (x.v[0] === "'") return t({ value: s === '\0' ? '' : s }, 'char'); while (this.now.k === 'str') s += unescape(this.t[this.i++].v.slice(1, -1)); return val(s); }
    if (this.take('(')) { const e = this.expr(); this.need(')'); return e; } if (x.k !== 'word') this.bad(`didn't expect ${x.v || 'the end'}`); this.i++;
    if (x.v === 'true' || x.v === 'false') return val(x.v === 'true'); if (x.v === 'NULL') this.bad('Pointers aren\'t supported'); if (x.v === 'sizeof') { const m = this.sizeOf(); if (m) return m; this.bad('sizeof isn\'t supported here'); }
    if (this.is('(')) return this.calls(x.v); const v = this.find(x.v); if (v) return Object.assign(of(nm(v.id, v.type), v.inside)); const k = { INT_MAX: 2147483647, INT_MIN: -2147483648, M_PI: Math.PI, M_E: Math.E }[x.v]; if (k !== undefined) return val(k); return this.bad(`${x.v} comes from outside this code, which isn't supported`);
  }
  sizeOf() { // sizeof(a) / sizeof(a[0]) is how C counts a list
    const w = this.t.slice(this.i, this.i + 11).map((x) => x.v); if (w[0] === '(' && w[2] === ')' && w[3] === '/' && w[4] === 'sizeof' && w[5] === '(' && w[6] === w[1] && w[7] === '[' && w[9] === ']' && w[10] === ')' && this.find(w[1])) { this.i += 11; return call('length', [nm(this.find(w[1]).id)], 'int'); } return null;
  }
  calls(n) {
    const a = this.args(); if (n in this.gives_) { this.called(n, a); return call(this.id(n), a, this.gives_[n]); }
    const w = { sqrt: ['square_root', 'float'], fabs: ['abs', 'float'], abs: ['abs', 'int'], floor: ['floor', 'float'], ceil: ['ceiling', 'float'], round: ['round', 'float'], log: ['log', 'float'], log10: ['log10', 'float'], exp: ['exp', 'float'], sin: ['sine', 'float'], cos: ['cosine', 'float'], tan: ['tangent', 'float'], atan: ['arc_tangent', 'float'], strlen: ['length', 'int'], isdigit: ['is_digits', 'bool'], isalpha: ['is_letters', 'bool'], isalnum: ['is_letters_or_digits', 'bool'], isspace: ['is_spaces', 'bool'], isupper: ['is_capitals', 'bool'], islower: ['is_small_letters', 'bool'], toupper: ['upper', 'char'], tolower: ['lower', 'char'], atoi: ['to_whole', 'int'], atof: ['to_number', 'float'] };
    if (n === 'pow') return t(op('^', ...a), 'float'); if (n === 'fmod') return call('remainder', a, 'float'); if (n === 'strcmp') { const [x, y] = a; if (this.is('==') || this.is('!=')) { const o = this.now.v; if (this.look().v === '0') { this.i += 2; return op(o === '==' ? 'is' : 'is not', x, y); } } if (this.t[this.i].v === '<' || this.t[this.i].v === '>') { const o = this.now.v; if (this.look().v === '0') { this.i += 2; return op(o, x, y); } } return t({ when: op('<', x, y), then: val(-1), else: { when: op('>', x, y), then: val(1), else: val(0) } }, 'int'); } if (n === 'strcpy') return { step: { set: this.place(a[0]), to: a[1] }, value: null }; if (n === 'strcat') return { step: { set: this.place(a[0]), to: op('+', a[0], a[1]) }, value: null };
    if (n === 'rand') { this.note('check', 'This uses chance, so old and new can\'t be compared by their output', this.now.line); return call('random_whole', [val(0), val(2147483647)], 'int'); } if (Object.hasOwn(w, n)) return call(w[n][0], a, w[n][1]); return this.bad(`Omnifrax has no match for ${n}()`);
  }
  after(e) { while (this.is('[') || this.is('.') || this.is('->')) { if (!this.take('[')) this.bad('Parts of a struct aren\'t supported'); const at = this.expr(); this.need(']'); const v = this.scopes.flatMap((s) => [...s.values()]).find((x) => x.id === e.name); e = ty(e) === 'text' ? t(call('part', [e, at, op('+', at, val(1))]), 'char') : of(t({ item: e, at: ty(at) === 'char' ? call('code_of', [at], 'int') : at }, inner.get(e) || 'unknown'), inner.get(e) === 'list' ? v?.deep : undefined); } return e; }
}

// ---------- PHP ----------
export class Php extends Curly {
  constructor(s) { super(s.replace(/\r\n/g, '\n'), 'php'); }
  go() {
    let src = this.source; const open = src.search(/<\?(php|=)/); if (open > 0 && src.slice(0, open).trim()) this.note('gap', 'HTML outside the PHP wasn\'t converted. Move the HTML on its own', 1, src.slice(0, open).trim()); if (open >= 0) src = ' '.repeat(open + 5) + src.slice(open + 5); if (/\?>[\s\S]*\S/.test(src)) { const c = src.indexOf('?>'); this.note('gap', 'Only the first part of PHP in this file was converted', src.slice(0, c).split('\n').length, src.slice(c + 2).trim()); src = src.slice(0, c); } src = src.replace(/\?>\s*$/, '');
    this.t = this.read(src, true); this.i = 0; this.names = {}; this.classes = {}; for (let i = 0; i < this.t.length; i++) { if (this.t[i].v === 'function' && this.t[i + 1].k === 'word') this.names[this.t[i + 1].v] = true; if (this.t[i].v === 'class' && this.t[i + 1].k === 'word') this.classes[this.t[i + 1].v] = new Set(); }
    this.keyed = new Set(); for (let i = 0; i < this.t.length; i++) if (this.t[i].k === 'word' && this.t[i].v[0] === '$' && this.t[i + 1].v === '[' && this.t[i + 2].v !== ']') { let k = i + 1, d = 0; do { if (this.t[k].v === '[') d++; if (this.t[k].v === ']') d--; k++; } while (d); const key = this.t[i + 2]; if (['=', '+=', '.=', '-=', '++', '??='].includes(this.t[k].v) && (key.k === 'str' || this.t[i + 2].k === 'word' && !this.countsWith(key.v))) this.keyed.add(this.t[i].v); }
    while (this.now.k !== 'eof') this.logic.start.push(...this.stmt()); for (const [k, v] of this.scopes[0]) this.known.fields[k] = v.type;
  }
  countsWith(n) { return this.t.some((x, i) => x.v === n && ['++', '--'].includes(this.t[i + 1]?.v)); }
  local() { return null; }
  id(n) { return super.id(n.replace(/^\$/, '')); }
  one() {
    if (this.is('echo') || this.is('print')) { this.i++; const l = []; const out = this.withHoist(() => { do l.push(this.printed(this.expr())); while (this.take(',')); return []; }); this.need(';'); const flat = l.flatMap(parts); const last = flat.at(-1); const s = last && last.value !== undefined && typeof last.value === 'string' && last.value.endsWith('\n') ? (() => { const v = last.value.slice(0, -1); const all = v || flat.length === 1 ? [...flat.slice(0, -1), val(v)] : flat.slice(0, -1); return { show: [all.length === 1 ? all[0] : all.reduce((x, y) => op('+', ty(x) === 'text' ? x : op('+', val(''), x), y))] }; })() : { write: l }; return [s, ...out]; }
    if (this.is('function') && this.look().k === 'word') { this.i++; const [n, f] = this.func(this.word()); this.logic.functions[this.id(n)] = f; return []; } if (this.is('class') || this.is('final') || this.is('abstract')) return this.kind();
    if (this.take('global')) { do this.fn?.shares.add(this.word()); while (this.take(',')); this.need(';'); return []; } if (['namespace', 'use', 'require', 'require_once', 'include', 'declare', 'interface', 'trait'].includes(this.now.v)) { if (this.now.v === 'declare') { this.skip(this.i); return []; } this.bad(`${this.now.v} isn't supported`); }
    if (this.take('foreach')) return this.each(); if (this.is('unset')) { this.i++; const a = this.args()[0]; this.need(';'); if (!('item' in a)) this.bad('unset isn\'t supported here'); return [{ run: call('remove_key', [a.item, a.at]) }]; } if (this.is('exit') || this.is('die')) { this.i++; if (this.is('(')) this.args(); this.need(';'); return [{ stop: 'program' }]; } if (this.is('static')) this.bad('static isn\'t supported here');
    return super.one();
  }
  each() { this.need('('); const list = this.expr(); if (this.now.v !== 'as') this.bad('expected as'); this.i++; if (this.is('&')) this.bad('Changing a list through & isn\'t supported'); let a = this.word(), b = null; if (this.take('=>')) { b = this.word(); } this.need(')'); const rec = ty(list) === 'record';
    if (!b) { const v = this.assign(a, inner.get(list)); return [{ for: v.id, in: rec ? call('values', [list], 'list') : list, do: this.block() }]; } const k = this.assign(a, rec ? 'text' : 'int'), v = this.assign(b, inner.get(list)), pair = `pair${++this.temp > 1 ? this.temp : ''}`; return [{ for: pair, in: call(rec ? 'entries' : 'numbered', [list], 'list'), do: [{ set: { list: [nm(k.id), nm(v.id)] }, to: nm(pair) }, ...this.block()] }]; }
  func(n, kind) {
    this.need('('); const params = [], defaults = {}; while (!this.is(')')) { while (this.now.v[0] !== '$') { if (this.is('&') || this.is('...')) this.bad(`${this.now.v} in the values a function takes isn't supported`); if (['private', 'public', 'protected', 'readonly'].includes(this.now.v)) (params.kept ||= []).push(params.length); this.hint = this.now.v; this.i++; } const p = this.word(); params.push({ name: p, type: { int: 'int', float: 'float', string: 'text', bool: 'bool' }[this.hint] }); this.hint = null; if (this.take('=')) defaults[this.id(p)] = this.expr(); if (!this.take(',')) break; } this.need(')'); if (this.take(':')) while (!this.is('{') && !this.is(';')) this.i++;
    const f = this.inFunction(kind ? `${kind}.${n}` : n, params, () => { this.need('{'); const out = []; while (!this.is('}') && this.now.k !== 'eof') out.push(...this.stmt()); this.need('}'); // PHP hands over a copy of a list
      const changed = params.filter((p) => touches(out, this.id(p.name))); return [...[...new Set(params.kept || [])].map((i) => ({ set: { field: this.id(params[i].name), of: { name: 'my' } }, to: nm(this.id(params[i].name)) })), ...changed.map((p) => ({ set: nm(this.id(p.name)), to: call('copy', [nm(this.id(p.name))]) })), ...out]; }, { kind }); if (Object.keys(defaults).length) f.defaults = defaults; return [n, f];
  }
  kind() {
    const line = this.now.line; while (!this.is('class')) this.i++; this.i++; const n = this.word(), k = { can: {} }, first = []; if (this.take('extends')) this.builds(n, this.word(), line, this.line(line)); while (!this.is('{')) this.i++; this.i++;
    for (let i = this.i, d = 0; d >= 0; i++) { if (this.t[i].v === '{') d++; if (this.t[i].v === '}') d--; if (this.t[i].v === 'function') this.classes[n].add(this.t[i + 1].v); if (this.t[i].k === 'eof') break; }
    while (!this.take('}')) { const from = this.i, l = this.now.line; try { let st = false; while (['public', 'private', 'protected', 'static', 'final', 'readonly', 'var'].includes(this.now.v)) { if (this.is('static')) st = true; this.i++; } if (st) this.bad('Static parts of a class aren\'t supported'); if (this.take('function')) { const m = this.word(), [, f] = this.func(m, n); if (m === '__construct') k.create = f; else k.can[this.id(m)] = f; continue; } while (this.now.v[0] !== '$') { if (this.now.k === 'eof' || this.is('const') || this.is('}')) this.bad('This part of a class isn\'t supported'); this.i++; } const p = this.word(); first.push({ set: { field: this.id(p), of: { name: 'my' } }, to: this.take('=') ? this.expr() : val(null) }); this.need(';'); } catch (e) { if (!(e instanceof Halt)) throw e; this.gapStep(this.why(e.message), this.skip(from), l); } if (this.now.k === 'eof') break; }
    this.startWith(k, first); this.logic.kinds[this.id(n)] = k; return [];
  }
  cast() { const a = this.look(), k = { int: 'int', integer: 'int', float: 'float', double: 'float', string: 'text', bool: 'bool', array: 'list' }[a.v]; if (k && this.look(2).v === ')') { this.i += 3; return k; } return null; }
  fit(e) { return e; }
  yes(e) { return ['bool', 'int', 'float'].includes(ty(e)) ? e : call('php_true', ['item' in e ? this.soft(e) : e], 'bool'); }
  printed(e) { return ['text', 'int'].includes(ty(e)) ? e : call('php_text', [e], 'text'); }
  wholeDivide(a, b) { return op('/', a, b); }
  math(o, a, b) { if ((o === '==' || o === '!=') && ty(a) !== ty(b) && ty(a) !== 'unknown' && ty(b) !== 'unknown' && !(isNumber(a) && isNumber(b))) this.note('check', `${o} compares loosely in PHP. Omnifrax compares exactly`, this.now.line); return super.math(o, a, b); }
  give(target, v) { if (target.list) { if (v.step) this.bad('That gives nothing back'); return [{ set: { list: target.list.map((x) => this.place(x, v)) }, to: v }]; } if (target.adds) return [{ run: call('add', [target.adds, v]) }]; const to = this.place(target, v); let e = v; if ('name' in v && ['list', 'record'].includes(ty(v))) e = call('copy', [v], ty(v)); return [{ set: to, to: e }]; }
  place(e, v) { if (e.raw) { const type = v ? ty(v) : ty(e), x = this.assign(e.raw, type); if (v && inner.get(v)) x.inside = inner.get(v); return nm(x.id, x.type); } if ('field' in e && v) this.keyType(e.field, ty(v)); return super.place(e); }
  arg() { if (this.is('fn')) return this.arrow(); if (this.is('function')) { const f = this.i; this.i++; this.need('('); const p = []; while (!this.is(')')) { if (this.now.v[0] === '$') p.push(this.now.v); this.i++; } this.i++; if (this.take('use')) while (!this.is('{')) this.i++; if (this.take(':')) this.i++; this.need('{'); if (!this.take('return')) { this.i = f; this.bad('Functions of more than one line inside a call aren\'t supported'); } const e = this.little(p); this.need(';'); this.need('}'); return e; } return this.expr(); }
  arrow() { this.i++; this.need('('); const p = []; while (!this.is(')')) { if (this.now.v[0] === '$') p.push(this.now.v); this.i++; } this.i++; if (this.take(':')) this.i++; this.need('=>'); return this.little(p); }
  little(p) { const old = this.scopes; this.scopes = [...old, new Map(p.map((n) => [n, { id: this.id(n), type: 'unknown' }]))]; try { return t({ given: p.map((n) => this.id(n)), give: this.expr() }, 'function'); } finally { this.scopes = old; } }
  atom() {
    const x = this.now; if (x.k === 'num') { this.i++; return this.number(x.v); } if (x.k === 'str') { this.i++; return x.v[0] === "'" ? val(x.v.slice(1, -1).replace(/\\(['\\])/g, '$1')) : this.mixed(x.v.slice(1, -1)); }
    if (this.take('(')) { const e = this.expr(); this.need(')'); return e; } if (this.take('[')) return this.array(']'); if (x.k !== 'word') this.bad(`didn't expect ${x.v || 'the end'}`); if (x.v === 'fn' || x.v === 'function') return this.arg(); this.i++; const w = x.v.toLowerCase();
    if (x.v === '$this') return nm('my', `kind:${this.fn?.kind}`); if (/^\$(_(GET|POST|REQUEST|SESSION|SERVER|COOKIE|FILES|ENV)|GLOBALS)$/.test(x.v)) this.bad(`${x.v} holds what a web page sends. Ask for it with a form instead`); if (x.v[0] === '$') { const v = this.lookup(x.v); const e = of(nm(v ? v.id : this.id(x.v), v?.type), v?.inside); Object.defineProperty(e, 'raw', { value: x.v, enumerable: false }); return e; }
    if (w === 'true' || w === 'false') return val(w === 'true'); if (w === 'null') return val(null); if (w === 'array' && this.take('(')) return this.array(')'); if (w === 'new') { const n = this.name(); if (!this.classes[n]) this.bad(`Omnifrax has no match for new ${n}`); const a = this.is('(') ? this.args() : []; this.called(`${n}.__construct`, a); return t({ new: this.id(n), with: a }, `kind:${n}`); } if (x.v === 'PHP_EOL') return val('\n'); if (x.v === 'M_PI') return val(Math.PI); if (x.v === 'PHP_INT_MAX') return whole('9223372036854775807');
    if (w === 'parent' && this.take('::')) { const m = this.word(); return this.parentCall(m === '__construct' ? 'create' : m, this.args()); }
    if (this.is('(')) return this.calls(x.v); return this.bad(`${x.v} isn't supported`);
  }
  lookup(n) { const v = this.find(n); if (v && this.fn && this.scopes[0].get(n) === v && !this.fn.shares.has(n)) return null; return v; }
  array(end) { const l = [], r = []; let keyed = false; while (!this.is(end)) { if (this.is('...')) this.bad('... in a list isn\'t supported'); const a = this.arg(); if (this.take('=>')) { keyed = true; const v = this.arg(); r.push({ key: a, value: v }); if ('value' in a) this.keyType(a.value, ty(v)); } else l.push(a); if (!this.take(',')) break; } this.need(end); if (keyed && l.length) this.bad('A list that mixes names and places isn\'t supported'); if (!keyed && !l.length) { const into = this.t[this.i - 2]?.v === '[' || end === ')' ? this.t.slice(Math.max(0, this.i - 5), this.i).find((x) => x.v[0] === '$')?.v : null; return this.keyed.has(into) ? t({ record: [] }, 'record') : t({ list: [] }, 'list'); } return keyed ? of(t({ record: r }, 'record'), r.map((p) => ty(p.value)).reduce(mix)) : of(t({ list: l }, 'list'), l.map(ty).reduce(mix)); }
  mixed(s) { let e = null; const add = (p) => { e = e ? op('+', e, p) : p; }, re = /\\([\s\S])|\{(\$[^}]*)\}|\$([A-Za-z_]\w*)(?:\[(\w+|'[^']*'|\$\w+)\]|->(\w+))?|\$\{/g; let last = 0, text = ''; for (const m of s.matchAll(re)) { text += s.slice(last, m.index); last = m.index + m[0].length; if (m[1] !== undefined) { text += m[1] === '$' ? '$' : ESC[m[1]] ?? m[0]; continue; } if (m[0] === '${') this.bad('${ } in text isn\'t supported'); const code = m[2] || `$${m[3]}${m[4] ? `[${/^[A-Za-z_]/.test(m[4]) ? `'${m[4]}'` : m[4]}]` : ''}${m[5] ? `->${m[5]}` : ''}`; if (text || !e) { add(val(text)); text = ''; } const keep = [this.t, this.i]; this.t = this.read(code, true); this.i = 0; const v = this.printed(this.expr()); [this.t, this.i] = keep; e = e.value === '' && ty(v) === 'text' ? v : op('+', e, v); } text += s.slice(last); if (text || !e) add(val(text)); return t(e, 'text'); }
  calls(n) {
    const low = n.toLowerCase(); if (low === 'isset') { this.need('('); const e = this.expr(); this.need(')'); return 'item' in e ? op('is not', this.soft(e), val(null)) : op('is not', e, val(null)); } if (low === 'empty') { const [e] = this.args(); return not(this.yes(e)); } if (low === 'list') this.bad('list() isn\'t supported');
    const a = this.args(), y = ty(a[0] || val(null)), step = (w, ...x) => ({ step: { run: call(w, x) }, value: null }); if (this.names[n]) { this.called(n, a); const r = call(this.id(n), a, this.known.returns[n]); return r; }
    const w = { strlen: ['length', 'int'], count: ['length', 'int'], strtoupper: ['upper', 'text'], strtolower: ['lower', 'text'], ucfirst: null, ucwords: null, trim: ['trim', 'text'], ltrim: ['trim_start', 'text'], rtrim: ['trim_end', 'text'], str_repeat: ['repeat_text', 'text'], strrev: ['reversed', 'text'], array_sum: ['sum', undefined], array_reverse: ['reversed', 'list'], array_keys: ['keys', 'list'], array_values: ['values', 'list'], array_pop: ['remove_last'], array_shift: ['remove_first'], array_unique: ['unique', 'list'], abs: ['abs', y], sqrt: ['square_root', 'float'], floor: ['floor', 'int'], ceil: ['ceiling', 'int'], intdiv: ['divide_whole', 'int'], pow: null, max: ['largest', a.length > 1 ? a.map(ty).reduce(mix) : inner.get(a[0])], min: ['smallest', a.length > 1 ? a.map(ty).reduce(mix) : inner.get(a[0])], intval: [y === 'text' ? 'to_whole' : 'whole', 'int'], floatval: ['to_number', 'float'], strval: ['php_text', 'text'], ord: ['code_of', 'int'], chr: ['letter_of', 'text'], str_split: ['letters', 'list'], is_numeric: ['is_number', 'bool'], str_contains: ['contains', 'bool'], str_starts_with: ['starts_with', 'bool'], str_ends_with: ['ends_with', 'bool'], range: null, sort: null, rsort: null, ctype_digit: ['is_digits', 'bool'], array_key_exists: null }[low];
    if (low === 'array_values' && y !== 'record') return a[0]; if (w && a.length <= 2) return of(call(w[0], a, w[1]), ['array_reverse', 'array_values', 'array_unique'].includes(low) ? inner.get(a[0]) : undefined);
    switch (low) {
      case 'implode': case 'join': return call('join', [call('map', [a[1], { given: ['x'], give: call('php_text', [nm('x')]) }]), a[0]], 'text'); case 'explode': return of(call('split', [a[1], a[0]], 'list'), 'text'); case 'in_array': return op('in', a[0], a[1]); case 'array_push': return a.length === 2 ? step('add', ...a) : { step: a.slice(1).map((x) => ({ run: call('add', [a[0], x]) })), value: null }; case 'array_unshift': return step('insert_at', a[0], val(0), a[1]); case 'array_merge': if (a.length !== 2) this.bad('array_merge works with two lists here'); return y === 'record' ? call('merge', a, 'record') : op('+', ...a); case 'array_slice': return of(call('part', a.length > 2 ? [a[0], a[1], op('+', a[1], a[2])] : a, 'list'), inner.get(a[0])); case 'array_key_exists': return call('has_key', [a[1], a[0]], 'bool'); case 'array_search': this.bad('array_search isn\'t supported');
      case 'array_map': return call('map', [a[1], this.fnOf(a[0])], 'list'); case 'array_filter': if (y !== 'list') this.bad('array_filter works with a plain list here'); this.once('check', 'array_filter keeps the old places in PHP. Omnifrax counts them again from 0'); return of(call('filter', a.length > 1 ? [a[0], this.fnOf(a[1])] : [a[0], { given: ['x'], give: call('php_true', [nm('x')], 'bool') }], 'list'), inner.get(a[0])); case 'array_reduce': return call('reduce', [a[0], this.fnOf(a[1]), a[2] || val(null)], a[2] ? ty(a[2]) === 'int' ? undefined : ty(a[2]) : undefined);
      case 'sort': return step('sort', a[0]); case 'rsort': return step('sort', a[0], val(null), val(true)); case 'usort': if (!a[1].given) this.bad('This usort isn\'t supported'); return step('sort_with', a[0], a[1]); case 'ksort': return this.bad('ksort isn\'t supported'); case 'range': return of(call('range', [a[0], op('+', a[1], val(1)), ...(a[2] ? [a[2]] : [])], 'list'), 'int'); case 'pow': return op('^', ...a); case 'round': return a.length > 1 ? call('round_written', a, 'float') : call('round_written', a, 'int'); case 'number_format': if (a.length > 2) this.bad('number_format with signs of its own isn\'t supported'); return call('with_commas', [call('decimals_written', [a[0], a[1] || val(0)], 'text')], 'text');
      case 'sprintf': return call('format', a, 'text'); case 'printf': return { step: showFormat(a[0], a.slice(1)), value: null }; case 'str_replace': return call('replace', [a[2], a[0], a[1]], 'text'); case 'substr': return call('part', a.length > 2 ? (a[2].value < 0 ? [a[0], a[1], a[2]] : a[1].value < 0 ? this.bad('This substr isn\'t supported') : [a[0], a[1], op('+', a[1], a[2])]) : a, 'text'); case 'strpos': this.once('check', 'strpos gives false when nothing is found. Omnifrax gives -1'); return call('position', a, 'int'); case 'str_pad': return call(a.length > 3 ? this.bad('This str_pad isn\'t supported') : 'pad_right', a, 'text'); case 'ucfirst': return op('+', call('upper', [call('part', [a[0], val(0), val(1)], 'text')], 'text'), call('part', [a[0], val(1)], 'text')); case 'is_array': return op('is', call('kind_of', a, 'text'), val('list')); case 'is_string': return op('is', call('kind_of', a, 'text'), val('text')); case 'is_null': return op('is', a[0], val(null)); case 'rand': case 'mt_rand': this.note('check', 'This uses chance, so old and new can\'t be compared by their output', this.now.line); return call('random_whole', a, 'int');
      default: return this.bad(`Omnifrax has no match for ${n}()`);
    }
  }
  fnOf(f) { if (f.given) return f; if (typeof f.value === 'string') { if (this.names[f.value]) return nm(this.id(f.value)); const w = { strtoupper: 'upper', strtolower: 'lower', trim: 'trim', strlen: 'length', intval: 'to_whole', ucfirst: null }[f.value]; if (w) return nm(w); } return this.bad('This function can\'t be handed over'); }
  after(e) {
    for (;;) {
      if (this.is('[')) { this.i++; if (this.take(']')) { return { adds: e, value: null }; } const at = this.expr(); this.need(']'); e = of(t({ item: e, at }, typeof at.value === 'string' && this.known.keys?.[at.value] || (ty(e) === 'text' ? 'text' : inner.get(e))), undefined); }
      else if (this.is('->')) { this.i++; const m = this.word(); if (this.is('(')) { const a = this.args(), y = ty(e), k = y.startsWith('kind:') ? this.owner(y.slice(5), (c) => this.classes[c]?.has(m)) : Object.keys(this.classes).find((c) => this.classes[c].has(m)); if (m === 'getMessage') { e = t({ ...e }, 'text'); continue; } if (!k || !this.classes[k]?.has(m)) this.bad(`Omnifrax has no match for ->${m}()`); this.called(`${k}.${m}`, a); e = t({ method: this.id(m), on: e, with: a }, this.known.returns[`${k}.${m}`]); } else e = t({ field: this.id(m), of: e }, this.known.keys?.[this.id(m)]); }
      else if (this.is('?->') || this.is('::')) this.bad(`${this.now.v} isn't supported`); else return e;
    }
  }
}
const parts = (e) => 'do' in e && e.do === '+' && ty(e) === 'text' && ty(e.left) === 'text' ? [...parts(e.left), e.right] : [e];
const touches = (node, n) => { if (!node || typeof node !== 'object') return false; if (Array.isArray(node)) return node.some((x) => touches(x, n)); if (node.set?.item?.name === n) return true; if (node.run?.call && ['add', 'sort', 'sort_with', 'insert_at', 'remove_key', 'add_all', 'reverse'].includes(node.run.call) && node.run.with[0]?.name === n) return true; if (['remove_last', 'remove_first'].includes(node.call) && node.with[0]?.name === n) return true; return Object.values(node).some((x) => touches(x, n)); };
