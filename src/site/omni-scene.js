// The Omni layers: a whole project drawn as it goes up through the four layers of a migration (files, words, meaning,
// app), in 2D, in 3D, in 4D with time, and in 5D, where the old project's folders turn into the documents Omnifrax
// made of it. This part draws nothing: it lays the project out, keeps where each file has got to while a project is
// brought (and the order it got there, to play it again), and projects the scene onto the screen. layers.js draws it.

export const LAYERS = [
  { name: 'files', title: 'Files', about: 'every file of the old project, in its folder' },
  { name: 'words', title: 'Words', about: 'read in its own language: its lines, its logic, what it defines and uses' },
  { name: 'meaning', title: 'Meaning', about: 'converted into steps, data and screens' },
  { name: 'app', title: 'App', about: 'put together as one app' },
];
/** What a file became, or has got to so far, in the order the legend gives them. */
export const OUTCOMES = {
  converted: 'Converted', words: 'Read as words', about: 'Name and description', left_out: 'Left out',
  failed: 'Couldn\'t be read or converted', read: 'Read, being sorted', waiting: 'Waiting to be read',
};
/** The plane, in world units, the height between two layers, and the tallest a file can stand. */
export const SIZE = 1000, GAP = 250, TALLEST = 150;
// Where each step of bringing a project sits on the timeline the replay plays, from 0 to 1.
const PHASES = { list: [0, 0.06], read: [0.06, 0.4], words: [0.4, 0.62], convert: [0.62, 0.9], app: [0.9, 1] };
const at = (phase, k, of) => { const [a, b] = PHASES[phase]; return a + (b - a) * (of > 0 ? Math.min(k, of) / of : 0); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * A squarified treemap (Bruls, Huizing and van Wijk, 2000): the weights laid into rect so that each rectangle is as
 * near a square as it can be. Gives { x, y, w, h } for each weight, in the order the weights came.
 */
export function squarify(weights, rect) {
  const n = weights.length, out = new Array(n);
  if (!n) return out;
  const order = weights.map((w, i) => [Math.max(+w || 0, 1e-9), i]).sort((a, b) => b[0] - a[0]);
  const total = order.reduce((s, [w]) => s + w, 0);
  let { x, y, w, h } = rect; const scale = (Math.max(w, 0) * Math.max(h, 0)) / total;
  for (let i = 0; i < n;) {
    const short = Math.max(Math.min(w, h), 1e-9); let j = i, sum = 0, worst = Infinity, min = Infinity, max = 0;
    while (j < n) {
      const a = order[j][0] * scale, s = sum + a, mn = Math.min(min, a), mx = Math.max(max, a);
      const r = Math.max((short * short * mx) / (s * s), (s * s) / (short * short * mn));
      if (r > worst) break;
      worst = r; sum = s; min = mn; max = mx; j++;
    }
    if (w >= h) { const cw = sum / Math.max(h, 1e-9); let yy = y; for (let k = i; k < j; k++) { const ch = (order[k][0] * scale) / cw; out[order[k][1]] = { x, y: yy, w: cw, h: ch }; yy += ch; } x += cw; w -= cw; }
    else { const rh = sum / Math.max(w, 1e-9); let xx = x; for (let k = i; k < j; k++) { const rw = (order[k][0] * scale) / rh; out[order[k][1]] = { x: xx, y, w: rw, h: rh }; xx += rw; } y += rh; h -= rh; }
    i = j;
  }
  return out;
}

/** How much room a file gets: by its size, softened so that one large file doesn't crowd out the rest. A folder that
 *  was left out, such as node_modules, is one tile for all its files. */
const weightOf = (t) => (t.folder ? 24 * Math.log2((t.files || 0) + 2) : Math.sqrt(Math.max(t.size || 0, 0) + 400));
/** The band at the top of a folder for its name, and the space round what is in it, in world units. */
export const HEADER = 30, PAD = 3;
/** Lays a tree of { name, path, kids } and { tile } into rect. Folders get a band at the top for their name. */
function lay(node, rect, depth, boxes, key) {
  if (node.tile) { node.tile[key] = rect; return; }
  let r = rect;
  if (depth > 0) {
    const roomy = rect.w > 90 && rect.h > 75, pad = rect.w > 4 * PAD && rect.h > 4 * PAD ? PAD : 0, top = roomy ? HEADER : pad;
    boxes.push({ name: node.name, path: node.path, title: node.title || node.name, rect, depth, header: roomy });
    r = { x: rect.x + pad, y: rect.y + top, w: Math.max(rect.w - 2 * pad, 0), h: Math.max(rect.h - top - pad, 0) };
  }
  const kids = node.kids.filter((k) => k.weight > 0), rects = squarify(kids.map((k) => k.weight), r);
  kids.forEach((k, i) => lay(k, rects[i], depth + 1, boxes, key));
}
const sum = (n) => (n.tile ? n.weight : (n.weight = n.kids.reduce((s, k) => s + sum(k), 0)));
/** The folders of the old project, as a tree to lay out. */
function folders(tiles) {
  const root = { name: '', path: '', kids: [] }, dirs = new Map([['', root]]);
  const dir = (p) => {
    if (dirs.has(p)) return dirs.get(p);
    const i = p.lastIndexOf('/'), d = { name: p.slice(i + 1), path: `${p}/`, kids: [] };
    dir(i < 0 ? '' : p.slice(0, i)).kids.push(d); dirs.set(p, d); return d;
  };
  for (const t of tiles) { const i = t.path.lastIndexOf('/'); dir(i < 0 ? '' : t.path.slice(0, i)).kids.push({ tile: t, weight: t.weight }); }
  // A folder that holds only one folder is drawn as one, named for both: android/app/src/main.
  const join = (d) => { for (const k of d.kids) if (!k.tile) join(k); while (d !== root && d.kids.length === 1 && !d.kids[0].tile) { const k = d.kids[0]; d.name = `${d.name}/${k.name}`; d.path = k.path; d.kids = k.kids; } };
  join(root); sum(root); return root;
}

/** A file of the project, or a folder that was left out, as the scene keeps it. */
function tileOf(f) {
  const folder = !!f.folder, path = folder ? f.path.replace(/\/+$/, '') : f.path, name = path.slice(path.lastIndexOf('/') + 1) + (folder ? '/' : '');
  const use = f.use === 'skip' || f.use === 'left_out' ? 'left_out' : 'waiting';
  return { path, name, folder, files: f.files || 0, size: f.size || 0, language: f.language || '', group: f.group || '', use, lines: 0, defines: 0, into: '', why: '',
    final: null, live: { use, top: 0, from: 0, since: -1e9 }, orders: {}, steps: [], old: null, neu: null, weight: 0 };
}

/**
 * The scene of a project being brought, fed by bringProject's onProgress (event), then by the project it made
 * (finish). on(listener) is told of every change. Each file is a tile with where it was in the old project (old), where
 * it is in the new one (neu), how far up the layers it has got (live, while it is brought), and the steps it took (to
 * play again).
 */
export class OmniScene {
  constructor() { this.tiles = []; this.byPath = new Map(); this.boxes = []; this.groups = []; this.version = 0; this.done = false; this.listeners = new Set(); this.counted = {}; this.name = ''; }
  on(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  changed() { this.version++; for (const f of this.listeners) f(this); }

  /** Every file of the project, as bringProject first lists them: { path, size, use, group, language, folder }. */
  list(files) {
    const tiles = [], left = new Map();
    for (const f of files) {
      if (f.folder) {
        // A folder left out is one tile, with the number of its files that were listed.
        const p = f.folder.replace(/\/+$/, ''); let t = left.get(p);
        if (!t) { t = tileOf({ path: p, folder: true, use: 'skip', group: 'folders' }); left.set(p, t); tiles.push(t); }
        if (!f.path.endsWith('/')) t.files++;
        continue;
      }
      if (!f.path.endsWith('/')) tiles.push(tileOf(f));
    }
    for (const t of tiles) t.weight = weightOf(t);
    this.tiles = tiles; this.byPath = new Map(tiles.map((t) => [t.path, t])); this.boxes = []; this.counted = {};
    lay(folders(tiles), { x: 0, y: 0, w: SIZE, h: SIZE }, 0, this.boxes, 'old');
    this.changed();
  }

  /** One step of bringProject: list, read, words or convert. */
  event(p) {
    if (p.step === 'list') return this.list(p.files || []);
    const t = this.byPath.get(p.path); if (!t) return;
    t.orders[p.step] = { k: (this.counted[p.step] = (this.counted[p.step] || 0) + 1), of: p.total };
    let { use, top } = t.live;
    if (p.step === 'read') { use = p.use === 'skip' ? 'left_out' : p.use === 'failed' ? 'failed' : p.use === 'about' ? 'about' : 'read'; top = use === 'about' ? 1 : 0; }
    else if (p.step === 'words') { use = 'words'; top = Math.max(top, 1); }
    else if (p.step === 'convert') { if (p.use === 'failed') use = 'failed'; else { use = 'converted'; top = 2; } }
    if (use !== t.live.use || top !== t.live.top) t.live = { use, top, from: t.live.top, since: now() };
    this.changed();
  }

  /**
   * The project as project.json gives it (projectTree): what each file became and how far up it came. Lays out the
   * new project, grouped by the document each file went into, and works out the steps the replay plays.
   * leftOut names each reason a file was left out: { group: [title, why] }.
   */
  finish(project, { leftOut = {} } = {}) {
    const nodes = [], walk = (n) => { if (n.type === 'file' || n.use) nodes.push(n); else (n.children || []).forEach(walk); };
    walk(project.tree);
    // Shown before? Keep the old layout, so nothing jumps. Otherwise, lay it out now.
    if (!this.tiles.length || nodes.some((n) => !this.byPath.has(n.type === 'folder' ? n.path.replace(/\/+$/, '') : n.path)))
      this.list(nodes.map((n) => ({ path: n.path, size: n.size, use: n.use, group: n.group, language: n.language, ...(n.type === 'folder' && { folder: n.path }) })));
    this.name = project.title || '';
    const appFile = project.documents?.find((d) => d.kind === 'app')?.file || '', fromApp = new Map();
    project.documents?.find((d) => d.kind === 'app')?.from.forEach((p, i) => fromApp.set(p, i));
    for (const n of nodes) {
      const t = this.byPath.get(n.type === 'folder' ? n.path.replace(/\/+$/, '') : n.path); if (!t) continue;
      Object.assign(t, { use: n.use || 'left_out', language: n.language || t.language, group: n.group || '', into: n.document || '', why: n.why || '', files: n.type === 'folder' ? n.files || t.files : t.files,
        lines: n.lexical?.lines.code || 0, defines: n.lexical?.defines.length || 0, final: Math.max(0, LAYERS.findIndex((l) => l.name === n.layer)) });
    }
    // The replay: the order things happened in when the project was brought, or the order bringProject works in.
    const by = (list, key) => list.sort((a, b) => (a.orders[key]?.k ?? 1e9) - (b.orders[key]?.k ?? 1e9) || (a.path < b.path ? -1 : 1));
    const all = this.tiles, sorted = all.filter((t) => t.use === 'left_out' && !t.orders.read), read = by(all.filter((t) => !sorted.includes(t)), 'read');
    const worded = by(all.filter((t) => t.final >= 1 && t.use !== 'about'), 'words'), converted = by(all.filter((t) => t.use === 'converted' || (t.use === 'failed' && t.final >= 1)), 'convert');
    const app = all.filter((t) => t.final === 3).sort((a, b) => (fromApp.get(a.path) ?? 1e9) - (fromApp.get(b.path) ?? 1e9));
    for (const t of all) t.steps = [{ at: 0, use: 'waiting', top: 0 }];
    sorted.forEach((t, i) => t.steps.push({ at: at('list', i + 1, sorted.length), use: 'left_out', top: 0 }));
    read.forEach((t, i) => {
      const x = at('read', i + 1, read.length);
      if (t.use === 'about') t.steps.push({ at: x, use: 'about', top: 1 });
      else if (t.use === 'left_out') t.steps.push({ at: x, use: 'read', top: 0 }, { at: PHASES.read[1], use: 'left_out', top: 0 });
      else if (t.use === 'failed' && t.final === 0) t.steps.push({ at: x, use: 'failed', top: 0 });
      else t.steps.push({ at: x, use: 'read', top: 0 });
    });
    worded.forEach((t, i) => t.steps.push({ at: at('words', i + 1, worded.length), use: 'words', top: 1 }));
    converted.forEach((t, i) => t.steps.push({ at: at('convert', i + 1, converted.length), ...(t.use === 'failed' ? { use: 'failed', top: 1 } : { use: 'converted', top: 2 }) }));
    app.forEach((t, i) => t.steps.push({ at: at('app', i + 1, app.length), use: 'converted', top: 3 }));
    for (const t of all) { t.steps.sort((a, b) => a.at - b.at); t.live = { use: t.use, top: t.final ?? 0, from: t.live.top, since: t.final !== t.live.top ? now() : t.live.since }; }
    // The new project: each document with the files it was made from, then what was read as words, then the rest.
    const groups = new Map(), group = (key, title, kind) => { if (!groups.has(key)) groups.set(key, { key, title, kind, kids: [] }); return groups.get(key); };
    for (const d of project.documents || []) group(`doc:${d.file}`, d.file, d.kind === 'app' ? 'app' : 'document');
    for (const t of all) {
      const g = t.into ? group(`doc:${t.into}`, t.into, t.into === appFile ? 'app' : 'document')
        : t.use === 'words' ? group(`words:${t.language}`, `${t.language || 'Code'}, read as words`, 'words')
          : t.use === 'about' ? group('about', OUTCOMES.about, 'about') : t.use === 'failed' ? group('failed', OUTCOMES.failed, 'failed')
            : group(`left:${t.group}`, `Left out: ${leftOut[t.group]?.[0] || t.group || 'other files'}`, 'left_out');
      g.kids.push({ tile: t, weight: t.weight });
    }
    const root = { name: '', path: '', kids: [...groups.values()].filter((g) => g.kids.length).map((g) => ({ ...g, name: g.title, path: g.key })) };
    sum(root); this.groups = []; lay(root, { x: 0, y: 0, w: SIZE, h: SIZE }, 0, this.groups, 'neu');
    this.done = true; this.changed();
  }

  /** Where a tile is at moment t of the replay (0 to 1): { use, top, from, since }, since being when it got there. */
  static stateAt(tile, t) {
    let s = tile.steps[0] || { at: 0, use: tile.use, top: tile.final ?? 0 }, from = 0, since = 0;
    for (const x of tile.steps) { if (x.at > t) break; if (x.top !== s.top) { from = s.top; since = x.at; } else if (x.use !== s.use) since = x.at; s = x; }
    return { use: s.use, top: s.top, from, since };
  }

  /** How many files have reached each layer: [files, words, meaning, app]. state gives where each tile is. */
  reached(state) {
    const n = [0, 0, 0, 0];
    for (const t of this.tiles) { const s = state(t), c = t.folder ? t.files : 1; for (let k = 0; k <= s.top; k++) n[k] += c; }
    return n;
  }
}

/** Easing for things that move: they start quickly and settle. */
export const ease = (x) => 1 - (1 - clamp(x, 0, 1)) ** 3;
/** A rectangle between two others: for the old project turning into the new one. */
export const between = (a, b, s) => (!b || s <= 0 ? a : !a || s >= 1 ? b : { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s, w: a.w + (b.w - a.w) * s, h: a.h + (b.h - a.h) * s });
/** How tall a file stands on its top layer: by its lines of code, or by its size before they are counted. */
export const heightOf = (t) => (t.folder ? 0 : 8 + Math.min(TALLEST - 8, 30 * Math.log10(1 + (t.lines || Math.round((t.size || 0) / 32)))));

/**
 * The camera. yaw turns the scene round, tilt (in radians above the horizon) looks down on it; flat looks straight
 * down on one layer. Fits SIZE by SIZE planes, layers of them, into width by height, leaving left free on the left
 * for the names of the layers. Gives project(x, y, z), unproject(sx, sy, z), plane(z) (the transform that draws a
 * plane at height z), toward (how near a point on the ground is) and scale.
 */
export function camera({ yaw = -0.62, tilt = 0.55, width, height, layers = 4, flat = false, left = 0, margin = 14 }) {
  if (flat) {
    const scale = Math.max(Math.min((width - 2 * margin) / SIZE, (height - 2 * margin) / SIZE), 1e-3), ox = (width - SIZE * scale) / 2, oy = (height - SIZE * scale) / 2;
    return { flat, scale, yaw: 0, tilt: Math.PI / 2, z: () => 0,
      project: (x, y) => [ox + x * scale, oy + y * scale], unproject: (sx, sy) => [(sx - ox) / scale, (sy - oy) / scale], plane: () => [scale, 0, 0, scale, ox, oy], toward: (x, y) => y };
  }
  const cos = Math.cos(yaw), sin = Math.sin(yaw), up = Math.sin(tilt), side = Math.cos(tilt), stack = (layers - 1) * GAP + TALLEST * 0.6, d = SIZE * Math.SQRT2;
  const scale = Math.max(Math.min((width - left - 2 * margin) / d, (height - 2 * margin) / (d * up + stack * side)), 1e-3);
  const cx = left + (width - left) / 2, cy = height / 2 + (stack / 2) * side * scale, h = SIZE / 2;
  const z = (k) => k * GAP;
  const project = (x, y, zz = 0) => { const u = x - h, v = y - h; return [cx + scale * (u * cos - v * sin), cy + scale * ((u * sin + v * cos) * up - zz * side)]; };
  const unproject = (sx, sy, zz = 0) => { const xr = (sx - cx) / scale, yr = ((sy - cy) / scale + zz * side) / up; return [h + xr * cos + yr * sin, h - xr * sin + yr * cos]; };
  // x, y on the plane to the screen: [a, b, c, d, e, f] as canvas setTransform takes them.
  const plane = (zz = 0) => { const [e, f] = project(0, 0, zz); return [scale * cos, scale * sin * up, -scale * sin, scale * cos * up, e, f]; };
  const toward = (x, y) => (x - h) * sin + (y - h) * cos;
  return { flat, scale, yaw, tilt, z, project, unproject, plane, toward, cos, sin };
}
