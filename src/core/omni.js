// The Omnifrax language as text (.omni files): writes a document out as code, and reads code back.
// One statement per line. Blocks finish with "end". # starts a comment.

const RESERVED = new Set('and or not is in if otherwise given nothing true false new to end back with then converted line as'.split(' '));
const q = (s) => JSON.stringify(s);
const name = (n) => RESERVED.has(n) ? '`' + n + '`' : n;
const ident = /^[A-Za-z_][A-Za-z0-9_]*$/;

// ---------- writing ----------
const LEVEL = { or: 1, and: 2, is: 4, 'is not': 4, '<': 4, '<=': 4, '>': 4, '>=': 4, in: 4, '+': 5, '-': 5, '*': 6, '/': 6, '^': 8 };
export function writeExpr(e, need = 0) {
  const wrap = (text, level) => level < need ? `(${text})` : text;
  if ('value' in e) {
    if (e.value === null) return 'nothing';
    if (typeof e.value === 'number') { const t = plainNumber(e.value); return e.value < 0 || Object.is(e.value, -0) ? wrap(t, 7) : t; }
    return typeof e.value === 'string' ? q(e.value) : String(e.value);
  }
  if ('big' in e) return e.big[0] === '-' ? wrap(e.big, 7) : e.big;
  if ('name' in e) return name(e.name);
  if ('list' in e) return `[${e.list.map((x) => writeExpr(x)).join(', ')}]`;
  if ('record' in e) return `{${e.record.map(({ key, value }) => `${recordKey(key)}: ${writeExpr(value)}`).join(', ')}}`;
  if ('do' in e) { const l = LEVEL[e.do]; return wrap(`${writeExpr(e.left, l === 4 ? 5 : l === 8 ? 9 : l)} ${e.do} ${writeExpr(e.right, l === 8 ? 8 : l + 1)}`, l); }
  if ('not' in e) return wrap(`not ${writeExpr(e.not, 3)}`, 3);
  if ('minus' in e) return wrap('value' in e.minus || 'big' in e.minus ? `-(${writeExpr(e.minus)})` : `-${writeExpr(e.minus, 8)}`, 7);
  if ('call' in e) return `${name(e.call)}(${e.with.map((x) => writeExpr(x)).join(', ')})`;
  if ('method' in e) return `${writeExpr(e.on, 9)}.${name(e.method)}(${e.with.map((x) => writeExpr(x)).join(', ')})`;
  if ('new' in e) return `new ${name(e.new)}(${e.with.map((x) => writeExpr(x)).join(', ')})`;
  if ('item' in e) return `${writeExpr(e.item, 9)}[${writeExpr(e.at)}]`;
  if ('field' in e) return `${writeExpr(e.of, 9)}.${name(e.field)}`;
  if ('when' in e) return `(${writeExpr(e.then, 1)} if ${writeExpr(e.when, 1)} otherwise ${writeExpr(e.else, 1)})`;
  if ('given' in e) return `(given ${e.given.map(name).join(', ')}: ${writeExpr(e.give)})`;
  if ('todo' in e) return `(not converted ${q(e.todo)}${e.line ? ` line ${e.line}` : ''})`;
  throw new Error('That value can\'t be written as Omnifrax');
}
const recordKey = (k) => 'value' in k && typeof k.value === 'string' ? (ident.test(k.value) && !RESERVED.has(k.value) ? k.value : q(k.value)) : 'value' in k && typeof k.value === 'number' && k.value >= 0 ? plainNumber(k.value) : `(${writeExpr(k)})`;
const plainNumber = (n) => { const s = Object.is(n, -0) ? '-0' : String(n); return s.replace('e+', 'e'); };

export function writeSteps(steps, pad, out) {
  const p = '  '.repeat(pad), line = (s) => out.push(p + s), inner = (l) => writeSteps(l, pad + 1, out);
  for (const s of steps || []) {
    if ('set' in s) line(`set ${'list' in s.set ? s.set.list.map((x) => writeExpr(x)).join(', ') : writeExpr(s.set)} to ${writeExpr(s.to)}`);
    else if ('show' in s) line(`show ${s.show.map((x) => writeExpr(x)).join(', ')}`.trimEnd());
    else if ('write' in s) line(`write ${s.write.map((x) => writeExpr(x)).join(', ')}`.trimEnd());
    else if ('if' in s) {
      s.if.forEach((a, i) => { line(`${i ? 'otherwise if' : 'if'} ${writeExpr(a.when)}`); inner(a.do); });
      if (s.otherwise) { line('otherwise'); inner(s.otherwise); }
      line('end');
    } else if ('while' in s) {
      line(`repeat ${s.first ? 'once, then while' : 'while'} ${writeExpr(s.while)}`); inner(s.do);
      if (s.each) { line('after each turn'); inner(s.each); }
      line('end');
    } else if ('for' in s) { line(`for each ${name(s.for)} in ${writeExpr(s.in)}`); inner(s.do); line('end'); }
    else if ('give' in s) line(`give back ${writeExpr(s.give)}`);
    else if ('stop' in s) line({ loop: 'stop loop', turn: 'next turn', function: 'stop here', program: 'stop program' }[s.stop]);
    else if ('run' in s) line(`do ${writeExpr(s.run)}`);
    else if ('try' in s) { line('try'); inner(s.try); line(`if it fails${s.as ? ` as ${name(s.as)}` : ''}`); inner(s.failed); line('end'); }
    else if ('fail' in s) line(`fail with ${writeExpr(s.fail)}`);
    else if ('share' in s) line(`share ${s.share.map(name).join(', ')}`);
    else if ('todo' in s) line(`not converted ${q(s.todo)}${s.line ? ` line ${s.line}` : ''}`);
  }
  return out;
}
const withList = (f) => f.takes.length ? ` with ${f.takes.map((t) => name(t) + (f.defaults && Object.hasOwn(f.defaults, t) ? ` = ${writeExpr(f.defaults[t])}` : '')).join(', ')}` : '';
const FIELD_TYPES = ['text', 'long_text', 'number', 'whole', 'money', 'yes_no', 'date', 'time', 'date_time', 'email', 'phone', 'link', 'choice', 'rating'];

export function toOmni(doc) {
  const out = [], add = (...l) => out.push(...l);
  if (doc.origin) add(`# Made from ${doc.origin.from}${doc.origin.file ? ` (${doc.origin.file.replace(/\s+/g, ' ')})` : ''}`);
  add(`app ${q(doc.app.title)}`, `  name ${doc.app.name}`);
  if (doc.app.about) add(`  about ${q(doc.app.about)}`);
  add(`  for ${doc.targets.join(', ')}`);
  if (doc.app.language) add(`  language ${doc.app.language}`);
  add('end');
  if (doc.roles) add('', `roles ${doc.roles.join(', ')}`.trimEnd());
  for (const [id, c] of Object.entries(doc.data || {})) {
    add('', `data ${id}${c.title !== undefined ? ` ${q(c.title)}` : ''}`);
    for (const [k, f] of Object.entries(c.fields)) {
      const bits = [f.type];
      if (f.options) bits[0] += ` of ${f.options.map(q).join(', ')}`;
      if (f.label !== undefined) bits.push(`label ${q(f.label)}`);
      for (const [key, word] of [['required', 'required'], ['personal', 'personal'], ['sensitive', 'sensitive']]) if (key in f) bits.push(f[key] ? word : `not ${word}`);
      if ('min' in f) bits.push(`from ${plainNumber(f.min)}`);
      if ('max' in f) bits.push(`up to ${plainNumber(f.max)}`);
      if ('maxLength' in f) bits.push(`at most ${f.maxLength} letters`);
      if ('default' in f) bits.push(`starts as ${q(f.default)}`);
      if (f.only) bits.push(`only ${f.only.join(' and ')}`);
      if (f.help !== undefined) bits.push(`help ${q(f.help)}`);
      add(`  field ${k}: ${bits.join('; ')}`);
    }
    for (const l of c.one_per || []) add(`  one per ${l.join(' and ')}`);
    for (const [k, r] of Object.entries(c.can || {})) add(`  ${r.length ? r.join(', ') : 'nobody'} can ${k}`);
    if (c.keep_days) add(`  keep ${c.keep_days} days`);
    if (c.before_add) add(`  before adding run ${c.before_add}`);
    for (const r of c.start_with || []) add(`  start with ${JSON.stringify(r)}`);
    add('end');
  }
  for (const s of doc.screens) {
    add('', `screen ${s.id} ${q(s.title)}`);
    if (s.for) add(`  for ${s.for.join(', ')}`);
    for (const b of s.show) {
      const tail = (b.title !== undefined ? ` title ${q(b.title)}` : '') + (b.for ? ` for ${b.for.join(', ')}` : '');
      const end = (b.button !== undefined ? ` button ${q(b.button)}` : '') + (b.thanks !== undefined ? ` thanks ${q(b.thanks)}` : '');
      if (b.kind === 'heading') add(`  heading ${q(b.text)}${b.level ? ` level ${b.level}` : ''}`);
      else if (b.kind === 'text') add(`  text ${q(b.text)}`);
      else if (b.kind === 'bullets') add(`  ${b.ordered ? 'numbered ' : b.ordered === false ? 'plain ' : ''}bullets ${b.items.map(q).join(', ')}`.trimEnd());
      else if (b.kind === 'table') { add(`  table${b.columns ? ` ${b.columns.map(q).join(', ')}` : ''}`.trimEnd()); b.rows.forEach((r) => add(`  row ${r.map(q).join(', ')}`.trimEnd())); }
      else if (b.kind === 'image') add(`  image ${q(b.src)} described ${q(b.alt)}`);
      else if (b.kind === 'link') add(`  link ${q(b.text)} to ${q(b.to)}`);
      else if (b.kind === 'form') add(`  form ${b.data} asks ${b.ask.join(', ')}${end}`);
      else if (b.kind === 'list') add(`  list ${b.data} shows ${b.shows.join(', ')}${tail}`);
      else if (b.kind === 'total') add(`  total ${b.data} of ${b.field}${tail}`);
      else if (b.kind === 'run') add(`  run ${b.function}${b.ask.length ? ` asks ${b.ask.join(', ')}` : ''}${end}${tail}`);
      else if (b.kind === 'go') add(`  go ${q(b.text)} to ${b.screen}`);
      else if (b.kind === 'ai') add(`  ai ${b.use}`);
    }
    add('end');
  }
  if (doc.views) add('');
  for (const v of doc.views || []) add(`view ${v.id}${v.title !== undefined ? ` ${q(v.title)}` : ''} for ${v.for} on ${v.on} shows ${v.screens.join(', ')}`);
  for (const a of doc.ai || []) {
    add('', `ai ${a.id}${a.title !== undefined ? ` ${q(a.title)}` : ''}`, `  does ${a.does} over ${a.over}`, `  for ${a.for.join(', ')}`);
    if (a.about !== undefined) add(`  about ${q(a.about)}`);
    if ('decides_about_people' in a) add(a.decides_about_people ? '  decides about people' : '  does not decide about people');
    if ('person_checks' in a) add(a.person_checks ? '  a person checks' : '  nobody checks');
    add('end');
  }
  if (doc.input) {
    add('', 'input');
    if ('voice' in doc.input) add(doc.input.voice ? '  voice' : '  no voice');
    for (const [g, m] of Object.entries(doc.input.gestures || {})) add(`  gesture ${g} means ${m}`);
    add('end');
  }
  if (doc.rules) {
    const r = doc.rules; add('', 'rules');
    if (r.regions) add(`  regions ${r.regions.join(', ')}`.trimEnd());
    if (r.purpose !== undefined) add(`  purpose ${q(r.purpose)}`);
    if ('consent' in r) add(r.consent ? '  ask consent' : '  no consent');
    if (r.contact !== undefined) add(`  contact ${q(r.contact)}`);
    if ('children' in r) add(r.children ? '  children' : '  not for children');
    add('end');
  }
  const l = doc.logic || {};
  for (const [n, k] of Object.entries(l.kinds || {})) {
    add('', `kind ${name(n)}`);
    if (k.create) { add(`  when created${withList(k.create)}`); writeSteps(k.create.do, 2, out); add('  end'); }
    for (const [m, f] of Object.entries(k.can)) { add(`  to ${name(m)}${withList(f)}`); writeSteps(f.do, 2, out); add('  end'); }
    add('end');
  }
  for (const [n, f] of Object.entries(l.functions || {})) { add('', `to ${name(n)}${withList(f)}`); writeSteps(f.do, 1, out); add('end'); }
  if (l.start) { add('', 'when started'); writeSteps(l.start, 1, out); add('end'); }
  return out.join('\n') + '\n';
}

// ---------- reading ----------
export class OmniSyntaxError extends Error { constructor(line, m) { super(`Line ${line}: ${m}`); this.name = 'OmniSyntaxError'; this.line = line; } }
const TOKEN = /\s+|(#.*)|("(?:[^"\\]|\\.)*")|(\d+(?:\.\d+)?(?:e-?\d+)?)|`([A-Za-z_][A-Za-z0-9_]*)`|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|[-+*/^<>()[\]{},:;.=])/iy;

function tokens(text, line) {
  const out = []; TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const at = TOKEN.lastIndex, m = TOKEN.exec(text);
    if (!m) throw new OmniSyntaxError(line, `can't read ${JSON.stringify(text.slice(at, at + 20))}`);
    if (m[2] !== undefined) { try { out.push({ s: JSON.parse(m[2]) }); } catch { throw new OmniSyntaxError(line, `the text ${m[2].slice(0, 40)} isn't written correctly`); } }
    else if (m[3] !== undefined) out.push({ n: m[3] });
    else if (m[4] !== undefined) out.push({ w: m[4], quoted: true });
    else if (m[5] !== undefined) out.push({ w: m[5] });
    else if (m[6] !== undefined) out.push({ p: m[6] });
  }
  return out;
}
class Line {
  constructor(text, no) { this.text = text; this.no = no; this.t = tokens(text, no); this.i = 0; }
  fail(m) { throw new OmniSyntaxError(this.no, m); }
  get now() { return this.t[this.i]; }
  get done() { return this.i >= this.t.length; }
  is(...words) { return words.every((w, k) => { const t = this.t[this.i + k]; return t && !t.quoted && (t.w === w || t.p === w); }); }
  take(...words) { if (!this.is(...words)) return false; this.i += words.length; return true; }
  need(...words) { if (!this.take(...words)) this.fail(`expected "${words.join(' ')}"${this.now ? ` before ${shown(this.now)}` : ' at the end'}`); return true; }
  word() { const t = this.now; if (!t || t.w === undefined) this.fail(`expected a name${t ? ` instead of ${shown(t)}` : ''}`); this.i++; return t.w; }
  string() { const t = this.now; if (!t || t.s === undefined) this.fail('expected text in quotes'); this.i++; return t.s; }
  number() { const neg = this.take('-'), t = this.now; if (!t || t.n === undefined) this.fail('expected a number'); this.i++; return neg ? -Number(t.n) : Number(t.n); }
  words(sep = ',') { const l = [this.word()]; while (this.take(sep)) l.push(this.word()); return l; }
  strings() { const l = []; if (this.now?.s === undefined) return l; do l.push(this.string()); while (this.take(',')); return l; }
  end() { if (!this.done) this.fail(`didn't expect ${shown(this.now)}`); }

  expr(min = 0) {
    let left = this.unary(min);
    for (;;) {
      const t = this.now; if (!t || t.quoted) return left;
      let op = t.p ?? t.w;
      if (op === 'is' && this.t[this.i + 1]?.w === 'not') op = 'is not';
      const l = LEVEL[op]; if (!l || l < min) return left;
      this.i += op === 'is not' ? 2 : 1;
      left = { do: op, left, right: this.expr(l === 8 ? 8 : l + 1) };
      if (l === 4 && LEVEL[this.now?.p ?? this.now?.w] === 4) this.fail('put brackets around one of the comparisons');
    }
  }
  unary(min) {
    if (this.is('not') && this.t[this.i + 1]?.w !== 'converted') { this.i++; return { not: this.expr(3) }; }
    if (this.take('-')) {
      const t = this.now;
      if (t?.n !== undefined && this.t[this.i + 1]?.p !== '^') { this.i++; const v = numeral(t.n); return 'big' in v ? { big: '-' + v.big } : { value: -v.value }; }
      return { minus: this.expr(8) };
    }
    return this.postfix(this.atom());
  }
  args() { const l = []; if (this.take(')')) return l; do l.push(this.expr()); while (this.take(',')); this.need(')'); return l; }
  postfix(e) {
    for (;;) {
      if (this.take('[')) { const at = this.expr(); this.need(']'); e = { item: e, at }; }
      else if (this.take('.')) { const f = this.word(); e = this.take('(') ? { method: f, on: e, with: this.args() } : { field: f, of: e }; }
      else return e;
    }
  }
  atom() {
    const t = this.now; if (!t) this.fail('something is missing at the end');
    this.i++;
    if (t.s !== undefined) return { value: t.s };
    if (t.n !== undefined) return numeral(t.n);
    if (t.p === '[') { const l = []; if (!this.take(']')) { do l.push(this.expr()); while (this.take(',')); this.need(']'); } return { list: l }; }
    if (t.p === '{') {
      const l = [];
      if (!this.take('}')) { do { const k = this.now; let key; if (k?.w !== undefined) { this.i++; key = { value: k.w }; } else if (this.take('(')) { key = this.expr(); this.need(')'); } else key = this.atom(); this.need(':'); l.push({ key, value: this.expr() }); } while (this.take(',')); this.need('}'); }
      return { record: l };
    }
    if (t.p === '(') {
      if (this.take('not', 'converted')) { const e = { todo: this.string() }; if (this.take('line')) e.line = this.number(); this.need(')'); return e; }
      if (this.take('given')) { const g = this.is(':') ? [] : this.words(); this.need(':'); const give = this.expr(); this.need(')'); return { given: g, give }; }
      const e = this.expr();
      if (this.take('if')) { const when = this.expr(); this.need('otherwise'); const other = this.expr(); this.need(')'); return { when, then: e, else: other }; }
      this.need(')'); return e;
    }
    if (t.w !== undefined) {
      if (!t.quoted) {
        if (t.w === 'true' || t.w === 'false') return { value: t.w === 'true' };
        if (t.w === 'nothing') return { value: null };
        if (t.w === 'new') { const n = this.word(); this.need('('); return { new: n, with: this.args() }; }
        if (RESERVED.has(t.w)) this.fail(`${t.w} can't be used as a name here`);
      }
      return this.take('(') ? { call: t.w, with: this.args() } : { name: t.w };
    }
    return this.fail(`didn't expect ${shown(t)}`);
  }
}
const shown = (t) => t.s !== undefined ? JSON.stringify(t.s) : `"${t.w ?? t.n ?? t.p}"`;
const numeral = (n) => /^\d+$/.test(n) && !Number.isSafeInteger(Number(n)) ? { big: n } : { value: Number(n) };

export function fromOmni(code) {
  const lines = String(code).split(/\r?\n/).map((t, i) => new Line(t, i + 1)).filter((l) => l.t.length);
  let at = 0;
  const peek = () => lines[at];
  const next = (what) => lines[at++] || (() => { throw new OmniSyntaxError(lines.at(-1)?.no || 1, `${what} never reaches its "end"`); })();
  const doc = { omnifrax: '0.1', app: null, targets: ['web'], screens: [] };
  const inside = (what, each) => { for (;;) { const l = next(what); if (l.take('end')) { l.end(); return; } each(l); if (!l.finished) l.end(); } };
  const pickString = (l) => l.now?.s !== undefined ? l.string() : undefined;
  const put = (o, k, v) => { if (v !== undefined) o[k] = v; };

  // Reads steps until one of the closing phrases, and says which one closed them.
  function steps(what, ...closers) {
    const out = [];
    for (;;) {
      const l = next(what);
      for (const c of closers) if (l.take(...c.split(' '))) return [out, c, l];
      out.push(step(l));
    }
  }
  function step(l) {
    if (l.take('set')) { const t = [l.postfix(l.atom())]; while (l.take(',')) t.push(l.postfix(l.atom())); l.need('to'); const to = l.expr(); l.end(); return { set: t.length > 1 ? { list: t } : t[0], to }; }
    if (l.is('show') || l.is('write')) { const k = l.word(), v = []; if (!l.done) do v.push(l.expr()); while (l.take(',')); l.end(); return { [k]: v }; }
    if (l.take('if')) {
      const s = { if: [] }; let when = l.expr(); l.end();
      for (;;) {
        const [d, c, m] = steps('if', 'otherwise if', 'otherwise', 'end');
        s.if.push({ when, do: d });
        if (c === 'otherwise if') { when = m.expr(); m.end(); continue; }
        m.end();
        if (c === 'otherwise') { const [o, , e] = steps('otherwise', 'end'); e.end(); s.otherwise = o; }
        return s;
      }
    }
    if (l.take('repeat')) {
      const first = l.take('once', ',', 'then', 'while'); if (!first) l.need('while');
      const s = { while: l.expr() }; l.end();
      const [d, c, m] = steps('repeat', 'after each turn', 'end'); m.end(); s.do = d;
      if (c === 'after each turn') { const [e, , n] = steps('repeat', 'end'); n.end(); s.each = e; }
      if (first) s.first = true;
      return s;
    }
    if (l.take('for', 'each')) { const n = l.word(); l.need('in'); const list = l.expr(); l.end(); const [d, , m] = steps('for each', 'end'); m.end(); return { for: n, in: list, do: d }; }
    if (l.take('give', 'back')) { const e = l.expr(); l.end(); return { give: e }; }
    for (const [w, v] of [['stop loop', 'loop'], ['next turn', 'turn'], ['stop here', 'function'], ['stop program', 'program']]) if (l.take(...w.split(' '))) { l.end(); return { stop: v }; }
    if (l.take('do')) { const e = l.expr(); l.end(); return { run: e }; }
    if (l.take('try')) {
      l.end(); const [t, , m] = steps('try', 'if it fails'); const s = { try: t }; if (m.take('as')) s.as = m.word(); m.end();
      const [f, , e] = steps('if it fails', 'end'); e.end(); s.failed = f; return s;
    }
    if (l.take('fail', 'with')) { const e = l.expr(); l.end(); return { fail: e }; }
    if (l.take('share')) { const w = l.words(); l.end(); return { share: w }; }
    if (l.take('not', 'converted')) { const s = { todo: l.string() }; if (l.take('line')) s.line = l.number(); l.end(); return s; }
    return l.fail(`${shown(l.now)} doesn't start a step that Omnifrax knows`);
  }
  function fn(l, what) {
    const f = { takes: [], do: [] };
    if (l.take('with')) do { const p = l.word(); f.takes.push(p); if (l.take('=')) (f.defaults ||= {})[p] = l.expr(); } while (l.take(','));
    l.end(); const [d, , m] = steps(what, 'end'); m.end(); f.do = d; return f;
  }
  function fieldLine(l, fields) {
    const id = l.word(); l.need(':'); const f = { type: l.word() };
    if (!FIELD_TYPES.includes(f.type)) l.fail(`${f.type} isn't a kind of field. Use one of ${FIELD_TYPES.join(', ')}`);
    if (l.take('of')) f.options = l.strings();
    while (l.take(';')) {
      const no = l.take('not');
      if (l.is('required') || l.is('personal') || l.is('sensitive')) f[l.word()] = !no;
      else if (l.take('label')) f.label = l.string();
      else if (l.take('from')) f.min = l.number();
      else if (l.take('up')) { l.need('to'); f.max = l.number(); }
      else if (l.take('at', 'most')) { f.maxLength = l.number(); l.need('letters'); }
      else if (l.take('starts')) { if (l.now?.w !== 'as') l.fail('expected "starts as"'); l.i++; f.default = l.now?.s !== undefined ? l.string() : l.take('true') ? true : l.take('false') ? false : l.number(); }
      else if (l.take('only')) f.only = l.words('and');
      else if (l.take('help')) f.help = l.string();
      else l.fail(`${l.now ? shown(l.now) : 'that'} doesn't describe a field`);
    }
    fields[id] = f;
  }
  function blockLine(l, show) {
    const ends = (b) => { for (;;) { if (l.take('button')) b.button = l.string(); else if (l.take('thanks')) b.thanks = l.string(); else if (l.take('title')) b.title = l.string(); else if (l.take('for')) b.for = l.words(); else return b; } };
    if (l.take('heading')) { const b = { kind: 'heading', text: l.string() }; if (l.take('level')) b.level = l.number(); return show.push(b); }
    if (l.take('text')) return show.push({ kind: 'text', text: l.string() });
    if (l.is('bullets') || l.is('numbered') || l.is('plain')) { const b = { kind: 'bullets', items: [] }; if (l.take('numbered')) b.ordered = true; else if (l.take('plain')) b.ordered = false; l.need('bullets'); b.items = l.strings(); return show.push(b); }
    if (l.take('table')) { const b = { kind: 'table', rows: [] }; if (!l.done) b.columns = l.strings(); return show.push(b); }
    if (l.take('row')) { const t = show.at(-1); if (t?.kind !== 'table') l.fail('a row needs a table above it'); return t.rows.push(l.strings()); }
    if (l.take('image')) { const b = { kind: 'image', src: l.string() }; l.need('described'); b.alt = l.string(); return show.push(b); }
    if (l.take('link')) { const b = { kind: 'link', text: l.string() }; l.need('to'); b.to = l.string(); return show.push(b); }
    if (l.take('form')) { const b = { kind: 'form', data: l.word() }; l.need('asks'); b.ask = l.words(); return show.push(ends(b)); }
    if (l.take('list')) { const b = { kind: 'list', data: l.word() }; l.need('shows'); b.shows = l.words(); return show.push(ends(b)); }
    if (l.take('total')) { const b = { kind: 'total', data: l.word() }; l.need('of'); b.field = l.word(); return show.push(ends(b)); }
    if (l.take('run')) { const b = { kind: 'run', function: l.word(), ask: [] }; if (l.take('asks')) b.ask = l.words(); return show.push(ends(b)); }
    if (l.take('go')) { const b = { kind: 'go', text: l.string() }; l.need('to'); b.screen = l.word(); return show.push(b); }
    if (l.take('ai')) return show.push({ kind: 'ai', use: l.word() });
    return l.fail(`${shown(l.now)} can't go on a screen`);
  }

  while (peek()) {
    const l = next();
    if (l.take('app')) {
      const app = { name: 'app', title: l.string() }; l.end(); doc.app = app;
      if (['name', 'about', 'for', 'language', 'end'].some((w) => peek()?.is(w))) inside('app', (m) => { if (m.take('name')) app.name = m.word(); else if (m.take('about')) app.about = m.string(); else if (m.take('for')) doc.targets = m.words(); else if (m.take('language')) { app.language = m.word(); while (m.take('-')) app.language += '-' + (m.now?.w ?? m.now?.n), m.i++; } else m.fail(`${shown(m.now)} doesn't belong in app`); });
    } else if (l.take('roles')) { doc.roles = l.done ? [] : l.words(); l.end(); }
    else if (l.take('data')) {
      const id = l.word(), c = { fields: {} }; put(c, 'title', pickString(l)); l.end(); (doc.data ||= {})[id] = c;
      inside('data', (m) => {
        if (m.take('field')) fieldLine(m, c.fields);
        else if (m.take('one', 'per')) (c.one_per ||= []).push(m.words('and'));
        else if (m.take('keep')) { c.keep_days = m.number(); m.need('days'); }
        else if (m.take('before', 'adding', 'run')) c.before_add = m.word();
        else if (m.is('start', 'with')) { const text = m.text.replace(/^\s*start\s+with\s+/, ''); try { (c.start_with ||= []).push(JSON.parse(text)); } catch { m.fail('start with needs one JSON record'); } m.finished = true; }
        else { const r = m.words(); m.need('can'); const what = m.words(); for (const k of what) (c.can ||= {})[k] = r.length === 1 && r[0] === 'nobody' ? [] : [...new Set([...(c.can[k] || []), ...r])]; }
      });
    } else if (l.take('screen')) {
      const s = { id: l.word(), title: l.string(), show: [] }; l.end(); doc.screens.push(s);
      inside('screen', (m) => { if (m.take('for')) s.for = m.words(); else blockLine(m, s.show); });
    } else if (l.take('view')) {
      const v = { id: l.word() }; put(v, 'title', pickString(l)); l.need('for'); v.for = l.word(); l.need('on'); v.on = l.word(); l.need('shows'); v.screens = l.words(); l.end(); (doc.views ||= []).push(v);
    } else if (l.take('ai')) {
      const a = { id: l.word() }; put(a, 'title', pickString(l)); l.end(); (doc.ai ||= []).push(a);
      inside('ai', (m) => {
        if (m.take('does', 'not', 'decide', 'about', 'people')) a.decides_about_people = false;
        else if (m.take('does')) { a.does = m.word(); m.need('over'); a.over = m.word(); } else if (m.take('for')) a.for = m.words(); else if (m.take('about')) a.about = m.string();
        else if (m.take('decides', 'about', 'people')) a.decides_about_people = true; else if (m.take('a', 'person', 'checks')) a.person_checks = true; else if (m.take('nobody', 'checks')) a.person_checks = false;
        else m.fail(`${shown(m.now)} doesn't belong in ai`);
      });
    } else if (l.take('input')) {
      l.end(); const o = doc.input = {};
      inside('input', (m) => { if (m.take('voice')) o.voice = true; else if (m.take('no', 'voice')) o.voice = false; else if (m.take('gesture')) { const g = m.word(); m.need('means'); (o.gestures ||= {})[g] = m.word(); } else m.fail(`${shown(m.now)} doesn't belong in input`); });
    } else if (l.take('rules')) {
      l.end(); const r = doc.rules = {};
      inside('rules', (m) => {
        if (m.take('regions')) r.regions = m.done ? [] : m.words(); else if (m.take('purpose')) r.purpose = m.string(); else if (m.take('ask', 'consent')) r.consent = true; else if (m.take('no', 'consent')) r.consent = false;
        else if (m.take('contact')) r.contact = m.string(); else if (m.take('children')) r.children = true; else if (m.take('not', 'for', 'children')) r.children = false; else m.fail(`${shown(m.now)} isn't one of the rules`);
      });
    } else if (l.take('kind')) {
      const n = l.word(), k = { can: {} }; l.end(); ((doc.logic ||= {}).kinds ||= {})[n] = k;
      inside('kind', (m) => { if (m.take('when', 'created')) k.create = fn(m, 'when created'); else if (m.take('to')) { const f = m.word(); k.can[f] = fn(m, `to ${f}`); } else m.fail(`${shown(m.now)} doesn't belong in a kind`); });
    } else if (l.take('to')) { const n = l.word(); ((doc.logic ||= {}).functions ||= {})[n] = fn(l, `to ${n}`); }
    else if (l.take('when', 'started')) { l.end(); const [d, , m] = steps('when started', 'end'); m.end(); (doc.logic ||= {}).start = d; }
    else l.fail(`${shown(l.now)} doesn't start anything Omnifrax knows`);
  }
  if (!doc.app) throw new OmniSyntaxError(1, 'an app starts with a line like: app "My app"');
  if (!doc.screens.length) doc.screens.push({ id: 'home', title: doc.app.title, show: [] });
  return doc;
}
