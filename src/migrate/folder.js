// A folder on this computer, as a project to bring into Omnifrax. Node only: the studio uses the browser's folder picker.
// Dependency and build folders, such as node_modules, are noted and not walked. Links are not followed, so nothing
// outside the folder is read.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { skipFolder } from './project.js';

export function fromFolder(dir) {
  const root = resolve(dir), list = [];
  if (!statSync(root).isDirectory()) throw new Error(`${dir} isn't a folder`);
  (function walk(at, rel) {
    for (const d of readdirSync(at, { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0))) {
      const path = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) { if (skipFolder(path)) list.push({ path: `${path}/`, size: 0, folder: true }); else walk(join(at, d.name), path); }
      else if (d.isFile()) list.push({ path, size: statSync(join(at, d.name)).size });
      if (list.length > 200_000) throw new Error('This folder holds too many files. Choose the folder the project is in');
    }
  })(root, '');
  return { name: basename(root), list: () => list, read: (path) => readFileSync(join(root, ...path.split('/'))) };
}
