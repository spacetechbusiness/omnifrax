// Kumaran Kanniappan's hybrid data structures (multiomniandrometocs) as Omnifrax uses them.
// A column of numbers adapts to what is in it and to what it is asked:
// - Numbers that follow rules are kept as the rules: segments and a few odd values. Totals and order
//   questions are then answered from the rules, exactly, without the values. The library's MultiOmni
//   keeps them until the first append, because its totals of a stretch are faster; then an OmniArray,
//   which can grow.
// - Numbers that follow no rule are kept as they are, in a Float64Array with exact running totals.
// - A new value is added in place (append). Nothing is built again because one record came in.
// - Order questions (k-th smallest, how many are at most x) on evenly spaced runs are answered with a
//   little arithmetic on the runs. A few other rules (FEW) go to the library. Anything else gets a sorted
//   copy, the faster way from then on. Plain values count their first "at most x" without one, by a scan.
// The rules are found with ordinary numbers where those are exact and BigInt where they might not be.
// They are exactly the rules MultiOmni.fromValues finds (tests/dsa.test.js checks this).
import { MultiOmni, OmniArray, OmniSegment, toNumber } from 'multiomniandrometocs';

const MAX = Number.MAX_SAFE_INTEGER, FIT = 2 ** 52, FAMILIES = { families: ['AP', 'GP'] };
const isPlainWhole = (n) => typeof n === 'number' && Number.isSafeInteger(n);
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
/** p * q === r * s, exactly, for whole numbers up to 2^52 in size. */
const sameProduct = (p, q, r, s) => { const x = p * q, y = r * s; return x <= MAX && x >= -MAX && y <= MAX && y >= -MAX ? x === y : BigInt(p) * BigInt(q) === BigInt(r) * BigInt(s); };
/** Above this many segments the library's order questions are slower than a sorted copy. Columns of evenly
 * spaced runs don't ask the library: they are answered with arithmetic up to RUNS runs (see apPlan). */
const FEW = 64;

/**
 * The segments MultiOmni.fromValues(values, { families: ['AP', 'GP'] }) finds, with the same greedy scan:
 * an AP run lets one odd value through when the next one is back on the line, and a GP run wins when it
 * is longer. values: whole numbers no larger than 2^52. Gives { segments, exceptions }, or null as soon as
 * the rules can't be shorter than `limit` numbers (4 for a segment, 2 for an odd value).
 */
export function findRules(v, limit = Infinity) {
  const n = v.length, segments = [], exceptions = new Map();
  let size = 0, i = 0;
  while (i < n) {
    if (i + 1 >= n) { segments.push(new OmniSegment('AP', BigInt(v[i]), 0n, 1)); size += 4; break; }
    const a = v[i], b = v[i + 1], h = b - a;
    let t = 2, e = b + h, odd = 0; const strays = [];
    while (i + t < n) { // e is the value the line expects at place t
      if (e <= MAX && e >= -MAX && v[i + t] === e) { t++; e += h; continue; }
      const e1 = e + h;
      if (i + t + 1 < n && e1 <= MAX && e1 >= -MAX && v[i + t + 1] === e1 && odd + 1 <= 0.25 * t) { strays.push(t); odd++; t += 2; e = e1 + h; continue; }
      break;
    }
    let gp = 0;
    if (a !== 0 && b !== 0) { let u = 2; while (i + u < n && sameProduct(v[i + u - 1], b, v[i + u], a)) u++; if (u > t) gp = u; }
    if (gp) {
      let p = b, q = a; const g = gcd(p, q); p /= g; q /= g; if (q < 0) { p = -p; q = -q; }
      segments.push(OmniSegment.fromDict({ family: 'GP', a: String(a), h: q === 1 ? String(p) : `${p}/${q}`, length: gp, sides: [gp] }));
      size += 4; i += gp;
    } else {
      segments.push(new OmniSegment('AP', BigInt(a), BigInt(h), t));
      for (const k of strays) exceptions.set(i + k, BigInt(v[i + k]));
      size += 4 + 2 * strays.length; i += t;
    }
    if (size >= limit) return null;
  }
  return size < limit ? { segments, exceptions } : null;
}
/** The rules for these values when they are shorter than the values, or null. */
function fit(values) {
  if (values.length < 8) return null;
  let small = true; for (let i = 0; i < values.length; i++) { const x = values[i]; if (!isPlainWhole(x)) return null; if (x > FIT || x < -FIT) small = false; }
  if (small) { const r = findRules(values, values.length); return r && new MultiOmni(r.segments, r.exceptions); }
  const m = MultiOmni.fromValues(values, FAMILIES); // very large whole numbers: the library's own exact scan
  return m.numSegments * 4 + m.numExceptions * 2 < values.length ? m : null;
}
const tidy = (v) => typeof v === 'bigint' ? (v >= -9007199254740991n && v <= 9007199254740991n ? Number(v) : v) : toNumber(v);

// Order questions on columns made only of evenly spaced runs (AP segments), the usual shape of counters,
// prices, cents and readings. Each run start, start + step, ... is counted with one division and an exact
// check, and the k-th smallest is found by halving the value range, so no value is written out or sorted.
// Used only when it is exact: every run and odd value is a whole number no larger than 2^52, so every
// start + step * place is an exact ordinary number. Anything else goes to the library, as before.
// A question costs one step per run (times about 54 for the k-th smallest), so a column that is asked
// very often gets a sorted copy once the questions have cost about as much as making that copy (SORT).
const BIG_FIT = 2n ** 52n, RUNS = 4096, SORT = 16;
const fits = (b) => b <= BIG_FIT && b >= -BIG_FIT;
/** The runs as ordinary numbers: { a, h, len, exA, exL, lo, hi }, or null when they are not all exact AP runs. */
function apPlan(m, n) {
  if (m.numSegments > RUNS) return null;
  const d = m.toDict(), a = [], h = [], len = [], start = [];
  let at = 0, lo = Infinity, hi = -Infinity;
  try {
    for (const g of d.segments) {
      const L = g.length;
      if (g.family !== 'AP' || (g.sides && g.sides.length !== 1) || !(Number.isSafeInteger(L) && L >= 1)) return null;
      const A = BigInt(g.a), H = L > 1 ? BigInt(g.h) : 0n, Z = A + H * BigInt(L - 1);
      if (!fits(A) || !fits(Z)) return null;
      a.push(Number(A)); h.push(Number(H)); len.push(L); start.push(at); at += L;
      lo = Math.min(lo, Number(A), Number(Z)); hi = Math.max(hi, Number(A), Number(Z));
    }
    if (at !== n) return null;
    const exA = [], exL = [];
    let k = 0;
    for (const [key, value] of Object.entries(d.exceptions)) {
      const i = Number(key), V = BigInt(value);
      if (!fits(V) || !(i >= 0 && i < n)) return null;
      while (i >= start[k] + len[k]) k++;
      exA.push(Number(V)); exL.push(a[k] + h[k] * (i - start[k]));
      lo = Math.min(lo, Number(V)); hi = Math.max(hi, Number(V));
    }
    return { a, h, len, exA: Float64Array.from(exA).sort(), exL: Float64Array.from(exL).sort(), lo, hi }; // typed arrays sort as numbers
  } catch { return null; } // a fraction or a decimal in the rules
}
/** The steps one count takes: one for each run, and two searches of the odd values. */
const stepsOf = (p) => p.a.length + (p.exA.length ? 2 * Math.ceil(Math.log2(p.exA.length + 1)) : 0);
/** How many of the sorted values s are at most x. */
const atMost = (s, x) => { let lo = 0, hi = s.length; while (lo < hi) { const mid = (lo + hi) >>> 1; if (s[mid] <= x) lo = mid + 1; else hi = mid; } return lo; };
/** How many values of the runs are at most x, odd values included. */
function apCount(p, x) {
  if (Number.isNaN(x)) return 0;
  const { a, h, len } = p;
  let c = 0;
  for (let k = 0; k < a.length; k++) {
    const A = a[k], H = h[k], L = len[k];
    if (H > 0) { // the places 0 .. q are at most x
      let q = Math.floor((x - A) / H);
      if (q > L - 1) q = L - 1; else if (!(q >= -1)) q = -1;
      while (q >= 0 && A + H * q > x) q--;
      while (q + 1 < L && A + H * (q + 1) <= x) q++;
      c += q + 1;
    } else if (H < 0) { // the values fall: the places q .. L-1 are at most x
      let q = Math.ceil((x - A) / H);
      if (q > L) q = L; else if (!(q >= 0)) q = 0;
      while (q < L && A + H * q > x) q++;
      while (q > 0 && A + H * (q - 1) <= x) q--;
      c += L - q;
    } else if (A <= x) c += L;
  }
  return p.exA.length ? c + atMost(p.exA, x) - atMost(p.exL, x) : c;
}
/** The k-th smallest value, k from 1: the smallest whole number with at least k values at most it. */
function apKth(p, k) {
  if (p.a.length === 1 && !p.exA.length) { const H = p.h[0]; return H >= 0 ? p.a[0] + H * (k - 1) : p.a[0] + H * (p.len[0] - k); }
  let lo = p.lo, hi = p.hi;
  while (lo < hi) { const mid = lo + Math.floor((hi - lo) / 2); if (apCount(p, mid) >= k) hi = mid; else lo = mid + 1; }
  return lo;
}
/** Keeps the runs in step with the library's append: the last run grew, or x started a new run. */
function apGrow(p, x, newRun) {
  const k = p.a.length - 1;
  if (newRun) { if (k + 1 >= RUNS) return false; p.a.push(x); p.h.push(0); p.len.push(1); }
  else if (p.len[k] === 1) { p.h[k] = x - p.a[k]; p.len[k] = 2; }
  else if (p.a[k] + p.h[k] * p.len[k] === x) p.len[k]++;
  else return false;
  if (x < p.lo) p.lo = x; if (x > p.hi) p.hi = x;
  return true;
}

export class OmniColumn {
  /** values: numbers. Every answer is exact for whole numbers. */
  constructor(values = []) {
    this.length = values.length;
    this._forget();
    this.m = fit(values);
    this.kind = this.m ? 'rules' : 'plain';
    this._odd = this.m ? this.m.numExceptions : 0;
    this._fitAt = Math.max(8, values.length);
    if (!this.m) this._plain(values);
  }
  _plain(values) {
    const n = values.length, v = new Float64Array(Math.max(16, n));
    let whole = true; for (let i = 0; i < n; i++) { const x = values[i]; v[i] = x; if (whole && !isPlainWhole(x)) whole = false; }
    Object.assign(this, { m: null, kind: 'plain', _v: v, _whole: whole, _ps: null, _psN: 0, _bs: null, _ft: undefined });
    this._forget();
  }
  _forget() { this._sorted = null; this._asked = 0; this._ap = undefined; this._full = undefined; this._work = 0; }
  /** The runs as ordinary numbers when the column is all evenly spaced runs that fit (see apPlan). */
  _runs() {
    if (!this.m) return null;
    if (this._ap === undefined) this._ap = apPlan(this.m, this.length);
    return this._ap;
  }
  /** Counts the cost of answering from the runs. False once a sorted copy would have been cheaper in all. */
  _spend(cost) { this._work += cost; return this._work <= SORT * this.length + 4096; }
  /** The values as they are kept, when they are kept plain. */
  get values() { return this.m ? undefined : this.list(); }
  value(i) {
    if (!(i >= 0 && i < this.length)) throw new Error('There is nothing at that place');
    return this.m ? toNumber(this.m.value(i)) : this._v[i];
  }
  /** Total of the values from place i up to, not including, place j. */
  total(i = 0, j = this.length) {
    i = Math.max(0, i); j = Math.min(this.length, j);
    if (i >= j) return 0;
    if (this.m) {
      // The total of the whole column is the usual question, so it is kept, and append adds to it.
      if (i === 0 && j === this.length) { if (this._full === undefined) this._full = this.m.rangeSum(0, j, 1); return tidy(this._full); }
      return tidy(this.m.rangeSum(i, j, 1));
    }
    if (this._whole) {
      this._sums();
      if (this._bs) return tidy(this._bs[j] - this._bs[i]);
      const d = this._ps[j] - this._ps[i];
      return d <= MAX && d >= -MAX ? d : tidy(BigInt(this._ps[j]) - BigInt(this._ps[i]));
    }
    // Decimals are added from left to right, as before, so the answer is the same to the last digit.
    const v = this._v, full = i === 0 && j === this.length;
    if (full && this._ft !== undefined) return this._ft;
    let t = 0; for (let k = i; k < j; k++) t += v[k];
    if (full) this._ft = t;
    return t;
  }
  /** Running totals: Float64 while every total is a safe whole number, BigInt after that. */
  _sums() {
    const n = this.length, v = this._v;
    if (this._bs) { for (let k = this._bs.length - 1; k < n; k++) this._bs.push(this._bs[k] + BigInt(v[k])); return; }
    if (!this._ps || this._ps.length < n + 1) { const p = new Float64Array(v.length + 1); if (this._ps) p.set(this._ps.subarray(0, this._psN + 1)); this._ps = p; }
    const p = this._ps;
    for (let k = this._psN; k < n; k++) {
      const t = p[k] + v[k];
      if (t > MAX || t < -MAX) { const b = [0n]; let s = 0n; for (let x = 0; x < n; x++) { s += BigInt(v[x]); b.push(s); } this._bs = b; this._ps = null; return; }
      p[k + 1] = t;
    }
    this._psN = n;
  }
  /** A sorted copy of the values, with NaN at the end. */
  _order() {
    if (!this._sorted) {
      const s = this.m ? Float64Array.from(this.m.toList(), toNumber) : this._v.slice(0, this.length);
      s.sort(); let k = s.length; while (k > 0 && Number.isNaN(s[k - 1])) k--;
      this._sorted = s; this._real = k;
    }
    return this._sorted;
  }
  /** How many values are at most x. */
  countUpTo(x) {
    if (this.m && !this._sorted) {
      const p = typeof x === 'number' ? this._runs() : null;
      if (p) { if (this._spend(stepsOf(p))) return apCount(p, x); } // else a sorted copy, below
      else if (this.m.numSegments <= FEW) return Number(this.m.countLe(x));
    }
    if (!this._sorted && !this.m && this._asked++ === 0) { let c = 0; const v = this._v; for (let i = 0; i < this.length; i++) if (v[i] <= x) c++; return c; }
    const s = this._order(); if (Number.isNaN(x)) return 0;
    let lo = 0, hi = this._real; while (lo < hi) { const mid = (lo + hi) >>> 1; if (s[mid] <= x) lo = mid + 1; else hi = mid; }
    return lo;
  }
  /** The k-th smallest value, k counted from 1. */
  kthSmallest(k) {
    if (!(k >= 1 && k <= this.length)) throw new Error('There is no such place in the order');
    if (this.m && !this._sorted) {
      const p = Number.isInteger(k) ? this._runs() : null;
      if (p) { if (this._spend(p.a.length === 1 && !p.exA.length ? 1 : 54 * stepsOf(p))) return apKth(p, k); }
      else if (this.m.numSegments <= FEW) return toNumber(this.m.kthSmallest(k - 1)); // the library counts from 0
    }
    return this._order()[k - 1];
  }
  /** Adds a value at the end, in place. The answers are the same as for a new column of all the values. */
  append(x) {
    const n = this.length;
    if (this.m) {
      if (isPlainWhole(x) && Math.abs(x) <= FIT) {
        if (!(this.m instanceof OmniArray)) this.m = new OmniArray(this.m.segs, this.m.exceptions()); // the same rules, now able to grow
        const runs = this.m.numSegments;
        this.m.append(BigInt(x)); this.length = n + 1;
        if (this._sorted) this._sorted = null;
        this._work = 0; // a sorted copy would have to be made again, so the runs answer again
        if (this._ap && !apGrow(this._ap, x, this.m.numSegments > runs)) this._ap = undefined;
        if (this._full !== undefined) this._full = typeof this._full === 'bigint' ? this._full + BigInt(x) : undefined;
        if (this.m.numSegments * 4 + this._odd * 2 > this.length) this._plain(this.list()); // no longer shorter
        return this;
      }
      this._plain(this.list());
    }
    let v = this._v;
    if (n === v.length) { const w = new Float64Array(v.length * 2); w.set(v); this._v = v = w; }
    v[n] = x; this.length = n + 1;
    if (this._whole && !isPlainWhole(x)) { this._whole = false; this._ps = null; this._bs = null; this._psN = 0; this._ft = undefined; }
    if (!this._whole && this._ft !== undefined) this._ft += x; // the same as adding from left to right
    if (this._sorted) this._sorted = null;
    this._asked = 0;
    if (this._whole && this.length >= this._fitAt * 2) { // now and then, see if rules would be shorter
      this._fitAt = this.length; const m = fit(this.list());
      if (m) Object.assign(this, { m, kind: 'rules', _odd: m.numExceptions, _v: null, _ps: null, _bs: null, _ap: undefined, _full: undefined });
    }
    return this;
  }
  list() { return this.m ? this.m.toList().map(toNumber) : Array.from(this._v.subarray(0, this.length)); }
  /** How the column is kept: { kind, numbers }, numbers being 4 for each rule and 2 for each odd value, or one for each value. */
  footprint() {
    return this.m ? { kind: 'rules', segments: this.m.numSegments, exceptions: this._odd, numbers: this.m.numSegments * 4 + this._odd * 2 } : { kind: 'plain', numbers: this.length };
  }
  /** The rules in plain words. */
  rules() {
    if (!this.m) return [`${this.length} values kept as they are, because no rule makes them shorter`];
    const d = this.m.toDict();
    const out = d.segments.map((s) => s.family === 'AP' ? `start at ${s.a}, add ${s.h}, ${s.length} values` : `start at ${s.a}, multiply by ${s.h}, ${s.length} values`);
    const strays = this.m.numExceptions;
    if (strays) out.push(`${strays} odd ${strays === 1 ? 'value' : 'values'} kept on the side`);
    return out;
  }
}
