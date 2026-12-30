// The lexical layer: a code file in any language the lexicon knows (about 100), read as words. For each file it gives
// the lines of code, of comments and blank ones, the words by kind, the words of its logic (decisions, loops, errors),
// what the file defines (functions, types, modules, tables) and what it uses (packages and other files). Nothing is
// run and nothing is converted here. Omnifrax converts nine languages into steps; for every other one, this layer is
// what Omnifrax can still read and show of it.
//
// How each language is read is data, in schema/omnifrax-lexicon.json (made by scripts/make-lexicon.js). This file only
// knows how to apply it. No lookbehind in any pattern: Safari before 16.4, on older iPhones, can't read them.
import { lexicon } from './lexicon-data.js';

export { lexicon };
const BY_NAME = new Map(), BY_EXT = new Map(), BY_FILE = new Map(), ENDINGS = [];
for (const l of lexicon.languages) {
  BY_NAME.set(l.name, l);
  for (const e of l.extensions) { if (!BY_EXT.has(e)) BY_EXT.set(e, []); BY_EXT.get(e).push(l); }
  for (const n of l.names || []) BY_FILE.set(n.toLowerCase(), l);
  if (l.ending) ENDINGS.push([l.ending.toLowerCase(), l]);
}
ENDINGS.sort((a, b) => b[0].length - a[0].length);

/** Every language the lexicon knows, by name. */
export const LEXICAL_LANGUAGES = lexicon.languages.map((l) => l.name);
/** A language of the lexicon by name, or null. */
export const lexiconLanguage = (name) => BY_NAME.get(name) || null;

/**
 * The language a file is written in, from its name, or null. When languages share an ending (.m is Objective-C or
 * MATLAB), the text decides. names: false leaves out whole file names such as Rakefile.
 */
export function languageOf(path, text, { names = true } = {}) {
  const low = String(path ?? '').split('/').pop().toLowerCase();
  for (const [e, l] of ENDINGS) if (low.endsWith(e) && low.length > e.length) return l.name;
  const dot = low.lastIndexOf('.'), list = dot > 0 ? BY_EXT.get(low.slice(dot + 1)) : null;
  if (list) {
    if (list.length === 1) return list[0].name;
    const sniffed = typeof text === 'string' && list.find((l) => l.sniff && compile(l).sniff.test(text));
    return (sniffed || list.find((l) => !l.sniff) || list[0]).name;
  }
  return names ? BY_FILE.get(low)?.name ?? null : null;
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A pattern inside one larger pattern can't have groups of its own: they would shift the others.
const noGroups = (src) => src.replace(/\\.|\((?!\?)/g, (m) => (m === '(' ? '(?:' : m));
const CACHE = new Map();
// A number: a digit, then letters, digits, _ and dots, and a power of ten or of two with its sign: 1e-5, 0x1p+3, 2.5f.
const NUMBER = '\\p{N}(?:[eEpP][+-]?\\p{N}|[\\p{L}\\p{N}_.])*';
const lower = (t) => t.toLowerCase();

/** The language and those it builds on, each once: JSX takes JavaScript's words, Astro JavaScript's and TypeScript's. */
function chainOf(l) {
  const out = [], visit = (x) => { if (x && !out.includes(x)) { out.push(x); for (const b of x.base || []) visit(BY_NAME.get(b)); } };
  visit(l); return out;
}

/** The words of an entry of the lexicon as the reader meets them in code, in the shape the language writes words in:
 *  #if, @foreach, .and., -eq and %define are if, foreach, and, eq and define; Smalltalk's to:do: is to and do; yield from
 *  is two words. A qualified name such as jsp:useBean or client:load is an attribute, not a word of the language. */
function wordsOf(entry, whole) {
  const s = String(entry).trim();
  if (!s) return [];
  if (whole.test(s)) return [s];
  let parts;
  if (/:$/.test(s)) parts = s.split(':');
  else if (/^[^\s:]+::?[^\s:]/.test(s)) return [];
  else parts = s.replace(/^[@#$%:/.!?'`*\\{[(<-]+/, '').replace(/[.:}\])>]+$/, '').split(/\s+/);
  const out = [];
  for (const p of parts) {
    const t = whole.test(p) ? p : p.replace(/[?!#]+$/, '');
    if (t && [...t].length > 1 && whole.test(t)) out.push(t);
  }
  return out;
}

/** A language of the lexicon, ready to read with: its marks, its words as sets, and its patterns compiled. */
function compile(l) {
  let c = CACHE.get(l.name); if (c) return c;
  const fam = lexicon.families[l.family] || lexicon.families.plain, ci = !!l.ci, fold = ci ? lower : (t) => t;
  const pat = (p) => ({ kind: p.kind, re: new RegExp(p.pattern, p.flags || ''), where: p.where || 'any', text: !!p.text, block: p.block && [new RegExp(p.block[0], p.flags || ''), new RegExp(p.block[1], p.flags || '')] });
  // Its words, with those of the languages it builds on. A word on two lists is a literal before a type, and a type
  // before a keyword: int is a type in C, and true a literal. Only a reserved word or a literal can't be a name.
  const shape = (lexicon.shapes[l.word] || lexicon.shapes.plain).pattern, whole = new RegExp(`^(?:${shape})$`, 'u');
  const chain = chainOf(l), withCode = l.code ? [...chain, ...chainOf(BY_NAME.get(l.code))] : chain;
  const kinds = new Map(), notNames = new Set(), RANK = { keyword: 1, type: 2, literal: 3 };
  for (const x of chain) for (const [list, entries] of Object.entries(x.words || {})) {
    const kind = list === 'types' ? 'type' : list === 'literals' ? 'literal' : 'keyword';
    for (const e of entries) for (const word of wordsOf(e, whole)) {
      const k = fold(word); if ((RANK[kinds.get(k)] || 0) < RANK[kind]) kinds.set(k, kind);
      if (list === 'reserved' || list === 'literals') notNames.add(k);
    }
  }
  // The words of its logic, and of the language its tags hold code in when it is a template.
  const logic = (k) => new Set(withCode.flatMap((x) => x.logic?.[k] || []).flatMap((e) => wordsOf(e, whole)).map(fold));
  // Its marks of more than one character, longest first, so === is one symbol and not three.
  const symbols = [...new Set(chain.flatMap((x) => x.symbols || []))].filter((s) => [...s].length > 1 && !/["'`\s\p{L}\p{N}]/u.test(s)).sort((a, b) => b.length - a.length);
  c = {
    name: l.name, ci, fold, braces: !!fam.braces, special: new Set(l.special || []), nest: !!l.nest,
    line: [...(fam.line || []), ...(l.line || [])], lineStart: [...(fam.lineStart || []), ...(l.lineStart || [])],
    block: [...(fam.block || []), ...(l.block || [])], long: [...(fam.long || []), ...(l.long || [])], quote: l.quote || fam.quote || [],
    char: !!fam.char, doc: !!fam.doc, wordHash: !!fam.wordHash, atStart: [...(fam.atStart || []), ...(l.atStart || [])], end: fam.end || [], rem: !!fam.rem, column7: !!(l.column7 ?? fam.column7),
    span: !!fam.span, escape: fam.escape ?? '\\', spaced: l.family === 'rb' || l.family === 'perl',
    kinds, notNames,
    tokens: new RegExp(`(${noGroups(shape)})|(${NUMBER})|(${symbols.map(esc).join('|')}${symbols.length ? '|' : ''}[^\\s\\p{L}\\p{N}_"'\`])`, 'gu'),
    branches: logic('branches'), loops: logic('loops'), errors: logic('errors'),
    notAfter: new Set([...(lexicon.notAfter || []), ...withCode.flatMap((x) => x.logic?.notAfter || [])].map(lower)),
    defines: (l.defines || []).map(pat), uses: (l.uses || []).map(pat),
    heredoc: l.heredoc ? new RegExp(l.heredoc.pattern, 'y') : null, sniff: l.sniff ? new RegExp(l.sniff.pattern, l.sniff.flags || '') : null,
    page: l.page || null, notebook: !!l.notebook,
  };
  c.blocks = [...c.defines, ...c.uses].filter((p) => p.block);
  c.finder = finderOf(c);
  CACHE.set(l.name, c); return c;
}

/** One pattern that finds the next mark of any kind: a comment, a text, or a special form. Alternatives that match at
 *  the same place are tried in order, so the special forms and the longer marks come first. */
function finderOf(c) {
  const alts = [], add = (src, type, data) => alts.push({ src, type, data }), sp = c.special;
  if (sp.has('lua-long')) { add('--\\[=*\\[', 'lua-comment'); add('\\[=*\\[', 'lua-text'); }
  if (sp.has('cpp-raw')) add('(?:u8|[uUL])?R"[^\\s()\\\\]{0,16}\\(', 'cpp-raw');
  if (sp.has('rust-raw')) add('[bc]?r#{0,255}"', 'rust-raw');
  if (sp.has('swift-extended')) add('#+"', 'swift-raw');
  if (sp.has('cs-verbatim')) add('\\$?@\\$?"', 'verbatim');
  if (sp.has('ruby-percent')) add('%[qQwWiIrsx]?[({[<]|%[qQwWiIrsx][|!/^]', 'percent');
  if (sp.has('perl-quote')) add('\\b(?:qq|qw|qr|q|m|s|tr|y)(?:\\s*[{([<]|[/|!\'"~^#])', 'perl-quote');
  if (c.heredoc) add(noGroups(c.heredoc.source), 'heredoc');
  for (const a of c.atStart) add(`^${esc(a[0])}(?![\\w])`, 'at-start', a);
  for (const e of c.end) add(`^${esc(e)}(?![\\w])`, 'end');
  if (c.rem) add('^[ \\t]*@?(?:\\d+[ \\t]+)?[Rr][Ee][Mm](?![\\w])', 'rem');
  if (c.column7) add('^[^\\n]{6}[*/]', 'rem');
  for (const s of c.lineStart) add(`^[ \\t]*${esc(s)}`, 'rem');
  const lits = [...c.line.map((s) => [s, 'line']), ...c.block.map((b) => [b[0], 'block', b]), ...c.long.map((q) => [q[0], 'long', q]), ...c.quote.map((q) => [q, 'quote'])];
  if (c.char) lits.push(['\'', 'char']);
  if (sp.has('matlab-quote')) lits.push(['\'', 'matlab']);
  if (sp.has('slash-regex')) lits.push(['/', 'regex']);
  // Longest first, so /* wins over / and """ over ".
  lits.sort((a, b) => b[0].length - a[0].length);
  for (const [s, t, d] of lits) add(esc(s), t, d);
  return alts.length ? { re: new RegExp(alts.map((a) => `(${a.src})`).join('|'), 'gm'), alts } : null;
}

const CHAR = /'(?:\\.[^'\n]{0,8}|[^\\'\n])'/uy;
const PAIRS = { '(': ')', '[': ']', '{': '}', '<': '>' };
// What may come right before a / that starts a regular expression rather than divides.
const REGEX_BEFORE = new Set('(,=:[!&|?{};+-*%~^'), REGEX_WORDS = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'and', 'or', 'not', 'if', 'unless', 'when', 'while', 'until', 'split', 'grep', 'map', 'scan', 'match', 'sub', 'gsub']);

/** Takes out comments, and text, so the patterns see only code. Gives the code with comments blanked and text over
 *  several lines blanked, the same with every text blanked, how many texts there were, and for each line whether it
 *  holds code (2), only a comment (1) or nothing (0). */
function scan(text, c) {
  const F = c.finder, code = [], bare = [], flags = [0];
  let line = 0, texts = 0, at = 0, pend = null;
  const mark = (piece, kind) => { let from = 0; for (;;) { const nl = piece.indexOf('\n', from), part = nl < 0 ? piece.slice(from) : piece.slice(from, nl); if (flags[line] < kind && /\S/.test(part)) flags[line] = kind; if (nl < 0) break; line++; flags[line] = 0; from = nl + 1; } };
  const blank = (s) => s.replace(/[^\n]/g, ' ');
  const put = (s, kind, inCode, inBare) => { mark(s, kind); code.push(inCode); bare.push(inBare); };
  const plain = (to) => { if (to > at) { const s = text.slice(at, to); put(s, 2, s, s); at = to; } };
  const lineEnd = (from) => { const i = text.indexOf('\n', from); return i < 0 ? text.length : i; };
  const endOf = (s, from) => { const i = text.indexOf(s, from); return i < 0 ? text.length : i + s.length; };
  const comment = (from, end) => { plain(from); const s = text.slice(from, end); put(s, 1, blank(s), blank(s)); at = end; };
  // Text on one line stays in the code, so a pattern such as from 'x' can see it. Over several lines it doesn't.
  const literal = (from, end, open = 1) => { plain(from); texts++; const s = text.slice(from, end); put(s, 2, s.includes('\n') ? s.slice(0, open) + blank(s.slice(open)) : s, blank(s)); at = end; };
  const nested = (open, close, from) => { let depth = 1, j = from; for (;;) { const o = text.indexOf(open, j), e = text.indexOf(close, j); if (e < 0) return text.length; if (o >= 0 && o < e) { depth++; j = o + open.length; } else { j = e + close.length; if (--depth === 0) return j; } } };
  const quoted = (i, q) => {
    const stop = c.span ? Math.min(text.length, i + 10_000) : lineEnd(i), e = c.escape;
    for (let j = i + 1; j < stop; j++) { const ch = text[j]; if (e && ch === e) { j++; continue; } if (ch === q) { if (!e && text[j + 1] === q) { j++; continue; } return j + 1; } }
    // Not closed: the text ends where the line does.
    return lineEnd(i);
  };
  const delimited = (from, open, close) => {
    let depth = 1; const stop = Math.min(text.length, from + 20_000);
    for (let j = from; j < stop; j++) { const ch = text[j]; if (ch === '\\') { j++; continue; } if (open !== close && ch === open) depth++; else if (ch === close && --depth === 0) return j + 1; }
    return lineEnd(from);
  };
  const regexStart = (i) => {
    let k = i - 1; while (k >= 0 && /\s/.test(text[k])) k--;
    if (k < 0 || REGEX_BEFORE.has(text[k])) return true;
    if (!/[\w$]/.test(text[k])) return false;
    let s = k; while (s > 0 && /[\w$]/.test(text[s - 1])) s--;
    // In Ruby and Perl, split /,/ is a pattern and a / b is division: the space before and none after tells.
    return REGEX_WORDS.has(text.slice(s, k + 1)) || (c.spaced && k === i - 2 && text[i - 1] === ' ' && !/[\s=]/.test(text[i + 1] || ' '));
  };
  const regexEnd = (i) => {
    const stop = lineEnd(i); let cls = false;
    for (let j = i + 1; j < stop; j++) { const ch = text[j]; if (ch === '\\') { j++; continue; } if (ch === '[') cls = true; else if (ch === ']') cls = false; else if (ch === '/' && !cls) { j++; while (j < stop && /[a-z]/i.test(text[j])) j++; return j; } }
    return -1;
  };
  // A first line that starts with #! says which program runs the file: a comment in every language. Rust's #![...] is
  // an attribute.
  if (/^#!(?!\s*\[)/.test(text)) comment(0, lineEnd(0));
  if (F) for (;;) {
    F.re.lastIndex = at; const m = F.re.exec(text);
    // A heredoc's text starts on the line after it: it is taken once the scan gets there.
    if (pend && (!m || m.index >= pend[0])) { plain(pend[0]); const s = text.slice(pend[0], pend[1]); texts++; put(s, 2, blank(s), blank(s)); at = pend[1]; pend = null; continue; }
    if (!m) break;
    const i = m.index, tok = m[0], a = F.alts[m.findIndex((g, k) => k > 0 && g !== undefined) - 1], word = i > 0 && /\w/.test(text[i - 1]);
    switch (a.type) {
      case 'line':
        // A # after a $ or inside a word isn't a comment in a shell: $#, ${#x}, a#b.
        if (c.wordHash && tok === '#' && i > 0 && !/[\s;|&(]/.test(text[i - 1])) plain(i + 1); else comment(i, lineEnd(i));
        break;
      case 'rem': comment(i, lineEnd(i)); break;
      case 'block': comment(i, c.nest ? nested(a.data[0], a.data[1], i + tok.length) : endOf(a.data[1], i + tok.length)); break;
      case 'at-start': { const e = text.indexOf(`\n${a.data[1]}`, i); comment(i, e < 0 ? text.length : lineEnd(e + 1)); break; }
      case 'end': comment(i, text.length); break;
      case 'long': {
        let close = a.data[1], open = tok;
        if (c.special.has('cs-verbatim') && tok === '"""') { let k = i + 3; while (text[k] === '"') k++; open = close = text.slice(i, k); }
        const end = endOf(close, i + open.length), start = text.lastIndexOf('\n', i - 1) + 1;
        // A text alone at the start of a line, in Python and its kin, says what the code does: a comment. So does one
        // after @doc or @moduledoc in Elixir.
        if (c.doc && /^\s*(?:@(?:module|type)?doc\s*)?$/.test(text.slice(start, i))) comment(i, end); else literal(i, end, open.length);
        break;
      }
      case 'char': CHAR.lastIndex = i; if (CHAR.test(text)) literal(i, CHAR.lastIndex); else plain(i + 1); break;
      case 'matlab': if (i > 0 && /[\w)\]}.']/.test(text[i - 1])) plain(i + 1); else literal(i, quoted(i, '\'')); break;
      case 'quote': if (c.escape && i > 0 && text[i - 1] === c.escape) plain(i + 1); else literal(i, quoted(i, tok)); break;
      case 'regex': { const end = regexStart(i) ? regexEnd(i) : -1; if (end < 0) plain(i + 1); else literal(i, end); break; }
      case 'lua-comment': comment(i, endOf(`]${'='.repeat(tok.length - 4)}]`, i + tok.length)); break;
      case 'lua-text': literal(i, endOf(`]${'='.repeat(tok.length - 2)}]`, i + tok.length), tok.length); break;
      case 'cpp-raw': if (word) plain(i + 1); else literal(i, endOf(`)${tok.slice(tok.indexOf('"') + 1, -1)}"`, i + tok.length), tok.length); break;
      case 'rust-raw': if (word) plain(i + 1); else literal(i, endOf(`"${'#'.repeat(tok.split('#').length - 1)}`, i + tok.length), tok.length); break;
      case 'swift-raw': { const n = tok.length - 1, three = text.startsWith('"""', i + n); literal(i, endOf(`${three ? '"""' : '"'}${'#'.repeat(n)}`, i + n + (three ? 3 : 1)), tok.length); break; }
      case 'verbatim': { let j = i + tok.length; for (;;) { const q = text.indexOf('"', j); if (q < 0) { j = text.length; break; } if (text[q + 1] === '"') { j = q + 2; continue; } j = q + 1; break; } literal(i, j, tok.length); break; }
      case 'percent': { if (i > 0 && /[\w)\]]/.test(text[i - 1])) { plain(i + 1); break; } const o = tok.at(-1); literal(i, delimited(i + tok.length, o, PAIRS[o] || o), tok.length); break; }
      case 'perl-quote': {
        if (i > 0 && /[\w$@%&>:.-]/.test(text[i - 1])) { plain(i + 1); break; }
        const op = /^[a-z]+/.exec(tok)[0], o = tok.at(-1), cl = PAIRS[o] || o;
        let j = delimited(i + tok.length, o, cl);
        // s, tr and y have two parts: s/a/b/ or s{a}{b}.
        if (op === 's' || op === 'tr' || op === 'y') { if (cl !== o) { let k = j; while (k < text.length && /\s/.test(text[k])) k++; if (PAIRS[text[k]]) j = delimited(k + 1, text[k], PAIRS[text[k]]); } else j = delimited(j, o, cl); }
        while (j < text.length && /[a-z]/i.test(text[j])) j++;
        literal(i, j, tok.length); break;
      }
      case 'heredoc': {
        if ((i > 0 && text[i - 1] === '<') || pend) { plain(i + 1); break; }
        c.heredoc.lastIndex = i; const h = c.heredoc.exec(text), id = h && h.slice(1).find((g) => g !== undefined), from = lineEnd(i) + 1;
        if (!id || from > text.length) { plain(i + tok.length); break; }
        const close = new RegExp(`^[ \\t]*${esc(id)}(?![\\w-])`, 'gm'); close.lastIndex = from; const e = close.exec(text);
        pend = [from, e ? lineEnd(e.index) : text.length]; plain(i + tok.length); break;
      }
      default: plain(i + 1);
    }
    if (pend && at > pend[0]) pend = null;
  }
  plain(text.length);
  return { code: code.join(''), bare: bare.join(''), flags, texts };
}

// Where a line with braces sits: a type opens a class or the like, control words open blocks inside functions, and a
// head that ends like a function's opens a function body.
const OPEN_TYPE = /\b(?:class|struct|interface|enum|record|namespace|module|object|trait|impl|extension|protocol|union|actor|mixin)\b/;
const CONTROL = /^(?:else|try|do|finally|unsafe|loop|static|synchronized|if|for|while|switch|catch|when|match|foreach|with|lock|using|fixed|select|elif|guard|defer|async\s*$)\b/;
const FN_HEAD = /\)\s*(?:->|:|throws\b|where\b|const\b|noexcept\b|override\b|mutating\b|async\b|=>|$)|=>\s*$|\b(?:func|fn|fun|function|def|sub|get|set|init|deinit)\b/;
const NOT_NAMES = /^(?:if|for|while|switch|catch|return|new|throw|else|elif|sizeof|typeof|await|yield|case|do|try|super|this|function|constructor)$/;
const LIMIT = 4_000_000;

/** Counts the words of logic in some code. A word right after one of notAfter on the same line closes or leaves what
 *  was counted (END IF, Exit For) or guards a statement (CREATE TABLE IF NOT EXISTS), so it isn't counted. */
function tallyLogic(text, c, logic) {
  let prev = null, nl = text.indexOf('\n');
  for (const m of text.matchAll(c.tokens)) {
    if (nl >= 0 && m.index > nl) { prev = null; nl = text.indexOf('\n', m.index); }
    if (m[1] === undefined) { prev = null; continue; }
    const k = c.fold(m[1]);
    if (prev === null || !c.notAfter.has(prev)) { if (c.branches.has(k)) logic.branches++; else if (c.loops.has(k)) logic.loops++; else if (c.errors.has(k)) logic.errors++; }
    prev = lower(m[1]);
  }
}

/** The code of a Jupyter notebook: its code cells, with the writing cells as comments. Null when it isn't one. */
function notebookText(t) {
  let nb; try { nb = JSON.parse(t); } catch { return null; }
  if (!Array.isArray(nb?.cells)) return null;
  const src = (x) => (Array.isArray(x.source) ? x.source.join('') : String(x.source ?? ''));
  return nb.cells.map((x) => (x.cell_type === 'code' ? src(x) : src(x).split('\n').map((l) => `# ${l}`).join('\n'))).join('\n');
}

/**
 * The lexical layer of one file: { language, lines: { code, comments, blank }, tokens: { keywords, types, literals,
 * names, numbers, texts, symbols }, logic: { branches, loops, errors }, defines: [{ kind, name, line }], uses: [name] },
 * or null for a language the lexicon doesn't know. Each word counts once: a literal (true), a type (int), a keyword
 * (reserved, contextual, or an operator written as a word) or a name. A symbol of several marks, such as ===, is one.
 */
export function lexicalLayer(text, language) {
  const l = BY_NAME.get(language); if (!l || typeof text !== 'string') return null;
  const c = compile(l), src0 = c.notebook ? notebookText(text) : text; if (src0 === null) return null;
  const src = src0.length > LIMIT ? src0.slice(0, LIMIT) : src0, s = scan(src, c), fold = c.fold;
  const lines = { code: 0, comments: 0, blank: 0 };
  for (const x of s.flags) if (x === 2) lines.code++; else if (x === 1) lines.comments++; else lines.blank++;
  if (src.endsWith('\n') && lines.blank) lines.blank--;
  const tokens = { keywords: 0, types: 0, literals: 0, names: 0, numbers: 0, texts: s.texts, symbols: 0 }, logic = { branches: 0, loops: 0, errors: 0 };
  for (const m of s.bare.matchAll(c.tokens)) {
    if (m[1] !== undefined) { const kind = c.kinds.get(fold(m[1])); if (kind === 'literal') tokens.literals++; else if (kind === 'type') tokens.types++; else if (kind) tokens.keywords++; else tokens.names++; }
    else if (m[2] !== undefined) tokens.numbers++;
    else tokens.symbols++;
  }
  // In a page template the logic is in its tags, not in the words of the page.
  if (l.family === 'template' && c.page) for (const inner of tagsOf(src, c.page)) tallyLogic(inner, c, logic);
  else tallyLogic(s.bare, c, logic);
  // What the file defines and uses, line by line. In languages with braces, where each line sits: in a function body,
  // right inside a class, or outside both.
  const out = [], used = new Set(), codeLines = s.code.split('\n'), bareLines = s.bare.split('\n'), stack = [], state = new Map();
  let head = '';
  for (let n = 0; n < bareLines.length && out.length < 300; n++) {
    const b = bareLines[n], cl = codeLines[n] ?? '', inFn = stack.includes('fn') || stack.includes('block'), member = stack.at(-1) === 'type', live = new Set();
    for (const p of c.blocks) { const on = state.get(p) === true; if (!on && p.block[0].test(b)) state.set(p, true); else if (on && p.block[1].test(b)) state.set(p, false); else if (on) live.add(p); }
    if (/\S/.test(b)) for (const p of c.defines) {
      if ((p.block && !live.has(p)) || (p.where === 'top' && inFn) || (p.where === 'member' && !member)) continue;
      const m = p.re.exec(p.text ? cl : b); if (!m) continue;
      const name = m.slice(1).find((g) => g)?.trim(); if (!name || c.notNames.has(fold(name)) || (p.where !== 'any' && p.kind === 'function' && NOT_NAMES.test(name))) continue;
      out.push({ kind: p.kind, name: name.slice(0, 120), line: n + 1 }); break;
    }
    if (used.size < 100) for (const p of c.uses) { if (p.block && !live.has(p)) continue; const v = p.re.exec(cl)?.slice(1).find((g) => g); if (v) used.add(v.trim().slice(0, 200)); }
    if (c.braces) {
      for (const ch of b) {
        if (ch === '{') { const h = head.trim().replace(/^}\s*/, ''); stack.push(OPEN_TYPE.test(h) && !/\)\s*$/.test(h) ? 'type' : CONTROL.test(h) ? (stack.length && !stack.every((x) => x === 'type') ? 'block' : 'fn') : FN_HEAD.test(h) ? 'fn' : stack.length && stack.at(-1) !== 'type' ? 'block' : 'data'); head = ''; }
        else if (ch === '}') { stack.pop(); head = ''; } else if (ch === ';') head = ''; else if (head.length < 400) head += ch;
      }
      head += ' ';
    }
  }
  return { language: l.name, lines, tokens, logic, defines: out, uses: [...used] };
}

/** The insides of a template's tags. */
function tagsOf(text, page) {
  const out = [];
  if (page.blocks) blocksOut(text, page.blocks, (piece) => { out.push(piece); return ''; });
  for (const [a, b] of page.strip || []) { let from = 0; for (;;) { const p = text.indexOf(a, from); if (p < 0) break; const q = text.indexOf(b, p + a.length); out.push(text.slice(p + a.length, q < 0 ? text.length : q)); from = q < 0 ? text.length : q + b.length; } }
  if (page.directives) for (const [m] of text.matchAll(new RegExp(page.directives, 'g'))) out.push(m.slice(1));
  return out;
}

/** Where a block closes, given where its { is: past the braces inside it, and those in its texts and comments. */
function closing(s, open) {
  let depth = 0;
  for (let j = open; j < s.length; j++) {
    const ch = s[j];
    if (ch === '"' || ch === '\'') { for (j++; j < s.length && s[j] !== ch && s[j] !== '\n'; j++) if (s[j] === '\\') j++; }
    else if (ch === '/' && s[j + 1] === '/') { const e = s.indexOf('\n', j); j = e < 0 ? s.length : e; }
    else if (ch === '/' && s[j + 1] === '*') { const e = s.indexOf('*/', j + 2); j = e < 0 ? s.length : e + 1; }
    else if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return j + 1;
  }
  return s.length;
}
/** Takes out each block of code that pattern opens with its {, as Razor's @code { ... } is: all of it, up to the brace
 *  that closes it. fill(piece) says what goes in its place. */
function blocksOut(s, pattern, fill) {
  const re = new RegExp(pattern, 'g'); let out = '', from = 0;
  for (let m; (m = re.exec(s)); ) {
    if (!m[0]) { re.lastIndex++; continue; }
    const end = closing(s, m.index + m[0].length - 1);
    out += s.slice(from, m.index) + fill(s.slice(m.index, end)); from = re.lastIndex = end;
  }
  return out + s.slice(from);
}

/** Takes out every open ... close in s. Braces and brackets nest. fill(piece, at) says what goes in its place. */
function cut(s, open, close, fill) {
  const o = open.at(-1), nest = (o === '{' && close === '}') || (o === '(' && close === ')');
  let out = '', from = 0;
  for (;;) {
    const p = s.indexOf(open, from); if (p < 0) break;
    let q;
    if (nest) { let depth = 1, j = p + open.length; for (; j < s.length && depth; j++) { if (s[j] === o) depth++; else if (s[j] === close) depth--; } q = j; }
    else { const e = s.indexOf(close, p + open.length); q = e < 0 ? s.length : e + close.length; }
    out += s.slice(from, p) + fill(s.slice(p, q), s, p); from = q;
  }
  return out + s.slice(from);
}

// A tag that writes a value into the page, as {{ task.title }} or <%= task.title %> do, rather than one that decides
// or repeats ({% if %}, {{#each}}, <% for %>) or includes another file.
const OUTPUT = /^(?:\{\{(?![{!#/>^&~]|\s*else\b)|\{\{\{|\{!!|<%[=-](?!\s*include\b)|<\?=|<\?php\s+echo\b|\$\{|@\(|@[A-Za-z_]\w*\.[\w.]+$|\{(?![{#:/@!%]))/i;
// Razor writes a value with @Name too. Blade's own words after @ are in small letters, so they aren't taken for one.
const NAMED_OUTPUT = /^@[A-Z]\w*$/;
const NOT_A_NAME = new Set(['and', 'or', 'not', 'if', 'else', 'in', 'is', 'true', 'false', 'null', 'none', 'nil', 'this', 'self', 'echo', 'php', 'escape', 'safe', 'raw', 'e', 'htmlspecialchars', 'esc', 'h', 'html', 'model']);
// The address of a file the app serves, as Flask's url_for('static', filename='app.js') and Django's {% static
// 'app.js' %} write it into an attribute: both serve such files under /static/.
const STATIC_URL = /^\{\{-?\s*url_for\(\s*['"]static['"]\s*,\s*filename\s*=\s*['"]([^'"]+)['"]\s*\)\s*-?\}\}$|^\{%-?\s*static\s+['"]([^'"]+)['"]\s*-?%\}$/;
const staticUrl = (piece, s, at) => { const m = STATIC_URL.exec(piece); return m && s.lastIndexOf('<', at - 1) > s.lastIndexOf('>', at - 1) ? `/static/${m[1] || m[2]}` : ''; };
const humane = (n) => { const s = n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
/** What a page shows where the server would write a value: its name, such as Title for {{ task.title }}. Nothing for
 *  a tag that decides, repeats or includes, or for one inside an HTML tag, as in href="{{ url }}". */
function filler(piece, s, at) {
  if (!(OUTPUT.test(piece) || NAMED_OUTPUT.test(piece)) || s.lastIndexOf('<', at - 1) > s.lastIndexOf('>', at - 1)) return '';
  const expr = piece.replace(/^(?:\{+|<[%?](?:php)?|\$\{|@)/i, '').replace(/(['"])(?:\\.|(?!\1)[^\\])*\1/g, '').split('|')[0];
  const names = (expr.match(/[A-Za-z_]\w*/g) || []).filter((n) => !NOT_A_NAME.has(n.toLowerCase()));
  return names.length ? humane(names.at(-1)) : '';
}

/**
 * A page written as a template, as the HTML it holds: { html, tags, fills, filled }. The template's tags are taken out,
 * and where one wrote a value the page shows its name (fills counts those, filled lists them). Null when the lexicon has no page for the
 * language. page can also be given as it is in the lexicon: { strip: [[open, close]] }.
 */
export function pageOf(text, language) {
  const page = typeof language === 'string' ? BY_NAME.get(language)?.page : language;
  if (!page || typeof text !== 'string') return null;
  let s = text.replace(/^\uFEFF/, ''), tags = 0, fills = 0;
  const filled = new Set(), fill = (piece, all, at) => { tags++; const url = staticUrl(piece, all, at); if (url) return url; const f = filler(piece, all, at); if (f) { fills++; if (filled.size < 100) filled.add(f); } return f; };
  if (page.frontmatter) s = s.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, () => { tags++; return ''; });
  if (page.section) { const open = new RegExp(`<${page.section}\\b[^>]*>`, 'i').exec(s), close = s.toLowerCase().lastIndexOf(`</${page.section}>`); if (open && close > open.index) s = s.slice(open.index + open[0].length, close); }
  for (const tag of page.drop || []) s = s.replace(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}\\s*>`, 'gi'), () => { tags++; return ''; });
  if (page.blocks) s = blocksOut(s, page.blocks, () => { tags++; return ''; });
  for (const [a, b] of page.strip || []) s = cut(s, a, b, fill);
  // An @ inside a word or an address isn't a directive: me@example.com stays.
  if (page.directives) s = s.replace(new RegExp(page.directives, 'gm'), (m, ...rest) => { const i = rest.at(-2), all = rest.at(-1); return i > 0 && /[\w.@]/.test(all[i - 1]) ? m : fill(m, all, i); });
  if (page.lone) s = s.replace(/^[ \t]*[{}];?[ \t]*$/gm, '');
  return { html: s, tags, fills, filled: [...filled] };
}

// Pages a script fills in once they are in the browser (Angular, Vue, Alpine) are plain HTML to the server.
const CLIENT = /\s(?:\*ng[A-Z]\w*|\[\(?ng\w+\)?\]|\((?:click|submit|change|input|ngSubmit)\)|ng-(?:app|controller|repeat|model|if|bind|click)|v-(?:if|else|for|model|bind|on|show|html|text)(?::[\w.-]+)?|x-(?:data|text|for|if|show|model|on:[\w.-]+)|@[a-z]+(?:\.[a-z]+)*|:[a-z][\w-]*)\s*=/;
const DJANGO = /\{%-?\s*(?:load|extends|block|endblock|url|csrf_token|static|trans|blocktrans|with|endwith|macro|set|import|from)\b/;
const LIQUID = /\{%-?\s*(?:include\s+[\w./-]+\.(?:html|liquid|md)|assign|capture|endcapture|unless|endunless|increment|decrement|cycle|seo|feed_meta)\b|\{\{\s*(?:site|page|content|layout|paginator|jekyll)\b[^}]*\}\}|\|\s*(?:relative_url|absolute_url|jsonify|markdownify)\b/;
const HANDLEBARS = /\{\{[#/>^]\s*[\w.-]|\{\{!|\{\{\{/;
/** The template a page in HTML is written for, from its tags: Jinja (for Django, Flask, Nunjucks and the many like it),
 *  Liquid, Handlebars, EJS, or null for plain HTML, which includes a page a script fills in once it is in the browser. */
export function templateOf(text) {
  if (typeof text !== 'string') return null;
  if (/\{%-?\s*[a-z]|\{\{[^{}\n]+\}\}/i.test(text)) {
    if (DJANGO.test(text)) return 'Jinja';
    if (LIQUID.test(text)) return 'Liquid';
    if (!/\{%/.test(text) && HANDLEBARS.test(text)) return 'Handlebars';
    if (!/\{%/.test(text) && CLIENT.test(text)) return null;
    return 'Jinja';
  }
  if (/<%[=-]?\s*\S/.test(text)) return 'EJS';
  return null;
}
