// The search engine inside Omnifrax: finds which known piece a person's words mean.
// It ranks with BM25, joins word forms (bookings, booking) and forgives one wrong letter in longer words.
import { APPS, FIELDS } from './pieces.js';

export const stem = (w) => { w = w.toLowerCase().replace(/['’]s$/, ''); if (w.length > 4) w = w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1'); return w; };
export const wordsOf = (t) => (t.toLowerCase().match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) || []).map(stem);
const near = (a, b) => { // at most one letter added, lost, changed or two swapped
  if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
};
export function makeIndex(pieces) {
  const docs = pieces.map((p) => ({ ...p, terms: p.words.split(' ').map((w) => w.split('_').map(stem).join(' ')) }));
  const df = new Map(); docs.forEach((d) => new Set(d.terms).forEach((t) => df.set(t, (df.get(t) || 0) + 1)));
  const mean = docs.reduce((n, d) => n + d.terms.length, 0) / docs.length;
  return {
    /** Best pieces first: [{ kind, id, score, words }]. */
    search(text, { kind, limit = 5 } = {}) {
      const w = wordsOf(text), grams = [...w, ...w.slice(1).map((x, i) => `${w[i]} ${x}`), ...w.slice(2).map((x, i) => `${w[i]} ${w[i + 1]} ${x}`)];
      const out = [];
      for (const d of docs) {
        if (kind && d.kind !== kind) continue;
        let score = 0; const hit = new Set();
        for (const g of grams) for (const t of d.terms) {
          const exact = g === t; if (!exact && !(g.length > 5 && near(g, t))) continue;
          const idf = Math.log(1 + (docs.length - df.get(t) + 0.5) / (df.get(t) + 0.5));
          score += (exact ? 1 : 0.6) * (1 + g.split(' ').length * 0.5) * idf * 2.2 / (1 + 1.2 * (0.25 + 0.75 * d.terms.length / mean)); hit.add(g);
        }
        if (score) out.push({ kind: d.kind, id: d.id, score: Math.round(score * 100) / 100, words: [...hit] });
      }
      return out.sort((x, y) => y.score - x.score || x.id.localeCompare(y.id)).slice(0, limit);
    },
  };
}
const index = makeIndex([
  ...Object.entries(APPS).map(([id, p]) => ({ kind: 'app', id, words: p.words })),
  ...Object.entries(FIELDS).map(([id, p]) => ({ kind: 'field', id, words: p.words })),
]);
export const search = (text, options) => index.search(text, options);
/** The known field a short phrase names, or null. The last word counts most: "customer phone" is a phone. */
export function fieldFor(phrase) {
  const w = wordsOf(phrase); if (!w.length || w.length > 4) return null;
  const last = search(w.at(-1), { kind: 'field', limit: 1 })[0], whole = search(phrase, { kind: 'field', limit: 1 })[0];
  const two = w.length > 1 ? search(w.slice(-2).join(' '), { kind: 'field', limit: 3 }).find((r) => r.words.some((x) => x.includes(' '))) : null;
  return (two || last || (w.length === 1 ? whole : null))?.id || null;
}
