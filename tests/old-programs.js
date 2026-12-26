// Runs the old sample programs with their own language, where that language is installed.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const folder = fileURLToPath(new URL('../examples/old-code/', import.meta.url));
export const outputs = () => JSON.parse(readFileSync(join(folder, 'outputs.json'), 'utf8'));
const run = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000, ...o });
const temp = () => mkdtempSync(join(tmpdir(), 'omnifrax-'));
export const has = (c, a = ['--version']) => { try { run(c, a); return true; } catch { return false; } };
export const RUNNERS = {
  'shop.js': { needs: ['node'], run: (f) => run(process.execPath, [f]) },
  'library.py': { needs: ['python3'], run: (f) => run('python3', ['-I', f]) },
  'Bank.java': { needs: ['java'], run: (f) => run('java', [f]) },
  'invoice.php': { needs: ['php'], run: (f) => run('php', [f]) },
  'readings.c': { needs: ['gcc'], run: (f) => { const o = join(temp(), 'a'); run('gcc', ['-w', '-o', o, f, '-lm']); return run(o, []); } },
  'payroll.cob': { needs: ['cobc'], run: (f) => { const o = join(temp(), 'a'); run('cobc', ['-x', '-o', o, f]); return run(o, []); } },
  'tables.bas': { needs: ['bwbasic', ['--help']], run: (f) => run('bwbasic', [f], { env: { ...process.env, TERM: 'dumb' } }).replace(/\r/g, '').split('\n').slice(4).join('\n').replace(/bwBASIC: *$/, '') },
};
