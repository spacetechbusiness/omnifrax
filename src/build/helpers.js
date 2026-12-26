// Small helpers that go into the programs Omnifrax writes. Only the ones a program uses are added (Java gets all of them).
const table = (text, name) => Object.fromEntries(text.trim().split(/\n(?=(?:const|function|class|def|let) of_|of_)/).map((s) => [name.exec(s)[1], s.trim()]));

export const JS_HELP = table(String.raw`
const of_text = (v, inside) => v == null ? 'nothing' : typeof v === 'string' ? (inside ? JSON.stringify(v) : v) : Array.isArray(v) ? '[' + v.map((x) => of_text(x, true)).join(', ') + ']' : v instanceof Map ? '{' + [...v].map(([k, x]) => of_text(k) + ': ' + of_text(x, true)).join(', ') + '}' : typeof v === 'object' ? 'a ' + v.constructor.name : Object.is(v, -0) ? '0' : String(v);
const of_out = (s) => { process.stdout.write(s); };
const of_show = (...v) => { of_out(v.map((x) => of_text(x)).join(' ') + '\n'); };
const of_write = (...v) => { of_out(v.map((x) => of_text(x)).join('')); };
const of_end = new Error('The program stopped');
const of_stop = () => { throw of_end; };
const of_todo = (what) => { throw new Error("This part wasn't converted: " + what); };
const of_yes = (v) => !(v == null || v === false || v === '' || v == 0 && typeof v !== 'object' || Number.isNaN(v) || Array.isArray(v) && !v.length || v instanceof Map && !v.size);
const of_and = (a, b) => of_yes(a) ? b() : a;
const of_or = (a, b) => of_yes(a) ? a : b();
const of_small = (b) => b >= Number.MIN_SAFE_INTEGER && b <= Number.MAX_SAFE_INTEGER ? Number(b) : b;
const of_num = (v) => { if (typeof v === 'boolean') return Number(v); if (typeof v !== 'number' && typeof v !== 'bigint') throw new Error(of_text(v, true) + " isn't a number"); return v; };
const of_isnum = (v) => typeof v === 'number' || typeof v === 'bigint';
const of_whole_ = (v) => typeof v === 'bigint' || Number.isInteger(v);
const of_math = (a, b, plain, big) => { a = of_num(a); b = of_num(b); if (of_whole_(a) && of_whole_(b)) { const r = typeof a === 'number' && typeof b === 'number' ? plain(a, b) : NaN; return Number.isSafeInteger(r) ? r : of_small(big(BigInt(a), BigInt(b))); } return plain(Number(a), Number(b)); };
const of_plus = (a, b) => typeof a === 'string' || typeof b === 'string' ? of_text(a) + of_text(b) : Array.isArray(a) && Array.isArray(b) ? a.concat(b) : of_math(a, b, (x, y) => x + y, (x, y) => x + y);
const of_minus = (a, b) => of_math(a, b, (x, y) => x - y, (x, y) => x - y);
const of_times = (a, b) => of_math(a, b, (x, y) => x * y, (x, y) => x * y);
const of_nonzero = (b) => { if (b == 0) throw new Error('A number was divided by zero'); return b; };
const of_divide = (a, b) => { a = of_num(a); b = of_nonzero(of_num(b)); return of_whole_(a) && of_whole_(b) && BigInt(a) % BigInt(b) === 0n ? of_small(BigInt(a) / BigInt(b)) : Number(a) / Number(b); };
const of_power = (a, b) => of_whole_(of_num(a)) && of_whole_(of_num(b)) && b >= 0 ? of_small(BigInt(a) ** BigInt(b)) : Number(a) ** Number(b);
const of_divide_whole = (a, b) => { of_nonzero(b); return of_whole_(a) && of_whole_(b) ? of_small(BigInt(a) / BigInt(b)) : Math.trunc(Number(a) / Number(b)); };
const of_remainder = (a, b) => { of_nonzero(b); return of_whole_(of_num(a)) && of_whole_(of_num(b)) ? of_small(BigInt(a) % BigInt(b)) : Number(a) % Number(b); };
const of_modulo = (a, b) => { const r = of_remainder(a, b); return r != 0 && (r < 0) !== (b < 0) ? of_plus(r, b) : r; };
const of_divide_floor = (a, b) => of_whole_(a) && of_whole_(b) ? of_divide_whole(of_minus(a, of_modulo(a, b)), b) : Math.floor(Number(a) / Number(of_nonzero(b)));
const of_same = (a, b) => a === b || (a ?? null) === (b ?? null) || of_isnum(a) && of_isnum(b) && a == b || Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => of_same(v, b[i])) || a instanceof Map && b instanceof Map && a.size === b.size && [...a].every(([k, v]) => b.has(k) && of_same(v, b.get(k)));
const of_order = (a, b) => { if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = of_order(a[i], b[i]); if (c) return c; } return a.length - b.length; } if (typeof a === 'boolean') a = Number(a); if (typeof b === 'boolean') b = Number(b); if (of_isnum(a) !== of_isnum(b) || !of_isnum(a) && typeof a !== 'string') throw new Error(of_text(a, true) + ' and ' + of_text(b, true) + " can't be put in order"); return a < b ? -1 : a > b ? 1 : 0; };
const of_inside = (a, b) => typeof b === 'string' ? b.includes(a) : b instanceof Map ? b.has(a) : b.some((x) => of_same(x, a));
const of_contains = (a, b) => of_inside(b, a);
const of_place = (o, i) => { i = Number(of_num(i)); return i < 0 ? o.length + i : i; };
const of_item = (o, i) => { if (o instanceof Map) { if (o.has(i)) return o.get(i); throw new Error('The record has nothing under ' + of_text(i, true)); } const k = of_place(o, i); if (!(k >= 0 && k < o.length)) throw new Error('There is nothing at place ' + of_text(i) + ', only ' + o.length + (o.length === 1 ? ' value' : ' values')); return o[k]; };
const of_put = (o, i, v) => { if (o instanceof Map) o.set(i, v); else { const k = of_place(o, i); if (k < 0 || k > o.length) throw new Error('Place ' + of_text(i) + ' is outside the list'); o[k] = v; } };
const of_field = (o, k) => { const v = o instanceof Map ? o.get(k) : o[k]; if (v === undefined) throw new Error('There is no ' + k + ' here'); return v; };
const of_put_field = (o, k, v) => { if (o instanceof Map) o.set(k, v); else o[k] = v; };
const of_each = (v) => v instanceof Map ? [...v.keys()] : v;
const of_several = (v, n) => { v = [...of_each(v)]; if (v.length < n) throw new Error('Expected ' + n + ' values, but there are ' + v.length); return v; };
const of_upper = (a) => a.toUpperCase();
const of_lower = (a) => a.toLowerCase();
const of_capital = (a) => a.charAt(0).toUpperCase() + a.slice(1).toLowerCase();
const of_title_case = (a) => a.toLowerCase().replace(/\p{L}+/gu, (w) => w[0].toUpperCase() + w.slice(1));
const of_trim = (a) => a.trim();
const of_trim_start = (a) => a.trimStart();
const of_trim_end = (a) => a.trimEnd();
const of_split = (a, b) => b == null ? a.split(/\s+/).filter(Boolean) : b === '' ? [...a] : a.split(b);
const of_join = (a, b) => [...of_each(a)].map((x) => of_text(x)).join(b ?? '');
const of_replace = (a, b, c) => a.split(b).join(c);
const of_replace_first = (a, b, c) => { const i = a.indexOf(b); return i < 0 ? a : a.slice(0, i) + c + a.slice(i + b.length); };
const of_starts_with = (a, b) => a.startsWith(b);
const of_ends_with = (a, b) => a.endsWith(b);
const of_position = (a, b, from) => typeof a === 'string' ? a.indexOf(b, from ?? 0) : a.findIndex((x, i) => i >= (from ?? 0) && of_same(x, b));
const of_last_position = (a, b) => typeof a === 'string' ? a.lastIndexOf(b) : a.findLastIndex((x) => of_same(x, b));
const of_part = (a, b, c) => { const n = a.length, at = (x, d) => x == null ? d : x < 0 ? Math.max(0, n + x) : Math.min(n, x), i = at(b, 0); return a.slice(i, Math.max(i, at(c, n))); };
const of_letters = (a) => [...a];
const of_repeat_text = (a, n) => a.repeat(Math.max(0, n));
const of_pad_left = (a, n, c) => of_text(a).padStart(n, c ?? ' ');
const of_pad_right = (a, n, c) => of_text(a).padEnd(n, c ?? ' ');
const of_pad_center = (a, n) => { const s = of_text(a), gap = Math.max(0, n - s.length), l = Math.floor(gap / 2) + (gap & n & 1); return ' '.repeat(l) + s + ' '.repeat(gap - l); };
const of_code_of = (a) => a.codePointAt(0);
const of_letter_of = (a) => String.fromCodePoint(a);
const of_is_digits = (a) => /^[0-9]+$/.test(a);
const of_is_letters = (a) => /^\p{L}+$/u.test(a);
const of_is_letters_or_digits = (a) => /^[\p{L}\p{Nd}]+$/u.test(a);
const of_is_spaces = (a) => /^\s+$/.test(a);
const of_is_capitals = (a) => a !== a.toLowerCase() && a === a.toUpperCase();
const of_is_small_letters = (a) => a !== a.toUpperCase() && a === a.toLowerCase();
const of_to_text = (a) => of_text(a);
const of_as_decimal = (v) => of_isnum(v) && /^-?\d+$/.test(String(v)) ? v + '.0' : of_text(v);
const of_dot = (digits, p, neg) => { const s = String(digits).padStart(p + 1, '0'), t = p ? s.slice(0, -p) + '.' + s.slice(-p) : s; return neg && /[1-9]/.test(t) ? '-' + t : t; };
const of_fixed = (x, p, even) => { x = of_num(x); if (typeof x === 'bigint') return p ? x + '.' + '0'.repeat(p) : String(x); const long = Math.abs(x).toFixed(Math.min(100, p + 40)), cut = long.indexOf('.') + p + (p ? 1 : 0), rest = long.slice(cut).replace('.', ''), half = '5'.padEnd(rest.length, '0'); let d = BigInt(long.slice(0, cut).replace('.', '')); if (rest > half || rest === half && (!even || d % 2n === 1n)) d += 1n; return of_dot(d, p, x < 0); };
const of_decimals = (x, p) => of_fixed(x, p, false);
const of_decimals_even = (x, p) => of_fixed(x, p, true);
const of_decimals_written = (x, p) => { x = of_num(x); const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(x)); if (!m || !m[3]) return of_fixed(x, p, false); let d = BigInt(m[2] + m[3].slice(0, p).padEnd(p, '0')); if ((m[3][p] || '0') >= '5') d += 1n; return of_dot(d, p, m[1] === '-'); };
const of_with_commas = (a) => of_text(a).replace(/^([+-]?\d+)/, (d) => d.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
const of_format = (pattern, ...args) => { let i = 0; return pattern.replace(/%([-+ 0,#]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])/g, (all, flags, width, prec, kind) => { if (kind === '%') return '%'; const v = args[i++]; let s = 'diu'.includes(kind) ? of_text(of_divide_whole(of_num(v), 1)) : kind === 'f' ? of_fixed(v, prec === undefined ? 6 : +prec, true) : kind === 'c' && of_isnum(v) ? String.fromCodePoint(v) : kind === 'x' ? BigInt(v).toString(16) : kind === 'X' ? BigInt(v).toString(16).toUpperCase() : of_text(v); if (kind === 's' && prec !== undefined) s = s.slice(0, +prec); const number = !'scb'.includes(kind), w = +(width || 0); if (number && flags.includes(',')) s = of_with_commas(s); if (number && flags.includes('+') && s[0] !== '-') s = '+' + s; if (flags.includes('-')) return s.padEnd(w); if (number && flags.includes('0')) { const sign = /^[+-]/.exec(s)?.[0] || ''; return sign + s.slice(sign.length).padStart(w - sign.length, '0'); } return s.padStart(w); }); };
const of_to_number = (v) => { if (of_isnum(v)) return v; if (typeof v === 'boolean') return Number(v); const s = v.trim(); if (/^[+-]?\d+$/.test(s)) return of_small(BigInt(s.replace(/^\+/, ''))); if (/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return Number(s); throw new Error(JSON.stringify(s) + " isn't a number"); };
const of_to_whole = (v) => { if (typeof v !== 'string') return of_divide_whole(v, 1); if (!/^\s*[+-]?\d+\s*$/.test(v)) throw new Error(JSON.stringify(v) + " isn't a whole number"); return of_to_number(v); };
const of_is_number = (v) => { try { of_to_number(v); return true; } catch { return false; } };
const of_round_to = (x, p, how) => of_whole_(of_num(x)) && p >= 0 ? x : p < 0 ? Math.round(x / 10 ** -p) * 10 ** -p : Number(how(x, p));
const of_round = (x, p) => of_round_to(x, p ?? 0, of_decimals);
const of_round_even = (x, p) => of_round_to(x, p ?? 0, of_decimals_even);
const of_round_written = (x, p) => of_round_to(x, p ?? 0, of_decimals_written);
const of_round_half_up = (x) => of_whole_(x) ? x : Math.floor(x + 0.5);
const of_floor = (x) => of_whole_(of_num(x)) ? x : Math.floor(x);
const of_ceiling = (x) => of_whole_(of_num(x)) ? x : Math.ceil(x);
const of_whole = (x) => of_whole_(of_num(x)) ? x : Math.trunc(x);
const of_abs = (x) => of_num(x) < 0 ? of_minus(0, x) : x;
const of_sign = (x) => x < 0 ? -1 : x > 0 ? 1 : 0;
const of_square_root = (x) => { if (x < 0) throw new Error('A minus number has no square root'); return Math.sqrt(Number(x)); };
const of_log = (x) => Math.log(Number(x));
const of_log10 = (x) => Math.log10(Number(x));
const of_exp = (x) => Math.exp(Number(x));
const of_sine = (x) => Math.sin(Number(x));
const of_cosine = (x) => Math.cos(Number(x));
const of_tangent = (x) => Math.tan(Number(x));
const of_arc_tangent = (x) => Math.atan(Number(x));
const of_smallest = (...a) => (a.length === 1 ? a[0] : a).reduce((x, y) => of_order(y, x) < 0 ? y : x);
const of_largest = (...a) => (a.length === 1 ? a[0] : a).reduce((x, y) => of_order(y, x) > 0 ? y : x);
const of_sum = (a) => a.reduce((x, y) => of_plus(x, y), 0);
const of_random = () => Math.random();
const of_random_whole = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const of_bits_and = (a, b) => of_small(BigInt(a) & BigInt(b));
const of_bits_or = (a, b) => of_small(BigInt(a) | BigInt(b));
const of_bits_xor = (a, b) => of_small(BigInt(a) ^ BigInt(b));
const of_length = (a) => a instanceof Map ? a.size : a.length;
const of_range = (a, b, s) => { if (b == null) { b = a; a = 0; } s ??= 1; const r = []; for (let i = a; s > 0 ? i < b : i > b; i += s) r.push(i); return r; };
const of_add = (a, b) => { a.push(b); return null; };
const of_add_all = (a, b) => { for (const v of [...of_each(b)]) a.push(v); return null; };
const of_insert_at = (a, i, b) => { a.splice(of_place(a, i), 0, b); return null; };
const of_remove_at = (a, i) => { const k = of_place(a, i); if (!(k >= 0 && k < a.length)) throw new Error('There is nothing at that place'); return a.splice(k, 1)[0]; };
const of_remove_first = (a) => of_remove_at(a, 0);
const of_remove_last = (a) => of_remove_at(a, a.length - 1);
const of_remove_value = (a, b) => { of_remove_at(a, a.findIndex((x) => of_same(x, b))); return null; };
const of_empty = (a) => { if (a instanceof Map) a.clear(); else a.length = 0; return null; };
const of_copy = (a) => a instanceof Map ? new Map(a) : a.slice();
const of_fresh = (v) => Array.isArray(v) ? v.map(of_fresh) : v instanceof Map ? new Map([...v].map(([k, x]) => [k, of_fresh(x)])) : v;
const of_fill = (a, n) => Array.from({ length: Math.max(0, n) }, () => of_fresh(a));
const of_repeat_list = (a, n) => Array.from({ length: Math.max(0, n) }, () => a).flat(1);
const of_sorted = (a, by, down) => { const l = [...of_each(a)].map((v) => [by ? by(v) : v, v]).sort((x, y) => of_yes(down) ? of_order(y[0], x[0]) : of_order(x[0], y[0])); return l.map((p) => p[1]); };
const of_sort = (a, by, down) => { a.splice(0, a.length, ...of_sorted(a, by, down)); return null; };
const of_sort_with = (a, f) => { a.sort((x, y) => Number(f(x, y))); return null; };
const of_reverse = (a) => { a.reverse(); return null; };
const of_reversed = (a) => typeof a === 'string' ? [...a].reverse().join('') : a.slice().reverse();
const of_map = (a, f) => [...of_each(a)].map((v) => f(v));
const of_filter = (a, f) => [...of_each(a)].filter((v) => of_yes(f(v)));
const of_reduce = (a, f, start) => [...of_each(a)].reduce((x, y) => f(x, y), start);
const of_find = (a, f) => [...of_each(a)].find((v) => of_yes(f(v))) ?? null;
const of_any = (a, f) => [...of_each(a)].some((v) => of_yes(f ? f(v) : v));
const of_all = (a, f) => [...of_each(a)].every((v) => of_yes(f ? f(v) : v));
const of_count_of = (a, b) => typeof a === 'string' ? a.split(b).length - 1 : a.filter((x) => of_same(x, b)).length;
const of_unique = (a) => { const out = []; for (const v of of_each(a)) if (!out.some((x) => of_same(x, v))) out.push(v); return out; };
const of_numbered = (a, s) => [...of_each(a)].map((v, i) => [i + (s ?? 0), v]);
const of_pairs = (a, b) => a.slice(0, Math.min(a.length, b.length)).map((v, i) => [v, b[i]]);
const of_to_list = (a) => [...of_each(a)];
const of_keys = (a) => [...a.keys()];
const of_values = (a) => [...a.values()];
const of_entries = (a) => [...a.entries()];
const of_has_key = (a, b) => a.has(b);
const of_value_or = (a, b, d) => a instanceof Map ? a.has(b) ? a.get(b) : d ?? null : typeof a === 'string' || Array.isArray(a) ? a[b] ?? d ?? null : a[b] ?? d ?? null;
const of_remove_key = (a, b) => { a.delete(b); return null; };
const of_merge = (a, b) => new Map([...a, ...b]);
const of_kind_of = (v) => v == null ? 'nothing' : typeof v === 'string' ? 'text' : of_isnum(v) ? 'number' : typeof v === 'boolean' ? 'yes_no' : Array.isArray(v) ? 'list' : v instanceof Map ? 'record' : typeof v === 'function' ? 'function' : v.constructor.name;
const of_js_true = (a) => Array.isArray(a) || a instanceof Map || of_yes(a);
const of_php_true = (a) => a !== '0' && of_yes(a);
const of_php_text = (a) => a === true ? '1' : a === false || a == null ? '' : typeof a === 'number' && !Number.isInteger(a) ? String(Number(a.toPrecision(14))) : of_text(a);
const of_old_text = (v, how, inside) => { const t = (x) => of_old_text(x, how, true); if (how === 'python') { if (v === true) return 'True'; if (v === false) return 'False'; if (v == null) return 'None'; if (typeof v === 'string') return inside ? "'" + v.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n') + "'" : v; if (v instanceof Map) return '{' + [...v].map(([k, x]) => t(k) + ': ' + t(x)).join(', ') + '}'; } if (how === 'java') { if (v == null) return 'null'; if (v instanceof Map) return '{' + [...v].map(([k, x]) => t(k) + '=' + t(x)).join(', ') + '}'; } if (how === 'javascript') { if (v == null) return inside ? 'null' : 'undefined'; if (typeof v === 'string') return inside ? "'" + v + "'" : v; if (Array.isArray(v)) return v.length ? '[ ' + v.map(t).join(', ') + ' ]' : '[]'; if (v instanceof Map) return v.size ? '{ ' + [...v].map(([k, x]) => k + ': ' + t(x)).join(', ') + ' }' : '{}'; } return Array.isArray(v) ? '[' + v.map(t).join(', ') + ']' : of_text(v); };
const of_basic_number = (a) => typeof a === 'string' ? a : ((a < 0 ? '' : ' ') + of_text(Number(Number(a).toPrecision(8))) + ' ').replace(/^( |-)0\./, '$1.');
const of_cobol_fit = (a, d, p, s) => { let v = BigInt(of_decimals_written(a, 18).replace('.', '')) / 10n ** BigInt(18 - p) % 10n ** BigInt(d + p); if (!of_yes(s) && v < 0n) v = -v; return p ? Number(v) / 10 ** p : of_small(v); };
const of_cobol_round = (a, p) => Number(of_decimals_written(a, p));
const of_cobol_number = (a, d, p, s) => { const [w, f] = of_decimals_written(Math.abs(Number(a)), p).split('.'); return (of_yes(s) ? (a < 0 ? '-' : '+') : '') + w.padStart(d, '0') + (f ? '.' + f : ''); };
const of_cobol_text = (a, n) => of_text(a).slice(0, n).padEnd(n);
const of_today = () => new Date().toISOString().slice(0, 10);
const of_now = () => Date.now();
`, /^const of_(\w+)/);

export const PY_HELP = table(String.raw`
def of_number(v):
    if isinstance(v, int):
        return str(v)
    if v != v or v in (math.inf, -math.inf):
        return "NaN" if v != v else "Infinity" if v > 0 else "-Infinity"
    if v == int(v) and abs(v) < 1e21:
        return str(int(v))
    d = Decimal(repr(v))
    if 1e-6 <= abs(v) < 1e21:
        return format(d, "f")
    digits, power = str(abs(int("".join(map(str, d.as_tuple().digits)).rstrip("0") or 0))), d.adjusted()
    return ("-" if v < 0 else "") + digits[0] + ("." + digits[1:] if digits[1:] else "") + "e" + ("+" if power > 0 else "") + str(power)
def of_quote(s):
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\t", "\\t").replace("\r", "\\r") + '"'
def of_text(v, inside=False):
    if v is None:
        return "nothing"
    if isinstance(v, str):
        return of_quote(v) if inside else v
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return of_number(v)
    if isinstance(v, list):
        return "[" + ", ".join(of_text(x, True) for x in v) + "]"
    if isinstance(v, dict):
        return "{" + ", ".join(of_text(k) + ": " + of_text(x, True) for k, x in v.items()) + "}"
    return "a function" if callable(v) else "a " + type(v).__name__
def of_show(*v):
    sys.stdout.write(" ".join(of_text(x) for x in v) + "\n")
def of_write(*v):
    sys.stdout.write("".join(of_text(x) for x in v))
def of_todo(what):
    raise Exception("This part wasn't converted: " + what)
of_not_given = object()
def of_isnum(v):
    return isinstance(v, (int, float))
def of_int(v):
    if not of_isnum(v) or v != int(v):
        raise Exception(of_text(v, True) + " isn't a whole number")
    return int(v)
def of_isint(v):
    return isinstance(v, int) or isinstance(v, float) and v == v and abs(v) < 1e300 and v == int(v)
def of_plus(a, b):
    if isinstance(a, str) or isinstance(b, str):
        return of_text(a) + of_text(b)
    if isinstance(a, list) and isinstance(b, list):
        return a + b
    if not of_isnum(a) or not of_isnum(b):
        raise Exception(of_text(b if of_isnum(a) else a, True) + " isn't a number")
    return a + b
def of_minus(a, b):
    return a - b
def of_times(a, b):
    if not of_isnum(a) or not of_isnum(b):
        raise Exception(of_text(b if of_isnum(a) else a, True) + " isn't a number")
    return a * b
def of_divide(a, b):
    if b == 0:
        raise Exception("A number was divided by zero")
    return int(a) // int(b) if of_isint(a) and of_isint(b) and int(a) % int(b) == 0 else a / b
def of_power(a, b):
    return int(a) ** int(b) if of_isint(a) and of_isint(b) and b >= 0 else float(a) ** b
def of_divide_whole(a, b):
    if b == 0:
        raise Exception("A number was divided by zero")
    if of_isint(a) and of_isint(b):
        q = abs(int(a)) // abs(int(b))
        return q if (a < 0) == (b < 0) else -q
    return math.trunc(a / b)
def of_remainder(a, b):
    if b == 0:
        raise Exception("A number was divided by zero")
    return int(a) - int(b) * of_divide_whole(a, b) if of_isint(a) and of_isint(b) else math.fmod(a, b)
def of_modulo(a, b):
    if b == 0:
        raise Exception("A number was divided by zero")
    return int(a) % int(b) if of_isint(a) and of_isint(b) else a % b
def of_divide_floor(a, b):
    if b == 0:
        raise Exception("A number was divided by zero")
    return int(a) // int(b) if of_isint(a) and of_isint(b) else math.floor(a / b)
def of_same(a, b):
    if isinstance(a, bool) != isinstance(b, bool):
        return False
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(of_same(x, y) for x, y in zip(a, b))
    return a == b
def of_place(o, i):
    i = of_int(i)
    return len(o) + i if i < 0 else i
def of_item(o, i):
    if isinstance(o, dict):
        if i in o:
            return o[i]
        raise Exception("The record has nothing under " + of_text(i, True))
    k = of_place(o, i)
    if not 0 <= k < len(o):
        raise Exception("There is nothing at place " + of_text(i) + ", only " + str(len(o)) + (" value" if len(o) == 1 else " values"))
    return o[k]
def of_put(o, i, v):
    if isinstance(o, dict):
        o[i] = v
        return
    k = of_place(o, i)
    if not 0 <= k <= len(o):
        raise Exception("Place " + of_text(i) + " is outside the list")
    if k == len(o):
        o.append(v)
    else:
        o[k] = v
def of_field(o, k):
    if isinstance(o, dict):
        return of_item(o, k)
    return getattr(o, k)
def of_put_field(o, k, v):
    if isinstance(o, dict):
        o[k] = v
    else:
        setattr(o, k, v)
def of_each(v):
    return list(v) if isinstance(v, dict) else v
def of_several(v, n):
    v = list(of_each(v))
    if len(v) < n:
        raise Exception("Expected " + str(n) + " values, but there are " + str(len(v)))
    return v
def of_yes(v):
    return bool(v)
def of_contains(a, b):
    return b in a
def of_upper(a):
    return a.upper()
def of_lower(a):
    return a.lower()
def of_capital(a):
    return a[:1].upper() + a[1:].lower()
def of_title_case(a):
    return re.sub(r"[^\W\d_]+", lambda m: m[0][0].upper() + m[0][1:], a.lower())
def of_trim(a):
    return a.strip()
def of_trim_start(a):
    return a.lstrip()
def of_trim_end(a):
    return a.rstrip()
def of_split(a, b=None):
    return a.split() if b is None else list(a) if b == "" else a.split(b)
def of_join(a, b=None):
    return (b or "").join(of_text(x) for x in of_each(a))
def of_replace(a, b, c):
    return a.replace(b, c)
def of_replace_first(a, b, c):
    return a.replace(b, c, 1)
def of_starts_with(a, b):
    return a.startswith(b)
def of_ends_with(a, b):
    return a.endswith(b)
def of_position(a, b, start=None):
    if isinstance(a, str):
        return a.find(b, start or 0)
    return next((i for i, x in enumerate(a) if i >= (start or 0) and of_same(x, b)), -1)
def of_last_position(a, b):
    return a.rfind(b) if isinstance(a, str) else next((i for i in range(len(a) - 1, -1, -1) if of_same(a[i], b)), -1)
def of_part(a, b, c=None):
    return a[of_int(b):] if c is None else a[of_int(b):of_int(c)]
def of_letters(a):
    return list(a)
def of_repeat_text(a, n):
    return a * of_int(n)
def of_pad_left(a, n, c=None):
    return of_text(a).rjust(of_int(n), c or " ")
def of_pad_right(a, n, c=None):
    return of_text(a).ljust(of_int(n), c or " ")
def of_pad_center(a, n):
    return of_text(a).center(of_int(n))
def of_code_of(a):
    return ord(a[0])
def of_letter_of(a):
    return chr(of_int(a))
def of_is_digits(a):
    return bool(re.fullmatch("[0-9]+", a))
def of_is_letters(a):
    return a.isalpha()
def of_is_letters_or_digits(a):
    return a.isalnum()
def of_is_spaces(a):
    return a.isspace()
def of_is_capitals(a):
    return a != a.lower() and a == a.upper()
def of_is_small_letters(a):
    return a != a.upper() and a == a.lower()
def of_to_text(a):
    return of_text(a)
def of_as_decimal(v):
    s = of_text(v)
    return s + ".0" if of_isnum(v) and not isinstance(v, bool) and re.fullmatch(r"-?\d+", s) else s
def of_fixed(d, p, how):
    p = of_int(p)
    s = format(d.quantize(Decimal(1).scaleb(-p), rounding=how, context=__import__("decimal").Context(prec=400)), "f")
    return s[1:] if s[0] == "-" and not re.search("[1-9]", s) else s
def of_decimals(x, p):
    return of_fixed(Decimal(x), p, ROUND_HALF_UP)
def of_decimals_even(x, p):
    return of_fixed(Decimal(x), p, ROUND_HALF_EVEN)
def of_decimals_written(x, p):
    return of_fixed(Decimal(repr(x)), p, ROUND_HALF_UP)
def of_with_commas(a):
    return re.sub(r"^([+-]?\d+)", lambda m: re.sub(r"\B(?=(\d{3})+(?!\d))", ",", m[1]), of_text(a))
def of_format(pattern, *args):
    left = list(args)
    def one(m):
        flags, width, prec, kind = m[1], int(m[2] or 0), m[3], m[4]
        if kind == "%":
            return "%"
        v = left.pop(0)
        number = kind not in "scb"
        if kind in "diu":
            s = str(of_divide_whole(v, 1))
        elif kind == "f":
            s = of_decimals_even(v, 6 if prec is None else int(prec))
        elif kind in "xX":
            s = format(int(v), kind)
        elif kind == "c" and of_isnum(v):
            s = chr(int(v))
        else:
            s = of_text(v) if prec is None else of_text(v)[:int(prec)]
        if number and "," in flags:
            s = of_with_commas(s)
        if number and "+" in flags and s[0] != "-":
            s = "+" + s
        if "-" in flags:
            return s.ljust(width)
        if number and "0" in flags:
            sign = s[0] if s[0] in "+-" else ""
            return sign + s[len(sign):].rjust(width - len(sign), "0")
        return s.rjust(width)
    return re.sub(r"%([-+ 0,#]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])", one, pattern)
def of_to_number(v):
    if of_isnum(v):
        return v
    s = v.strip()
    if re.fullmatch(r"[+-]?\d+", s):
        return int(s)
    if re.fullmatch(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?", s):
        return float(s)
    raise Exception(of_quote(s) + " isn't a number")
def of_to_whole(v):
    if not isinstance(v, str):
        return of_divide_whole(v, 1)
    if not re.fullmatch(r"\s*[+-]?\d+\s*", v):
        raise Exception(of_quote(v) + " isn't a whole number")
    return int(v)
def of_is_number(v):
    try:
        of_to_number(v)
        return True
    except Exception:
        return False
def of_round_to(x, p, how):
    p = of_int(p or 0)
    if of_isint(x) and p >= 0:
        return x
    r = float(how(x, max(p, 0))) if p >= 0 else math.floor(x / 10 ** -p + 0.5) * 10 ** -p
    return int(r) if r == int(r) else r
def of_round(x, p=0):
    return of_round_to(x, p, of_decimals)
def of_round_even(x, p=0):
    return of_round_to(x, p, of_decimals_even)
def of_round_written(x, p=0):
    return of_round_to(x, p, of_decimals_written)
def of_round_half_up(x):
    return math.floor(x + 0.5) if not of_isint(x) else x
def of_floor(x):
    return math.floor(x)
def of_ceiling(x):
    return math.ceil(x)
def of_whole(x):
    return math.trunc(x)
def of_abs(x):
    return abs(x)
def of_sign(x):
    return -1 if x < 0 else 1 if x > 0 else 0
def of_square_root(x):
    if x < 0:
        raise Exception("A minus number has no square root")
    return math.sqrt(x)
def of_log(x):
    return math.log(x)
def of_log10(x):
    return math.log10(x)
def of_exp(x):
    return math.exp(x)
def of_sine(x):
    return math.sin(x)
def of_cosine(x):
    return math.cos(x)
def of_tangent(x):
    return math.tan(x)
def of_arc_tangent(x):
    return math.atan(x)
def of_smallest(*a):
    return min(a[0] if len(a) == 1 else a)
def of_largest(*a):
    return max(a[0] if len(a) == 1 else a)
def of_sum(a):
    total = 0
    for v in a:
        total = total + v
    return total
def of_random():
    return random.random()
def of_random_whole(a, b):
    return random.randint(a, b)
def of_bits_and(a, b):
    return of_int(a) & of_int(b)
def of_bits_or(a, b):
    return of_int(a) | of_int(b)
def of_bits_xor(a, b):
    return of_int(a) ^ of_int(b)
def of_length(a):
    return len(a)
def of_range(a, b=None, s=None):
    return list(range(of_int(a))) if b is None else list(range(of_int(a), of_int(b), of_int(1 if s is None else s)))
def of_add(a, b):
    a.append(b)
def of_add_all(a, b):
    a.extend(list(of_each(b)))
def of_insert_at(a, i, b):
    a.insert(of_int(i), b)
def of_remove_at(a, i):
    k = of_place(a, i)
    if not 0 <= k < len(a):
        raise Exception("There is nothing at that place")
    return a.pop(k)
def of_remove_first(a):
    return of_remove_at(a, 0)
def of_remove_last(a):
    return of_remove_at(a, len(a) - 1)
def of_remove_value(a, b):
    of_remove_at(a, next((i for i, x in enumerate(a) if of_same(x, b)), len(a)))
def of_empty(a):
    a.clear()
def of_copy(a):
    return a.copy()
def of_fresh(v):
    return [of_fresh(x) for x in v] if isinstance(v, list) else {k: of_fresh(x) for k, x in v.items()} if isinstance(v, dict) else v
def of_fill(a, n):
    return [of_fresh(a) for _ in range(of_int(n))]
def of_repeat_list(a, n):
    return a * of_int(n)
def of_sorted(a, by=None, down=None):
    return sorted(of_each(a), key=by, reverse=bool(down))
def of_sort(a, by=None, down=None):
    a.sort(key=by, reverse=bool(down))
def of_sort_with(a, f):
    a.sort(key=__import__("functools").cmp_to_key(f))
def of_reverse(a):
    a.reverse()
def of_reversed(a):
    return a[::-1]
def of_map(a, f):
    return [f(v) for v in of_each(a)]
def of_filter(a, f):
    return [v for v in of_each(a) if f(v)]
def of_reduce(a, f, start):
    for v in of_each(a):
        start = f(start, v)
    return start
def of_find(a, f):
    return next((v for v in of_each(a) if f(v)), None)
def of_any(a, f=None):
    return any((f(v) if f else v) for v in of_each(a))
def of_all(a, f=None):
    return all((f(v) if f else v) for v in of_each(a))
def of_count_of(a, b):
    return a.count(b) if isinstance(a, str) else sum(1 for x in a if of_same(x, b))
def of_unique(a):
    out = []
    for v in of_each(a):
        if not any(of_same(x, v) for x in out):
            out.append(v)
    return out
def of_numbered(a, s=0):
    return [[i + (s or 0), v] for i, v in enumerate(of_each(a))]
def of_pairs(a, b):
    return [[x, y] for x, y in zip(a, b)]
def of_to_list(a):
    return list(a)
def of_keys(a):
    return list(a.keys())
def of_values(a):
    return list(a.values())
def of_entries(a):
    return [[k, v] for k, v in a.items()]
def of_has_key(a, b):
    return b in a
def of_value_or(a, b, d=None):
    if isinstance(a, dict):
        return a.get(b, d)
    if isinstance(a, (list, str)):
        return a[int(b)] if of_isnum(b) and 0 <= b < len(a) else d
    return getattr(a, b, d)
def of_remove_key(a, b):
    a.pop(b, None)
def of_merge(a, b):
    return {**a, **b}
def of_kind_of(v):
    return "nothing" if v is None else "text" if isinstance(v, str) else "yes_no" if isinstance(v, bool) else "number" if of_isnum(v) else "list" if isinstance(v, list) else "record" if isinstance(v, dict) else "function" if callable(v) else type(v).__name__
def of_js_true(a):
    return isinstance(a, (list, dict)) or bool(a)
def of_php_true(a):
    return a != "0" and bool(a)
def of_php_text(a):
    if a is True:
        return "1"
    if a is False or a is None:
        return ""
    return of_number(float(format(a, ".14g"))) if isinstance(a, float) and a != int(a) else of_text(a)
def of_old_text(v, how, inside=False):
    def t(x):
        return of_old_text(x, how, True)
    if how == "python":
        if v is True or v is False or v is None:
            return str(v)
        if isinstance(v, str):
            return repr(v) if inside else v
        if isinstance(v, dict):
            return "{" + ", ".join(t(k) + ": " + t(x) for k, x in v.items()) + "}"
    if how == "java":
        if v is None:
            return "null"
        if isinstance(v, dict):
            return "{" + ", ".join(t(k) + "=" + t(x) for k, x in v.items()) + "}"
    if how == "javascript":
        if v is None:
            return "null" if inside else "undefined"
        if isinstance(v, str):
            return "'" + v + "'" if inside else v
        if isinstance(v, list):
            return "[ " + ", ".join(t(x) for x in v) + " ]" if v else "[]"
        if isinstance(v, dict):
            return "{ " + ", ".join(of_text(k) + ": " + t(x) for k, x in v.items()) + " }" if v else "{}"
    return "[" + ", ".join(t(x) for x in v) + "]" if isinstance(v, list) else of_text(v)
def of_basic_number(a):
    if isinstance(a, str):
        return a
    return re.sub(r"^( |-)0\.", r"\1.", ("" if a < 0 else " ") + of_number(float(format(float(a), ".8g"))) + " ")
def of_cobol_fit(a, d, p, s):
    n = int(of_decimals_written(a, 18).replace(".", ""))
    v = abs(n) // 10 ** (18 - p) % 10 ** (d + p)
    v = -v if n < 0 and s else v
    return v / 10 ** p if p else v
def of_cobol_round(a, p):
    return float(of_decimals_written(a, p))
def of_cobol_number(a, d, p, s):
    w = of_decimals_written(abs(a), p).split(".")
    return (("-" if a < 0 else "+") if s else "") + w[0].rjust(d, "0") + ("." + w[1] if len(w) > 1 else "")
def of_cobol_text(a, n):
    return of_text(a)[:n].ljust(n)
def of_today():
    return time.strftime("%Y-%m-%d", time.gmtime())
def of_now():
    return int(time.time() * 1000)
`, /^(?:def )?of_(\w+)/);

export const JAVA_HELP = String.raw`final class Help {
    interface Fn { Object go(Object... v); }
    static class End extends RuntimeException { }
    static class Thing {
        final java.util.Map<Object, Object> fields = new java.util.LinkedHashMap<>();
        String kind() { return "Thing"; }
        Object call(String name, Object... a) { if (fields.get(name) instanceof Fn f) return f.go(a); throw no("There is no " + name + " here"); }
    }
    static final java.io.PrintStream OUT = new java.io.PrintStream(new java.io.FileOutputStream(java.io.FileDescriptor.out), false, java.nio.charset.StandardCharsets.UTF_8);
    static RuntimeException no(String m) { return new RuntimeException(m); }
    static Object need(String n) { throw no("This needs a value for " + n); }
    static Object todo(String what) { throw no("This part wasn't converted: " + what); }
    static void run(Object v) { }
    static String quote(String s) { return "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("\t", "\\t").replace("\r", "\\r") + "\""; }
    static String number(Object v) {
        if (!(v instanceof Double d)) return v.toString();
        if (d.isNaN()) return "NaN"; if (d.isInfinite()) return d > 0 ? "Infinity" : "-Infinity"; if (d == 0) return "0";
        java.math.BigDecimal b = new java.math.BigDecimal(d.toString()).stripTrailingZeros(); double x = Math.abs(d);
        if (x >= 1e-6 && x < 1e21) return b.toPlainString();
        String s = b.unscaledValue().abs().toString(); int e = b.precision() - b.scale() - 1;
        return (d < 0 ? "-" : "") + s.charAt(0) + (s.length() > 1 ? "." + s.substring(1) : "") + "e" + (e > 0 ? "+" : "") + e;
    }
    static String text(Object v) { return text(v, false); }
    static String text(Object v, boolean inside) {
        if (v == null) return "nothing"; if (v instanceof String s) return inside ? quote(s) : s; if (v instanceof Number) return number(v);
        if (v instanceof java.util.List<?> l) { java.util.StringJoiner j = new java.util.StringJoiner(", ", "[", "]"); for (Object x : l) j.add(text(x, true)); return j.toString(); }
        if (v instanceof java.util.Map<?, ?> m) { java.util.StringJoiner j = new java.util.StringJoiner(", ", "{", "}"); for (var e : m.entrySet()) j.add(text(e.getKey()) + ": " + text(e.getValue(), true)); return j.toString(); }
        if (v instanceof Thing t) return "a " + t.kind(); if (v instanceof Fn) return "a function"; return v.toString();
    }
    static void show(Object... v) { StringBuilder s = new StringBuilder(); for (int i = 0; i < v.length; i++) s.append(i > 0 ? " " : "").append(text(v[i])); OUT.print(s.append("\n")); OUT.flush(); }
    static void write(Object... v) { for (Object x : v) OUT.print(text(x)); OUT.flush(); }
    static boolean yes(Object v) {
        if (v == null) return false; if (v instanceof Boolean b) return b; if (v instanceof String s) return !s.isEmpty(); if (v instanceof Number n) return n.doubleValue() != 0 && !Double.isNaN(n.doubleValue());
        if (v instanceof java.util.List<?> l) return !l.isEmpty(); if (v instanceof java.util.Map<?, ?> m) return !m.isEmpty(); return true;
    }
    static Object both(Object a, java.util.function.Supplier<Object> b) { return yes(a) ? b.get() : a; }
    static Object either(Object a, java.util.function.Supplier<Object> b) { return yes(a) ? a : b.get(); }
    static Object num(Object v) { if (v instanceof Boolean b) return b ? 1L : 0L; if (!(v instanceof Number)) throw no(text(v, true) + " isn't a number"); if (v instanceof Double d) return tidy(d); return v; }
    static Object tidy(double d) { return d == Math.rint(d) && Math.abs(d) <= 9007199254740991d ? (Object) (long) d : (Object) d; }
    static Object small(java.math.BigInteger b) { return b.bitLength() < 63 ? (Object) b.longValue() : b; }
    static boolean isInt(Object v) { return v instanceof Long || v instanceof java.math.BigInteger; }
    static java.math.BigInteger big(Object v) { v = num(v); if (v instanceof java.math.BigInteger b) return b; if (v instanceof Long l) return java.math.BigInteger.valueOf(l); throw no(text(v) + " isn't a whole number"); }
    static double dbl(Object v) { return ((Number) num(v)).doubleValue(); }
    static int idx(Object v) { return big(v).intValueExact(); }
    static String str(Object v) { if (v instanceof String s) return s; throw no(text(v, true) + " isn't text"); }
    @SuppressWarnings("unchecked") static java.util.List<Object> own(Object v) { if (v instanceof java.util.List<?> l) return (java.util.List<Object>) l; throw no(text(v, true) + " isn't a list"); }
    @SuppressWarnings("unchecked") static java.util.Map<Object, Object> rec(Object v) { if (v instanceof java.util.Map<?, ?> m) return (java.util.Map<Object, Object>) m; if (v instanceof Thing t) return t.fields; throw no(text(v, true) + " isn't a record"); }
    static Object key(Object v) { return v instanceof Number ? num(v) : v; }
    static Object plus(Object a, Object b) {
        if (a instanceof String || b instanceof String) return text(a) + text(b);
        if (a instanceof java.util.List<?> x && b instanceof java.util.List<?> y) { java.util.List<Object> l = new java.util.ArrayList<>(x); l.addAll(y); return l; }
        a = num(a); b = num(b); return isInt(a) && isInt(b) ? small(big(a).add(big(b))) : tidy(dbl(a) + dbl(b));
    }
    static Object minus(Object a, Object b) { a = num(a); b = num(b); return isInt(a) && isInt(b) ? small(big(a).subtract(big(b))) : tidy(dbl(a) - dbl(b)); }
    static Object times(Object a, Object b) { a = num(a); b = num(b); return isInt(a) && isInt(b) ? small(big(a).multiply(big(b))) : tidy(dbl(a) * dbl(b)); }
    static void nonzero(Object b) { if (dbl(b) == 0) throw no("A number was divided by zero"); }
    static Object divide(Object a, Object b) { a = num(a); b = num(b); nonzero(b); if (isInt(a) && isInt(b)) { var r = big(a).divideAndRemainder(big(b)); if (r[1].signum() == 0) return small(r[0]); } return tidy(dbl(a) / dbl(b)); }
    static Object power(Object a, Object b) { a = num(a); b = num(b); return isInt(a) && isInt(b) && dbl(b) >= 0 ? small(big(a).pow(idx(b))) : tidy(Math.pow(dbl(a), dbl(b))); }
    static Object divide_whole(Object a, Object b) { a = num(a); b = num(b); nonzero(b); double q = dbl(a) / dbl(b); return isInt(a) && isInt(b) ? small(big(a).divide(big(b))) : tidy(q < 0 ? Math.ceil(q) : Math.floor(q)); }
    static Object remainder(Object a, Object b) { a = num(a); b = num(b); nonzero(b); return isInt(a) && isInt(b) ? small(big(a).remainder(big(b))) : tidy(dbl(a) % dbl(b)); }
    static Object modulo(Object a, Object b) { Object r = remainder(a, b); return dbl(r) != 0 && dbl(r) < 0 != dbl(b) < 0 ? plus(r, b) : r; }
    static Object divide_floor(Object a, Object b) { a = num(a); b = num(b); return isInt(a) && isInt(b) ? divide_whole(minus(a, modulo(a, b)), b) : tidy(Math.floor(dbl(a) / dbl(b))); }
    static boolean same(Object a, Object b) {
        if (a == b) return true; if (a == null || b == null) return false; if (a instanceof Number && b instanceof Number) { a = num(a); b = num(b); return isInt(a) && isInt(b) ? big(a).equals(big(b)) : dbl(a) == dbl(b); }
        if (a instanceof java.util.List<?> x && b instanceof java.util.List<?> y) { if (x.size() != y.size()) return false; for (int i = 0; i < x.size(); i++) if (!same(x.get(i), y.get(i))) return false; return true; }
        if (a instanceof java.util.Map<?, ?> x && b instanceof java.util.Map<?, ?> y) { if (x.size() != y.size()) return false; for (Object k : x.keySet()) if (!y.containsKey(k) || !same(x.get(k), y.get(k))) return false; return true; } return a.equals(b);
    }
    static int order(Object a, Object b) {
        if (a instanceof String x && b instanceof String y) return x.compareTo(y);
        if (a instanceof java.util.List<?> x && b instanceof java.util.List<?> y) { for (int i = 0; i < Math.min(x.size(), y.size()); i++) { int c = order(x.get(i), y.get(i)); if (c != 0) return c; } return x.size() - y.size(); }
        if ((a instanceof Number || a instanceof Boolean) && (b instanceof Number || b instanceof Boolean)) { a = num(a); b = num(b); return isInt(a) && isInt(b) ? big(a).compareTo(big(b)) : Double.compare(dbl(a), dbl(b)); } throw no(text(a, true) + " and " + text(b, true) + " can't be put in order");
    }
    static boolean inside(Object a, Object b) { if (b instanceof String s) return s.contains(str(a)); if (b instanceof java.util.Map<?, ?> m) return m.containsKey(key(a)); for (Object x : own(b)) if (same(x, a)) return true; return false; }
    static boolean contains(Object a, Object b) { return inside(b, a); }
    static java.util.List<Object> list(Object... v) { java.util.List<Object> l = new java.util.ArrayList<>(v.length); for (Object x : v) l.add(x); return l; }
    static Object record(Object... v) { java.util.Map<Object, Object> m = new java.util.LinkedHashMap<>(); for (int i = 0; i < v.length; i += 2) m.put(key(v[i]), v[i + 1]); return m; }
    static java.util.List<Object> each(Object v) { if (v instanceof java.util.Map<?, ?> m) return new java.util.ArrayList<>(m.keySet()); if (v instanceof String s) { java.util.List<Object> l = new java.util.ArrayList<>(); s.codePoints().forEach(c -> l.add(Character.toString(c))); return l; } return new Live(own(v)); }
    static class Live extends java.util.AbstractList<Object> { final java.util.List<Object> l; Live(java.util.List<Object> l) { this.l = l; } public Object get(int i) { return l.get(i); } public int size() { return l.size(); } }
    static java.util.List<Object> several(Object v, int n) { java.util.List<Object> l = new java.util.ArrayList<>(each(v)); if (l.size() < n) throw no("Expected " + n + " values, but there are " + l.size()); return l; }
    static int at(int size, Object i) { int k = idx(i); return k < 0 ? size + k : k; }
    static Object item(Object o, Object i) {
        if (o instanceof java.util.Map<?, ?> m) { if (m.containsKey(key(i))) return m.get(key(i)); throw no("The record has nothing under " + text(i, true)); }
        int size = o instanceof String s ? s.length() : own(o).size(), k = at(size, i); if (k < 0 || k >= size) throw no("There is nothing at place " + text(i) + ", only " + size + (size == 1 ? " value" : " values")); return o instanceof String s ? s.substring(k, k + 1) : own(o).get(k);
    }
    static void put(Object o, Object i, Object v) { if (o instanceof java.util.Map<?, ?>) { rec(o).put(key(i), v); return; } java.util.List<Object> l = own(o); int k = at(l.size(), i); if (k < 0 || k > l.size()) throw no("Place " + text(i) + " is outside the list"); if (k == l.size()) l.add(v); else l.set(k, v); }
    static Object field(Object o, String k) { var m = rec(o); if (!m.containsKey(k)) throw no("There is no " + k + " here"); return m.get(k); }
    static void put_field(Object o, String k, Object v) { rec(o).put(k, v); }
    static Object ask(Object o, String name, Object... a) { if (o instanceof Thing t) return t.call(name, a); return use(rec(o).get(name), a); }
    static Object use(Object f, Object... a) { if (f instanceof Fn x) return x.go(a); throw no(text(f, true) + " isn't a function"); }
    static Object upper(Object a) { return str(a).toUpperCase(java.util.Locale.ROOT); }
    static Object lower(Object a) { return str(a).toLowerCase(java.util.Locale.ROOT); }
    static Object capital(Object a) { String s = str(a); return s.isEmpty() ? s : upper(s.substring(0, 1)) + (String) lower(s.substring(1)); }
    static Object title_case(Object a) { return java.util.regex.Pattern.compile("\\p{L}+").matcher((String) lower(a)).replaceAll(m -> java.util.regex.Matcher.quoteReplacement(upper(m.group().substring(0, 1)) + m.group().substring(1))); }
    static Object trim(Object a) { return str(a).strip(); }
    static Object trim_start(Object a) { return str(a).stripLeading(); }
    static Object trim_end(Object a) { return str(a).stripTrailing(); }
    static Object split(Object a, Object b) { String s = str(a); if (b == null) { java.util.List<Object> l = new java.util.ArrayList<>(); for (String x : s.split("\\s+")) if (!x.isEmpty()) l.add(x); return l; } if (b.equals("")) return each(s); return list((Object[]) s.split(java.util.regex.Pattern.quote(str(b)), -1)); }
    static Object join(Object a, Object b) { StringBuilder s = new StringBuilder(); boolean first = true; for (Object x : each(a)) { if (!first && b != null) s.append(str(b)); first = false; s.append(text(x)); } return s.toString(); }
    static Object replace(Object a, Object b, Object c) { return str(a).replace(str(b), str(c)); }
    static Object replace_first(Object a, Object b, Object c) { String s = str(a); int i = s.indexOf(str(b)); return i < 0 ? s : s.substring(0, i) + str(c) + s.substring(i + str(b).length()); }
    static boolean starts_with(Object a, Object b) { return str(a).startsWith(str(b)); }
    static boolean ends_with(Object a, Object b) { return str(a).endsWith(str(b)); }
    static Object position(Object a, Object b, Object from) { int f = from == null ? 0 : idx(from); if (a instanceof String s) return (long) s.indexOf(str(b), f); var l = own(a); for (int i = f; i < l.size(); i++) if (same(l.get(i), b)) return (long) i; return -1L; }
    static Object last_position(Object a, Object b) { if (a instanceof String s) return (long) s.lastIndexOf(str(b)); var l = own(a); for (int i = l.size() - 1; i >= 0; i--) if (same(l.get(i), b)) return (long) i; return -1L; }
    static Object part(Object a, Object b, Object c) { int n = a instanceof String s ? s.length() : own(a).size(), i = b == null ? 0 : cut(idx(b), n), j = Math.max(i, c == null ? n : cut(idx(c), n)); return a instanceof String s ? s.substring(i, j) : new java.util.ArrayList<>(own(a).subList(i, j)); }
    static int cut(int x, int n) { return x < 0 ? Math.max(0, n + x) : Math.min(n, x); }
    static Object letters(Object a) { return each(str(a)); }
    static Object repeat_text(Object a, Object n) { return str(a).repeat(Math.max(0, idx(n))); }
    static String fill(int n, String c) { StringBuilder s = new StringBuilder(); while (s.length() < n) s.append(c); return s.substring(0, Math.max(0, n)); }
    static Object pad_left(Object a, Object n, Object c) { String s = text(a); return fill(idx(n) - s.length(), c == null ? " " : str(c)) + s; }
    static Object pad_right(Object a, Object n, Object c) { String s = text(a); return s + fill(idx(n) - s.length(), c == null ? " " : str(c)); }
    static Object pad_center(Object a, Object n) { String s = text(a); int w = idx(n), gap = Math.max(0, w - s.length()), l = gap / 2 + (gap & w & 1); return fill(l, " ") + s + fill(gap - l, " "); }
    static Object code_of(Object a) { return (long) str(a).codePointAt(0); }
    static Object letter_of(Object a) { return Character.toString(idx(a)); }
    static boolean is_digits(Object a) { return str(a).matches("[0-9]+"); }
    static boolean is_letters(Object a) { return str(a).matches("\\p{L}+"); }
    static boolean is_letters_or_digits(Object a) { return str(a).matches("[\\p{L}\\p{Nd}]+"); }
    static boolean is_spaces(Object a) { return !str(a).isEmpty() && str(a).isBlank(); }
    static boolean is_capitals(Object a) { return !a.equals(lower(a)) && a.equals(upper(a)); }
    static boolean is_small_letters(Object a) { return !a.equals(upper(a)) && a.equals(lower(a)); }
    static Object to_text(Object a) { return text(a); }
    static Object as_decimal(Object v) { String s = text(v); return v instanceof Number && s.matches("-?\\d+") ? s + ".0" : s; }
    static String fixed(java.math.BigDecimal d, Object p, java.math.RoundingMode how) { String s = d.setScale(idx(p), how).toPlainString(); return s.startsWith("-") && !s.matches(".*[1-9].*") ? s.substring(1) : s; }
    static java.math.BigDecimal exact(Object x) { x = num(x); return x instanceof Double d ? new java.math.BigDecimal(d) : new java.math.BigDecimal(big(x)); }
    static java.math.BigDecimal written(Object x) { x = num(x); return x instanceof Double d ? new java.math.BigDecimal(d.toString()) : new java.math.BigDecimal(big(x)); }
    static Object decimals(Object x, Object p) { return fixed(exact(x), p, java.math.RoundingMode.HALF_UP); }
    static Object decimals_even(Object x, Object p) { return fixed(exact(x), p, java.math.RoundingMode.HALF_EVEN); }
    static Object decimals_written(Object x, Object p) { return fixed(written(x), p, java.math.RoundingMode.HALF_UP); }
    static Object with_commas(Object a) { String s = text(a); int e = 0; while (e < s.length() && (Character.isDigit(s.charAt(e)) || e == 0 && "+-".indexOf(s.charAt(0)) >= 0)) e++; return s.substring(0, e).replaceAll("\\B(?=(\\d{3})+$)", ",") + s.substring(e); }
    static Object format(Object... a) {
        int[] i = {1}; return java.util.regex.Pattern.compile("%([-+ 0,#]*)(\\d+)?(?:\\.(\\d+))?([a-zA-Z%])").matcher(str(a[0])).replaceAll(m -> {
            String flags = m.group(1), kind = m.group(4); if (kind.equals("%")) return "%"; Object v = a[i[0]++]; String s; boolean number = !"scb".contains(kind); int w = m.group(2) == null ? 0 : Integer.parseInt(m.group(2));
            if ("diu".contains(kind)) s = text(divide_whole(v, 1L)); else if (kind.equals("f")) s = (String) decimals_even(v, m.group(3) == null ? 6L : Long.parseLong(m.group(3))); else if (kind.equalsIgnoreCase("x")) { s = big(v).toString(16); if (kind.equals("X")) s = s.toUpperCase(); } else if (kind.equals("c") && v instanceof Number) s = (String) letter_of(v); else { s = text(v); if (m.group(3) != null) s = s.substring(0, Math.min(s.length(), Integer.parseInt(m.group(3)))); }
            if (number && flags.contains(",")) s = (String) with_commas(s); if (number && flags.contains("+") && !s.startsWith("-")) s = "+" + s; if (flags.contains("-")) s = s + fill(w - s.length(), " "); else if (number && flags.contains("0")) { String sign = s.startsWith("-") || s.startsWith("+") ? s.substring(0, 1) : ""; s = sign + fill(w - s.length(), "0") + s.substring(sign.length()); } else s = fill(w - s.length(), " ") + s; return java.util.regex.Matcher.quoteReplacement(s); });
    }
    static Object to_number(Object v) { if (v instanceof Number || v instanceof Boolean) return num(v); String s = str(v).strip(); if (s.matches("[+-]?\\d+")) return small(new java.math.BigInteger(s)); if (s.matches("[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?")) return tidy(Double.parseDouble(s)); throw no(quote(s) + " isn't a number"); }
    static Object to_whole(Object v) { if (!(v instanceof String s)) return divide_whole(v, 1L); if (!s.strip().matches("[+-]?\\d+")) throw no(quote(s) + " isn't a whole number"); return to_number(s); }
    static boolean is_number(Object v) { try { to_number(v); return true; } catch (RuntimeException e) { return false; } }
    static Object rounded(Object x, Object p, java.math.BigDecimal d, java.math.RoundingMode how) { x = num(x); if (isInt(x)) return x; return tidy(d.setScale(p == null ? 0 : idx(p), how).doubleValue()); }
    static Object round(Object x, Object p) { return rounded(x, p, exact(x), java.math.RoundingMode.HALF_UP); }
    static Object round_even(Object x, Object p) { return rounded(x, p, exact(x), java.math.RoundingMode.HALF_EVEN); }
    static Object round_written(Object x, Object p) { return rounded(x, p, written(x), java.math.RoundingMode.HALF_UP); }
    static Object round_half_up(Object x) { return isInt(num(x)) ? num(x) : tidy(Math.floor(dbl(x) + 0.5)); }
    static Object floor(Object x) { return isInt(num(x)) ? num(x) : tidy(Math.floor(dbl(x))); }
    static Object ceiling(Object x) { return isInt(num(x)) ? num(x) : tidy(Math.ceil(dbl(x))); }
    static Object whole(Object x) { return divide_whole(x, 1L); }
    static Object abs(Object x) { return dbl(x) < 0 ? minus(0L, x) : num(x); }
    static Object sign(Object x) { return (long) Math.signum(dbl(x)); }
    static Object square_root(Object x) { if (dbl(x) < 0) throw no("A minus number has no square root"); return tidy(Math.sqrt(dbl(x))); }
    static Object log(Object x) { return tidy(Math.log(dbl(x))); }
    static Object log10(Object x) { return tidy(Math.log10(dbl(x))); }
    static Object exp(Object x) { return tidy(Math.exp(dbl(x))); }
    static Object sine(Object x) { return tidy(Math.sin(dbl(x))); }
    static Object cosine(Object x) { return tidy(Math.cos(dbl(x))); }
    static Object tangent(Object x) { return tidy(Math.tan(dbl(x))); }
    static Object arc_tangent(Object x) { return tidy(Math.atan(dbl(x))); }
    static Object pick(int way, Object... a) { java.util.List<Object> l = a.length == 1 ? each(a[0]) : list(a); if (l.isEmpty()) throw no("The list is empty"); Object best = l.get(0); for (Object x : l) if (order(x, best) * way > 0) best = x; return best; }
    static Object smallest(Object... a) { return pick(-1, a); }
    static Object largest(Object... a) { return pick(1, a); }
    static Object sum(Object a) { Object t = 0L; for (Object x : each(a)) t = plus(t, x); return t; }
    static Object random() { return Math.random(); }
    static Object random_whole(Object a, Object b) { return java.util.concurrent.ThreadLocalRandom.current().nextLong(idx(a), (long) idx(b) + 1); }
    static Object bits_and(Object a, Object b) { return small(big(a).and(big(b))); }
    static Object bits_or(Object a, Object b) { return small(big(a).or(big(b))); }
    static Object bits_xor(Object a, Object b) { return small(big(a).xor(big(b))); }
    static Object length(Object a) { return (long) (a instanceof String s ? s.length() : a instanceof java.util.Map<?, ?> m ? m.size() : own(a).size()); }
    static Object range(Object a, Object b, Object s) { long from = b == null ? 0 : idx(a), to = b == null ? idx(a) : idx(b), step = s == null ? 1 : idx(s); java.util.List<Object> l = new java.util.ArrayList<>(); for (long i = from; step > 0 ? i < to : i > to; i += step) l.add(i); return l; }
    static Object add(Object a, Object b) { own(a).add(b); return null; }
    static Object add_all(Object a, Object b) { own(a).addAll(new java.util.ArrayList<>(each(b))); return null; }
    static Object insert_at(Object a, Object i, Object b) { own(a).add(Math.min(own(a).size(), at(own(a).size(), i)), b); return null; }
    static Object remove_at(Object a, Object i) { var l = own(a); int k = at(l.size(), i); if (k < 0 || k >= l.size()) throw no("There is nothing at that place"); return l.remove(k); }
    static Object remove_first(Object a) { return remove_at(a, 0L); }
    static Object remove_last(Object a) { return remove_at(a, (long) own(a).size() - 1); }
    static Object remove_value(Object a, Object b) { Object i = position(a, b, null); if (i.equals(-1L)) throw no(text(b, true) + " isn't in the list"); remove_at(a, i); return null; }
    static Object empty(Object a) { if (a instanceof java.util.Map<?, ?> m) m.clear(); else own(a).clear(); return null; }
    static Object copy(Object a) { return a instanceof java.util.Map<?, ?> m ? new java.util.LinkedHashMap<>(m) : new java.util.ArrayList<>(own(a)); }
    static Object fresh(Object v) { if (v instanceof java.util.List<?> l) { java.util.List<Object> r = new java.util.ArrayList<>(); for (Object x : l) r.add(fresh(x)); return r; } if (v instanceof java.util.Map<?, ?> m) { java.util.Map<Object, Object> r = new java.util.LinkedHashMap<>(); for (var e : m.entrySet()) r.put(e.getKey(), fresh(e.getValue())); return r; } return v; }
    static Object fill(Object a, Object n) { java.util.List<Object> l = new java.util.ArrayList<>(); for (int i = 0; i < idx(n); i++) l.add(fresh(a)); return l; }
    static Object repeat_list(Object a, Object n) { java.util.List<Object> l = new java.util.ArrayList<>(); for (int i = 0; i < idx(n); i++) l.addAll(own(a)); return l; }
    static Object sorted(Object a, Object by, Object down) { java.util.List<Object> l = new java.util.ArrayList<>(each(a)); java.util.Comparator<Object> c = (x, y) -> by == null ? order(x, y) : order(use(by, x), use(by, y)); l.sort(yes(down) ? c.reversed() : c); return l; }
    static Object sort(Object a, Object by, Object down) { Object s = sorted(a, by, down); own(a).clear(); own(a).addAll(own(s)); return null; }
    static Object sort_with(Object a, Object f) { own(a).sort((x, y) -> (int) Math.signum(dbl(use(f, x, y)))); return null; }
    static Object reverse(Object a) { java.util.Collections.reverse(own(a)); return null; }
    static Object reversed(Object a) { java.util.List<Object> l = new java.util.ArrayList<>(each(a)); java.util.Collections.reverse(l); return a instanceof String ? join(l, null) : l; }
    static Object map(Object a, Object f) { java.util.List<Object> l = new java.util.ArrayList<>(); for (Object x : each(a)) l.add(use(f, x)); return l; }
    static Object filter(Object a, Object f) { java.util.List<Object> l = new java.util.ArrayList<>(); for (Object x : each(a)) if (yes(use(f, x))) l.add(x); return l; }
    static Object reduce(Object a, Object f, Object s) { for (Object x : each(a)) s = use(f, s, x); return s; }
    static Object find(Object a, Object f) { for (Object x : each(a)) if (yes(use(f, x))) return x; return null; }
    static boolean any(Object a, Object f) { for (Object x : each(a)) if (yes(f == null ? x : use(f, x))) return true; return false; }
    static boolean all(Object a, Object f) { for (Object x : each(a)) if (!yes(f == null ? x : use(f, x))) return false; return true; }
    static Object count_of(Object a, Object b) { if (a instanceof String s) return (long) s.split(java.util.regex.Pattern.quote(str(b)), -1).length - 1; long n = 0; for (Object x : own(a)) if (same(x, b)) n++; return n; }
    static Object unique(Object a) { java.util.List<Object> l = new java.util.ArrayList<>(); for (Object x : each(a)) if (!inside(x, l)) l.add(x); return l; }
    static Object numbered(Object a, Object s) { java.util.List<Object> l = new java.util.ArrayList<>(); Object i = s == null ? 0L : s; for (Object x : each(a)) { l.add(list(i, x)); i = plus(i, 1L); } return l; }
    static Object pairs(Object a, Object b) { java.util.List<Object> l = new java.util.ArrayList<>(); var x = each(a); var y = each(b); for (int i = 0; i < Math.min(x.size(), y.size()); i++) l.add(list(x.get(i), y.get(i))); return l; }
    static Object to_list(Object a) { return new java.util.ArrayList<>(each(a)); }
    static Object keys(Object a) { return new java.util.ArrayList<>(rec(a).keySet()); }
    static Object values(Object a) { return new java.util.ArrayList<>(rec(a).values()); }
    static Object entries(Object a) { java.util.List<Object> l = new java.util.ArrayList<>(); for (var e : rec(a).entrySet()) l.add(list(e.getKey(), e.getValue())); return l; }
    static boolean has_key(Object a, Object b) { return rec(a).containsKey(key(b)); }
    static Object value_or(Object a, Object b, Object d) { if (a instanceof String || a instanceof java.util.List<?>) { int n = a instanceof String s ? s.length() : own(a).size(); return b instanceof Number && isInt(num(b)) && dbl(b) >= 0 && dbl(b) < n ? item(a, b) : d; } return rec(a).getOrDefault(key(b), d); }
    static Object remove_key(Object a, Object b) { rec(a).remove(key(b)); return null; }
    static Object merge(Object a, Object b) { var m = new java.util.LinkedHashMap<Object, Object>(rec(a)); m.putAll(rec(b)); return m; }
    static Object kind_of(Object v) { return v == null ? "nothing" : v instanceof String ? "text" : v instanceof Number ? "number" : v instanceof Boolean ? "yes_no" : v instanceof java.util.List<?> ? "list" : v instanceof java.util.Map<?, ?> ? "record" : v instanceof Thing t ? t.kind() : "function"; }
    static boolean js_true(Object a) { return a instanceof java.util.List<?> || a instanceof java.util.Map<?, ?> || yes(a); }
    static boolean php_true(Object a) { return !"0".equals(a) && yes(a); }
    static Object php_text(Object a) { if (a instanceof Boolean b) return b ? "1" : ""; if (a == null) return ""; return a instanceof Number && num(a) instanceof Double d ? number(new java.math.BigDecimal(d).round(new java.math.MathContext(14, java.math.RoundingMode.HALF_EVEN)).doubleValue()) : text(a); }
    static Object old_text(Object v, Object how) { return old(v, str(how), false); }
    static String old(Object v, String how, boolean inside) {
        boolean py = how.equals("python"), java = how.equals("java"), js = how.equals("javascript"); if (v == null) return py ? "None" : java || inside ? "null" : "undefined"; if (py && v instanceof Boolean b) return b ? "True" : "False";
        if (v instanceof String s) return !inside || java ? s : py ? "'" + s.replace("\\", "\\\\").replace("'", "\\'").replace("\n", "\\n") + "'" : "'" + s + "'";
        if (v instanceof java.util.List<?> l) { if (js && l.isEmpty()) return "[]"; java.util.StringJoiner j = new java.util.StringJoiner(", ", js ? "[ " : "[", js ? " ]" : "]"); for (Object x : l) j.add(old(x, how, true)); return j.toString(); }
        if (v instanceof java.util.Map<?, ?> m) { if (js && m.isEmpty()) return "{}"; java.util.StringJoiner j = new java.util.StringJoiner(", ", js ? "{ " : "{", js ? " }" : "}"); for (var e : m.entrySet()) j.add((js ? text(e.getKey()) : old(e.getKey(), how, true)) + (java ? "=" : ": ") + old(e.getValue(), how, true)); return j.toString(); } return text(v);
    }
    static Object basic_number(Object a) { if (a instanceof String) return a; String s = number(tidy(new java.math.BigDecimal(dbl(a)).round(new java.math.MathContext(8, java.math.RoundingMode.HALF_EVEN)).doubleValue())); return ((dbl(a) < 0 ? "" : " ") + s + " ").replaceFirst("^( |-)0\\.", "$1."); }
    static Object cobol_fit(Object a, Object d, Object p, Object s) { var v = written(a).setScale(idx(p), java.math.RoundingMode.DOWN); var m = v.unscaledValue().remainder(java.math.BigInteger.TEN.pow(idx(d) + idx(p))); if (!yes(s)) m = m.abs(); return idx(p) == 0 ? small(m) : tidy(new java.math.BigDecimal(m, idx(p)).doubleValue()); }
    static Object cobol_round(Object a, Object p) { return tidy(written(a).setScale(idx(p), java.math.RoundingMode.HALF_UP).doubleValue()); }
    static Object cobol_number(Object a, Object d, Object p, Object s) { String[] w = ((String) decimals_written(abs(a), p)).split("\\."); return (yes(s) ? dbl(a) < 0 ? "-" : "+" : "") + fill(idx(d) - w[0].length(), "0") + w[0] + (w.length > 1 ? "." + w[1] : ""); }
    static Object cobol_text(Object a, Object n) { String s = text(a); return s.length() > idx(n) ? s.substring(0, idx(n)) : pad_right(s, n, null); }
    static Object today() { return java.time.LocalDate.now(java.time.ZoneOffset.UTC).toString(); }
    static Object now() { return System.currentTimeMillis(); }
}
`;
