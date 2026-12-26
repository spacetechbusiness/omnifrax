// Runs Omnifrax logic. It walks the JSON itself, so no text is ever handed to eval or Function,
// and logic can only reach the words listed in WORDS. Steps, depth and sizes are capped.
import { OmniColumn } from './dsa.js';

export class OmniError extends Error { constructor(m) { super(m); this.name = 'OmniError'; } }
const fail = (m) => { throw new OmniError(m); };
export class Thing { constructor(kind) { this.kind = kind; this.fields = new Map(); } }

const MAX_TEXT = 2_000_000, MAX_LIST = 1_000_000;
const isNum = (v) => typeof v === 'number' || typeof v === 'bigint';
const isInt = (v) => typeof v === 'bigint' || Number.isInteger(v);
const small = (b) => (b >= -9007199254740991n && b <= 9007199254740991n ? Number(b) : b);
const num = (v, what = 'a number') => isNum(v) ? v : typeof v === 'boolean' ? Number(v) : fail(`${show(v)} isn't ${what}`);
const float = (v) => Number(num(v));
const int = (v) => { v = num(v); return isInt(v) ? Number(v) : fail(`${show(v)} isn't a whole number`); };
const str = (v) => { if (typeof v !== 'string') fail(`${show(v)} isn't text`); return v; };
const list = (v) => Array.isArray(v) ? v : v instanceof Map ? [...v.keys()] : typeof v === 'string' ? [...v] : fail(`${show(v)} isn't a list`);
const own = (v) => Array.isArray(v) ? v : fail(`${show(v)} isn't a list`);
const rec = (v) => v instanceof Map ? v : v instanceof Thing ? v.fields : fail(`${show(v)} isn't a record`);
const cap = (s) => { if (s.length > MAX_TEXT) fail('That text grew too long'); return s; };
const capList = (l) => { if (l.length > MAX_LIST) fail('That list grew too long'); return l; };

const arith = (whole, plain, big) => (a, b) => {
  a = num(a); b = num(b);
  if (typeof a === 'number' && typeof b === 'number') {
    const r = plain(a, b);
    if (Number.isSafeInteger(r) || !(Number.isInteger(a) && Number.isInteger(b)) || !Number.isFinite(a) || !Number.isFinite(b)) return r;
    return small(big(BigInt(a), BigInt(b)));
  }
  return isInt(a) && isInt(b) ? small(big(BigInt(a), BigInt(b))) : plain(Number(a), Number(b));
};
const sub = arith(true, (a, b) => a - b, (a, b) => a - b);
const mul = arith(true, (a, b) => a * b, (a, b) => a * b);
const plus = arith(true, (a, b) => a + b, (a, b) => a + b);
const add = (a, b) => typeof a === 'string' || typeof b === 'string' ? cap(show(a) + show(b))
  : Array.isArray(a) && Array.isArray(b) ? capList(a.concat(b)) : plus(a, b);
const zero = (b) => { if (b == 0) fail('A number was divided by zero'); };
const div = (a, b) => { a = num(a); b = num(b); zero(b);
  if (isInt(a) && isInt(b)) { const x = BigInt(a), y = BigInt(b); if (x % y === 0n) return small(x / y); }
  return Number(a) / Number(b); };
const divWhole = (a, b) => { a = num(a); b = num(b); zero(b);
  return isInt(a) && isInt(b) ? small(BigInt(a) / BigInt(b)) : Math.trunc(Number(a) / Number(b)); };
const remainder = (a, b) => { a = num(a); b = num(b); zero(b);
  return isInt(a) && isInt(b) ? small(BigInt(a) % BigInt(b)) : Number(a) % Number(b); };
const modulo = (a, b) => { const r = remainder(a, b); return r != 0 && (r < 0) !== (b < 0) ? plus(r, b) : r; };
const divFloor = (a, b) => { a = num(a); b = num(b); zero(b);
  return isInt(a) && isInt(b) ? small((BigInt(a) - BigInt(modulo(a, b))) / BigInt(b)) : Math.floor(Number(a) / Number(b)); };
const power = (a, b) => { a = num(a); b = num(b);
  if (isInt(a) && isInt(b) && b >= 0) {
    if (a != 0 && a != 1 && a != -1 && Number(b) * Math.log2(Math.abs(Number(a)) + 1) > 100000) fail('That number grew too large');
    return small(BigInt(a) ** BigInt(b));
  }
  return Number(a) ** Number(b); };

export const same = (a, b) => {
  if (a === b) return true;
  if (isNum(a) && isNum(b)) return a == b;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (a instanceof Map && b instanceof Map) return a.size === b.size && [...a].every(([k, v]) => b.has(k) && same(v, b.get(k)));
  return false;
};
const order = (a, b) => {
  if (isNum(a) && isNum(b)) return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'boolean' && typeof b === 'boolean') return a - b;
  if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = order(a[i], b[i]); if (c) return c; } return a.length - b.length; }
  return fail(`${show(a)} and ${show(b)} can't be put in order`);
};
/** What counts as yes: everything except false, nothing, 0, empty text, an empty list and an empty record. */
export const truth = (v) => !(v === false || v == null || v === '' || v == 0 && isNum(v) || Number.isNaN(v) || Array.isArray(v) && !v.length || v instanceof Map && !v.size);

export function show(v, inside = false) {
  if (v == null) return 'nothing';
  if (typeof v === 'string') return inside ? JSON.stringify(v) : v;
  if (isNum(v)) return Object.is(v, -0) ? '0' : String(v);
  if (Array.isArray(v)) return cap(`[${v.map((x) => show(x, true)).join(', ')}]`);
  if (v instanceof Map) return cap(`{${[...v].map(([k, x]) => `${show(k)}: ${show(x, true)}`).join(', ')}}`);
  if (v instanceof Thing) return `a ${v.kind}`;
  if (typeof v === 'function') return 'a function';
  return String(v);
}
/** Omnifrax values to plain JSON values, and back. */
export const toPlain = (v) => Array.isArray(v) ? v.map(toPlain) : v instanceof Map ? Object.fromEntries([...v].filter(([k]) => k !== '__proto__').map(([k, x]) => [String(k), toPlain(x)]))
  : v instanceof Thing ? toPlain(v.fields) : typeof v === 'bigint' ? String(v) : typeof v === 'function' ? null : v === undefined ? null : v;
export const fromPlain = (v) => Array.isArray(v) ? v.map(fromPlain) : v && typeof v === 'object' ? (v instanceof Map ? v : new Map(Object.entries(v).map(([k, x]) => [k, fromPlain(x)]))) : v === undefined ? null : v;

// ---- writing numbers, the way each older language does ----
const places = (p) => Math.max(0, Math.min(60, int(p ?? 0)));
function fixed(x, p, tie) { // tie: 'up' (away from zero) or 'even', on the exact stored value
  if (typeof x === 'bigint') return p ? `${x}.${'0'.repeat(p)}` : String(x);
  if (!Number.isFinite(x)) return String(x);
  if (Math.abs(x) >= 1e21) return p ? `${BigInt(x)}.${'0'.repeat(p)}` : String(BigInt(x));
  const neg = x < 0 || Object.is(x, -0), long = Math.abs(x).toFixed(Math.min(100, p + 40));
  const cut = long.indexOf('.') + p + (p ? 1 : 0), kept = long.slice(0, cut), rest = long.slice(cut).replace('.', '');
  let digits = BigInt(kept.replace('.', ''));
  const half = '5'.padEnd(rest.length, '0');
  if (rest > half || rest === half && (tie === 'up' || digits % 2n === 1n)) digits += 1n;
  return dot(digits, p, neg);
}
const dot = (digits, p, neg) => { const s = String(digits).padStart(p + 1, '0'); const t = p ? `${s.slice(0, -p)}.${s.slice(-p)}` : s; return neg && /[1-9]/.test(t) ? '-' + t : t; };
function fixedWritten(x, p) { // rounds the number as it is written, half away from zero (Java, PHP)
  if (typeof x === 'bigint' || Number.isInteger(x) || !Number.isFinite(x)) return fixed(x, p, 'up');
  const m = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(String(x));
  let whole = m[2], frac = m[3] || '', e = Number(m[4] || 0);
  if (e < 0) { frac = whole.padStart(-e + 1, '0').slice(-(-e)) + frac; whole = whole.padStart(-e + 1, '0').slice(0, e) || '0'; }
  if (e > 0) { frac = frac.padEnd(e, '0'); whole += frac.slice(0, e); frac = frac.slice(e); }
  let digits = BigInt(whole + frac.slice(0, p).padEnd(p, '0'));
  if ((frac[p] || '0') >= '5') digits += 1n;
  return dot(digits, p, m[1] === '-');
}
const asDecimal = (v) => { if (!isNum(v)) return show(v); const s = String(v); return isInt(v) && /^-?\d+$/.test(s) ? `${s}.0` : s; };
function printf(pattern, args) {
  let i = 0;
  const out = str(pattern).replace(/%([-+ 0,#]*)(\d+)?(?:\.(\d+))?(?:l|ll|h)?([a-zA-Z%])/g, (all, flags, width, prec, kind) => {
    if (kind === '%') return '%';
    if (kind === 'n') return '\n';
    if (i >= args.length) fail(`${all} in ${JSON.stringify(pattern)} has no value`);
    const v = args[i++]; let s;
    if ('di'.includes(kind) || kind === 'u') s = String(typeof v === 'string' && v.length === 1 ? v.codePointAt(0) : small(BigInt(isInt(num(v)) ? num(v) : Math.trunc(num(v)))));
    else if (kind === 'f' || kind === 'F') s = fixed(num(v), prec === undefined ? 6 : +prec, 'even');
    else if (kind === 's' || kind === 'S') { s = show(v); if (prec !== undefined) s = s.slice(0, +prec); if (kind === 'S') s = s.toUpperCase(); }
    else if (kind === 'c') s = typeof v === 'string' ? v : String.fromCodePoint(int(v));
    else if (kind === 'x') s = BigInt(int(v)).toString(16);
    else if (kind === 'X') s = BigInt(int(v)).toString(16).toUpperCase();
    else if (kind === 'b' || kind === 'B') s = show(v);
    else return fail(`${all} isn't a way of writing values that Omnifrax knows`);
    const number = !'sScbB'.includes(kind);
    if (number && flags.includes(',')) s = commas(s);
    if (number && flags.includes('+') && !s.startsWith('-')) s = '+' + s;
    const w = Math.min(10000, +(width || 0));
    if (flags.includes('-')) return s.padEnd(w);
    if (number && flags.includes('0')) { const sign = /^[+-]/.exec(s)?.[0] || ''; return sign + s.slice(sign.length).padStart(w - sign.length, '0'); }
    return s.padStart(w);
  });
  return cap(out);
}
const commas = (s) => s.replace(/^([+-]?\d+)/, (d) => d.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
function toNumber(v) {
  if (isNum(v)) return v;
  if (typeof v === 'boolean') return Number(v);
  const s = str(v).trim();
  if (/^[+-]?\d+$/.test(s)) return small(BigInt(s.replace(/^\+/, '')));
  if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return Number(s);
  return fail(`${JSON.stringify(s)} isn't a number`);
}
const round = (v, p, how) => { v = num(v); if (typeof v === 'bigint' || Number.isInteger(v) && p >= 0) return v;
  if (p < 0) { const m = 10 ** -p; return Math.round(v / m) * m; }
  return Number(how === 'written' ? fixedWritten(v, p) : fixed(v, p, how)); };
const place = (l, i) => { i = int(i); return i < 0 ? l.length + i : i; };
const cut = (l, a, b) => { const n = l.length, lim = (x, d) => x == null ? d : (x = int(x), x < 0 ? Math.max(0, n + x) : Math.min(n, x)); return l.slice(lim(a, 0), Math.max(lim(a, 0), lim(b, n))); };
const sorter = (l, by, down, c) => { const keyed = l.map((v) => [by ? c.call(by, [v]) : v, v]); keyed.sort((a, b) => down ? order(b[0], a[0]) : order(a[0], b[0])); return keyed.map((p) => p[1]); };
const inPlace = (l, next) => { l.length = 0; for (const v of next) l.push(v); return null; };
const pull = (l, i) => l.length ? (i < 0 || i >= l.length ? fail('There is nothing at that place') : l.splice(i, 1)[0]) : fail('The list is empty');
const col = (l) => new OmniColumn(list(l).map((v) => Number(num(v))));
const kindOf = (v) => v == null ? 'nothing' : typeof v === 'string' ? 'text' : isNum(v) ? 'number' : typeof v === 'boolean' ? 'yes_no' : Array.isArray(v) ? 'list' : v instanceof Map ? 'record' : v instanceof Thing ? v.kind : 'function';

/** Every word logic can use: [fewest values, most values, what it does, how]. */
export const WORDS = {
  // text
  upper: [1, 1, 'text in capital letters', (a) => str(a).toUpperCase()],
  lower: [1, 1, 'text in small letters', (a) => str(a).toLowerCase()],
  capital: [1, 1, 'first letter large, the rest small', (a) => str(a).charAt(0).toUpperCase() + a.slice(1).toLowerCase()],
  title_case: [1, 1, 'every word with a large first letter', (a) => str(a).toLowerCase().replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1))],
  trim: [1, 1, 'text without spaces at both ends', (a) => str(a).trim()],
  trim_start: [1, 1, 'text without spaces at the start', (a) => str(a).trimStart()],
  trim_end: [1, 1, 'text without spaces at the end', (a) => str(a).trimEnd()],
  split: [1, 2, 'text cut into a list', (a, b) => b == null ? str(a).split(/\s+/).filter(Boolean) : b === '' ? [...str(a)] : str(a).split(str(b))],
  join: [1, 2, 'a list glued into text', (a, b) => cap(list(a).map((x) => show(x)).join(b == null ? '' : str(b)))],
  replace: [3, 3, 'text with every match swapped', (a, b, c) => cap(b === '' ? str(a) : str(a).split(str(b)).join(str(c)))],
  replace_first: [3, 3, 'text with the first match swapped', (a, b, c) => { const i = str(a).indexOf(str(b)); return i < 0 ? a : a.slice(0, i) + str(c) + a.slice(i + b.length); }],
  contains: [2, 2, 'yes if the second is inside the first', (a, b) => typeof a === 'string' ? a.includes(str(b)) : a instanceof Map ? a.has(b) : own(a).some((x) => same(x, b))],
  starts_with: [2, 2, 'yes if text starts that way', (a, b) => str(a).startsWith(str(b))],
  ends_with: [2, 2, 'yes if text ends that way', (a, b) => str(a).endsWith(str(b))],
  position: [2, 3, 'where the second is found in the first, or -1', (a, b, from) => typeof a === 'string' ? a.indexOf(str(b), from == null ? 0 : int(from)) : own(a).findIndex((x, i) => i >= (from ?? 0) && same(x, b))],
  last_position: [2, 2, 'where it is found last, or -1', (a, b) => typeof a === 'string' ? a.lastIndexOf(str(b)) : own(a).findLastIndex((x) => same(x, b))],
  part: [2, 3, 'a piece, from one place up to another', (a, b, c) => typeof a === 'string' ? cut(a, b, c) : cut(own(a), b, c)],
  letters: [1, 1, 'text as a list of letters', (a) => [...str(a)]],
  repeat_text: [2, 2, 'text many times over', (a, n) => { n = Math.max(0, int(n)); if (str(a).length * n > MAX_TEXT) fail('That text grew too long'); return a.repeat(n); }],
  pad_left: [2, 3, 'text filled up at the left', (a, n, c) => cap(show(a).padStart(Math.min(int(n), MAX_TEXT), c == null ? ' ' : str(c)))],
  pad_right: [2, 3, 'text filled up at the right', (a, n, c) => cap(show(a).padEnd(Math.min(int(n), MAX_TEXT), c == null ? ' ' : str(c)))],
  pad_center: [2, 2, 'text in the middle', (a, n) => { const s = show(a), gap = Math.max(0, Math.min(int(n), 10000) - s.length), l = Math.floor(gap / 2) + (gap & int(n) & 1); return ' '.repeat(l) + s + ' '.repeat(gap - l); }],
  code_of: [1, 1, 'the number of a letter', (a) => str(a).length ? a.codePointAt(0) : fail('There is no letter')],
  letter_of: [1, 1, 'the letter with that number', (a) => { a = int(a); return a >= 0 && a <= 0x10ffff ? String.fromCodePoint(a) : fail('There is no such letter'); }],
  is_digits: [1, 1, 'yes if text is only digits', (a) => /^[0-9]+$/.test(str(a))],
  is_letters: [1, 1, 'yes if text is only letters', (a) => /^\p{L}+$/u.test(str(a))],
  is_letters_or_digits: [1, 1, 'yes if text is only letters and digits', (a) => /^[\p{L}\p{Nd}]+$/u.test(str(a))],
  is_spaces: [1, 1, 'yes if text is only spaces', (a) => /^\s+$/.test(str(a))],
  is_capitals: [1, 1, 'yes if the letters are capitals', (a) => str(a) !== a.toLowerCase() && a === a.toUpperCase()],
  is_small_letters: [1, 1, 'yes if the letters are small', (a) => str(a) !== a.toUpperCase() && a === a.toLowerCase()],
  to_text: [1, 1, 'any value as text', (a) => show(a)],
  as_decimal: [1, 1, 'a number as text, always with a decimal point', asDecimal],
  decimals: [2, 2, 'a number as text with that many decimals', (a, p) => fixed(num(a), places(p), 'up')],
  decimals_even: [2, 2, 'the same, where a tie goes to the even digit', (a, p) => fixed(num(a), places(p), 'even')],
  decimals_written: [2, 2, 'the same, rounding the number as written', (a, p) => fixedWritten(num(a), places(p))],
  with_commas: [1, 1, 'number text with commas between thousands', (a) => commas(show(a))],
  format: [1, 50, 'fills %d, %s and %.2f marks with values', (p, ...a) => printf(p, a)],
  // numbers
  to_number: [1, 1, 'text read as a number', toNumber],
  to_whole: [1, 1, 'a value read as a whole number', (a) => typeof a === 'string' ? (/^\s*[+-]?\d+\s*$/.test(a) ? toNumber(a) : fail(`${JSON.stringify(a)} isn't a whole number`)) : divWhole(num(a), 1)],
  is_number: [1, 1, 'yes if a value can be read as a number', (a) => { try { return Number.isFinite(Number(toNumber(a))); } catch { return false; } }],
  round: [1, 2, 'rounded, a tie goes away from zero', (a, p) => round(a, p == null ? 0 : int(p), 'up')],
  round_even: [1, 2, 'rounded, a tie goes to the even digit', (a, p) => round(a, p == null ? 0 : int(p), 'even')],
  round_written: [1, 2, 'rounded as the number is written', (a, p) => round(a, p == null ? 0 : int(p), 'written')],
  round_half_up: [1, 1, 'rounded, a tie goes up', (a) => isInt(num(a)) ? a : Math.floor(a + 0.5)],
  floor: [1, 1, 'rounded down', (a) => typeof num(a) === 'bigint' ? a : Math.floor(num(a))],
  ceiling: [1, 1, 'rounded up', (a) => typeof num(a) === 'bigint' ? a : Math.ceil(num(a))],
  whole: [1, 1, 'without its decimals', (a) => typeof num(a) === 'bigint' ? a : Math.trunc(num(a))],
  abs: [1, 1, 'without its minus sign', (a) => num(a) < 0 ? sub(0, a) : num(a)],
  sign: [1, 1, '-1, 0 or 1', (a) => num(a) < 0 ? -1 : num(a) > 0 ? 1 : 0],
  square_root: [1, 1, 'square root', (a) => float(a) < 0 ? fail('A minus number has no square root') : Math.sqrt(float(a))],
  log: [1, 1, 'natural logarithm', (a) => float(a) > 0 ? Math.log(float(a)) : fail('Only numbers above 0 have a logarithm')],
  log10: [1, 1, 'logarithm to base 10', (a) => float(a) > 0 ? Math.log10(float(a)) : fail('Only numbers above 0 have a logarithm')],
  exp: [1, 1, 'e to that power', (a) => Math.exp(float(a))],
  sine: [1, 1, 'sine', (a) => Math.sin(float(a))], cosine: [1, 1, 'cosine', (a) => Math.cos(float(a))], tangent: [1, 1, 'tangent', (a) => Math.tan(float(a))],
  arc_tangent: [1, 1, 'arc tangent', (a) => Math.atan(float(a))],
  divide_whole: [2, 2, 'divided, decimals dropped', divWhole],
  divide_floor: [2, 2, 'divided, rounded down', divFloor],
  remainder: [2, 2, 'what is left after dividing, with the sign of the first', remainder],
  modulo: [2, 2, 'what is left after dividing, with the sign of the second', modulo],
  smallest: [1, 50, 'the smallest', (...a) => { const l = a.length === 1 ? list(a[0]) : a; return l.length ? l.reduce((x, y) => order(y, x) < 0 ? y : x) : fail('The list is empty'); }],
  largest: [1, 50, 'the largest', (...a) => { const l = a.length === 1 ? list(a[0]) : a; return l.length ? l.reduce((x, y) => order(y, x) > 0 ? y : x) : fail('The list is empty'); }],
  sum: [1, 1, 'all numbers added up', (a) => list(a).reduce((x, y) => plus(x, y), 0)],
  random: [0, 0, 'a number from 0 up to 1', () => Math.random()],
  random_whole: [2, 2, 'a whole number between two others', (a, b) => { a = int(a); b = int(b); return a + Math.floor(Math.random() * (b - a + 1)); }],
  bits_and: [2, 2, 'bits set in both', (a, b) => small(BigInt(int(a)) & BigInt(int(b)))],
  bits_or: [2, 2, 'bits set in either', (a, b) => small(BigInt(int(a)) | BigInt(int(b)))],
  bits_xor: [2, 2, 'bits set in one only', (a, b) => small(BigInt(int(a)) ^ BigInt(int(b)))],
  // lists
  length: [1, 1, 'how many', (a) => typeof a === 'string' ? a.length : a instanceof Map ? a.size : own(a).length],
  range: [1, 3, 'whole numbers from one up to, not including, another', (a, b, s) => { if (b == null) { b = a; a = 0; } a = int(a); b = int(b); s = s == null ? 1 : int(s); if (!s) fail('The step can\'t be 0'); if ((b - a) / s > MAX_LIST) fail('That list grew too long'); const r = []; for (let i = a; s > 0 ? i < b : i > b; i += s) r.push(i); return r; }],
  add: [2, 2, 'puts a value at the end of a list', (a, b) => { capList(own(a)).push(b); return null; }],
  add_all: [2, 2, 'puts many values at the end', (a, b) => { for (const v of [...list(b)]) own(a).push(v); capList(a); return null; }],
  insert_at: [3, 3, 'puts a value at a place', (a, i, b) => { own(a).splice(place(a, i), 0, b); return null; }],
  remove_at: [2, 2, 'takes the value at a place out and gives it', (a, i) => pull(own(a), place(a, i))],
  remove_first: [1, 1, 'takes the first value out and gives it', (a) => pull(own(a), 0)],
  remove_last: [1, 1, 'takes the last value out and gives it', (a) => pull(own(a), a.length - 1)],
  remove_value: [2, 2, 'takes the first matching value out', (a, b) => { const i = own(a).findIndex((x) => same(x, b)); if (i < 0) fail(`${show(b)} isn't in the list`); a.splice(i, 1); return null; }],
  empty: [1, 1, 'takes everything out', (a) => { a instanceof Map ? a.clear() : own(a).length = 0; return null; }],
  copy: [1, 1, 'a copy', (a) => a instanceof Map ? new Map(a) : own(a).slice()],
  fill: [2, 2, 'a list with the same value many times', (a, n) => { n = Math.max(0, int(n)); if (n > MAX_LIST) fail('That list grew too long'); return Array.from({ length: n }, () => fresh(a)); }],
  repeat_list: [2, 2, 'a list many times over', (a, n) => { n = Math.max(0, int(n)); if (own(a).length * n > MAX_LIST) fail('That list grew too long'); return Array.from({ length: n }, () => a).flat(1); }],
  sorted: [1, 3, 'a new list in order', (a, by, down, c) => sorter(list(a), by, truth(down), c), true],
  sort: [1, 3, 'puts a list in order', (a, by, down, c) => inPlace(own(a), sorter(a, by, truth(down), c)), true],
  sort_with: [2, 2, 'puts a list in order using a comparison', (a, f, c) => inPlace(own(a), a.slice().sort((x, y) => float(c.call(f, [x, y])))), true],
  reverse: [1, 1, 'turns a list around', (a) => { own(a).reverse(); return null; }],
  reversed: [1, 1, 'a new list, turned around', (a) => typeof a === 'string' ? [...a].reverse().join('') : own(a).slice().reverse()],
  map: [2, 2, 'every value changed by a function', (a, f, c) => list(a).map((v) => c.call(f, [v])), true],
  filter: [2, 2, 'only the values a function says yes to', (a, f, c) => list(a).filter((v) => truth(c.call(f, [v]))), true],
  reduce: [3, 3, 'one value made from all', (a, f, start, c) => list(a).reduce((x, y) => c.call(f, [x, y]), start), true],
  find: [2, 2, 'the first value a function says yes to, or nothing', (a, f, c) => list(a).find((v) => truth(c.call(f, [v]))) ?? null, true],
  any: [1, 2, 'yes if one is yes', (a, f, c) => list(a).some((v) => truth(f ? c.call(f, [v]) : v)), true],
  all: [1, 2, 'yes if every one is yes', (a, f, c) => list(a).every((v) => truth(f ? c.call(f, [v]) : v)), true],
  count_of: [2, 2, 'how often a value is there', (a, b) => typeof a === 'string' ? (str(b) ? a.split(b).length - 1 : a.length + 1) : own(a).filter((x) => same(x, b)).length],
  unique: [1, 1, 'the values without repeats', (a) => { const seen = new Set(), out = []; for (const v of list(a)) if (typeof v === 'object' && v ? !out.some((x) => same(x, v)) : !seen.has(v)) { seen.add(v); out.push(v); } return out; }],
  numbered: [1, 2, 'pairs of place and value', (a, s) => list(a).map((v, i) => [i + (s ?? 0), v])],
  pairs: [2, 2, 'two lists side by side', (a, b) => { a = list(a); b = list(b); return a.slice(0, Math.min(a.length, b.length)).map((v, i) => [v, b[i]]); }],
  to_list: [1, 1, 'a value as a list', (a) => [...list(a)]],
  // records
  keys: [1, 1, 'the names in a record', (a) => [...rec(a).keys()]],
  values: [1, 1, 'the values in a record', (a) => [...rec(a).values()]],
  entries: [1, 1, 'pairs of name and value', (a) => [...rec(a).entries()].map((e) => [...e])],
  has_key: [2, 2, 'yes if a record has that name', (a, b) => rec(a).has(b)],
  value_or: [2, 3, 'the value under a name or place, or another value', (a, b, d) => {
    if (Array.isArray(a) || typeof a === 'string') return isInt(b) && b >= 0 && b < a.length ? a[b] : d ?? null;
    const m = rec(a); return m.has(b) ? m.get(b) : typeof b === 'number' && m.has(String(b)) ? m.get(String(b)) : d ?? null; }],
  remove_key: [2, 2, 'takes a name out of a record', (a, b) => { rec(a).delete(b); return null; }],
  merge: [2, 2, 'two records as one', (a, b) => new Map([...rec(a), ...rec(b)])],
  // Kumaran Kanniappan's hybrid data structures
  omni_total: [1, 3, 'total between two places, from the rules', (a, i, j) => col(a).total(i == null ? undefined : int(i), j == null ? undefined : int(j))],
  omni_rules: [1, 1, 'the rules a list of numbers follows', (a) => col(a).rules()],
  omni_kth: [2, 2, 'the k-th smallest number', (a, k) => col(a).kthSmallest(int(k))],
  omni_count_up_to: [2, 2, 'how many numbers are at most that', (a, x) => col(a).countUpTo(float(x))],
  // the rest
  kind_of: [1, 1, 'what sort of value it is', kindOf],
  ask: [0, 1, 'asks the person and gives what they typed', (q, c) => c.ask(q == null ? '' : show(q)), true],
  today: [0, 0, 'the date, as 2026-12-31', (c) => c.now().toISOString().slice(0, 10), true],
  now: [0, 0, 'milliseconds since 1970', (c) => c.now().getTime(), true],
  // helpers that keep old code behaving the way it did
  js_true: [1, 1, 'what JavaScript counts as yes', (a) => Array.isArray(a) || a instanceof Map || truth(a)],
  php_true: [1, 1, 'what PHP counts as yes', (a) => a !== '0' && truth(a)],
  php_text: [1, 1, 'a value as PHP echoes it', (a) => a === true ? '1' : a === false || a == null ? '' : typeof a === 'number' && !Number.isInteger(a) ? String(Number(a.toPrecision(14))) : show(a)],
  old_text: [2, 2, 'a value as the old language printed it', (a, how) => oldText(a, how, true)],
  basic_number: [1, 1, 'a value as BASIC prints it', (a) => typeof a === 'string' ? a : `${num(a) < 0 ? '' : ' '}${show(basicRound(a))} `.replace(/^( |-)0\./, '$1.')],
  cobol_fit: [4, 4, 'a number cut to fit a COBOL picture', (a, d, p, s) => { const t = BigInt(fixedWritten(num(a), 18).replace('.', '')) , scale = 10n ** BigInt(18 - int(p)); let v = (t / scale) % (10n ** BigInt(int(d) + int(p))); if (!truth(s) && v < 0n) v = -v; return int(p) ? Number(v) / 10 ** int(p) : small(v); }],
  cobol_round: [2, 2, 'a number rounded the COBOL way', (a, p) => Number(fixedWritten(num(a), int(p)))],
  cobol_number: [4, 4, 'a number as COBOL displays it', (a, d, p, s) => { const [w, f] = fixedWritten(Math.abs(float(a)), int(p)).split('.'); return (truth(s) ? (a < 0 ? '-' : '+') : '') + w.padStart(int(d), '0') + (f ? '.' + f : ''); }],
  cobol_text: [2, 2, 'text cut or filled to a size', (a, n) => show(a).slice(0, int(n)).padEnd(int(n))],
};
function oldText(v, how, top) {
  if (how === 'python') {
    if (v === true) return 'True'; if (v === false) return 'False'; if (v == null) return 'None';
    if (typeof v === 'string') return top ? v : v.includes("'") && !v.includes('"') ? `"${v}"` : `'${v.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n')}'`;
    if (v instanceof Map) return `{${[...v].map(([k, x]) => `${oldText(k, how)}: ${oldText(x, how)}`).join(', ')}}`;
  }
  if (how === 'java') {
    if (v == null) return 'null'; if (typeof v === 'string') return v;
    if (v instanceof Map) return `{${[...v].map(([k, x]) => `${oldText(k, how)}=${oldText(x, how)}`).join(', ')}}`;
  }
  if (how === 'javascript') { if (v == null) return top ? 'undefined' : 'null'; if (typeof v === 'string') return top ? v : `'${v}'`;
    if (Array.isArray(v)) return v.length ? `[ ${v.map((x) => oldText(x, how)).join(', ')} ]` : '[]';
    if (v instanceof Map) return v.size ? `{ ${[...v].map(([k, x]) => `${k}: ${oldText(x, how)}`).join(', ')} }` : '{}'; }
  if (Array.isArray(v)) return cap(`[${v.map((x) => oldText(x, how)).join(', ')}]`);
  return show(v);
}
const basicRound = (a) => Number(Number(a).toPrecision(8));
const fresh = (v) => Array.isArray(v) ? v.map(fresh) : v instanceof Map ? new Map([...v].map(([k, x]) => [k, fresh(x)])) : v;

const STOP = { loop: { stop: 'loop' }, turn: { stop: 'turn' }, function: { stop: 'function' }, program: { stop: 'program' } };

/** Prepares the logic of a document. Then: run() does the start steps, call(name, values) does one function. */
export function createLogic(logic = {}, options = {}) {
  const { steps: maxSteps = 5_000_000, milliseconds = 5000, depth: maxDepth = 400, output: maxOutput = 1_000_000, answers = [], ask, now = () => new Date() } = options;
  const functions = logic.functions || {}, kinds = logic.kinds || {};
  const globals = new Map(), compiled = new Map();
  let steps = 0, depth = 0, until = Infinity, out = '', next = 0;

  const tick = () => {
    if (++steps > maxSteps) fail('This took too many steps, so Omnifrax stopped it');
    if ((steps & 1023) === 0 && Date.now() > until) fail('This took too long, so Omnifrax stopped it');
  };
  const put = (s) => { out += s; if (out.length > maxOutput) fail('This wrote too much, so Omnifrax stopped it'); };
  const c = {
    call: (f, args) => typeof f === 'function' ? f(args) : fail(`${show(f)} isn't a function`),
    ask: (q) => { if (ask) return ask(q); return next < answers.length ? show(answers[next++]) : fail(`Nobody answered${q ? `: ${q}` : ''}`); },
    now,
  };

  const read = (frame, name) => {
    for (let f = frame; f; f = f.up) if (f.vars.has(name)) return f.vars.get(name);
    if (globals.has(name)) return globals.get(name);
    if (Object.hasOwn(functions, name)) return (args) => callFunction(name, args);
    if (Object.hasOwn(WORDS, name)) return (args) => word(name, args);
    return fail(`${name} doesn't have a value yet`);
  };
  const write = (frame, name, v) => {
    if (!frame.top && !frame.shared.has(name)) frame.vars.set(name, v); else globals.set(name, v);
  };
  const word = (name, args) => {
    const [min, max, , how, inner] = WORDS[name];
    if (args.length < min || args.length > max) fail(`${name} takes ${min === max ? min : `${min} to ${max}`} ${max === 1 ? 'value' : 'values'}, not ${args.length}`);
    if (!inner) return how(...args) ?? null;
    const all = args.slice(); while (all.length < max) all.push(null);
    return how(...all, c) ?? null;
  };
  const invoke = (label, fn, args, self) => {
    if (args.length > fn.takes.length) args = args.slice(0, fn.takes.length);
    const vars = new Map(), frame = { vars, up: null, shared: new Set(), self };
    fn.takes.forEach((p, i) => {
      if (i < args.length) vars.set(p, args[i]);
      else if (fn.defaults && Object.hasOwn(fn.defaults, p)) vars.set(p, expr(fn.defaults[p])(frame));
      else fail(`${label} needs a value for ${p}`);
    });
    if (++depth > maxDepth) { depth = 0; fail(`${label} calls itself too many times`); }
    const r = body(fn)(frame);
    depth--;
    if (r === STOP.program) throw r;
    return r && 'give' in r ? r.give : null;
  };
  const callFunction = (name, args) => invoke(name, functions[name], args);
  const make = (kind, args) => {
    if (!Object.hasOwn(kinds, kind)) fail(`There is no kind called ${kind}`);
    const t = new Thing(kind);
    if (kinds[kind].create) invoke(`new ${kind}`, kinds[kind].create, args, t);
    return t;
  };
  const body = (fn) => { let b = compiled.get(fn); if (!b) compiled.set(fn, b = block(fn.do)); return b; };

  const getItem = (o, i) => {
    if (o instanceof Map) return o.has(i) ? o.get(i) : typeof i === 'number' && o.has(String(i)) ? o.get(String(i)) : fail(`The record has nothing under ${show(i, true)}`);
    if (typeof o !== 'string') own(o);
    const k = place(o, i);
    return k >= 0 && k < o.length ? o[k] : fail(`There is nothing at place ${show(i)}, only ${o.length} ${o.length === 1 ? 'value' : 'values'}`);
  };
  const setItem = (o, i, v) => {
    if (o instanceof Map) { o.set(typeof i === 'bigint' ? small(i) : i, v); return; }
    const k = place(own(o), i);
    if (k < 0 || k > o.length) fail(`Place ${show(i)} is outside the list`);
    o[k] = v; capList(o);
  };
  const getField = (o, k) => {
    const m = rec(o);
    if (m.has(k)) return m.get(k);
    if (o instanceof Thing && Object.hasOwn(kinds[o.kind].can, k)) return (args) => invoke(k, kinds[o.kind].can[k], args, o);
    return fail(`There is no ${k} here`);
  };

  const BIN = {
    '+': add, '-': sub, '*': mul, '/': div, '^': power,
    is: same, 'is not': (a, b) => !same(a, b),
    '<': (a, b) => order(a, b) < 0, '<=': (a, b) => order(a, b) <= 0, '>': (a, b) => order(a, b) > 0, '>=': (a, b) => order(a, b) >= 0,
    in: (a, b) => typeof b === 'string' ? b.includes(str(a)) : b instanceof Map ? b.has(a) : own(b).some((x) => same(x, a)),
  };
  function expr(e) {
    if ('value' in e) { const v = e.value; return () => v; }
    if ('big' in e) { const v = small(BigInt(e.big)); return () => v; }
    if ('name' in e) { const n = e.name; return n === 'my' ? (f) => selfOf(f) : (f) => read(f, n); }
    if ('list' in e) { const l = e.list.map(expr); return (f) => l.map((x) => x(f)); }
    if ('record' in e) { const l = e.record.map((p) => [expr(p.key), expr(p.value)]); return (f) => new Map(l.map(([k, v]) => [k(f), v(f)])); }
    if ('do' in e) {
      const a = expr(e.left), b = expr(e.right);
      if (e.do === 'and') return (f) => { const x = a(f); return truth(x) ? b(f) : x; };
      if (e.do === 'or') return (f) => { const x = a(f); return truth(x) ? x : b(f); };
      const op = BIN[e.do]; return (f) => op(a(f), b(f));
    }
    if ('not' in e) { const a = expr(e.not); return (f) => !truth(a(f)); }
    if ('minus' in e) { const a = expr(e.minus); return (f) => sub(0, a(f)); }
    if ('call' in e) {
      const args = e.with.map(expr), n = e.call;
      return (f) => {
        tick();
        const v = args.map((x) => x(f));
        for (let g = f; g; g = g.up) if (g.vars.has(n)) return c.call(g.vars.get(n), v);
        if (globals.has(n)) return c.call(globals.get(n), v);
        if (Object.hasOwn(functions, n)) return callFunction(n, v);
        if (Object.hasOwn(WORDS, n)) return word(n, v);
        return fail(`Omnifrax doesn't know ${n}`);
      };
    }
    if ('method' in e) {
      const on = expr(e.on), args = e.with.map(expr), n = e.method;
      return (f) => {
        tick();
        const o = on(f), v = args.map((x) => x(f));
        if (o instanceof Thing && Object.hasOwn(kinds[o.kind].can, n)) return invoke(n, kinds[o.kind].can[n], v, o);
        return o instanceof Thing || o instanceof Map ? c.call(getField(o, n), v) : fail(`${show(o)} can't ${n}`);
      };
    }
    if ('new' in e) { const args = e.with.map(expr); return (f) => { tick(); return make(e.new, args.map((x) => x(f))); }; }
    if ('item' in e) { const o = expr(e.item), i = expr(e.at); return (f) => getItem(o(f), i(f)); }
    if ('field' in e) { const o = expr(e.of), k = e.field; return (f) => getField(o(f), k); }
    if ('when' in e) { const w = expr(e.when), a = expr(e.then), b = expr(e.else); return (f) => truth(w(f)) ? a(f) : b(f); }
    if ('given' in e) {
      const g = expr(e.give), p = e.given;
      return (f) => (args) => { tick(); const vars = new Map(p.map((n, i) => [n, args[i] ?? null])); return g({ vars, up: f.top ? null : f, shared: new Set(), self: f.self }); };
    }
    if ('todo' in e) return () => fail(`This part of the old code wasn't converted: ${e.todo}`);
    return fail('Omnifrax found a value it can\'t read');
  }
  const selfOf = (f) => { for (let g = f; g; g = g.up) if (g.self) return g.self; return fail('my only works inside a kind'); };

  function block(list) {
    const all = (list || []).map(stmt);
    return (f) => { for (const s of all) { tick(); const r = s(f); if (r) return r; } return undefined; };
  }
  function stmt(s) {
    if ('set' in s) {
      const v = expr(s.to), t = s.set;
      if ('name' in t) return (f) => { write(f, t.name, v(f)); };
      if ('item' in t) { const o = expr(t.item), i = expr(t.at); return (f) => { const x = o(f), k = i(f); setItem(x, k, v(f)); }; }
      if ('field' in t) { const o = expr(t.of); return (f) => { rec(o(f)).set(t.field, v(f)); }; }
      if ('list' in t) { const parts = t.list.map((x) => stmt({ set: x, to: { name: ' part' } })); return (f) => { const l = list_(v(f), parts.length); parts.forEach((p, i) => p({ ...f, vars: withPart(f, l[i]), top: f.top, shared: f.shared })); }; }
      return () => fail('That can\'t be given a value');
    }
    if ('show' in s) { const l = s.show.map(expr); return (f) => { put(l.map((x) => show(x(f))).join(' ') + '\n'); }; }
    if ('write' in s) { const l = s.write.map(expr); return (f) => { for (const x of l) put(show(x(f))); }; }
    if ('if' in s) {
      const arms = s.if.map((a) => [expr(a.when), block(a.do)]), other = s.otherwise ? block(s.otherwise) : null;
      return (f) => { for (const [w, d] of arms) if (truth(w(f))) return d(f); return other ? other(f) : undefined; };
    }
    if ('while' in s) {
      const w = expr(s.while), d = block(s.do), each = s.each ? block(s.each) : null;
      return (f) => {
        for (let once = s.first; once || truth(w(f)); once = false) {
          tick();
          const r = d(f);
          if (r && r !== STOP.turn) return r === STOP.loop ? undefined : r;
          if (each) each(f);
        }
      };
    }
    if ('for' in s) {
      const l = expr(s.in), d = block(s.do);
      return (f) => {
        const v = l(f), items = Array.isArray(v) ? v : list(v);
        for (let i = 0; i < items.length; i++) { tick(); write(f, s.for, items[i]); const r = d(f); if (r && r !== STOP.turn) return r === STOP.loop ? undefined : r; }
      };
    }
    if ('give' in s) { const v = expr(s.give); return (f) => ({ give: v(f) }); }
    if ('stop' in s) return () => STOP[s.stop];
    if ('run' in s) { const v = expr(s.run); return (f) => { v(f); }; }
    if ('try' in s) {
      const t = block(s.try), o = block(s.failed);
      return (f) => {
        const d = depth;
        try { return t(f); } catch (e) {
          if (!(e instanceof OmniError) || /^This (took|wrote) too/.test(e.message) || /wasn't converted/.test(e.message)) throw e;
          depth = d; if (s.as) write(f, s.as, e.message); return o(f);
        }
      };
    }
    if ('fail' in s) { const v = expr(s.fail); return (f) => fail(show(v(f))); }
    if ('share' in s) return (f) => { s.share.forEach((n) => f.shared.add(n)); };
    if ('todo' in s) return () => fail(`This part of the old code wasn't converted: ${s.todo}`);
    return fail('Omnifrax found a step it can\'t read');
  }
  const list_ = (v, n) => { v = list(v); if (v.length < n) fail(`Expected ${n} values, but there are ${v.length}`); return v; };
  const withPart = (f, v) => { const part = f.vars; return { has: (k) => k === ' part' || part.has(k), get: (k) => k === ' part' ? v : part.get(k), set: (k, x) => part.set(k, x) }; };

  const guard = (go) => {
    steps = 0; depth = 0; until = Date.now() + milliseconds;
    try { return go(); } catch (e) {
      if (e === STOP.program) return null;
      if (e instanceof RangeError) fail('This went too deep, so Omnifrax stopped it');
      throw e;
    }
  };
  const top = { vars: globals, up: null, shared: new Set(), top: true };
  return {
    /** Does the start steps. Gives { output, error }. */
    run() { out = ''; let error = null; try { guard(() => block(logic.start || [])(top)); } catch (e) { if (!(e instanceof OmniError)) throw e; error = e.message; } return { output: out, error }; },
    /** Does one function with plain JSON values. */
    call(name, args = []) {
      if (!Object.hasOwn(functions, name)) fail(`There is no function ${name}`);
      out = '';
      const value = guard(() => callFunction(name, args.map(fromPlain)));
      return { value: toPlain(value), text: show(value), output: out };
    },
  };
}
