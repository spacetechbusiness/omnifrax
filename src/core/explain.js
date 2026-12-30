// An Omnifrax document as a page a person can read: Markdown, in plain words, with no code in it.
// The JSON (.omnifrax) is for machines and AI, the Omnifrax code (.of) is for people who code, and this is for everyone.
import { describe } from './describe.js';
import { checkRules } from './rules.js';

const esc = (s) => String(s).replace(/([\\`*_[\]<>|#])/g, '\\$1').replace(/\r?\n/g, ' ');
const LEVEL = { stop: 'Must be fixed', warn: 'Warning', good: 'Good', gap: 'Not understood', check: 'Please check', info: 'Note' };
const TYPE = { text: 'text', long_text: 'longer text', number: 'number', whole: 'whole number', money: 'amount of money', yes_no: 'yes or no', date: 'date', time: 'time', date_time: 'date and time', email: 'email address', phone: 'phone number', link: 'web address', choice: 'one of a list', rating: 'rating' };
const DEVICE = { web: 'Web and phones', glasses_meta: 'Meta display glasses', glasses_google: 'Google display glasses', holographic: 'Holographic and 3D displays' };

const FROM = { sentence: 'plain words', gesture: 'hand gestures', ai: 'an AI suggestion', html: 'an HTML page', javascript: 'JavaScript code', python: 'Python code', java: 'Java code', c: 'C code', php: 'PHP code', basic: 'BASIC code', cobol: 'COBOL code', sql: 'SQL', json: 'a JSON document', omnifrax: 'Omnifrax code', project: 'a whole project: its pages, tables and the scripts its pages load' };

/** Gives Markdown text. `approved` says whether the approval on it still holds, when the caller has checked. */
export function explain(doc, { approved } = {}) {
  const out = [`# ${esc(doc.app.title)}`, ''];
  if (doc.app.about) out.push(esc(doc.app.about), '');
  out.push(`- Made for: ${doc.targets.map((t) => DEVICE[t] || t).join(', ')}`);
  if (doc.roles?.length) out.push(`- People who sign in: ${doc.roles.map((r) => r.replaceAll('_', ' ')).join(', ')}`);
  if (doc.approval) out.push(`- Approved by ${esc(doc.approval.by)} on ${doc.approval.at.slice(0, 10)}${approved === false ? ', but it has changed since, so it needs a new approval' : ''}`);
  else out.push('- Not approved yet. Nothing is built from it until a person approves it.');
  if (doc.origin?.from) out.push(`- Made from ${FROM[doc.origin.from] || esc(doc.origin.from)}${doc.origin.file ? ` (${esc(doc.origin.file)})` : ''}`);
  out.push('');
  for (const s of describe(doc)) out.push(`## ${esc(s.about)}`, '', ...s.lines.map((l) => `- ${esc(l)}`), '');
  const data = Object.entries(doc.data || {});
  if (data.length) {
    out.push('## What each list keeps', '');
    for (const [id, c] of data) {
      out.push(`### ${esc(c.title || id)}`, '', '| Field | Kind | Needed | Who can see it |', '| --- | --- | --- | --- |');
      for (const [k, f] of Object.entries(c.fields)) out.push(`| ${esc(f.label || k.replaceAll('_', ' '))} | ${TYPE[f.type] || f.type}${f.options ? `: ${f.options.map(esc).join(', ')}` : ''} | ${f.required ? 'yes' : 'no'} | ${f.only ? f.only.map((r) => r.replaceAll('_', ' ')).join(', ') : 'everyone who can see the list'} |`);
      out.push('');
    }
  }
  const notes = [...(doc.origin?.notes || []), ...checkRules(doc)];
  if (notes.length) out.push('## Checks', '', ...notes.map((n) => `- **${LEVEL[n.level] || n.level}**${n.line ? `, line ${n.line}` : ''}: ${esc(n.text)}${n.fix ? ` ${esc(n.fix)}.` : ''}${n.law ? ` (${esc(n.law)})` : ''}`), '', 'These checks help. They aren\'t legal advice.', '');
  out.push('---', '', 'Made with [Omnifrax](https://spacetechbusiness.github.io/omnifrax/). The same app is kept as JSON (`.omnifrax`) and as Omnifrax code (`.of`).', '');
  return out.join('\n');
}
