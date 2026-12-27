// The files an Omnifrax app is kept in. One app, three ways to read it:
//   .omnifrax  the document, as JSON that fits omnifrax.schema.json. Machines, AI and JSON Schema tools read this.
//   .of        the same app as Omnifrax code, for people who read and write code. Made only after an approval.
//   .md        the same app in plain words, for everyone else.
// Files from 0.1.0 still open: .omnifrax.json and .json are documents, .omni is Omnifrax code.
import { fromOmni, toOmni } from './omni.js';
import { mustBeApproved, isApproved } from './approve.js';
import { explain } from './explain.js';

export const FORMATS = {
  omnifrax: { title: 'Omnifrax document (JSON)', extensions: ['.omnifrax', '.omnifrax.json', '.json'], type: 'application/vnd.omnifrax+json', reads: 'machines, AI and JSON Schema tools' },
  of: { title: 'Omnifrax code', extensions: ['.of', '.omni'], type: 'text/vnd.omnifrax', reads: 'people who read and write code' },
  md: { title: 'Plain words (Markdown)', extensions: ['.md'], type: 'text/markdown', reads: 'everyone' },
};
/** Which format a file name is in: 'omnifrax', 'of', 'md', or null. The longest ending wins, so a.omnifrax.json is a document. */
export function formatOf(name = '') {
  const n = String(name).toLowerCase(); let best = null, size = 0;
  for (const [k, f] of Object.entries(FORMATS)) for (const e of f.extensions) if (n.endsWith(e) && e.length > size) { best = k; size = e.length; }
  return best;
}
/** Reads a document from the text of a .omnifrax, .json, .of or .omni file. Omnifrax code comes back without an approval. */
export function readDocument(text, name = 'app.omnifrax') {
  const format = formatOf(name);
  if (format === 'of') return fromOmni(text);
  if (format === 'md') throw new Error('A plain-words page can\'t be read back. Open the .omnifrax or .of file it was made from');
  try { return JSON.parse(text); } catch (e) { throw new Error(`${name} isn't valid JSON: ${e.message}`); }
}
/** The text of a document in a format. Omnifrax code needs an approval first, like everything that is built from the JSON. */
export async function writeDocument(doc, format = 'omnifrax') {
  if (format === 'omnifrax') return JSON.stringify(doc, null, 2) + '\n';
  if (format === 'of') { await mustBeApproved(doc); return toOmni(doc); }
  if (format === 'md') return explain(doc, { approved: doc.approval ? await isApproved(doc) : undefined });
  throw new Error(`There is no format called ${format}`);
}
/** A file name for the app in a format: clinic.omnifrax, clinic.of or clinic.md. */
export const fileName = (doc, format = 'omnifrax') => `${doc.app?.name || 'app'}${FORMATS[format].extensions[0]}`;
