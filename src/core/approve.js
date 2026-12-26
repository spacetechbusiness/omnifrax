// The approve gate. Nothing becomes Omnifrax code or an app until a person has approved that exact JSON.
import { validate } from './validate.js';
import { checkRules } from './rules.js';

const sorted = (v) => Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v;

/** SHA-256 of everything except the approval itself. Key order doesn't matter, any other change does. */
export async function fingerprint(doc) {
  const { approval, ...rest } = doc;
  const bytes = new TextEncoder().encode(JSON.stringify(sorted(rest)));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const gapsOf = (doc) => (doc.origin?.notes || []).filter((n) => n.level === 'gap');

/** What stands between this document and an approval. Empty means it can be approved. */
export function blockers(doc, { acceptGaps = false } = {}) {
  const errors = validate(doc);
  if (errors.length) return errors.map((e) => `${e.path}: ${e.text}`);
  const out = checkRules(doc).filter((r) => r.level === 'stop').map((r) => r.text);
  const gaps = gapsOf(doc).length;
  if (gaps && !acceptGaps) out.push(`${gaps} ${gaps === 1 ? 'part wasn\'t' : 'parts weren\'t'} understood or converted. Fix them, or accept them by name when you approve`);
  return out;
}
/** Gives back a copy of the document with the approval on it. */
export async function approve(doc, { by, acceptGaps = false, at = new Date() } = {}) {
  if (!by || !String(by).trim()) throw new Error('An approval needs the name of the person who approves');
  const stops = blockers(doc, { acceptGaps });
  if (stops.length) throw new Error(`This can't be approved yet. ${stops.join('. ')}`);
  const approval = { by: String(by).trim().slice(0, 120), at: at.toISOString(), fingerprint: await fingerprint(doc) };
  if (gapsOf(doc).length) approval.gaps_accepted = true;
  return { ...structuredClone(doc), approval };
}
export async function isApproved(doc) {
  if (!doc?.approval || validate(doc).length) return false;
  if (gapsOf(doc).length && !doc.approval.gaps_accepted) return false;
  return doc.approval.fingerprint === await fingerprint(doc) && !checkRules(doc).some((r) => r.level === 'stop');
}
export async function mustBeApproved(doc) {
  if (await isApproved(doc)) return;
  throw new Error(doc?.approval ? 'The JSON changed after it was approved, so it needs a new approval' : 'A person has to review and approve the JSON first');
}
