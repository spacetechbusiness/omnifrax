// JavaScript (ES2022) to Omnifrax logic. Reading is done by acorn, so the whole language is recognised,
// and whatever has no match becomes a gap instead of a guess.
import { parse } from 'acorn';
import { Converter, Halt, t, ty, val, whole, nm, call, op, not, minus, simple, mentions, swap, arms, isNumber } from './common.js';

const BOOL = new Set(['bool']);
const MATH = { floor: 'floor', ceil: 'ceiling', round: 'round_half_up', abs: 'abs', sqrt: 'square_root', trunc: 'whole', log: 'log', log10: 'log10', exp: 'exp', sin: 'sine', cos: 'cosine', tan: 'tangent', atan: 'arc_tangent', sign: 'sign', min: 'smallest', max: 'largest' };
const WHOLE = new Set(['floor', 'ceil', 'round', 'trunc', 'sign']);

export class JavaScript extends Converter {
  constructor(source) { super(source, 'javascript'); }
  go() {
    let tree; const o = { ecmaVersion: 2022, locations: true, allowReturnOutsideFunction: true, allowHashBang: true };
    try { tree = parse(this.source, { ...o, sourceType: 'module' }); } catch { try { tree = parse(this.source, { ...o, sourceType: 'script' }); } catch (e) { this.note('gap', `The JavaScript can't be read: ${e.message}`, e.loc?.line); return; } }
    this.classes = {};
    const body = tree.body.flatMap((n) => {
      if (!n.type.startsWith('Export')) return [n];
      if (n.source) { this.note('gap', `This file passes on parts of another file or package (${n.source.value}), which wasn't converted`, n.loc.start.line, this.src(n)); return []; }
      const d = n.declaration; if (!d || !d.type.endsWith('Declaration')) return [];
      if ((d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && !d.id) { this.note('gap', `An unnamed ${d.type === 'ClassDeclaration' ? 'class' : 'function'} isn't supported. Give it a name`, n.loc.start.line, this.src(n)); return []; }
      return [d];
    });
    const named = (d) => isFn(d.init) && d.id.type === 'Identifier';
    for (const n of body) if (n.type === 'ClassDeclaration') this.classes[n.id.name] = new Set(n.body.body.filter((m) => m.type === 'MethodDefinition' && m.key.type === 'Identifier').map((m) => m.key.name));
    // Functions first: JavaScript lets code call them before they are written.
    this.names = new Set(body.flatMap((n) => n.type === 'FunctionDeclaration' ? [n.id.name] : n.type === 'VariableDeclaration' ? n.declarations.filter(named).map((d) => d.id.name) : []));
    const later = [];
    for (const n of body) if (n.type === 'VariableDeclaration') for (const d of n.declarations) if (d.id.type === 'Identifier' && !isFn(d.init)) this.scopes[0].set(d.id.name, { id: this.id(d.id.name), type: this.known.fields[d.id.name] || 'unknown' });
    // A function or class that holds code Omnifrax didn't expect is left out with a note, and the rest still comes over.
    const alone = (n, make) => { const scopes = this.scopes, fn = this.fn, hoist = this.hoist; try { make(); } catch (e) { this.scopes = scopes; this.fn = fn; this.hoist = hoist; this.note('gap', unexpected(e), n.loc.start.line, this.src(n)); } };
    for (const n of body) {
      if (n.type === 'FunctionDeclaration') alone(n, () => this.func(n.id.name, n));
      else if (n.type === 'VariableDeclaration' && n.declarations.some(named)) {
        // const a = 1, total = (x) => x + a: the functions become functions, and the rest runs in its place.
        n.declarations.filter(named).forEach((d) => alone(d, () => this.func(d.id.name, d.init)));
        const rest = n.declarations.filter((d) => !named(d)); if (rest.length) later.push({ ...n, declarations: rest });
      } else if (n.type === 'ClassDeclaration') alone(n, () => this.kind(n)); else later.push(n);
    }
    this.logic.start = later.flatMap((n) => this.stmt(n));
    for (const [k, v] of this.scopes[0]) if (v.type !== 'unknown') this.known.fields[k] = v.type;
  }
  src(n) { return this.source.slice(n.start, n.end); }
  gap(why, n) { return this.gapExpr(why, this.src(n), n.loc.start.line); }
  gapS(why, n) { return this.gapStep(why, this.src(n), n.loc.start.line); }
  params(list) {
    const defaults = {}, out = [];
    for (const p of list) {
      if (p.type === 'Identifier') out.push({ name: p.name });
      else if (p.type === 'AssignmentPattern' && p.left.type === 'Identifier') { out.push({ name: p.left.name }); defaults[this.id(p.left.name)] = this.expr(p.right); }
      else { this.gap('This way of taking values isn\'t supported', p); out.push({ name: `value${out.length + 1}` }); }
    }
    return [out, defaults];
  }
  func(name, n) {
    if (n.async || n.generator) this.note('gap', `${name} is ${n.async ? 'async' : 'a generator'}. Omnifrax runs one step after another`, n.loc.start.line);
    const [params, defaults] = this.params(n.params);
    const f = this.inFunction(name, params, () => n.body.type === 'BlockStatement' ? n.body.body.flatMap((s) => this.stmt(s)) : this.giveBack(n.body));
    if (Object.keys(defaults).length) f.defaults = defaults;
    this.logic.functions[this.id(name)] = f;
  }
  giveBack(n) { const e = this.expr(n); this.gives(ty(e)); return [{ give: e }]; }
  kind(n) {
    if (n.superClass) this.builds(n.id.name, this.src(n.superClass), n.loc.start.line, `class ${n.id.name} extends ${this.src(n.superClass)}`);
    const k = { can: {} }, starts = [];
    for (const m of n.body.body) {
      const line = m.loc.start.line;
      if (m.type === 'PropertyDefinition' && !m.static && m.key.type === 'Identifier' && !m.computed) starts.push({ set: { field: this.id(m.key.name), of: { name: 'my' } }, to: m.value ? this.expr(m.value) : val(null) });
      else if (m.type === 'MethodDefinition' && !m.static && !m.computed && m.key.type === 'Identifier' && ['method', 'constructor', 'get'].includes(m.kind)) {
        const [params, defaults] = this.params(m.value.params), key = `${n.id.name}.${m.key.name}`;
        const f = this.inFunction(key, params, () => m.value.body.body.flatMap((s) => this.stmt(s)), { kind: n.id.name }); if (Object.keys(defaults).length) f.defaults = defaults;
        if (m.kind === 'constructor') k.create = f; else { k.can[this.id(m.key.name)] = f; if (m.kind === 'get') this.note('gap', `${m.key.name} is read like a value in the old code. In Omnifrax it is asked for with ${m.key.name}()`, line, this.src(m)); }
      } else this.note('gap', 'This part of a class isn\'t supported', line, this.src(m));
    }
    this.startWith(k, starts);
    this.logic.kinds[this.id(n.id.name)] = k;
  }
  block(n) { this.push(); const s = n.type === 'BlockStatement' ? n.body.flatMap((x) => this.stmt(x)) : this.stmt(n); this.pop(); return s; }

  /** One statement. Code Omnifrax didn't expect becomes a gap for that statement alone, and the rest of the file still comes over. */
  stmt(n) {
    const scopes = this.scopes, depth = scopes.length, fn = this.fn, hoist = this.hoist;
    try { return this.step(n); } catch (e) { this.scopes = scopes; scopes.length = depth; this.fn = fn; this.hoist = hoist; return this.gapS(unexpected(e), n); }
  }
  step(n) {
    switch (n.type) {
      case 'EmptyStatement': return [];
      case 'BlockStatement': return this.block(n);
      case 'VariableDeclaration': return n.declarations.flatMap((d) => this.declareOne(d, n));
      case 'FunctionDeclaration': { const f = this.inner(n); if (!f) return this.gapS('A function inside a function, longer than one line, isn\'t supported', n); const v = this.declare(n.id.name, 'function'); return [{ set: nm(v.id), to: f }]; }
      case 'ClassDeclaration': return this.gapS('A class inside a block isn\'t supported', n);
      case 'ReturnStatement': if (!this.fn) return [{ stop: 'program' }]; if (!n.argument) return [{ stop: 'function' }]; return this.giveBack(n.argument);
      case 'IfStatement': {
        const s = { if: [] }; let x = n; const q = this.testing(() => this.yes(n.test));
        for (;;) { s.if.push({ when: x === n ? q.when : this.yes(x.test), do: this.block(x.consequent) }); if (x.alternate?.type === 'IfStatement') { x = x.alternate; continue; } if (x.alternate) s.otherwise = this.block(x.alternate); return [...q.first, s]; }
      }
      case 'WhileStatement': { const q = this.testing(() => this.yes(n.test)); return [this.loop(q, this.block(n.body))]; }
      case 'DoWhileStatement': return [{ while: this.yes(n.test), do: this.block(n.body), first: true }];
      case 'ForStatement': {
        this.push(); const start = n.init ? (n.init.type === 'VariableDeclaration' ? this.stmt(n.init) : this.exprStmt(n.init)) : [];
        const s = { while: n.test ? this.yes(n.test) : val(true), do: this.block(n.body) }; const each = n.update ? this.exprStmt(n.update) : []; if (each.length) s.each = each; this.pop(); return [...start, s];
      }
      case 'ForOfStatement': case 'ForInStatement': {
        const list = this.expr(n.right); this.push(); const d = n.left.type === 'VariableDeclaration' ? n.left.declarations[0].id : n.left; let out;
        const items = n.type === 'ForInStatement' ? (ty(list) === 'list' ? call('range', [call('length', [list], 'int')], 'list') : call('keys', [list], 'list')) : list;
        if (d.type === 'Identifier') { const v = n.left.type === 'VariableDeclaration' ? this.declare(d.name) : this.find(d.name) || this.declare(d.name); out = [{ for: v.id, in: items, do: this.block(n.body) }]; }
        else if (d.type === 'ArrayPattern' && d.elements.every((e) => e?.type === 'Identifier')) { const pair = `pair${++this.temp > 1 ? this.temp : ''}`; const set = { set: { list: d.elements.map((e) => nm(this.declare(e.name).id)) }, to: nm(pair) }; out = [{ for: pair, in: ty(list) === 'record' ? call('entries', [list], 'list') : items, do: [set, ...this.block(n.body)] }]; }
        else out = this.gapS('This kind of loop variable isn\'t supported', n);
        this.pop(); return out;
      }
      case 'BreakStatement': case 'ContinueStatement': return n.label ? this.gapS('Jumping to a label isn\'t supported', n) : [{ stop: n.type === 'BreakStatement' ? 'loop' : 'turn' }];
      case 'SwitchStatement': return this.choose(n);
      case 'ThrowStatement': { const a = n.argument; return [{ fail: a.type === 'NewExpression' && a.arguments.length ? this.expr(a.arguments[0]) : this.expr(a) }]; }
      case 'TryStatement': {
        if (n.finalizer) this.note('gap', 'The finally part was moved after the try. It won\'t run if the try gives back a value', n.finalizer.loc.start.line, this.src(n.finalizer));
        const s = { try: this.block(n.block), failed: [] };
        if (n.handler) { this.push(); if (n.handler.param?.type === 'Identifier') { const v = this.declare(n.handler.param.name, 'error'); s.as = v.id; } s.failed = this.block(n.handler.body); this.pop(); }
        return [s, ...(n.finalizer ? this.block(n.finalizer) : [])];
      }
      case 'ExpressionStatement': return n.directive ? [] : this.exprStmt(n.expression);
      case 'ImportDeclaration': this.note('gap', `This file uses another file or package (${n.source.value}), which wasn't converted`, n.loc.start.line, this.src(n)); return [];
      default: return this.gapS('This kind of statement isn\'t supported', n);
    }
  }
  declareOne(d, n) {
    if (d.id.type === 'Identifier') {
      if (d.init && /^require$/.test(d.init.callee?.name || '')) { this.note('gap', `This file uses a package (${this.src(d.init.arguments[0] || d.init)}), which wasn't converted`, d.loc.start.line, this.src(d)); return []; }
      if (isFn(d.init)) { const f = this.inner(d.init); if (!f) return this.gapS('A function inside a function, longer than one line, isn\'t supported', n); const v = (this.scopes.length === 1 && !this.fn && this.scopes[0].get(d.id.name)) || this.declare(d.id.name, 'function'); return [{ set: nm(v.id), to: f }]; }
      return this.withHoist(() => { const e = d.init ? this.expr(d.init) : val(null); const v = this.declare(d.id.name, d.init ? ty(e) : undefined); return [{ set: nm(v.id, v.type), to: e }]; });
    }
    if (d.id.type === 'ArrayPattern' && d.id.elements.every((e) => e?.type === 'Identifier')) { const e = this.expr(d.init); return [{ set: { list: d.id.elements.map((x) => nm(this.declare(x.name).id)) }, to: e }]; }
    if (d.id.type === 'ObjectPattern' && d.id.properties.every((p) => p.type === 'Property' && !p.computed && p.value.type === 'Identifier')) {
      const e = this.expr(d.init); let from = e; const out = [];
      if (!simple(e)) { const v = this.declare(`whole${++this.temp}`); out.push({ set: nm(v.id), to: e }); from = nm(v.id); }
      return [...out, ...d.id.properties.map((p) => ({ set: nm(this.declare(p.value.name).id), to: { field: this.id(p.key.name), of: from } }))];
    }
    return this.gapS('This way of taking values apart isn\'t supported', n);
  }
  choose(n) {
    const subject = this.expr(n.discriminant), list = []; let tests = []; this.push();
    for (const [i, c] of n.cases.entries()) {
      if (c.test) tests.push(this.expr(c.test)); else tests.push(null);
      if (!c.consequent.length && i < n.cases.length - 1) continue;
      let body = c.consequent.length === 1 && c.consequent[0].type === 'BlockStatement' ? c.consequent[0].body : c.consequent; const last = body.at(-1), ends = last && ['BreakStatement', 'ReturnStatement', 'ThrowStatement', 'ContinueStatement'].includes(last.type);
      if (last?.type === 'BreakStatement' && !last.label) body = body.slice(0, -1);
      list.push({ other: tests.includes(null), tests, body: body.flatMap((s) => this.stmt(s)), falls: (!ends && i < n.cases.length - 1) || hasBreak(body) }); tests = [];
    }
    this.pop();
    let first = [], on = subject; if (!simple(subject)) { on = nm(this.declare(`choice${++this.temp > 1 ? this.temp : ''}`, ty(subject)).id, ty(subject)); first = [{ set: on, to: subject }]; }
    const s = arms(on, list); return s ? [...first, s] : this.gapS('This switch runs from one case into the next, or stops in the middle', n);
  }
  target(n) {
    if (n.type === 'Identifier') { const v = this.find(n.name) || this.declare(n.name); if (this.fn && this.scopes[0].get(n.name) === v) this.fn.shares.add(n.name); return nm(v.id, v.type); }
    if (n.type === 'MemberExpression') { const o = this.expr(n.object); if (n.computed) return { item: o, at: this.expr(n.property) }; if (n.property.type === 'Identifier') return n.property.name === 'length' ? null : { field: this.id(n.property.name), of: o }; }
    if (n.type === 'ArrayPattern' && n.elements.every(Boolean)) { const l = n.elements.map((e) => this.target(e)); return l.every(Boolean) ? { list: l } : null; }
    return null;
  }
  exprStmt(n) {
    const line = n.loc.start.line;
    if (n.type === 'SequenceExpression') return n.expressions.flatMap((x) => this.exprStmt(x));
    if (n.type === 'UpdateExpression') { const to = this.target(n.argument); return to ? [{ set: to, to: op(n.operator === '++' ? '+' : '-', to, val(1)) }] : this.gapS('That can\'t be changed this way', n); }
    if (n.type === 'AssignmentExpression') return this.withHoist(() => {
      if (n.left.type === 'MemberExpression' && n.left.property.name === 'length' && n.right.value === 0) return [{ run: call('empty', [this.expr(n.left.object)]) }];
      if (n.right.type === 'AssignmentExpression' && n.operator === '=' && n.right.operator === '=') { const inner = this.exprStmt(n.right), from = this.target(n.right.left), to = this.target(n.left); return to && from ? [...inner, { set: to, to: from }] : this.gapS('That can\'t be given a value', n); }
      const right = n.operator === '=' ? this.expr(n.right) : null, to = this.target(n.left); if (!to) return this.gapS('That can\'t be given a value', n);
      if (n.operator === '=') { if (n.left.type === 'Identifier') { const v = this.find(n.left.name); if (v.type === 'unknown' || v.type === 'nothing') v.type = ty(right); else if (v.type !== ty(right) && ty(right) !== 'unknown') v.type = v.type === 'int' && ty(right) === 'float' ? 'float' : 'mixed'; } if ('field' in to) this.keyType(to.field, ty(right)); return [{ set: to, to: right }]; }
      const sign = n.operator.slice(0, -1), from = to;
      if (sign === '||' || sign === '??') return [{ if: [{ when: not(this.trueish(this.soft(to))), do: [{ set: to, to: this.expr(n.right) }] }] }];
      if (sign === '&&') return this.gapS('This way of giving a value isn\'t supported', n);
      const e = this.math(sign, from, this.expr(n.right), n); if (n.left.type === 'Identifier') { const v = this.find(n.left.name); if (v.type !== ty(e)) v.type = ty(e) === 'unknown' ? v.type : v.type === 'unknown' ? ty(e) : v.type === 'int' && ty(e) === 'float' ? 'float' : v.type; } return [{ set: to, to: e }];
    });
    if (n.type === 'AwaitExpression') { this.note('gap', 'Waiting for something (await) isn\'t supported', line, this.src(n)); return this.exprStmt(n.argument); }
    if (n.type === 'CallExpression') {
      const c = n.callee, o = c.type === 'MemberExpression' && !c.computed ? c.object : null, m = o && c.property.name;
      if (o?.type === 'Identifier' && o.name === 'console' && ['log', 'info'].includes(m)) return this.withHoist(() => [{ show: n.arguments.map((a) => this.printed(this.expr(a))) }]);
      if (this.src(c) === 'process.stdout.write') return [{ write: [this.expr(n.arguments[0])] }];
      if (m === 'push') { const l = this.expr(o); return n.arguments.map((a) => a.type === 'SpreadElement' ? { run: call('add_all', [l, this.expr(a.argument)]) } : { run: call('add', [l, this.expr(a)]) }); }
      if (m === 'unshift' && n.arguments.length === 1) return [{ run: call('insert_at', [this.expr(o), val(0), this.expr(n.arguments[0])]) }];
      if (m === 'reverse' && !this.ownMethod(o, m)) return [{ run: call('reverse', [this.expr(o)]) }];
      if (m === 'sort' && !this.ownMethod(o, m)) return [{ run: this.sorting(this.expr(o), n, 'sort') }];
      if (m === 'splice' && n.arguments.length === 3 && n.arguments[1].value === 0) return [{ run: call('insert_at', [this.expr(o), this.expr(n.arguments[0]), this.expr(n.arguments[2])]) }];
      if (m === 'forEach' && isFn(n.arguments[0])) {
        const f = n.arguments[0], list = this.expr(o); if (f.params.length > 2 || f.params.some((p) => p.type !== 'Identifier') || hasReturn(f.body)) return this.gapS('This forEach isn\'t supported', n);
        this.push(); const p = f.params.map((x) => this.declare(x.name).id); let out; const body = () => f.body.type === 'BlockStatement' ? this.block(f.body) : this.exprStmt(f.body);
        if (p.length === 2) { const pair = `pair${++this.temp > 1 ? this.temp : ''}`; out = [{ for: pair, in: ty(list) === 'record' ? call('entries', [list]) : call('numbered', [list]), do: [{ set: { list: ty(list) === 'record' ? [nm(p[1]), nm(p[0])] : [nm(p[1]), nm(p[0])] }, to: nm(pair) }, ...body()] }]; if (ty(list) === 'record') out[0].do[0].set.list = [nm(p[1]), nm(p[0])]; }
        else out = [{ for: p[0] || 'item', in: ty(list) === 'record' ? call('values', [list]) : list, do: body() }];
        this.pop(); return out;
      }
      if (o && ty(this.quiet(() => this.expr(o))) === 'set' && m === 'add') { const l = this.expr(o), v = this.expr(n.arguments[0]); return [{ if: [{ when: not(call('contains', [l, v], 'bool')), do: [{ run: call('add', [l, v]) }] }] }]; }
      if (o && ty(this.quiet(() => this.expr(o))) === 'record' && m === 'set') return [{ set: { item: this.expr(o), at: this.expr(n.arguments[0]) }, to: this.expr(n.arguments[1]) }];
    }
    if (n.type === 'UnaryExpression' && n.operator === 'delete' && n.argument.type === 'MemberExpression') { const a = n.argument; return [{ run: call('remove_key', [this.expr(a.object), a.computed ? this.expr(a.property) : val(a.property.name)]) }]; }
    if (n.type === 'LogicalExpression' && n.operator === '&&') return [{ if: [{ when: this.yes(n.left), do: this.exprStmt(n.right) }] }];
    if (n.type === 'ConditionalExpression') return [{ if: [{ when: this.yes(n.test), do: this.exprStmt(n.consequent) }], otherwise: this.exprStmt(n.alternate) }];
    if (n.type === 'Literal') return [];
    return this.withHoist(() => { const e = this.expr(n); return [{ run: e }]; });
  }
  quiet(f) { const n = this.notes, s = this.seen, h = this.hoist; this.notes = []; this.seen = new Set(s); this.hoist = { before: [], after: [], names: [] }; const r = f(); this.notes = n; this.seen = s; this.hoist = h; return r; }
  printed(e) { return ['text', 'int', 'float', 'bool', 'number'].includes(ty(e)) || 'value' in e && e.value !== null ? e : ['list', 'record', 'set', 'nothing', 'mixed'].includes(ty(e)) || 'value' in e ? call('old_text', [e, val('javascript')], 'text') : e; }

  /** A one-expression function as a value, or null. */
  inner(n) {
    if (!isFn(n) || n.async || n.generator || !n.params.every((p) => p.type === 'Identifier')) return null;
    let b = n.body; if (b.type === 'BlockStatement') { if (b.body.length !== 1 || b.body[0].type !== 'ReturnStatement' || !b.body[0].argument) return null; b = b.body[0].argument; }
    this.push(); const given = n.params.map((p) => this.declare(p.name).id), give = this.expr(b); this.pop(); return t({ given, give }, 'function');
  }
  worker(n, takes = 1) { // a function handed to map, filter and friends. Gives { f, two } where two means it also wants the place.
    if (n.type === 'Identifier') { if (n.name === 'Boolean') return { f: t({ given: ['x'], give: call('js_true', [nm('x')], 'bool') }, 'function') }; if (n.name === 'Number') return { f: nm('to_number') }; if (n.name === 'String') return { f: nm('to_text') }; return { f: this.expr(n) }; }
    const f = isFn(n) ? this.inner(n) : null; if (!f) return { f: this.gap('This function is too long to hand over. Give it a name first', n) };
    return { f, two: f.given.length > takes };
  }
  overList(word, list, n, type) {
    const { f, two } = this.worker(n.arguments[0]);
    const g = f.give && ['filter', 'any', 'all', 'find'].includes(word) && !BOOL.has(ty(f.give)) ? { given: f.given, give: this.trueish(f.give) } : f;
    if (!two) return call(word, [list, g], type);
    if (word === 'find') return this.gap('find with a place isn\'t supported', n);
    const pair = { given: ['pair'], give: swap(g.give, { [f.given[0]]: { item: nm('pair'), at: val(1) }, [f.given[1]]: { item: nm('pair'), at: val(0) } }) }, r = call(word, [call('numbered', [list], 'list'), pair], type);
    return word === 'filter' ? call('map', [r, { given: ['pair'], give: { item: nm('pair'), at: val(1) } }], 'list') : r;
  }
  sorting(list, n, word) {
    const f = n.arguments[0]; const type = word === 'sorted' ? 'list' : undefined;
    if (!f) return call(word, [list, { given: ['x'], give: call('to_text', [nm('x')], 'text') }], type);
    const g = isFn(f) ? this.inner(f) : null; if (!g) { const w = this.expr(f); return word === 'sort' ? call('sort_with', [list, w]) : this.gap('Sorting with this function isn\'t supported here', n); }
    const [a, b] = g.given, e = g.give, side = (x, from, to) => swap(x, { [from]: nm('x'), [to]: nm('x') });
    const cmp = 'do' in e && e.do === '-' ? [e.left, e.right] : null;
    if (cmp && JSON.stringify(side(cmp[0], a, a)) === JSON.stringify(side(cmp[1], b, b)) && !mentions(cmp[0], b) && !mentions(cmp[1], a)) { const by = side(cmp[0], a, a); return 'name' in by ? call(word, [list], type) : call(word, [list, { given: ['x'], give: by }], type); }
    if (cmp && JSON.stringify(side(cmp[0], b, b)) === JSON.stringify(side(cmp[1], a, a)) && !mentions(cmp[0], a) && !mentions(cmp[1], b)) { const by = side(cmp[0], b, b); return call(word, [list, 'name' in by ? val(null) : { given: ['x'], give: by }, val(true)], type); }
    return word === 'sort' ? call('sort_with', [list, g]) : this.gap('Sorting with this comparison isn\'t supported here. Sort in a line of its own', n);
  }
  soft(e) { return 'item' in e ? t(call('value_or', [e.item, e.at]), ty(e)) : 'field' in e && e.of.name !== 'my' ? call('value_or', [e.of, val(e.field)]) : e; }
  trueish(e) { return BOOL.has(ty(e)) || isNumber(e) || ty(e) === 'text' ? e : call('js_true', [e], 'bool'); }
  yes(n) {
    if (n.type === 'LogicalExpression' && n.operator !== '??') return op(n.operator === '&&' ? 'and' : 'or', this.yes(n.left), this.yes(n.right));
    if (n.type === 'UnaryExpression' && n.operator === '!') return not(this.yes(n.argument));
    return this.trueish(this.soft(this.expr(n)));
  }
  math(o, a, b, n) {
    if (o === '%') return call('remainder', [a, b], isNumber(a) && isNumber(b) ? (ty(a) === 'int' && ty(b) === 'int' ? 'int' : 'float') : 'number');
    if (o === '**') return op('^', a, b);
    if (o === '|' && b.value === 0) return call('whole', [a], 'int');
    if (o === '>>' && 'value' in b) return call('divide_floor', [a, val(2 ** b.value)], 'int');
    if (o === '<<' && 'value' in b) return op('*', a, val(2 ** b.value));
    if ('&|^'.includes(o)) { this.once('check', 'JavaScript works with bits of 32-bit numbers. Omnifrax uses the whole number'); return call({ '&': 'bits_and', '|': 'bits_or', '^': 'bits_xor' }[o], [a, b], 'int'); }
    if (!'+-*/'.includes(o)) return this.gap(`${o} isn't supported`, n);
    if (o === '/' ) this.once('info', 'JavaScript gives Infinity when it divides by zero. Omnifrax stops with an error');
    return op(o, a, b);
  }
  ownMethod(o, m) { const y = ty(this.quiet(() => this.expr(o))); return y.startsWith?.('kind:') || (!['list', 'text', 'record', 'set'].includes(y) && Object.values(this.classes).some((s) => s.has(m))); }

  expr(n) {
    const line = n.loc.start.line;
    switch (n.type) {
      case 'Literal': if (n.regex) return this.gap('Text patterns (regular expressions) aren\'t supported here', n); if (n.bigint) return whole(n.bigint); return typeof n.value === 'number' ? (Number.isInteger(n.value) && !Number.isSafeInteger(n.value) ? t({ value: n.value }, 'int') : val(n.value)) : val(n.value);
      case 'TemplateLiteral': { let e = null; n.quasis.forEach((s, i) => { const text = s.value.cooked; if (text || !e) e = e ? op('+', e, val(text)) : val(text); if (n.expressions[i]) { const x = this.expr(n.expressions[i]); e = e.value === '' && ty(x) === 'text' ? x : op('+', e, x); } }); return t(e, 'text'); }
      case 'Identifier': {
        if (n.name === 'undefined') return val(null); if (n.name === 'NaN' || n.name === 'Infinity') return this.gap(`${n.name} has no match in Omnifrax`, n);
        const v = this.find(n.name); if (v) return nm(v.id, v.type); if (this.names.has(n.name)) return nm(this.id(n.name), 'function');
        return this.gap(`${n.name} comes from outside this code`, n);
      }
      case 'ThisExpression': return this.fn?.kind ? nm('my', `kind:${this.fn.kind}`) : this.gap('this has no meaning here', n);
      case 'ArrayExpression': { let out = null, run = []; const flush = () => { if (run.length) { const l = t({ list: run }, 'list'); out = out ? op('+', out, l) : l; run = []; } }; for (const e of n.elements) { if (!e) return this.gap('A list with holes isn\'t supported', n); if (e.type === 'SpreadElement') { flush(); const l = call('to_list', [this.expr(e.argument)], 'list'); out = out ? op('+', out, l) : l; } else run.push(this.expr(e)); } flush(); return out || t({ list: [] }, 'list'); }
      case 'ObjectExpression': { let out = null, run = []; const flush = () => { if (run.length || !out) { const r = t({ record: run }, 'record'); out = out ? call('merge', [out, r], 'record') : r; run = []; } }; for (const p of n.properties) { if (p.type === 'SpreadElement') { if (run.length) flush(); const r = this.expr(p.argument); out = out ? call('merge', [out, r], 'record') : call('copy', [r], 'record'); continue; } if (p.kind !== 'init' || p.method) return this.gap('Functions inside an object aren\'t supported. Use a class', n); const key = p.computed ? this.expr(p.key) : val(p.key.type === 'Identifier' ? p.key.name : String(p.key.value)); const value = isFn(p.value) ? this.inner(p.value) : this.expr(p.value); if (!value) return this.gap('Functions inside an object aren\'t supported. Use a class', n); this.keyType(key.value, ty(value)); run.push({ key, value }); } if (run.length || !out) flush(); return out; }
      case 'UnaryExpression': { if (n.operator === '!') return not(this.yes(n.argument)); if (n.operator === 'typeof') return this.gap('typeof is supported only in a comparison with a type name', n); const a = this.expr(n.argument); if (n.operator === '-') return minus(a); if (n.operator === '+') return call('to_number', [a], 'number'); return this.gap(`${n.operator} isn't supported`, n); }
      case 'UpdateExpression': { const to = this.target(n.argument); return to ? this.bump(to, n.operator === '++' ? 1 : -1, n.prefix, this.src(n), line) : this.gap('That can\'t be changed this way', n); }
      case 'AssignmentExpression': return this.gap('Giving a value in the middle of a calculation isn\'t supported', n);
      case 'BinaryExpression': return this.binary(n);
      case 'LogicalExpression': {
        const o = n.operator, b = this.expr(n.right), a = this.expr(n.left);
        if (o !== '??' && BOOL.has(ty(a)) && BOOL.has(ty(b))) return op(o === '&&' ? 'and' : 'or', a, b);
        if (('item' in a || 'field' in a) && o !== '&&' && (o === '??' || b.value === 0 || b.value === '' || b.list?.length === 0 || b.record?.length === 0)) return t(call('value_or', 'item' in a ? [a.item, a.at, b] : [a.of, val(a.field), b]), ty(b));
        if (!simple(a)) return this.gap('Omnifrax can\'t tell which side of this gives the value. Put the left side in a variable first', n);
        const x = this.soft(a), when = o === '??' ? op('is not', x, val(null)) : this.trueish(x); return o === '&&' ? t({ when, then: b, else: x }, ty(b)) : t({ when, then: x, else: b }, ty(a) === ty(b) ? ty(a) : undefined);
      }
      case 'ConditionalExpression': { const a = this.expr(n.consequent), b = this.expr(n.alternate); return t({ when: this.yes(n.test), then: a, else: b }, ty(a) === ty(b) ? ty(a) : isNumber(a) && isNumber(b) ? 'float' : undefined); }
      case 'ArrowFunctionExpression': case 'FunctionExpression': return this.inner(n) || this.gap('This function is too long to be a value. Give it a name first', n);
      case 'MemberExpression': return this.member(n);
      case 'NewExpression': return this.make(n);
      case 'CallExpression': return this.calls(n);
      case 'ChainExpression': return this.gap('?. isn\'t supported', n);
      default: return this.gap('This isn\'t supported', n);
    }
  }
  binary(n) {
    const o = n.operator, eq = { '===': 'is', '==': 'is', '!==': 'is not', '!=': 'is not' }[o];
    if (eq) {
      for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) if (a.type === 'UnaryExpression' && a.operator === 'typeof' && b.type === 'Literal') { const kind = { string: 'text', number: 'number', boolean: 'yes_no', undefined: 'nothing', function: 'function' }[b.value]; if (!kind) return this.gap('This typeof check isn\'t supported', n); return op(eq, call('kind_of', [this.soft(this.expr(a.argument))], 'text'), val(kind)); }
      const a = this.expr(n.left), b = this.expr(n.right), nothing = (x) => 'value' in x && x.value === null;
      if (o.length === 2 && !nothing(a) && !nothing(b) && ty(a) !== ty(b)) this.note('check', `${o} compares loosely in JavaScript ("1" ${o} 1). Omnifrax compares exactly`, n.loc.start.line, this.src(n));
      if (['list', 'record'].includes(ty(a)) && ['list', 'record'].includes(ty(b))) this.note('check', 'JavaScript asks whether two lists are the same one. Omnifrax asks whether they hold the same', n.loc.start.line, this.src(n));
      return op(eq, nothing(b) ? this.soft(a) : a, nothing(a) ? this.soft(b) : b);
    }
    if (o === 'in') return call('has_key', [this.expr(n.right), this.expr(n.left)], 'bool');
    if (['<', '<=', '>', '>='].includes(o)) return op(o, this.expr(n.left), this.expr(n.right));
    if (o === 'instanceof') return this.gap('instanceof isn\'t supported', n);
    return this.math(o, this.expr(n.left), this.expr(n.right), n);
  }
  member(n) {
    if (n.optional) return this.gap('?. isn\'t supported', n);
    if (n.object.type === 'Identifier' && !this.find(n.object.name)) {
      const name = this.src(n), known = { 'Math.PI': Math.PI, 'Math.E': Math.E, 'Number.MAX_SAFE_INTEGER': Number.MAX_SAFE_INTEGER, 'Number.EPSILON': Number.EPSILON }; if (name in known) return val(known[name]);
      return this.gap(`${n.object.name} comes from outside this code`, n);
    }
    const o = this.expr(n.object);
    if (n.computed) return t({ item: o, at: this.expr(n.property) }, ty(o) === 'text' ? 'text' : undefined);
    const k = n.property.name; if (n.property.type !== 'Identifier') return this.gap('Private parts of a class aren\'t supported', n);
    if (k === 'length' || k === 'size') return call('length', [o], 'int'); if (k === 'message' && ty(o) === 'error') return t(o, 'text');
    return t({ field: this.id(k), of: o }, this.known.keys?.[k]);
  }
  make(n) {
    const c = n.callee.name, a = n.arguments;
    if (c && this.classes[c]) { const args = a.map((x) => this.expr(x)); this.called(`${c}.constructor`, args); return t({ new: this.id(c), with: args }, `kind:${c}`); }
    if (c === 'Map' && !a.length) return t({ record: [] }, 'record'); if (c === 'Set') return a.length ? call('unique', [this.expr(a[0])], 'set') : t({ list: [] }, 'set');
    if (c === 'Array' && a.length === 1) return call('fill', [val(null), this.expr(a[0])], 'list'); if (c === 'Error') return a[0] ? this.expr(a[0]) : val('Error');
    return this.gap(`Omnifrax has no ${c || 'match for this'}`, n);
  }
  calls(n) {
    const c = n.callee, args = () => n.arguments.map((a) => a.type === 'SpreadElement' ? this.gap('... in a call isn\'t supported', a) : this.expr(a));
    if (n.optional) return this.gap('?. isn\'t supported', n);
    if (c.type === 'Identifier') {
      if (this.find(c.name)) return call(this.find(c.name).id, args());
      if (this.names.has(c.name)) { const a = args(); this.called(c.name, a); return call(this.id(c.name), a, this.known.returns[c.name]); }
      const one = { String: ['to_text', 'text'], Number: ['to_number', 'number'], parseFloat: ['to_number', 'float'], Boolean: ['js_true', 'bool'] }[c.name]; if (one && n.arguments.length === 1) return call(one[0], args(), one[1]);
      if (c.name === 'parseInt') { const a = args(); if (a.length > 1 && a[1].value !== 10) return this.gap('Reading numbers in another base isn\'t supported', n); if (ty(a[0]) !== 'int') this.once('check', 'parseInt reads the digits at the start of any text ("12px" is 12). Omnifrax asks for a whole number and stops otherwise'); return ty(a[0]) === 'float' || ty(a[0]) === 'number' ? call('whole', [a[0]], 'int') : call('to_whole', [a[0]], 'int'); }
      if (c.name === 'isNaN' && n.arguments.length === 1) return not(call('is_number', args(), 'bool'));
      return this.gap(`${c.name} comes from outside this code`, n);
    }
    if (c.type === 'Super') return this.parentCall('create', args()); if (c.object?.type === 'Super' && !c.computed) return this.parentCall(c.property.name, args());
    if (c.type !== 'MemberExpression' || c.computed) return this.gap('This kind of call isn\'t supported', n);
    const m = c.property.name, on = c.object, name = on.type === 'Identifier' && !this.find(on.name) ? on.name : null;
    if (name === 'Math') { if (m === 'pow') return op('^', ...args()); if (m === 'random') { this.note('check', 'This uses chance, so old and new can\'t be compared by their output', n.loc.start.line); return call('random', [], 'float'); } if (n.arguments[0]?.type === 'SpreadElement' && (m === 'min' || m === 'max')) return call(MATH[m], [this.expr(n.arguments[0].argument)], 'number'); if (MATH[m]) { const a = args(); return call(MATH[m], a, WHOLE.has(m) ? 'int' : ['min', 'max', 'abs'].includes(m) && a.every((x) => ty(x) === 'int') ? 'int' : 'float'); } return this.gap(`Math.${m} has no match in Omnifrax`, n); }
    if (name === 'Object' && ['keys', 'values', 'entries'].includes(m)) return call(m, args(), 'list'); if (name === 'Object' && m === 'assign' && n.arguments.length === 2) return call('merge', args(), 'record');
    if (name === 'Array' && m === 'isArray') return op('is', call('kind_of', args(), 'text'), val('list'));
    if (name === 'Array' && m === 'from') { const a = n.arguments[0]; if (!a || a.type === 'SpreadElement') return this.gap('This Array.from isn\'t supported', n); if (a.type === 'ObjectExpression' && a.properties[0]?.key?.name === 'length') { const r = call('range', [this.expr(a.properties[0].value)], 'list'); if (!n.arguments[1]) return call('fill', [val(null), this.expr(a.properties[0].value)], 'list'); const f = this.inner(n.arguments[1]); if (!f) return this.gap(isFn(n.arguments[1]) ? 'This function is too long to hand over' : 'Here Array.from needs the function written inside it', n); return call('map', [r, { given: [f.given[1] || 'i'], give: f.give }], 'list'); } const l = call('to_list', [this.expr(a)], 'list'); return n.arguments[1] ? call('map', [l, this.worker(n.arguments[1]).f], 'list') : l; }
    if (name === 'Number' && ['isInteger', 'parseFloat', 'parseInt'].includes(m)) { const a = args(); return m === 'isInteger' ? op('is', call('whole', a), a[0]) : call(m === 'parseInt' ? 'to_whole' : 'to_number', a, m === 'parseInt' ? 'int' : 'float'); }
    if (name === 'String' && m === 'fromCharCode') return call('letter_of', args(), 'text');
    if (name) return this.gap(`${name} comes from outside this code`, n);
    const o = this.expr(on), y = ty(o);
    if (this.ownMethod(on, m)) { const a = args(); const k = y.startsWith('kind:') ? this.owner(y.slice(5), (x) => this.classes[x]?.has(m)) : Object.keys(this.classes).find((x) => this.classes[x].has(m)); this.called(`${k}.${m}`, a); return t({ method: this.id(m), on: o, with: a }, this.known.returns[`${k}.${m}`]); }
    switch (m) {
      case 'map': return this.overList('map', o, n, 'list'); case 'filter': return this.overList('filter', o, n, 'list'); case 'find': return this.overList('find', o, n); case 'some': return this.overList('any', o, n, 'bool'); case 'every': return this.overList('all', o, n, 'bool');
      case 'reduce': { if (n.arguments.length < 2) return this.gap('reduce needs a first value here', n); const { f } = this.worker(n.arguments[0], 2); if (f.given?.length > 2) return this.gap('reduce with a place isn\'t supported', n); const s = this.expr(n.arguments[1]); return call('reduce', [o, f, s], ty(s) === 'int' ? 'number' : ty(s)); }
      case 'sort': if (!('call' in o)) this.note('check', 'The old code also puts the first list in order. Here only the new one is', n.loc.start.line, this.src(n)); return this.sorting(o, n, 'sorted');
      case 'reverse': if (!('call' in o)) this.note('check', 'The old code also turns the first list around. Here only the new one is', n.loc.start.line, this.src(n)); return call('reversed', [o], y === 'unknown' ? 'list' : y);
      case 'push': case 'unshift': case 'forEach': return this.gap(`${m} is supported only in a line of its own`, n);
      case 'get': if (y === 'record') return call('value_or', [o, ...args()]); break;
      case 'has': return call(y === 'set' ? 'contains' : 'has_key', [o, ...args()], 'bool');
      case 'delete': return this.gap('delete is supported only on objects, as in delete box.key', n);
      case 'splice': if (n.arguments.length === 2 && n.arguments[1].value === 1) return t({ list: [call('remove_at', [o, this.expr(n.arguments[0])])] }, 'list'); return this.gap('This splice isn\'t supported', n);
      case 'fill': if (o.call === 'fill') return call('fill', [this.expr(n.arguments[0]), o.with[1]], 'list'); return this.gap('fill is supported only on a new list', n);
      case 'charAt': { const i = n.arguments[0] ? this.expr(n.arguments[0]) : val(0); return call('part', [o, i, op('+', i, val(1))], 'text'); } case 'charCodeAt': case 'codePointAt': return call('code_of', [{ item: o, at: n.arguments[0] ? this.expr(n.arguments[0]) : val(0) }], 'int');
      case 'join': return call('join', [o, n.arguments[0] ? this.expr(n.arguments[0]) : val(',')], 'text'); case 'concat': return n.arguments.reduce((x, a) => op('+', x, this.expr(a)), o);
      case 'keys': case 'values': case 'entries': return call(m === 'entries' && y !== 'record' ? 'numbered' : m, [o], 'list');
      case 'replace': case 'replaceAll': { if (n.arguments.length !== 2) return this.gap(`This ${m} isn't supported`, n); const r = n.arguments[0].regex; if (r) { if (/[.*+?^${}()|[\]\\]/.test(r.pattern) || !/^g?$/.test(r.flags)) return this.gap('This text pattern isn\'t supported', n); return call(r.flags ? 'replace' : 'replace_first', [o, val(r.pattern), this.expr(n.arguments[1])], 'text'); } return call(m === 'replace' ? 'replace_first' : 'replace', [o, ...args()], 'text'); }
      case 'split': if (n.arguments[0]?.regex) return n.arguments[0].regex.pattern === '\\s+' ? call('split', [o], 'list') : this.gap('This text pattern isn\'t supported', n); return n.arguments.length === 1 ? call('split', [o, ...args()], 'list') : this.gap('This split isn\'t supported', n);
      case 'toString': return n.arguments.length ? this.gap('Writing numbers in another base isn\'t supported', n) : call('to_text', [o], 'text');
      default: {
        const w = { pop: ['remove_last'], shift: ['remove_first'], slice: ['part', y === 'text' ? 'text' : y === 'list' ? 'list' : undefined], substring: ['part', 'text'], indexOf: ['position', 'int'], lastIndexOf: ['last_position', 'int'], includes: ['contains', 'bool'], toUpperCase: ['upper', 'text'], toLowerCase: ['lower', 'text'], trim: ['trim', 'text'], trimStart: ['trim_start', 'text'], trimEnd: ['trim_end', 'text'], startsWith: ['starts_with', 'bool'], endsWith: ['ends_with', 'bool'], padStart: ['pad_left', 'text'], padEnd: ['pad_right', 'text'], repeat: ['repeat_text', 'text'], toFixed: ['decimals', 'text'] }[m];
        if (Array.isArray(w)) { const a = args(); if (m === 'slice' && !a.length) return call('copy', [o], y); if (m === 'toFixed' && !a.length) a.push(val(0)); return call(w[0], [o, ...a], w[1]); }
        
        return this.gap(`Omnifrax has no match for .${m}()`, n);
      }
    }
    return this.gap(`Omnifrax has no match for .${m}()`, n);
  }
}
const isFn = (n) => n?.type === 'ArrowFunctionExpression' || n?.type === 'FunctionExpression';
/** Why a statement stopped: a reason the converter gave, or code it didn't expect. */
const unexpected = (e) => (e instanceof Halt ? e.message.charAt(0).toUpperCase() + e.message.slice(1) : 'Omnifrax couldn\'t convert this');
const walk = (n, hit, stop) => { if (!n || typeof n !== 'object') return false; if (Array.isArray(n)) return n.some((x) => walk(x, hit, stop)); if (n.type && stop(n)) return false; if (n.type && hit(n)) return true; return Object.values(n).some((x) => typeof x === 'object' && walk(x, hit, stop)); };
const hasReturn = (n) => walk(n, (x) => x.type === 'ReturnStatement', (x) => isFn(x));
const hasBreak = (l) => walk(l, (x) => x.type === 'BreakStatement', (x) => isFn(x) || /^(For|While|DoWhile|Switch)/.test(x.type));
