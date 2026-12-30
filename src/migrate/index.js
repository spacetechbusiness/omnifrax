// Old code in, Omnifrax JSON out. Nothing is run here, and nothing is dropped without a note.
import { validate } from '../core/validate.js';
import { createLogic } from '../core/logic.js';
import { fromOmni } from '../core/omni.js';
import { JavaScript } from './javascript.js';
import { Python } from './python.js';
import { Java, C, Php } from './curly.js';
import { Basic } from './basic.js';
import { Cobol } from './cobol.js';
import { fromHtml, fromSql } from './markup.js';
export { compareOutput } from './compare.js';

const code = (Reader) => (src) => { const r = new Reader(src).convert(); return { doc: { omnifrax: '0.1', app: { name: 'app', title: 'My program' }, targets: ['web'], screens: [], ...(Object.keys(r.logic).length && { logic: r.logic }) }, notes: r.notes }; };
/** Every language this version reads. Add one with addLanguage(). */
export const LANGUAGES = {
  javascript: { title: 'JavaScript', files: ['js', 'mjs', 'cjs'], read: code(JavaScript) },
  python: { title: 'Python', files: ['py'], read: code(Python) },
  java: { title: 'Java', files: ['java'], read: code(Java) },
  c: { title: 'C', files: ['c', 'h'], read: code(C) },
  php: { title: 'PHP', files: ['php'], read: code(Php) },
  basic: { title: 'BASIC', files: ['bas'], read: code(Basic) },
  cobol: { title: 'COBOL', files: ['cob', 'cbl', 'cpy'], read: code(Cobol) },
  html: { title: 'HTML', files: ['html', 'htm'], read: fromHtml },
  sql: { title: 'SQL', files: ['sql'], read: fromSql },
  omnifrax: { title: 'Omnifrax', files: ['of', 'omni'], read: (src) => ({ doc: fromOmni(src), notes: [] }) },
};
/** read(source) gives { doc, notes } or, for programs, { logic, notes }. */
export function addLanguage(id, { title, files = [], read }) {
  if (!/^[a-z][a-z0-9_]*$/.test(id) || typeof read !== 'function') throw new Error('A language needs a short name and a read function');
  LANGUAGES[id] = { title: title || id, files, read: (src) => { const r = read(src); return r.doc ? r : { doc: { omnifrax: '0.1', app: { name: 'app', title: 'My program' }, targets: ['web'], screens: [], logic: r.logic }, notes: r.notes || [] }; }, extra: true };
}
/** Guesses the language from the file name, then from the code. */
export function detectLanguage(src, file = '') {
  const end = /\.([a-z0-9]+)$/i.exec(file)?.[1].toLowerCase(); for (const [id, l] of Object.entries(LANGUAGES)) if (l.files.includes(end)) return id; const s = src.slice(0, 20000);
  if (/^\s*<\?php/i.test(s)) return 'php'; if (/^\s*(<!doctype html|<html|<[a-z][a-z0-9]*[\s>])/i.test(s)) return 'html'; if (/\b(IDENTIFICATION|PROCEDURE)\s+DIVISION\b/i.test(s)) return 'cobol'; if (/\bCREATE\s+TABLE\b/i.test(s)) return 'sql'; if (/^\s*app\s+"/m.test(s)) return 'omnifrax';
  if (/^\s*#\s*include\b/m.test(s) || /\bint\s+main\s*\(/.test(s)) return 'c'; if (/\bpublic\s+(static|class)\b|\bSystem\.out\./.test(s)) return 'java'; if (/^\s*\d+\s+(REM|PRINT|LET|FOR|IF|INPUT|DIM)\b/im.test(s)) return 'basic'; if (/^\s*(def|class)\s+\w+.*:\s*$|^\s*(elif|import \w+$|from \w+ import)|\bprint\(/m.test(s) && !/[;{]\s*$/m.test(s)) return 'python'; if (/\b(const|let|var|function)\b|=>|console\.log/.test(s)) return 'javascript'; return null;
}
const nice = (s) => { s = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

/** { doc, notes, language, gaps }. The doc still needs a person's approval before it can become Omnifrax code.
 *  scripts(src) gives the code of a script a page loads, when it is part of the same project; { words: language } when
 *  the project has it in a language read as words only, such as TypeScript; or null. */
export function migrate(source, { language, file = '', title, scripts } = {}) {
  source = String(source); if (source.length > 2_000_000) throw new Error('This file is too large. Convert it in parts');
  const id = language || detectLanguage(source, file); if (!id) throw new Error('Omnifrax can\'t tell which language this is. Choose one'); if (!Object.hasOwn(LANGUAGES, id)) throw new Error(`Omnifrax can't read ${id} yet. It reads ${Object.values(LANGUAGES).map((l) => l.title).join(', ')}`);
  const { doc, notes } = LANGUAGES[id].read(source, { scripts }); const base = file.replace(/^.*[\\/]/, '').replace(/\.\w+$/, '');
  if (title || (base && doc.app.title === 'My program')) { doc.app.title = (title || nice(base)).slice(0, 120); doc.app.name = doc.app.title.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d|$)/, 'n$1').slice(0, 45); }
  const l = doc.logic; if (l && !doc.screens.length) {
    // A program gets a screen, so it can be tried: its functions as small forms, its output as a button.
    const show = [];
    for (const [n, f] of Object.entries(l.functions || {}).slice(0, 12)) if (f.takes.length && !touchesGlobals(f, l)) show.push({ kind: 'run', function: n, ask: f.takes, title: nice(n.replace(/_+$/, '')) }); doc.screens = [{ id: 'home', title: doc.app.title, show: show.length ? [{ kind: 'text', text: 'These parts of the older program can be tried here.' }, ...show] : [{ kind: 'text', text: 'This program has no screen. Run it from the studio, or with: omnifrax run' }] }];
  }
  // A file with nothing in it that runs, such as one that only hands parts to other files.
  if (!doc.screens.length) doc.screens = [{ id: 'home', title: doc.app.title, show: [{ kind: 'text', text: 'Nothing in this file runs on its own. The notes say what it holds and what wasn\'t converted.' }] }];
  const keep = notes.slice(0, 2000); doc.origin = { from: LANGUAGES[id].extra ? 'json' : id, ...(file && { file: file.slice(0, 300) }), notes: keep };
  const errors = validate(doc); if (errors.length) throw Object.assign(new Error(`The conversion doesn't fit the Omnifrax layout: ${errors[0].path} ${errors[0].text}`), { errors });
  return { doc, notes: keep, language: id, gaps: keep.filter((n) => n.level === 'gap').length };
}
/** Functions that need values the start steps set can't run alone, so they get no form. */
const touchesGlobals = (f, l) => { const set = new Set(); const look = (n) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(look); if (n.set) names(n.set); if (n.for) set.add(n.for); Object.values(n).forEach(look); }, names = (t) => { if (t.name) set.add(t.name); if (t.list) t.list.forEach(names); }; look(l.start || []); const uses = (n) => !!n && typeof n === 'object' && (Array.isArray(n) ? n.some(uses) : (typeof n.name === 'string' && set.has(n.name) && !f.takes.includes(n.name)) || Object.values(n).some(uses)); return uses(f.do) || uses(f.defaults); };

/** Runs the start steps of a converted program and gives { output, error }. */
export const runProgram = (doc, options) => createLogic(doc.logic, options).run();
