// Compares what the old program wrote with what the new one wrote, line by line.
const lines = (s) => String(s).replace(/\r/g, '').replace(/\n+$/, '').split('\n').map((l) => l.trimEnd());
const loose = (l) => l.replace(/["'`]/g, '').replace(/\s+/g, '').replace(/\b(True|False|None)\b/g, (w) => ({ True: 'true', False: 'false', None: 'nothing' })[w]).replace(/\b(null|undefined)\b/g, 'nothing').replace(/-?\d+(\.\d+)?(e[+-]?\d+)?/gi, (n) => String(Number(n)));
/** { result: 'same' | 'written differently' | 'different', lines: [{ line, old, new, result }] } with only the lines that differ. */
export function compareOutput(before, after) {
  const a = lines(before), b = lines(after), out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    out.push({ line: i + 1, old: a[i] ?? null, new: b[i] ?? null, result: a[i] !== undefined && b[i] !== undefined && loose(a[i]) === loose(b[i]) ? 'written differently' : 'different' });
  }
  return { result: !out.length ? 'same' : out.some((l) => l.result === 'different') ? 'different' : 'written differently', total: a.length, lines: out };
}
