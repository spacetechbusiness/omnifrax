// Classic BASIC to Omnifrax logic. Checked against bwBASIC. Programs with GOTO become a list of numbered pieces.
import { Converter, Halt, t, ty, val, whole, nm, call, op, not, minus } from './common.js';

const TOK = /\s+|("[^"]*"?)|(\d*\.\d+(?:E[+-]?\d+)?|\d+(?:\.\d*)?(?:E[+-]?\d+)?)|([A-Z][A-Z0-9]*[$%!#]?)|(<>|<=|>=|=<|=>|[-+*/^\\=<>(),;:?])/iy;
export class Basic extends Converter {
  constructor(s) { super(s.replace(/\r/g, ''), 'basic'); }
  id(n) { return super.id(n.toLowerCase().replace('$', '_text').replace(/[%!#]/g, '')); }
  go() {
    this.rows = []; this.subs = {}; this.arrays = new Set();
    this.lines.forEach((text, i) => { const m = /^\s*(\d+)?\s*(.*)$/.exec(text); if (!m[2]) return; this.rows.push({ no: m[1], text: m[2], line: i + 1 }); });
    const data = []; this.rows = this.rows.filter((r) => { const m = /^DATA\b(.*)$/i.exec(r.text); if (!m) return true; for (const x of m[1].match(/"[^"]*"|[^,]+/g) || []) { const v = x.trim(); data.push(v[0] === '"' ? val(v.slice(1, -1)) : v !== '' && !Number.isNaN(Number(v)) ? val(Number(v)) : val(v)); } return false; });
    const wants = new Set([...this.source.matchAll(/\bGOSUB\s+(\d+)/gi)].map((m) => m[1])); this.out = new Map(); this.at = 0; this.list = [];
    for (const r of this.rows) for (const s of split(r.text)) this.list.push({ ...s, line: r.line, no: s.first ? r.no : undefined, whole: r.text });
    if (this.list.some((x) => /\bGO\s?TO\b|\b(?:THEN|ELSE)\s*\d+/i.test(x.text.replace(/"[^"]*"/g, '')))) { this.logic.start = this.jumps(); return this.first(data); }
    // A piece that GOSUB jumps to, up to its RETURN, becomes a function.
    const main = []; let end = this.list.length; for (const w of wants) { const k = this.list.findIndex((x) => x.no === w); if (k >= 0) end = Math.min(end, k); }
    const words = [...this.source.matchAll(/\b([A-Z][A-Z0-9]*[$%!#]?)/gi)].map((m) => m[1].toUpperCase());
    for (const w of wants) { this.at = this.list.findIndex((x) => x.no === w); if (this.at < 0) { this.note('gap', `GOSUB ${w} goes to a line that isn't there`); continue; } this.inSub = true; const steps = this.block(['RETURN']); this.inSub = false; const id = this.id(`part_${w}`); this.subs[w] = id; const names = [...new Set(words.filter((x) => this.find(x)).map((x) => this.find(x).id))]; this.logic.functions[id] = { takes: [], do: steps, names }; }
    this.at = 0; main.push(...this.block([], end)); this.logic.start = main;
    const all = [...this.scopes[0].values()].map((v) => v.id); for (const f of Object.values(this.logic.functions)) { delete f.names; if (all.length) f.do.unshift({ share: all }); }
this.first(data);
  }
  first(data) {
    const firsts = [...this.scopes[0]].filter(([n]) => !this.arrays.has(n)).map(([n, v]) => ({ set: nm(v.id), to: n.endsWith('$') ? val('') : val(0) })); if (data.length) firsts.push({ set: nm('data_list'), to: t({ list: data }, 'list') }); this.logic.start.unshift(...firsts);
  }
  /**
   * GOTO can go anywhere, so the program is cut into pieces at every place it can jump to or from.
   * One loop then runs the piece that \`place\` names. It's slower and longer than WHILE and FOR, but it does the same.
   */
  jumps() {
    const list = this.list, starts = new Set([0]), pairs = {}, open = [], number = (n) => { const k = list.findIndex((x) => Number(x.no) >= Number(n)); if (!list.some((x) => x.no === String(n))) this.bad(`line ${n} isn't there`); return k; };
    list.forEach((s, i) => {
      const w = s.text.trim(); for (const m of w.replace(/"[^"]*"/g, '').matchAll(/\b(?:GO\s?TO|GOSUB|THEN|ELSE)\s*(\d+)/gi)) { const k = list.findIndex((x) => x.no === m[1]); if (k >= 0) starts.add(k); }
      if (/^(FOR|WHILE)\b/i.test(w)) { open.push(i); starts.add(i); starts.add(i + 1); } if (/^(NEXT|WEND)\b/i.test(w)) { const o = open.pop(); if (o !== undefined) { pairs[i] = o; pairs[o] = i; } starts.add(i + 1); } if (/\bGOSUB\b/i.test(w)) { let k = i + 1; while (list[k] && list[k].line === s.line) k++; starts.add(/^IF\b/i.test(w) ? k : i + 1); }
    });
    const place = nm('place', 'int'), back = nm('way_back', 'list'), go = (k) => [{ set: place, to: val(k) }, { stop: 'turn' }], cut = [...starts].filter((k) => k <= list.length).sort((a, b) => a - b);
    const arms_ = [], step = (text, i) => { // one statement as steps; i is its place, for loops
      text = text.trim(); let m;
      if ((m = /^(?:GO\s?TO\s*)?(\d+)$/i.exec(text))) return go(number(m[1]));
      if ((m = /^GOSUB\s*(\d+)$/i.exec(text))) { let k = i + 1; if (/^IF\b/i.test(list[i].text.trim())) while (list[k] && list[k].line === list[i].line) k++; return [{ run: call('add', [back, val(k)]) }, ...go(number(m[1]))]; }
      if (/^RETURN$/i.test(text)) return [{ set: place, to: call('remove_last', [back], 'int') }, { stop: 'turn' }];
      if (/^FOR\b/i.test(text)) { if (pairs[i] === undefined) this.bad('NEXT is missing'); const f = this.one({ ...list[i], text: text + ' ', loop: true }), end = nm(`last_${f.v.id}_${i}`, 'float'), by = nm(`step_${f.v.id}_${i}`, 'float'); f.end = end; f.by = by; pairs[`f${i}`] = f; return [{ set: f.n, to: f.a }, { set: end, to: f.b }, { set: by, to: f.step }, { if: [{ when: over(f.n, end, by), do: go(pairs[i] + 1) }] }]; }
      if (/^NEXT\b/i.test(text)) { const f = pairs[`f${pairs[i]}`]; if (!f) this.bad('FOR is missing'); return [{ set: f.n, to: op('+', f.n, f.by) }, { if: [{ when: not(over(f.n, f.end, f.by)), do: go(pairs[i] + 1) }] }]; }
      if (/^WHILE\b/i.test(text)) { if (pairs[i] === undefined) this.bad('WEND is missing'); this.load(text); this.i++; const c = this.expr(); this.done(); return [{ if: [{ when: not(c), do: go(pairs[i] + 1) }] }]; }
      if (/^WEND\b/i.test(text)) { if (pairs[i] === undefined) this.bad('WHILE is missing'); return go(pairs[i]); }
      if (/^IF\b/i.test(text)) { this.load(text.replace(/\b(?:THEN|GO\s?TO)\b[\s\S]*$/i, '')); this.i++; const when = this.expr(); this.done(); const rest = text.replace(/^[\s\S]*?\b(?:THEN\b|(?=GO\s?TO\b))/i, '').trim(); if (!rest) this.bad('IF over several lines together with GOTO isn\'t supported'); const [a, b] = elseOf(rest), many = (x) => split(x).flatMap((y) => step(y.text, i)), out = { if: [{ when, do: many(a) }] }; if (b !== null) out.otherwise = many(b); return [out]; }
      return this.one({ ...list[i], text });
    };
    const over = (n, end, by) => t({ when: op('>=', by, val(0)), then: op('>', n, end), else: op('<', n, end) }, 'bool');
    cut.forEach((from, c) => {
      const to = cut[c + 1] ?? list.length, steps = [];
      for (let i = from; i < to; i++) {
        this.at = i; const s = list[i]; let text = s.text; if (/^IF\b/i.test(text.trim())) while (i + 1 < to && list[i + 1].line === s.line) text += ` : ${list[++i].text}`;
        try { steps.push(...step(text, list.indexOf(s))); } catch (e) { if (!(e instanceof Halt)) throw e; steps.push(...this.gapStep(e.message, text.trim(), s.line)); }
      }
      if (from < list.length && steps.at(-1)?.stop !== 'turn') steps.push({ set: place, to: val(to) }); if (from < list.length) arms_.push({ when: op('is', place, val(from)), do: steps });
    });
    this.once('check', 'GOTO became numbered pieces and one loop that runs them. It does the same, but it is harder to read than FOR and WHILE');
    return [{ set: place, to: val(0) }, { set: back, to: t({ list: [] }, 'list') }, { while: op('<', place, val(list.length)), do: [{ if: arms_ }] }];
  }
  variable(n) { n = n.toUpperCase(); return this.scopes[0].has(n) ? this.scopes[0].get(n) : (this.scopes[0].set(n, { id: this.id(n), type: n.endsWith('$') ? 'text' : 'float' }), this.scopes[0].get(n)); }
  block(until, end = this.list.length) {
    const out = [];
    while (this.at < end) {
      const s = this.list[this.at]; const w = s.text.trim().toUpperCase(); const stop = until.find((u) => w === u || w.startsWith(u + ' ')); if (stop) { this.stopped = s; this.at++; return out; }
      const from = this.at; try { out.push(...this.one(s)); } catch (e) { if (!(e instanceof Halt)) throw e; this.at = from + 1; out.push(...this.gapStep(e.message, s.text.trim(), s.line)); }
    }
    if (until.length && until[0] !== 'RETURN') throw new Halt(`${until[0]} is missing`); return out;
  }
  bad(m) { throw new Halt(m); }
  load(text) { this.t = []; TOK.lastIndex = 0; while (TOK.lastIndex < text.length) { const at = TOK.lastIndex, m = TOK.exec(text); if (!m) this.bad(`${text[at]} can't be read`); if (m[1] !== undefined) this.t.push({ k: 'str', v: m[1].replace(/^"|"$/g, '') }); else if (m[2] !== undefined) this.t.push({ k: 'num', v: m[2] }); else if (m[3] !== undefined) this.t.push({ k: 'word', v: m[3].toUpperCase() }); else if (m[4] !== undefined) this.t.push({ k: 'op', v: m[4] }); } this.i = 0; }
  get now() { return this.t[this.i] || { k: 'end', v: '' }; } is(v) { return this.now.k !== 'str' && this.now.v === v; } take(v) { if (this.is(v)) { this.i++; return true; } return false; } need(v) { if (!this.take(v)) this.bad(`Expected ${v}`); }
  done() { if (this.now.k !== 'end') this.bad(`${this.now.v} isn't expected here`); }

  one(s) {
    const text = s.text.trim(); this.line_ = s.line; if (/^(REM\b|')/i.test(text)) { this.at++; return []; }
    const iff = /^IF\b/i.test(text); this.load(iff ? text.replace(/\bTHEN\b[\s\S]*$/i, '') : text); this.at++; const w = this.now.v;
    if (iff) return this.if_(text, s); if (this.take('PRINT') || this.take('?')) return this.print();
    if (this.take('FOR')) {
      const v = this.variable(this.t[this.i++].v); this.need('='); const a = this.expr(); this.need('TO'); const b = this.expr(), step = this.take('STEP') ? this.expr() : val(1); this.done(); if (s.loop) return { v, n: nm(v.id, 'float'), a, b, step }; const d = this.block(['NEXT']); const n = nm(v.id, 'float'), first = [{ set: n, to: a }]; let end = b; if (!('value' in b)) { const k = nm(`last_${v.id}`, 'float'); first.push({ set: k, to: b }); end = k; }
      if (typeof step.value !== 'number') this.bad('A STEP that isn\'t a written number isn\'t supported'); return [...first, { while: op(step.value < 0 ? '>=' : '<=', n, end), do: d, each: [{ set: n, to: op('+', n, step) }] }];
    }
    if (this.take('WHILE')) { const c = this.expr(); this.done(); return [{ while: c, do: this.block(['WEND']) }]; }
    if (this.take('INPUT')) { let q = null; if (this.now.k === 'str') { q = val(`${this.t[this.i++].v}? `); if (!this.take(';')) this.need(','); } const out = []; do { const x = this.t[this.i++].v, v = this.variable(x); const a = call('ask', q ? [q] : [], 'text'); out.push({ set: nm(v.id), to: x.endsWith('$') ? a : call('to_number', [a], 'float') }); } while (this.take(',')); return out; }
    if (this.take('DIM')) { const out = []; do { const n = this.t[this.i++].v; this.arrays.add(n); const v = this.variable(n); v.array = true; this.need('('); const sizes = [this.expr()]; while (this.take(',')) sizes.push(this.expr()); this.need(')'); const zero = n.endsWith('$') ? val('') : val(0); out.push({ set: nm(v.id), to: sizes.reverse().reduce((e, z) => call('fill', [e, op('+', z, val(1))], 'list'), zero) }); } while (this.take(',')); return out; }
    if (this.take('GOSUB')) { const n = this.now.v; return [{ run: call(this.id(`part_${n}`), []) }]; } if (this.take('END') || this.take('STOP') || this.take('SYSTEM')) return [{ stop: 'program' }];
    if (this.take('READ')) { const out = []; do { const v = this.place(); out.push({ set: v, to: call('remove_first', [nm('data_list')]) }); } while (this.take(',')); return out; }
    if (w === 'GOTO') this.bad('GOTO isn\'t supported. Use WHILE or FOR'); if (this.take('LET') || this.t[1]?.v === '=' || this.t[1]?.v === '(') { const p = this.place(); this.need('='); const e = this.expr(); this.done(); return [{ set: p, to: e }]; }
    return this.bad(`${w} isn't supported`);
  }
  place() { const n = this.t[this.i++].v, v = this.variable(n); if (!this.take('(')) return nm(v.id, v.type); let e = nm(v.id); do e = t({ item: e, at: this.expr() }, v.type); while (this.take(',')); this.need(')'); return e; }
  if_(text, s) {
    this.i++; const when = this.expr(); this.done(); const rest = text.replace(/^[\s\S]*?\bTHEN\b/i, '').trim();
    if (!rest) { const out = { if: [] }; let w = when; for (;;) { const d = this.block(['ELSEIF', 'ELSE', 'END IF', 'ENDIF']); out.if.push({ when: w, do: d }); const x = this.stopped.text.trim(); if (/^ELSEIF\b/i.test(x)) { this.load(x.replace(/^ELSEIF/i, '').replace(/\bTHEN\s*$/i, '')); w = this.expr(); this.done(); continue; } if (/^ELSE\b/i.test(x)) out.otherwise = this.block(['END IF', 'ENDIF']); return [out]; } }
    const [a, b] = elseOf(rest), small = (x) => { x = x.trim(); if (/^\d+$/.test(x)) this.bad('IF that jumps to a line isn\'t supported'); const keep = [this.list, this.at]; this.list = split(x).map((y) => ({ ...y, line: s.line, whole: x })); this.at = 0; const out = []; try { while (this.at < this.list.length) out.push(...this.one(this.list[this.at])); } finally { [this.list, this.at] = keep; } return out; };
    // On one line, everything after THEN belongs to it, also what stands behind a colon.
    let then = a, k = this.at; while (this.list[k] && this.list[k].line === s.line && !this.list[k].first) then += ` : ${this.list[k++].text}`; this.at = k; const [x, y] = b === null ? elseOf(then) : [a, `${b}${then.slice(a.length)}`]; const out = { if: [{ when, do: small(x) }] }; if (y !== null) out.otherwise = small(y); return [out];
  }
  print() {
    const parts = []; let open = false; const tab = () => this.bad('PRINT with columns (a comma) isn\'t supported. Use ;');
    while (this.now.k !== 'end') { if (this.take(';')) { open = true; continue; } if (this.is(',')) tab(); if (this.is('TAB')) this.bad('TAB isn\'t supported'); const e = this.expr(); parts.push(ty(e) === 'text' ? e : call('basic_number', [e], 'text')); open = false; }
    if (open) return [{ write: parts }]; if (!parts.length) return [{ show: [val('')] }]; return [{ show: [parts.reduce((a, b) => op('+', a, b))] }];
  }
  expr() { let e = this.and(); while (this.take('OR')) e = op('or', e, this.and()); return e; } and() { let e = this.no(); while (this.take('AND')) e = op('and', e, this.no()); return e; } no() { return this.take('NOT') ? not(this.no()) : this.compare(); }
  compare() { let e = this.sum(); while (this.now.k === 'op' && /^(<>|<=|>=|=<|=>|=|<|>)$/.test(this.now.v)) { const o = this.t[this.i++].v; e = op({ '=': 'is', '<>': 'is not', '=<': '<=', '=>': '>=' }[o] || o, e, this.sum()); } return e; }
  sum() { let e = this.mod(); while (this.is('+') || this.is('-')) { const o = this.t[this.i++].v; e = op(o, e, this.mod()); } return e; } mod() { let e = this.times(); while (this.take('MOD')) e = call('remainder', [e, this.times()], 'float'); return e; }
  times() { let e = this.sign(); while (this.is('*') || this.is('/') || this.is('\\')) { const o = this.t[this.i++].v; const r = this.sign(); e = o === '\\' ? call('divide_whole', [e, r], 'float') : op(o, e, r); } return e; } sign() { return this.take('-') ? minus(this.sign()) : this.take('+') ? this.sign() : this.power(); } power() { const e = this.atom(); return this.take('^') ? op('^', e, this.sign()) : e; }
  atom() {
    const x = this.now; this.i++; if (x.k === 'num') return /^\d+$/.test(x.v) ? whole(x.v) : t({ value: Number(x.v) }, 'float'); if (x.k === 'str') return val(x.v); if (x.v === '(') { const e = this.expr(); this.need(')'); return e; } if (x.k !== 'word') this.bad(`${x.v || 'The end of the line'} isn't expected here`);
    const args = () => { this.need('('); const l = [this.expr()]; while (this.take(',')) l.push(this.expr()); this.need(')'); return l; };
    if (x.v === 'RND') { if (this.is('(')) args(); this.note('check', 'This uses chance, so old and new can\'t be compared by their output', this.line_); return call('random', [], 'float'); }
    if (!this.arrays.has(x.v)) { const w = { INT: ['floor', 'float'], ABS: ['abs', 'float'], SQR: ['square_root', 'float'], SGN: ['sign', 'float'], LOG: ['log', 'float'], EXP: ['exp', 'float'], SIN: ['sine', 'float'], COS: ['cosine', 'float'], TAN: ['tangent', 'float'], ATN: ['arc_tangent', 'float'], LEN: ['length', 'float'], VAL: ['to_number', 'float'], ASC: ['code_of', 'float'], CHR$: ['letter_of', 'text'], UCASE$: ['upper', 'text'], LCASE$: ['lower', 'text'], STR$: null, LEFT$: null, RIGHT$: null, MID$: null }[x.v];
      if (w) return call(w[0], args(), w[1]); if (x.v === 'STR$') { const [a] = args(); return call('trim_end', [call('basic_number', [a], 'text')], 'text'); } if (x.v === 'LEFT$') { const [a, n] = args(); return call('part', [a, val(0), n], 'text'); } if (x.v === 'RIGHT$') { const [a, n] = args(); return call('part', [a, call('largest', [val(0), op('-', call('length', [a], 'float'), n)])], 'text'); } if (x.v === 'MID$') { const [a, s, n] = args(); return call('part', n ? [a, op('-', s, val(1)), op('+', op('-', s, val(1)), n)] : [a, op('-', s, val(1))], 'text'); } }
    this.i--; return this.place();
  }
}
/** Cuts a line at its colons, leaving text in quotes and remarks whole. */
function split(text) { const out = []; let q = false, from = 0, first = true; const add = (s) => { if (s.trim()) { out.push({ text: s, first }); first = false; } }; for (let i = 0; i < text.length; i++) { if (text[i] === '"') q = !q; if (!q && (text[i] === "'" || /^REM\b/i.test(text.slice(i)) && !text.slice(from, i).trim())) { add(text.slice(from, i)); return out; } if (!q && text[i] === ':') { add(text.slice(from, i)); from = i + 1; } } add(text.slice(from)); return out; }
function elseOf(text) { let q = false; for (let i = 0; i < text.length; i++) { if (text[i] === '"') q = !q; if (!q && /^ELSE\b/i.test(text.slice(i)) && /\s|^/.test(text[i - 1] ?? ' ')) return [text.slice(0, i), text.slice(i + 4)]; } return [text, null]; }
