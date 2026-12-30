// Writes the speed pages from bench/results/compare.json, which `npm run bench -- --before <older copy>` makes:
//   BENCHMARKS.md          every measurement, how it was made, and where the new version is not faster
//   bench/summary.json     the headline rows, for the front page (npm run build puts them there)
//   docs/media/speed.svg   a chart of the headline rows
// It also fills the part between <!-- speed --> and <!-- /speed --> in README.md, CHANGELOG.md and
// guides/performance.md, so every page shows the same numbers. Nothing here is typed in by hand.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = fileURLToPath(new URL('..', import.meta.url)), at = (p) => join(here, p);
const data = JSON.parse(readFileSync(at(process.argv[2] || 'bench/results/compare.json'), 'utf8'));
const { versions, env, results } = data;
const B = versions.before, A = versions.after;
if (!B || !A) throw new Error('This file has one version. Make it with: npm run bench -- --before <path to an older copy>');

// ---------- numbers as people read them ----------
const sig = (x, d = 3) => Number(x.toPrecision(d));
const num = (x, d = 3) => sig(x, d).toLocaleString('en-US', { maximumFractionDigits: 3 });
/** A time given in ms, in the unit that reads best: 41.3 ns, 2.6 µs, 19.5 ms, 3.94 s. */
const time = (ms) => ms >= 1000 ? `${num(ms / 1000)} s` : ms >= 1 ? `${num(ms)} ms` : ms >= 1e-3 ? `${num(ms * 1e3)} µs` : `${num(ms * 1e6)} ns`;
/** How many times: 4.3×, 172×, 2,047×, 13 million×. */
const times = (g) => g >= 1e6 ? `${num(g / 1e6, 2)} million×` : g >= 10 ? `${Math.round(g).toLocaleString('en-US')}×` : `${g.toFixed(1)}×`;
const SAME = 1.1; // closer than this either way is "about the same": the identical logic engine moves about this much
const FEW_RULES = 64; // FEW in src/core/dsa.js: up to this many rules, the library answers order questions itself
const change = (g) => g >= SAME ? `${times(g)} faster` : g > 1 / SAME ? 'about the same' : `${(1 / g).toFixed(1)}× slower`;
const kb = (x) => `${x.toFixed(1)} KB`;
const find = (q) => results.find((r) => Object.entries(q).every(([k, v]) => r[k] === v));
const table = (head, rows) => [`| ${head.join(' | ')} |`, `| ${head.map((_, i) => (i ? '---:' : '---')).join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
const timed = (r) => r && r.before && r.after && r.unit === 'ms';

// ---------- the headline: work a business does, in its own words ----------
// The questions to a column are ones it answers this fast every time, the first time and after new values too.
const HEADLINE = [
  ['Find a ticket number by its rank, among a million', { suite: 'dsa', shape: 'steps', n: 1e6, op: 'kth' }],
  ['A new list of a million meter readings: its first 3 rank questions', { suite: 'first', shape: 'meter', n: 1e6, op: 'kth3' }],
  ['Add a price, then show the new total: 200 times, among 10,000', { suite: 'dsa', shape: 'cents', n: 1e4, op: 'append' }],
  ['Save 3,000 records', { suite: 'store', op: 'insert', n: 3000 }],
  ['1,000 people send a form to the server', { suite: 'backend', op: 'post' }],
  ['A live dashboard: 500 new records, each shown at once', { suite: 'backend', op: 'dashboard' }],
  ['The server adds up 1,000 records', { suite: 'backend', op: 'total' }],
  ['Find one record by its id, among 10,000', { suite: 'store', op: 'get' }],
  ['Move 87 lines of Python into Omnifrax', { suite: 'migrate', op: 'library.py' }],
  ['Write that program out again as Java', { suite: 'codegen', op: 'java' }],
];
const headline = HEADLINE.map(([what, q]) => ({ what, r: find(q) })).filter((h) => timed(h.r)).map(({ what, r }) => ({ what, before: r.before.median, after: r.after.median, gain: r.gain }));
const cpu = String(env.cpu || 'one computer').replace(/\(R\)|\(TM\)/g, '').replace(/\s+/g, ' ').trim();
const osName = /^win32/.test(env.os) ? 'Windows 11' : env.os;
const machine = `${cpu}, ${env.cores} cores, ${env.ramGB} GB, ${osName}, Node ${env.node.replace(/^v/, '')}`;

// ---------- the chart: before and after for each headline row, on a log scale of time ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Splits a label into lines of at most `max` letters: in two after a comma or colon if it can, else at spaces.
 * 40 letters of 13px text fit in the label column. */
function wrap(s, max = 40) {
  if (s.length <= max) return [s];
  const longer = (i) => Math.max(i, s.length - i - 1);
  const cuts = [...s.matchAll(/[,:] /g)].map((m) => m.index + 1).filter((i) => longer(i) <= max);
  if (cuts.length) { const i = cuts.reduce((a, b) => (longer(b) < longer(a) ? b : a)); return [s.slice(0, i), s.slice(i + 1)]; }
  return s.split(' ').reduce((lines, w) => { const l = lines.at(-1); if (l && `${l} ${w}`.length > max) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w; return lines; }, ['']);
}
function chart(rows) {
  const labels = rows.map((r) => wrap(r.what)), lineH = 16, two = labels.some((l) => l.length > 1);
  const W = 760, pad = 24, labelW = 312, gainW = 104, rowH = two ? 46 : 36, top = 104;
  const plotL = pad + labelW, plotR = W - pad - gainW, H = top + rows.length * rowH + 44;
  const lo = Math.floor(Math.log10(Math.min(...rows.map((r) => r.after)))), hi = Math.ceil(Math.log10(Math.max(...rows.map((r) => r.before))));
  const x = (ms) => plotL + ((Math.log10(ms) - lo) / (hi - lo)) * (plotR - plotL);
  const every = (plotR - plotL) / (hi - lo) >= 46 ? 1 : 2, base = top + rows.length * rowH - 8;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">`);
  out.push(`<title id="title">How long each task takes in Omnifrax ${B} and ${A}</title>`);
  out.push(`<desc id="desc">${esc(rows.map((r) => `${r.what}: ${time(r.before)} in ${B}, ${time(r.after)} in ${A}, ${times(r.gain)} faster.`).join(' '))}</desc>`);
  out.push(`<style>
.bg{fill:#ffffff}.t1{fill:#191919}.t2{fill:#666666}.grid{stroke:#e7e7e7}.axis,.link{stroke:#c2c2c2}.before{fill:#84b9f3}.after{fill:#1757ac}.ring{stroke:#ffffff}
@media (prefers-color-scheme:dark){.bg{fill:#191919}.t1{fill:#efefef}.t2{fill:#9c9c9c}.grid{stroke:#303030}.axis,.link{stroke:#474747}.before{fill:#1757ac}.after{fill:#6aabf1}.ring{stroke:#191919}}
text{font-size:13px}.small{font-size:12px}.title{font-size:17px;font-weight:600}.gain{font-weight:600;font-variant-numeric:tabular-nums}
</style>`);
  out.push(`<rect class="bg" width="${W}" height="${H}" rx="12"/>`);
  out.push(`<text class="t1 title" x="${pad}" y="34">How long each task takes</text>`);
  out.push(`<text class="t2" x="${pad}" y="56">Omnifrax ${B} and ${A} on the same laptop. Further left is faster.</text>`);
  out.push(`<text class="t2" x="${pad}" y="74">Each gridline is ten times longer than the one before.</text>`);
  // the legend
  const lx = plotR + gainW - 4;
  out.push(`<circle class="before ring" cx="${lx - 112}" cy="${30}" r="5" stroke-width="2"/><text class="t2" x="${lx - 102}" y="${34}">${B}</text>`);
  out.push(`<circle class="after ring" cx="${lx - 48}" cy="${30}" r="5" stroke-width="2"/><text class="t2" x="${lx - 38}" y="${34}">${A}</text>`);
  // gridlines and the scale
  for (let d = lo; d <= hi; d++) {
    const gx = x(10 ** d).toFixed(1);
    out.push(`<line class="grid" x1="${gx}" x2="${gx}" y1="${top - 14}" y2="${base}" stroke-width="1"/>`);
    if ((d - lo) % every === 0) out.push(`<text class="t2 small" x="${gx}" y="${base + 20}" text-anchor="middle">${time(10 ** d)}</text>`);
  }
  out.push(`<line class="axis" x1="${plotL}" x2="${plotR}" y1="${base}" y2="${base}" stroke-width="1"/>`);
  out.push(`<text class="t2 small" x="${plotR + gainW}" y="${top - 18}" text-anchor="end">Faster</text>`);
  rows.forEach((r, i) => {
    const y = top + i * rowH + (two ? 13 : 8), xb = x(r.before), xa = x(r.after), lines = labels[i];
    out.push(`<text class="t1">${lines.map((l, k) => `<tspan x="${pad}" y="${(y + 4.5 + (k - (lines.length - 1) / 2) * lineH).toFixed(1)}">${esc(l)}</tspan>`).join('')}</text>`);
    out.push(`<line class="link" x1="${xa.toFixed(1)}" x2="${xb.toFixed(1)}" y1="${y}" y2="${y}" stroke-width="2" stroke-linecap="round"/>`);
    out.push(`<circle class="before ring" cx="${xb.toFixed(1)}" cy="${y}" r="5" stroke-width="2"/>`);
    out.push(`<circle class="after ring" cx="${xa.toFixed(1)}" cy="${y}" r="5" stroke-width="2"/>`);
    out.push(`<text class="t1 gain" x="${plotR + gainW}" y="${y + 4.5}" text-anchor="end">${esc(times(r.gain))}</text>`);
  });
  out.push('</svg>');
  return out.join('\n') + '\n';
}
/** The same chart for phones and glasses: each task's name above its line, the line as wide as the screen. */
function chartNarrow(rows) {
  // 38 letters of 12.5px text leave room for the widest number on the same line (17,055×).
  const W = 360, pad = 16, lineH = 15, top = 108, labels = rows.map((r) => wrap(r.what, 38));
  const lo = Math.floor(Math.log10(Math.min(...rows.map((r) => r.after)))), hi = Math.ceil(Math.log10(Math.max(...rows.map((r) => r.before))));
  const plotL = pad + 6, plotR = W - pad - 6, x = (ms) => plotL + ((Math.log10(ms) - lo) / (hi - lo)) * (plotR - plotL);
  // Each line sits close under its own name, with more room before the next name, so it is clear which is whose.
  let y = top; const at = labels.map((l) => { const label = y, dot = y + (l.length - 1) * lineH + 12; y = dot + 32; return { label, dot }; });
  const base = y - 14, H = base + 32, every = (plotR - plotL) / (hi - lo) >= 46 ? 1 : 2;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif">`);
  out.push(`<title id="title">How long each task takes in Omnifrax ${B} and ${A}</title>`);
  out.push(`<desc id="desc">${esc(rows.map((r) => `${r.what}: ${time(r.before)} in ${B}, ${time(r.after)} in ${A}, ${times(r.gain)} faster.`).join(' '))}</desc>`);
  out.push(`<style>
.bg{fill:#ffffff}.t1{fill:#191919}.t2{fill:#666666}.grid{stroke:#e7e7e7}.axis,.link{stroke:#c2c2c2}.before{fill:#84b9f3}.after{fill:#1757ac}.ring,.halo{stroke:#ffffff}
@media (prefers-color-scheme:dark){.bg{fill:#191919}.t1{fill:#efefef}.t2{fill:#9c9c9c}.grid{stroke:#303030}.axis,.link{stroke:#474747}.before{fill:#1757ac}.after{fill:#6aabf1}.ring,.halo{stroke:#191919}}
text{font-size:12.5px}.small{font-size:11.5px}.title{font-size:16px;font-weight:600}.gain{font-weight:600;font-variant-numeric:tabular-nums}
.halo{paint-order:stroke fill;stroke-width:5px;stroke-linejoin:round}
</style>`);
  out.push(`<rect class="bg" width="${W}" height="${H}" rx="12"/>`);
  out.push(`<text class="t1 title" x="${pad}" y="30">How long each task takes</text>`);
  out.push(`<text class="t2 small" x="${pad}" y="50">Omnifrax ${B} and ${A} on the same laptop.</text>`);
  out.push(`<text class="t2 small" x="${pad}" y="66">Further left is faster. Each gridline is 10× longer.</text>`);
  out.push(`<circle class="before ring" cx="${pad + 5}" cy="84" r="5" stroke-width="2"/><text class="t2 small" x="${pad + 15}" y="88">${B}</text>`);
  out.push(`<circle class="after ring" cx="${pad + 69}" cy="84" r="5" stroke-width="2"/><text class="t2 small" x="${pad + 79}" y="88">${A}</text>`);
  out.push(`<text class="t2 small" x="${W - pad}" y="88" text-anchor="end">Faster</text>`);
  for (let d = lo; d <= hi; d++) {
    const gx = x(10 ** d).toFixed(1);
    out.push(`<line class="grid" x1="${gx}" x2="${gx}" y1="${top - 12}" y2="${base}" stroke-width="1"/>`);
    if ((d - lo) % every === 0) out.push(`<text class="t2 small" x="${gx}" y="${base + 18}" text-anchor="${d === lo ? 'start' : d === hi ? 'end' : 'middle'}">${time(10 ** d)}</text>`);
  }
  out.push(`<line class="axis" x1="${plotL}" x2="${plotR}" y1="${base}" y2="${base}" stroke-width="1"/>`);
  rows.forEach((r, i) => {
    const { label, dot } = at[i], xb = x(r.before).toFixed(1), xa = x(r.after).toFixed(1);
    out.push(`<text class="t1 halo">${labels[i].map((l, k) => `<tspan x="${pad}" y="${label + k * lineH}">${esc(l)}</tspan>`).join('')}</text>`);
    out.push(`<text class="t1 gain halo" x="${W - pad}" y="${label}" text-anchor="end">${esc(times(r.gain))}</text>`);
    out.push(`<line class="link" x1="${xa}" x2="${xb}" y1="${dot}" y2="${dot}" stroke-width="2" stroke-linecap="round"/>`);
    out.push(`<circle class="before ring" cx="${xb}" cy="${dot}" r="5" stroke-width="2"/>`);
    out.push(`<circle class="after ring" cx="${xa}" cy="${dot}" r="5" stroke-width="2"/>`);
  });
  out.push('</svg>');
  return out.join('\n') + '\n';
}

// ---------- the detailed tables ----------
const SUITES = [
  ['store', 'The data store', '`omnifrax_nosql.js`, in memory unless it says so. 0.1.0 copied every record to save one, checked a field that must be unique against every record, and made each number column again after a change. 0.2.0 keeps an index for each unique field, adds to number columns in place, and keeps what it saves instead of copying it.'],
  ['backend', 'The backend', '`omnifrax_backend.js`, asked directly, without a network, so the times are its own. Each request goes through the same checks as on a server: the role, the fields, the limits and the audit log.'],
  ['migrate', 'Moving old code', 'From the samples in `examples/old-code` to a checked Omnifrax document. Most of the gain is in checking the document against the JSON layout: 0.2.0 remembers compiled patterns and references, and rules out a choice of shapes by its kind before it tries one.'],
  ['codegen', 'Writing code out', 'From an approved document. Each one is checked against the layout again before anything is written, so the faster check shows here too.'],
  ['approve', 'Approval', 'The SHA-256 fingerprint of the clinic app.'],
  ['words', 'Words to JSON', 'Four sentences, from a short one to a long one with rules.'],
  ['logic', 'The logic engine', 'The engine is the same code in both versions, so these rows also show how even the turns are. The last program asks the hybrid columns its questions, and they got faster.'],
];
const simple = (suite) => table(['Work', B, A, 'Change'], results.filter((r) => r.suite === suite && timed(r)).map((r) => [r.case, time(r.before.median), time(r.after.median), change(r.gain)]));

const SHAPES = {
  steps: 'One rule from start to end: 5, 8, 11, 14 and so on, like ticket numbers',
  meter: 'Meter readings: long runs that each climb by their own amount, and a few odd readings',
  sawtooth: 'A counter that starts again at 0 every 1,000 values',
  doubling: 'Stages that double, 1, 2, 4 and up to 2^30, again and again',
  cents: 'Prices in hundredths with no pattern at all, as most money columns are',
  noisy: 'A steady climb with noise on top: close to a rule, but never on it',
};
const OPS = [['build', 'Make the column'], ['total', 'Total'], ['range', 'Total of a stretch'], ['value', 'One value'], ['count', 'How many are up to x'], ['kth', 'k-th smallest'], ['append', 'Add one, then total, ×200']];
const sizes = [...new Set(results.filter((r) => r.suite === 'dsa').map((r) => r.n))].sort((a, b) => a - b);
const big = sizes.at(-1);
function dsaSection() {
  const out = [];
  out.push(`A column of numbers is an \`OmniColumn\`. When the numbers follow rules, it keeps the rules instead of the values, and answers from them. Otherwise it keeps the values. See [Hybrid DSA](guides/hybrid-dsa.md).`);
  out.push('', `**What a column of ${big.toLocaleString('en-US')} values keeps.** The same in both versions: they find the same rules.`, '');
  out.push(table(['Values', 'Kept as', 'Numbers kept'], Object.keys(SHAPES).map((s) => { const r = find({ suite: 'dsa', shape: s, n: big, op: 'kept' }); return r ? [SHAPES[s], r.after.kind === 'rules' ? 'rules' : 'the values', r.after.median.toLocaleString('en-US')] : null; }).filter(Boolean)));
  out.push('', `**How much faster, at ${big.toLocaleString('en-US')} values.**`, '');
  out.push(table(['Values', ...OPS.filter(([op]) => op !== 'append').map(([, t]) => t)], Object.keys(SHAPES).map((s) => [s, ...OPS.filter(([op]) => op !== 'append').map(([op]) => { const r = find({ suite: 'dsa', shape: s, n: big, op }); return timed(r) ? change(r.gain).replace(' faster', '') : ''; })])));
  const firsts = results.filter((r) => r.suite === 'first' && timed(r));
  if (firsts.length) {
    out.push('', `**The first questions.** The times above are for questions asked again and again. A new column of ${big.toLocaleString('en-US')} values, asked its first three k-th smallest questions, with everything it makes for them counted:`, '');
    out.push(table(['Values', B, A, 'Change'], firsts.map((r) => [r.shape, time(r.before.median), time(r.after.median), change(r.gain)])));
    out.push('', 'Evenly spaced runs answer with arithmetic from the first question, and a few other rules are asked directly. Many other rules, and plain values, make a sorted copy first, which is where a first question costs most.');
  }
  out.push('', 'Every size and every time, by kind of column:', '');
  for (const [s, about] of Object.entries(SHAPES)) {
    out.push(`<details><summary><b>${s}</b>: ${about}</summary>`, '');
    const rows = [];
    for (const [op, title] of OPS) for (const n of sizes) { const r = find({ suite: 'dsa', shape: s, n, op }); if (timed(r)) rows.push([title, n.toLocaleString('en-US'), time(r.before.median), time(r.after.median), change(r.gain)]); }
    out.push(table(['Work', 'Values', B, A, 'Change'], rows), '', '</details>', '');
  }
  return out.join('\n');
}
function plainSection() {
  const p = (op, n) => find({ suite: 'plainjs', op, n });
  const rows = results.filter((r) => r.suite === 'plainjs' && r.plain).map((r) => [r.case, time(r.plain.median)]);
  const range = (shapes) => shapes.map((s) => find({ suite: 'dsa', shape: s, n: big, op: 'range' })).filter(timed).map((r) => r.after.median);
  const plainCols = range(['cents', 'noisy']), ruleCols = range(['steps', 'meter', 'sawtooth', 'doubling']), pre = p('range', big);
  const out = ['The same questions, asked of a plain JavaScript array. Measured once, because they don\'t depend on the version.', '', table(['Work', 'Time'], rows), ''];
  if (pre && plainCols.length && ruleCols.length) {
    out.push(`- **A total of a stretch**: an array of running totals answers in ${time(pre.plain.median)}. An \`OmniColumn\` takes ${time(Math.min(...plainCols))} to ${time(Math.max(...plainCols))} when it keeps the values, and ${time(Math.min(...ruleCols))} to ${time(Math.max(...ruleCols))} when it keeps rules, because it works the total out from the rules, exactly. When memory doesn't matter and the numbers never change, a plain array of running totals is the faster way.`);
  }
  const sort = p('kth', big), filter = p('count', big);
  if (sort && filter) out.push(`- **k-th smallest and counting up to x**, asked once: sorting a copy takes ${time(sort.plain.median)} and counting with \`filter\` ${time(filter.plain.median)} for ${big.toLocaleString('en-US')} values. A column that keeps the values does about the same work the first time it is asked. After that it keeps a sorted copy, so later questions are quick. A column of evenly spaced runs needs no copy, unless it is asked very often.`);
  return out.join('\n');
}
function sizeSection() {
  const files = [...new Set(results.filter((r) => r.suite === 'size').map((r) => r.case.replace(/ (raw|gzip|brotli)$/, '')))];
  return table(['File', `${B} gzip`, `${A} gzip`, `${A} brotli`, 'Added'], files.map((f) => {
    const g = find({ suite: 'size', case: `${f} gzip` }), b = find({ suite: 'size', case: `${f} brotli` });
    return [`\`${f}\``, g?.before ? kb(g.before.median) : 'new', g?.after ? kb(g.after.median) : '', b?.after ? kb(b.after.median) : '', g?.before && g?.after ? `+${(g.after.median - g.before.median).toFixed(1)} KB` : ''];
  }));
}
function slowerSection() {
  const slow = results.filter((r) => timed(r) && r.gain <= 1 / SAME).sort((a, b) => a.gain - b.gain);
  const same = results.filter((r) => timed(r) && r.gain > 1 / SAME && r.gain < SAME).length, all = results.filter(timed).length;
  const out = [`Of ${all} measurements, ${all - same - slow.length} are faster, ${same} are about the same (within ${Math.round((SAME - 1) * 100)}% either way), and ${slow.length ? `${slow.length} ${slow.length === 1 ? 'is' : 'are'}` : 'none is'} slower.`];
  if (slow.length) {
    out.push('', table(['Work', B, A, 'Change'], slow.map((r) => [r.case, time(r.before.median), time(r.after.median), change(r.gain)])));
    if (slow.every((r) => r.before.median < 0.01)) out.push('', `Each of these takes less than ${time(0.01)}. At that size a difference of a few hundred nanoseconds is within what moves from one run to the next on this laptop.`);
  }
  return out.join('\n');
}

const logicRows = results.filter((r) => r.suite === 'logic' && timed(r) && !/hybrid/.test(r.case)).map((r) => `${r.gain.toFixed(2)}×`);
const logicSame = results.filter((r) => r.suite === 'logic' && timed(r) && !/hybrid/.test(r.case)), spread = Math.round(Math.max(0, ...logicSame.map((r) => Math.max(r.gain, 1 / r.gain) - 1)) * 100);
const hybridLogic = find({ suite: 'logic', op: 'hybrid words over 20k numbers' });
const md = `# Benchmarks

Omnifrax ${A} against ${B}: the same work, on the same computer, in the same run.

<!-- Made by node bench/report.js from bench/results/compare.json. Change those, not this page. -->

![How long each task takes in ${B} and ${A}. Further left is faster.](docs/media/speed.svg)

## The headline

${table(['Work', B, A, 'Faster'], headline.map((h) => [h.what, time(h.before), time(h.after), times(h.gain)]))}

## How it was measured

- **The computer**: ${machine}. One laptop, plugged in. Phones and other computers give other times. Compare the versions with each other, not with your own machine.
- **Taking turns.** Both versions are loaded in one Node process. For every measurement they take turns run by run, ${B}, ${A}, ${A}, ${B} and so on, so a laptop that warms up and slows down slows both alike.
- **Medians.** Each time is the middle of 7 timed runs, 9 for the logic engine and 3 for the slowest work. Each run repeats the work until it has taken at least 60 ms, and the time is per piece of work. A first call that is not timed comes before, so a one-time setup is not counted as the cost of every call. Where that setup matters, the notes below say so.
- **The same data.** Every list of numbers and every record comes from a seeded generator, so both versions see exactly the same values.
- **How even it is.** The logic engine is the same code in both versions. Its first three programs came out at ${logicRows.join(', ')}, so differences of up to ${spread}% happen here with no change to the code. The tables call anything within ${Math.round((SAME - 1) * 100)}% "about the same"${spread > Math.round((SAME - 1) * 100) ? `, and a gain of less than ${spread}% is best read as about the same too` : ''}.
- **Measure it yourself**: \`npm run bench -- --before path/to/omnifrax-${B}\`, then \`node bench/report.js\`. The raw numbers, with the slowest and fastest run of each, are in [bench/results/compare.json](bench/results/compare.json).

${SUITES.map(([suite, title, about]) => `## ${title}\n\n${about}\n\n${simple(suite)}`).join('\n\n')}

## Hybrid DSA

${dsaSection()}

## Where plain JavaScript is faster

${plainSection()}

## Where ${A} is not faster

${slowerSection()}

## Size

The four libraries and the page scripts, as a browser downloads them. They grew with the new features: the holographic panels in the frontend, the audit check and a plain-JavaScript SHA-256 for \`http://\` pages in the backend, and indexes in the store. The studio grew most: starters, file formats, plain-words pages, and whole projects with the lexicon of 109 languages, which is 64 KB of it gzipped. Its page script draws the Omni layers.

${sizeSection()}

## Notes

- **${B} counted k from 0 by mistake.** Asked for the k-th smallest value, it gave the next one up, and it failed for the largest. ${A} counts from 1. The benchmark only asks for places below the largest, so both versions do the same work.${hybridLogic?.output?.before && hybridLogic.output.before !== hybridLogic.output.after ? ` For the same reason the last logic program prints ${hybridLogic.output.before} in ${B} and ${hybridLogic.output.after} in ${A}: each of its 40 questions got the next value up, 3 higher.` : ''}
- **The first question.** A column that keeps its values counts its first *how many are up to x* without sorting. Its first k-th smallest, or a second count, sorts a copy, which costs about as much as sorting in plain JavaScript. A column of more than ${FEW_RULES} rules that aren't all evenly spaced runs makes the copy at its first question, and a column of runs makes one only after many questions, once they have cost as much as the copy would. A new value drops the copy. The section on first questions above shows these costs, and the tables after it the questions that follow. A column of rules also works out its index of sums the first time it is asked for the total of a stretch.
- **Saving to a file.** Each insert waits until its record is on the disk. Both versions write the same way, so the disk sets the pace and the times are close.
- **Why taking turns matters.** Measured one after the other, minutes apart, ${A} first looked up to 2.6 times slower than ${B} in a few cases that are, measured fairly, the same or faster. A laptop that has been busy for minutes is slower.
`;

// ---------- write everything ----------
const write = (file, text) => { mkdirSync(dirname(at(file)), { recursive: true }); writeFileSync(at(file), text); console.log(`Wrote ${file}`); };
write('BENCHMARKS.md', md);
write('docs/media/speed.svg', chart(headline));
write('docs/media/speed-narrow.svg', chartNarrow(headline)); // the pages show it instead on screens up to 700 pixels wide
write('bench/summary.json', JSON.stringify({ versions, machine, note: `Times are medians on one laptop (${machine}), the two versions taking turns.`, rows: headline.map((h) => ({ what: h.what, before: time(h.before), after: time(h.after), gain: times(h.gain) })) }, null, 1) + '\n');
const blocks = {
  'README.md': `${table(['Work', B, A, 'Faster'], headline.slice(0, 6).map((h) => [h.what, time(h.before), time(h.after), times(h.gain)]))}\n\nMeasured on one laptop with both versions taking turns. [Every measurement, how it was made, and where it isn't faster](BENCHMARKS.md).`,
  'CHANGELOG.md': `${headline.map((h) => `- ${h.what}: ${time(h.before)} before, ${time(h.after)} now, ${times(h.gain)} faster.`).join('\n')}\n\nSee [BENCHMARKS.md](BENCHMARKS.md) for every measurement, and the ones where it isn't faster.`,
  'guides/performance.md': `${table(['Work', B, A, 'Faster'], headline.map((h) => [h.what, time(h.before), time(h.after), times(h.gain)]))}\n\n*Medians on one laptop (${machine}), the two versions taking turns.*`,
};
for (const [file, text] of Object.entries(blocks)) {
  if (!existsSync(at(file))) continue;
  const s = readFileSync(at(file), 'utf8'), m = /<!-- speed -->[\s\S]*?<!-- \/speed -->/;
  if (!m.test(s)) { console.log(`${file} has no <!-- speed --> part, so it was left alone`); continue; }
  writeFileSync(at(file), s.replace(m, () => `<!-- speed -->\n${text}\n<!-- /speed -->`)); console.log(`Filled the speed part of ${file}`);
}
