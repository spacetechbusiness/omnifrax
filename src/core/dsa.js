// Kumaran Kanniappan's hybrid data structures (multiomniandrometocs) as Omnifrax uses them.
// Numbers that follow a rule are kept as the rule. Numbers that don't are kept as they are.
import { MultiOmni, toNumber } from 'multiomniandrometocs';

const isPlainWhole = (n) => typeof n === 'number' && Number.isSafeInteger(n);

export class OmniColumn {
  /** values: numbers. Every answer is exact for whole numbers. */
  constructor(values = []) {
    this.length = values.length;
    this.kind = 'plain';
    if (values.length >= 8 && values.every(isPlainWhole)) {
      const m = MultiOmni.fromValues(values, { families: ['AP', 'GP'] });
      const size = m.numSegments * 4 + m.numExceptions * 2;
      if (size < values.length) { this.kind = 'rules'; this.m = m; }
    }
    if (this.kind === 'plain') {
      this.values = values.slice();
      if (values.every(isPlainWhole)) {
        this.sums = [0n];
        let t = 0n;
        for (const v of values) { t += BigInt(v); this.sums.push(t); }
      }
    }
  }
  value(i) {
    if (!(i >= 0 && i < this.length)) throw new Error('There is nothing at that place');
    return this.m ? toNumber(this.m.value(i)) : this.values[i];
  }
  /** Total of the values from place i up to, not including, place j. */
  total(i = 0, j = this.length) {
    i = Math.max(0, i); j = Math.min(this.length, j);
    if (i >= j) return 0;
    if (this.m) return tidy(this.m.rangeSum(i, j, 1));
    if (this.sums) return tidy(this.sums[j] - this.sums[i]);
    let t = 0;
    for (let k = i; k < j; k++) t += this.values[k];
    return t;
  }
  countUpTo(x) { return this.m ? Number(this.m.countLe(x)) : this.values.filter((v) => v <= x).length; }
  kthSmallest(k) {
    if (!(k >= 1 && k <= this.length)) throw new Error('There is no such place in the order');
    if (this.m) return toNumber(this.m.kthSmallest(k));
    return this.values.slice().sort((a, b) => a - b)[k - 1];
  }
  list() { return this.m ? this.m.toList().map(toNumber) : this.values.slice(); }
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
const tidy = (v) => typeof v === 'bigint' ? (v >= BigInt(Number.MIN_SAFE_INTEGER) && v <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(v) : v) : toNumber(v);
