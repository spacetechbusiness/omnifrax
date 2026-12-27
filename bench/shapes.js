// The kinds of number columns the benchmarks use. Each is a whole-number column, so the hybrid
// structures may keep it as rules. A seeded generator makes the same values on every run.

/** mulberry32: a small, fast, seeded random number generator. Gives numbers in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ints = (n, f) => { const out = new Array(n); for (let i = 0; i < n; i++) out[i] = f(i); return out; };

export const SHAPES = {
  /** One rule from start to end: 5, 8, 11, 14, ... (ticket numbers, steps, a regular schedule). */
  steps: (n) => ints(n, (i) => 5 + 3 * i),
  /** Meter readings: long runs that each climb by their own amount, and a few odd readings. */
  meter: (n) => {
    const r = rng(11), out = new Array(n); let i = 0, v = 1000;
    while (i < n) { const len = 200 + Math.floor(r() * 1800), step = 1 + Math.floor(r() * 40); for (let k = 0; k < len && i < n; k++, i++) { v += step; out[i] = r() < 0.001 ? v + 7 + Math.floor(r() * 50) : v; } }
    return out;
  },
  /** A counter that starts again at 0 every 1000 values. */
  sawtooth: (n) => ints(n, (i) => i % 1000),
  /** Stages that double, 1, 2, 4, ... 2^30, again and again. */
  doubling: (n) => ints(n, (i) => 2 ** (i % 31)),
  /** Prices in hundredths with no pattern at all, as most money columns are. */
  cents: (n) => { const r = rng(13); return ints(n, () => 100 + Math.floor(r() * 99900)); },
  /** A steady climb with noise on top: close to a rule, but never on it. */
  noisy: (n) => { const r = rng(17); return ints(n, (i) => 5 + 3 * i + Math.floor(r() * 7) - 3); },
};
