// The JSON in plain sentences, so a person who has never coded can check it before approving.
import { looksPersonal } from './rules.js';

const word = (r) => r === 'anyone' ? 'anyone' : r.replaceAll('_', ' ');
const list = (a) => a.length < 2 ? a[0] || 'nobody' : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const DEVICE = { web: 'the web', glasses_meta: 'Meta\'s display glasses', glasses_google: 'Google\'s display glasses (preview)', holographic: 'headsets and holographic displays, as floating panels' };

/** Gives [{ about, lines: [sentence] }]. */
export function describe(doc) {
  const out = [], roles = doc.roles || [], who = (l) => list((l ?? roles).map(word)), n = (x, one, many = `${one}s`) => `${x} ${x === 1 ? one : many}`;
  out.push({ about: 'The app', lines: [`It's called ${doc.app.title}.`, `It's made for ${list(doc.targets.map((t) => DEVICE[t]))}.`, `It has ${n(doc.screens.length, 'screen')}: ${list(doc.screens.map((s) => s.title + (s.for && !s.for.includes('anyone') ? ` (only ${who(s.for)})` : '')))}.`, ...(roles.length ? [`${cap(list(roles.map(word)))} sign in with a code.`] : [])] });
  for (const [id, c] of Object.entries(doc.data || {})) {
    const f = Object.entries(c.fields), name = (k) => c.fields[k].label || k.replaceAll('_', ' '), hidden = f.filter(([, x]) => x.only && !x.only.includes('anyone'));
    out.push({ about: c.title || id, lines: [
      `It keeps ${list(f.map(([k, x]) => name(k) + (x.required ? '' : ' (optional)')))}.`,
      `${cap(who(c.can?.add))} can add. ${cap(who(c.can?.see))} can see.${(c.can?.change ?? roles).length ? ` ${cap(who(c.can?.change))} can change.` : ''}${(c.can?.remove ?? roles).length ? ` ${cap(who(c.can?.remove))} can remove.` : ''}`,
      ...hidden.map(([k, x]) => `Only ${who(x.only)} can see ${name(k)}.`),
      ...(c.one_per || []).map((k) => `No two records can have the same ${list(k.map(name))}.`),
      ...(c.keep_days ? [`Records are deleted after ${n(c.keep_days, 'day')}.`] : f.some(([k, x]) => looksPersonal(k, x)) ? ['Records are kept until someone removes them.'] : []),
      ...(c.start_with?.length ? [`It starts with ${n(c.start_with.length, 'record')}.`] : []) ] });
  }
  for (const v of doc.views || []) (out.find((o) => o.about === 'Views at the same moment') || (out.push({ about: 'Views at the same moment', lines: [] }), out.at(-1))).lines.push(`${cap(word(v.for))} on ${DEVICE[v.on]}: ${list(v.screens.map((id) => doc.screens.find((s) => s.id === id)?.title || id))}.`);
  if (doc.logic) { const g = doc.logic, fns = Object.keys(g.functions || {}), kinds = Object.keys(g.kinds || {}); out.push({ about: 'Logic', lines: [...(fns.length ? [`${n(fns.length, 'function')}: ${list(fns.slice(0, 12))}${fns.length > 12 ? ' and more' : ''}.`] : []), ...(kinds.length ? [`${n(kinds.length, 'kind of thing', 'kinds of things')}: ${list(kinds)}.`] : []), ...(g.start?.length ? [`${n(g.start.length, 'step')} when it starts.`] : [])] }); }
  if (doc.ai?.length) out.push({ about: 'AI', lines: doc.ai.map((a) => `${a.title || a.id}: ${a.does} ${doc.data?.[a.over]?.title || a.over}, for ${who(a.for)}.${a.person_checks ? ' A person checks each answer.' : ''}`) });
  if (doc.rules) { const r = doc.rules; out.push({ about: 'Rules', lines: [...(r.purpose ? [`Details are collected ${/^to /i.test(r.purpose) ? '' : 'for this: '}${r.purpose.charAt(0).toLowerCase() + r.purpose.slice(1)}.`] : []), ...(r.consent ? ['People agree before their details are kept, and get a code to see or delete them.'] : []), ...(r.contact ? [`Questions go to ${r.contact}.`] : []), ...(r.regions?.length ? [`Checked against rules for ${list(r.regions)}.`] : [])] }); }
  return out.filter((o) => o.lines.length);
}
