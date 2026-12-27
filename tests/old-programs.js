// Runs the old sample programs with their own language, where that language is installed.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const folder = fileURLToPath(new URL('../examples/old-code/', import.meta.url));
export const outputs = () => JSON.parse(readFileSync(join(folder, 'outputs.json'), 'utf8'));
// Windows ends lines with \r\n where other systems write \n. That is the system, not the program, so it is taken out.
const run = (c, a, o = {}) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000, ...o }).replace(/\r\n/g, '\n');
const temp = () => mkdtempSync(join(tmpdir(), 'omnifrax-'));
const program = (name) => join(temp(), process.platform === 'win32' ? `${name}.exe` : name);
export const has = (c, a = ['--version']) => { try { run(c, a); return true; } catch { return false; } };

/** Python 3 is "python3" on most systems, but "python" or "py -3" on Windows, where "python3" can be a store link. */
export const PYTHON = [['python3', []], ['python', []], ['py', ['-3']]].find(([c, pre]) => { try { return /^Python 3\./.test(run(c, [...pre, '--version']).trim()); } catch { return false; } }) || null;
// -X utf8 makes Python write UTF-8 even where the system uses another code page, and it works together with -I.
const python = (f, more = []) => run(PYTHON[0], [...PYTHON[1], '-X', 'utf8', ...more, f]);

export const RUNNERS = {
  'shop.js': { needs: 'node', ready: true, run: (f) => run(process.execPath, [f]) },
  'library.py': { needs: 'python 3', ready: !!PYTHON, run: (f) => python(f, ['-I']) },
  'Bank.java': { needs: 'java', ready: has('java'), run: (f) => run('java', [f]) },
  'invoice.php': { needs: 'php', ready: has('php'), run: (f) => run('php', [f]) },
  'readings.c': { needs: 'gcc', ready: has('gcc'), run: (f) => { const o = program('a'); run('gcc', ['-w', '-o', o, f, '-lm']); return run(o, []); } },
  'payroll.cob': { needs: 'cobc', ready: has('cobc'), run: (f) => { const o = program('a'); run('cobc', ['-x', '-o', o, f]); return run(o, []); } },
  'tables.bas': { needs: 'bwbasic', ready: has('bwbasic', ['--help']), run: (f) => run('bwbasic', [f], { env: { ...process.env, TERM: 'dumb' } }).replace(/\r/g, '').split('\n').slice(4).join('\n').replace(/bwBASIC: *$/, '') },
};

/** The languages Omnifrax writes programs in, and how a written program is run here. */
const java = has('java');
export const WRITTEN = {
  javascript: { needs: 'node', ready: true, run: (f) => run(process.execPath, [f]) },
  python: { needs: 'python 3', ready: !!PYTHON, run: (f) => python(f) },
  java: { needs: 'java', ready: java, run: (f) => run('java', [f]) },
};
