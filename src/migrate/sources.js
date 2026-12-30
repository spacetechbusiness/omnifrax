// Where a project's files come from, besides a git host (hosts.js) and a folder on this computer (folder.js): a .zip
// file, a folder chosen in the browser, or files already in memory. Each source gives what bringProject reads:
// { name, list() → [{ path, size }], read(path) → bytes or text }.
import { zipEntries, unzipEntry } from '../build/zip.js';
import { cleanPath } from './project.js';

/** A .zip file as a project. A zip that holds one folder, as GitHub and GitLab make them, is that folder.
 *  inflate(bytes, limit) unpacks a packed file; the browser's own is used when it is left out. */
export function fromZip(bytes, { name = 'project', inflate } = {}) {
  const all = zipEntries(bytes).filter((e) => !e.path.endsWith('/')), paths = all.map((e) => cleanPath(e.path)), first = paths[0]?.split('/')[0];
  const top = paths.length > 0 && paths.every((p) => p.startsWith(`${first}/`)) ? `${first}/` : '', files = new Map(), notes = []; let outside = 0;
  all.forEach((e, i) => { const path = paths[i].slice(top.length); if (!path || path.split('/').includes('..')) outside++; else files.set(path, e); });
  if (outside) notes.push({ level: 'check', text: `${outside} ${outside === 1 ? 'file' : 'files'} in the .zip pointed outside it, so ${outside === 1 ? 'it was' : 'they were'} left out` });
  return { name: top ? top.slice(0, -1) : name, notes, list: () => [...files].map(([path, e]) => ({ path, size: e.size })), read: (path) => unzipEntry(bytes, files.get(path), { inflate }) };
}

/** A folder chosen in the browser (an input with webkitdirectory), or any list of File objects. */
export function fromFileList(list, { name } = {}) {
  const files = new Map(); let top = name;
  for (const f of list) {
    const parts = cleanPath(f.webkitRelativePath || f.name).split('/');
    if (f.webkitRelativePath && parts.length > 1) { top ||= parts[0]; files.set(parts.slice(1).join('/'), f); } else files.set(parts.join('/'), f);
  }
  return { name: top || 'project', list: () => [...files].map(([path, f]) => ({ path, size: f.size })), read: async (path) => new Uint8Array(await files.get(path).arrayBuffer()) };
}

/** Files already in memory: [{ path, text }] or [{ path, bytes }]. */
export function fromMemory(list, { name = 'project', about = '' } = {}) {
  const files = new Map(list.map((f) => [cleanPath(f.path), f])), size = (f) => f.bytes ? f.bytes.length : new TextEncoder().encode(f.text ?? '').length;
  return { name, about, list: () => [...files].map(([path, f]) => ({ path, size: size(f) })), read: (path) => { const f = files.get(path); return f.bytes ?? f.text ?? ''; } };
}
