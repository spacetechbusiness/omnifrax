// The Omni layers, drawn: a project brought into Omnifrax as a 2D map of its files, as 3D layers (files, words,
// meaning, app), as a 4D replay of the migration in time, and in 5D, where the old project's folders turn into the
// documents Omnifrax made of it. Live while a project is brought. omni-scene.js lays it out; this draws it on a canvas.
import { React } from './omnifrax_frontend.js';
import { OmniScene, LAYERS, OUTCOMES, SIZE, HEADER, camera, ease, between, heightOf } from './omni-scene.js';

const { createElement: h, Fragment, useEffect, useRef, useState } = React;
export { OmniScene };

const VIEWS = [['2d', '2D map'], ['3d', '3D layers'], ['4d', '4D replay'], ['5d', '5D old → new']];
const ABOUT = {
  '2d': 'Every file of the project in its folders, sized by how large it is and coloured by what it became.',
  '3d': 'The four layers of a migration, from the old files at the bottom to the app at the top. A file shows on each layer it reached, and stands as tall as its lines of code on the last one. Drag it, or use the arrow keys, to turn it.',
  '4d': 'The migration again, in time: files rise through the layers as they are read, read as words, converted and put together. Play it, or move through it.',
  '5d': 'The old project turning into the new one: from its folders to the documents Omnifrax made of it, while it rises through the layers in time.',
};
const FLIGHT_T = 0.03, FLIGHT_MS = 560, REPLAY_MS = 9000, MORPH_MS = 2600, FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const many = (n, one, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
const phaseAt = (t) => (t <= 0 ? 'The files, listed' : t < 0.06 ? 'Sorting the files' : t < 0.4 ? 'Reading' : t < 0.62 ? 'Reading each file as words' : t < 0.9 ? 'Converting' : t < 1 ? 'Putting the app together' : 'Done');
const kb = (n) => (n < 1024 ? many(n, 'byte') : n < 1048576 ? `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB` : `${(n / 1048576).toFixed(1)} MB`);

/** The colours, from the page's own: the studio sets them, light and dark. */
function colorsOf(el) {
  const cs = getComputedStyle(el), v = (n, d) => cs.getPropertyValue(n).trim() || d;
  const c = { ink: v('--ink', '#14212b'), soft: v('--soft', '#52616d'), line: v('--line', '#d3dbe1'), back: v('--back', '#fbfcfc'), panel: v('--panel', '#eef3f3'),
    converted: v('--of-converted', '#257de0'), words: v('--of-words', '#f47230'), about: v('--of-about', '#00b894'), left_out: v('--of-left', '#b9c3ca'), failed: v('--of-failed', '#dc3c3d'), read: v('--of-read', '#dfe6ea') };
  c.shade = {}; for (const k of ['converted', 'words', 'about', 'left_out', 'failed', 'read']) c.shade[k] = [darker(c[k], 0.8), darker(c[k], 0.64)];
  return c;
}
function darker(hex, k) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
  const n = parseInt(m[1], 16), part = (s) => Math.round(((n >> s) & 255) * k);
  return `rgb(${part(16)}, ${part(8)}, ${part(0)})`;
}
/** text cut to fit width, with … at the end. */
function fit(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let a = 0, b = text.length;
  while (a < b) { const m = (a + b + 1) >> 1; if (ctx.measureText(`${text.slice(0, m)}…`).width <= width) a = m; else b = m - 1; }
  return a ? `${text.slice(0, a)}…` : '';
}

/** Draws the scene as o describes it, and gives what was drawn, to find what is under the pointer. */
function paint(ctx, o) {
  const { scene, view, size: { w: W, h: H, dpr }, colors: c } = o, screen = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  screen(); ctx.clearRect(0, 0, W, H); ctx.textBaseline = 'alphabetic';
  if (!scene?.tiles.length) { ctx.fillStyle = c.soft; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(scene ? 'Opening the project…' : '', W / 2, H / 2); return null; }
  const flat = view === '2d', replay = scene.done && (view === '4d' || view === '5d'), ms = performance.now();
  // Room on the left for the names of the layers: less on a phone, where they are written smaller.
  const left = flat ? 0 : W >= 520 ? 104 : 80, cam = camera({ yaw: o.yaw, tilt: o.tilt, width: W, height: H, flat, left });
  const morph = view === '5d' ? smooth(o.s) : 0, rectOf = (t) => (morph ? between(t.old, t.neu, morph) : t.old);
  const states = new Map(); let moving = false;
  for (const t of scene.tiles) {
    const st = replay ? OmniScene.stateAt(t, o.t) : t.live;
    const p = o.reduced ? 1 : replay ? clamp((o.t - st.since) / FLIGHT_T, 0, 1) : clamp((ms - st.since) / FLIGHT_MS, 0, 1);
    states.set(t, { use: st.use, top: st.top, from: st.from, p }); if (p < 1) moving = true;
  }
  const g = 1 / cam.scale, plane = (z) => { const [a, b, cc, d, e, f] = cam.plane(z); ctx.setTransform(a * dpr, b * dpr, cc * dpr, d * dpr, e * dpr, f * dpr); };
  const tile = (r, use, alpha = 1) => {
    if (!r || r.w <= 2.2 * g || r.h <= 2.2 * g) return;
    // Waiting to be read: an outline. Read and being sorted: a light fill inside the outline.
    if (use === 'read') { ctx.globalAlpha = alpha; ctx.fillStyle = c.read; ctx.fillRect(r.x + g, r.y + g, r.w - 2 * g, r.h - 2 * g); }
    if (use === 'waiting' || use === 'read') { ctx.globalAlpha = 0.75 * alpha; ctx.strokeStyle = c.soft; ctx.lineWidth = g; ctx.strokeRect(r.x + 1.5 * g, r.y + 1.5 * g, r.w - 3 * g, r.h - 3 * g); ctx.globalAlpha = 1; return; }
    ctx.globalAlpha = alpha; ctx.fillStyle = c[use] || c.read; ctx.fillRect(r.x + g, r.y + g, r.w - 2 * g, r.h - 2 * g); ctx.globalAlpha = 1;
    // A file that couldn't be read or converted is marked with a cross, not by its colour alone.
    if (use === 'failed' && alpha === 1 && r.w > 8 * g && r.h > 8 * g) {
      const s = Math.min(r.w, r.h) * 0.3, x = r.x + r.w / 2, y = r.y + r.h / 2;
      ctx.strokeStyle = c.back; ctx.lineWidth = 2 * g; ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke();
    }
  };
  const label = (text, x, y, width, color, font, align = 'left') => { ctx.font = font; const s = fit(ctx, text, width); if (!s) return; ctx.textAlign = align; ctx.fillStyle = color; ctx.fillText(s, x, y); };
  const boxesNow = morph >= 0.5 ? scene.groups : scene.boxes, boxAlpha = morph ? Math.abs(morph - 0.5) * 2 : 1;
  const boxes = (z, labels) => {
    if (boxAlpha < 0.05) return;
    plane(z); ctx.globalAlpha = boxAlpha; ctx.strokeStyle = c.line; ctx.lineWidth = g;
    for (const b of boxesNow) if (b.depth <= 2) ctx.strokeRect(b.rect.x + 0.5 * g, b.rect.y + 0.5 * g, b.rect.w - g, b.rect.h - g);
    ctx.globalAlpha = 1; if (!labels) return;
    // Names in the band at the top of each folder (or document, in the new project), where there is room for them.
    const band = HEADER * cam.scale; if (flat && band < 11) return;
    screen(); ctx.globalAlpha = boxAlpha; let n = 0;
    for (const b of boxesNow) {
      if (!b.header || b.depth > (flat ? 2 : 1) || n > (flat ? 60 : 24)) continue;
      const room = b.rect.w * cam.scale - 10; if (room < (flat ? 40 : 60)) continue;
      const [x, y] = flat ? cam.project(b.rect.x, b.rect.y) : cam.project(b.rect.x + 6, b.rect.y + HEADER * 0.75, z); n++;
      label(b.title, flat ? x + 5 : x, flat ? y + band / 2 + 4 : y, flat ? room : Math.min(room, 170), c.soft, `${b.depth === 1 ? 600 : 400} ${flat ? 11.5 : 11}px ${FONT}`);
    }
    ctx.globalAlpha = 1;
  };
  const reached = [0, 0, 0, 0];
  for (const t of scene.tiles) { const st = states.get(t), n = t.folder ? t.files : 1; for (let k = 0; k <= st.top; k++) reached[k] += n; }

  if (flat) {
    plane(0); ctx.fillStyle = c.panel; ctx.fillRect(0, 0, SIZE, SIZE);
    for (const t of scene.tiles) tile(rectOf(t), states.get(t).use);
    boxes(0, true);
    // A folder that was left out, such as node_modules, says what it is and how many files it holds.
    screen();
    for (const t of scene.tiles) {
      if (!t.folder) continue; const r = rectOf(t), w = r.w * cam.scale - 10; if (w < 50 || r.h * cam.scale < 30) continue;
      const [x, y] = cam.project(r.x, r.y);
      label(t.name, x + 6, y + 16, w, c.ink, `600 11.5px ${FONT}`); if (r.h * cam.scale > 44) label(many(t.files, 'file'), x + 6, y + 31, w, c.ink, `11px ${FONT}`);
    }
    if (o.hover) { const r = rectOf(o.hover); plane(0); ctx.strokeStyle = c.ink; ctx.lineWidth = 2 * g; ctx.strokeRect(r.x + g, r.y + g, r.w - 2 * g, r.h - 2 * g); }
    return { cam, states, rectOf, flat, moving, reached };
  }

  const zs = [0, 1, 2, 3].map(cam.z), rising = (st) => st.top !== st.from && st.p < 0.6;
  const prism = (r, z, hgt, use) => {
    const x0 = r.x + g, y0 = r.y + g, x1 = r.x + r.w - g, y1 = r.y + r.h - g; if (x1 - x0 < 0.5 * g || y1 - y0 < 0.5 * g) return;
    if (hgt > 0.5) {
      screen(); const P = (x, y, zz) => cam.project(x, y, zz), face = (a, b, shade) => {
        const [p1, p2, p3, p4] = [P(a[0], a[1], z), P(b[0], b[1], z), P(b[0], b[1], z + hgt), P(a[0], a[1], z + hgt)];
        ctx.fillStyle = shade; ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.closePath(); ctx.fill();
      };
      const [lit, dark] = c.shade[use] || c.shade.read;
      if (cam.cos > 0) face([x0, y1], [x1, y1], lit); else face([x0, y0], [x1, y0], lit);
      if (cam.sin > 0) face([x1, y0], [x1, y1], dark); else face([x0, y0], [x0, y1], dark);
    }
    plane(z + hgt); ctx.fillStyle = c[use] || c.read; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    if (use === 'failed' && x1 - x0 > 8 * g && y1 - y0 > 8 * g) { const s = Math.min(x1 - x0, y1 - y0) * 0.3, x = (x0 + x1) / 2, y = (y0 + y1) / 2; ctx.strokeStyle = c.back; ctx.lineWidth = 2 * g; ctx.beginPath(); ctx.moveTo(x - s, y - s); ctx.lineTo(x + s, y + s); ctx.moveTo(x + s, y - s); ctx.lineTo(x - s, y + s); ctx.stroke(); }
  };
  const tall = (t, st) => heightOf(t) * (o.reduced ? 1 : ease((st.p - 0.6) / 0.4));
  const standing = [[], [], [], []];
  for (let k = 0; k < 4; k++) {
    const z = zs[k];
    // Each layer above the first is a sheet of glass: what is below shows through it.
    plane(z); ctx.globalAlpha = k ? 0.34 : 1; ctx.fillStyle = c.panel; ctx.fillRect(-16, -16, SIZE + 32, SIZE + 32); ctx.globalAlpha = 1;
    ctx.strokeStyle = k ? c.soft : c.line; ctx.globalAlpha = k ? 0.55 : 1; ctx.lineWidth = g; ctx.strokeRect(-16, -16, SIZE + 32, SIZE + 32); ctx.globalAlpha = 1;
    if (k === 0) boxes(0, false);
    const here = standing[k];
    for (const t of scene.tiles) {
      const st = states.get(t), up = rising(st), rest = up ? st.from : st.top;
      if (k > rest) continue;
      if (k < rest || up) { plane(z); tile(rectOf(t), st.use, 0.36); continue; }
      if (st.top === 0) { plane(z); tile(rectOf(t), st.use); continue; }
      here.push(t);
    }
    if (k === 0) boxes(0, true);
    here.sort((a, b) => { const ra = rectOf(a), rb = rectOf(b); return cam.toward(ra.x + ra.w / 2, ra.y + ra.h / 2) - cam.toward(rb.x + rb.w / 2, rb.y + rb.h / 2); });
    for (const t of here) prism(rectOf(t), z, tall(t, states.get(t)), states.get(t).use);
    // Files on their way up from this layer: a tile in the air, with a trail of light behind it.
    for (const t of scene.tiles) {
      const st = states.get(t); if (!rising(st)) continue;
      const zf = zs[st.from] + (zs[st.top] - zs[st.from]) * ease(st.p / 0.6); if (zf < z || (k < 3 && zf >= zs[k + 1])) continue;
      const r = rectOf(t), cx = r.x + r.w / 2, cy = r.y + r.h / 2, [ax, ay] = cam.project(cx, cy, zs[st.from]), [bx, by] = cam.project(cx, cy, zf);
      screen(); ctx.globalAlpha = 0.55 * (1 - st.p); ctx.strokeStyle = c[st.use] || c.read; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.globalAlpha = 1;
      plane(zf); tile(r, st.use, 0.95);
    }
    // The layer's name, and how many files reached it.
    screen(); const corners = [[0, 0], [SIZE, 0], [0, SIZE], [SIZE, SIZE]].map(([x, y]) => cam.project(x, y, z)), lm = corners.reduce((a, b) => (b[0] < a[0] ? b : a));
    const lx = left - 10, ly = lm[1];
    label(`${k + 1} ${LAYERS[k].title}`, lx, ly - 3, left - 12, c.ink, `650 ${left > 90 ? 13 : 12}px ${FONT}`, 'right');
    label(left > 90 ? many(reached[k], 'file') : reached[k].toLocaleString('en-US'), lx, ly + 12, left - 12, c.soft, `12px ${FONT}`, 'right');
    ctx.globalAlpha = 0.6; ctx.strokeStyle = c.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left - 6, ly); ctx.lineTo(lm[0] - 4, ly); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (o.hover && states.get(o.hover)) {
    const st = states.get(o.hover), r = rectOf(o.hover), z = zs[st.top] + (st.top ? tall(o.hover, st) : 0);
    plane(z); ctx.strokeStyle = c.ink; ctx.lineWidth = 2 * g; ctx.strokeRect(r.x + g, r.y + g, r.w - 2 * g, r.h - 2 * g);
  }
  return { cam, states, rectOf, flat, moving, reached, tall };
}

/** The file under the pointer, at sx, sy on the canvas, in what was drawn last. */
function under(scene, drawn, sx, sy) {
  if (!drawn) return null;
  const { cam, states, rectOf, flat, tall } = drawn, inside = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (flat) { const [x, y] = cam.unproject(sx, sy); return scene.tiles.find((t) => inside(rectOf(t), x, y)) || null; }
  for (let k = 3; k >= 0; k--) {
    let best = null, near = -Infinity;
    for (const t of scene.tiles) {
      const st = states.get(t); if (st.top !== k || !k) continue;
      const [x, y] = cam.unproject(sx, sy, cam.z(k) + tall(t, st));
      if (inside(rectOf(t), x, y) && cam.toward(x, y) > near) { best = t; near = cam.toward(x, y); }
    }
    if (best) return best;
    const [x, y] = cam.unproject(sx, sy, cam.z(k)), on = scene.tiles.find((t) => states.get(t).top >= k && inside(rectOf(t), x, y));
    if (on) return on;
  }
  return null;
}

/** What a file is, in words, for the box that follows the pointer. */
function about(t, st) {
  const facts = [t.language, t.folder ? `${many(t.files, 'file')}, not read` : t.lines ? many(t.lines, 'line') + ' of code' : t.size ? kb(t.size) : '', t.defines ? `defines ${t.defines}` : ''].filter(Boolean).join(' · ');
  return { path: t.path + (t.folder ? '/' : ''), became: OUTCOMES[st.use] + (st.use === 'converted' && t.into ? `, into ${t.into}` : ''), facts, why: st.use === 'converted' ? '' : t.why, layer: `Reached layer ${st.top + 1} of 4: ${LAYERS[st.top].title.toLowerCase()}` };
}

/**
 * The Omni layers of a project. scene is an OmniScene, fed while the project is brought; project is its project.json,
 * once it is made, and text its tree as text: both give the same as the picture, in words and in a table.
 */
export function OmniLayers({ scene, project, text }) {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [view, setView] = useState('3d'), [t, setT] = useState(1), [s, setS] = useState(1), [playing, setPlaying] = useState(false), [tip, setTip] = useState(null), [, setSeen] = useState(0);
  const box = useRef(null), canvas = useRef(null), raf = useRef(0), drag = useRef(null), o = useRef({ yaw: -0.62, tilt: 0.55 });
  // What the next frame draws. While it plays, the frames move time on themselves, so the state doesn't hold it back.
  Object.assign(o.current, { scene, view, playing, reduced });
  if (!playing) o.current.t = t;
  if (!o.current.morphing) o.current.s = s;
  const done = !!scene?.done;
  const frame = (ms) => {
    raf.current = 0; const x = o.current, el = canvas.current;
    if (!el || !x.size || !x.colors) return;
    const dt = x.last ? Math.min(ms - x.last, 100) : 16; x.last = ms;
    if (x.playing) { x.t = Math.min(1, x.t + dt / REPLAY_MS); setT(x.t); if (x.t >= 1) { x.playing = false; setPlaying(false); } }
    if (x.morphing) { x.s = Math.min(1, x.s + dt / MORPH_MS); setS(x.s); if (x.s >= 1) x.morphing = false; }
    x.ctx ||= el.getContext('2d'); x.drawn = paint(x.ctx, x);
    if (x.drawn?.moving || x.playing || x.morphing) raf.current = requestAnimationFrame(frame); else x.last = 0;
  };
  const request = () => { if (!raf.current && typeof requestAnimationFrame !== 'undefined') raf.current = requestAnimationFrame(frame); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Drawn again when the scene changes: it changes with every file while a project is brought.
  useEffect(() => {
    if (!scene) return undefined; let count = scene.tiles.length, was = scene.done;
    return scene.on(() => { request(); if (scene.tiles.length !== count || scene.done !== was) { count = scene.tiles.length; was = scene.done; setSeen((n) => n + 1); } });
  }, [scene]);
  useEffect(() => {
    const el = box.current, cv = canvas.current; if (!el || !cv) return undefined;
    const size = () => {
      const w = Math.max(el.clientWidth, 200), hh = Math.round(view === '2d' ? Math.min(w, 560) : clamp(w * 0.8, 300, 620)), dpr = Math.min(globalThis.devicePixelRatio || 1, 2.5);
      cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); cv.style.height = `${hh}px`; o.current.size = { w, h: hh, dpr }; o.current.ctx = null; request();
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null; ro?.observe(el); size();
    return () => ro?.disconnect();
  }, [view]);
  useEffect(() => {
    const read = () => { if (canvas.current) { o.current.colors = colorsOf(canvas.current); request(); } };
    read(); const mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: dark)') : null;
    mq?.addEventListener?.('change', read); return () => mq?.removeEventListener?.('change', read);
  }, []);
  useEffect(() => { request(); }, [view, t, s, playing, scene, tip]);

  const choose = (v) => {
    setView(v); setTip(null); setPlaying(false); o.current.morphing = false; o.current.hover = null;
    if (v === '4d') { setT(0); o.current.t = 0; if (!reduced) setPlaying(true); }
    else if (v === '5d') { setT(1); o.current.t = 1; setS(reduced ? 1 : 0); o.current.s = reduced ? 1 : 0; o.current.morphing = !reduced; }
    else { setT(1); o.current.t = 1; }
  };
  const play = () => { if (playing) return setPlaying(false); if (t >= 1) { setT(0); o.current.t = 0; } setPlaying(true); };
  const turn = (dy, dt) => { o.current.yaw += dy; o.current.tilt = clamp(o.current.tilt + dt, 0.18, 1.45); setTip(null); request(); };
  const point = (e, tap) => {
    const r = canvas.current.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top, hit = under(scene, o.current.drawn, sx, sy);
    if (o.current.hover !== hit) { o.current.hover = hit; request(); }
    if (!hit) return setTip(null);
    const st = o.current.drawn.states.get(hit), w = r.width;
    setTip({ ...about(hit, st), x: Math.max(4, Math.min(sx + 14, w - 284)), y: sy > r.height - 130 ? Math.max(4, sy - 118) : sy + 16, tap });
  };
  const handlers = {
    onPointerDown: (e) => { if (view === '2d') return; drag.current = { x: e.clientX, y: e.clientY, yaw: o.current.yaw, tilt: o.current.tilt, moved: false, id: e.pointerId }; },
    onPointerMove: (e) => {
      const d = drag.current;
      if (d) {
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.abs(dx) + Math.abs(dy) > 5) { d.moved = true; e.currentTarget.setPointerCapture?.(d.id); setTip(null); }
        if (d.moved) { o.current.yaw = d.yaw + dx * 0.008; if (e.pointerType === 'mouse') o.current.tilt = clamp(d.tilt - dy * 0.005, 0.18, 1.45); request(); }
        return;
      }
      if (e.pointerType === 'mouse') point(e, false);
    },
    onPointerUp: (e) => { const d = drag.current; drag.current = null; if (!d || !d.moved) point(e, true); },
    onPointerCancel: () => { drag.current = null; },
    onPointerLeave: (e) => { if (e.pointerType === 'mouse' && !drag.current) { o.current.hover = null; setTip(null); request(); } },
    onKeyDown: (e) => {
      if (view === '2d') return;
      const keys = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.06], ArrowDown: [0, -0.06] }, k = keys[e.key];
      if (k) { e.preventDefault(); turn(...k); } else if (e.key === 'Home') { e.preventDefault(); o.current.yaw = -0.62; o.current.tilt = 0.55; request(); } else if (e.key === 'Escape') setTip(null);
    },
  };
  const live = scene && !done, n = (k) => (o.current.drawn?.reached || [0, 0, 0, 0])[k];
  const summary = !scene?.tiles.length ? 'The Omni layers of the project, once its files are listed.'
    : `The Omni layers of ${scene.name || 'the project'}, as ${VIEWS.find(([v]) => v === view)[1]}: ${many(n(0), 'file')}. ${n(1)} reached the words layer, ${n(2)} the meaning layer and ${n(3)} the app.${live ? ' It is still being brought.' : ''}`;
  const legend = ['converted', 'words', 'about', 'left_out', 'failed', ...(live || ((view === '4d' || view === '5d') && t < 1) ? ['read', 'waiting'] : [])];
  const languages = project?.languages || [];
  return h('section', { className: 'omni', 'aria-labelledby': 'omni-title' },
    h('h3', { id: 'omni-title' }, 'Omni layers'),
    h('div', { className: 'row views', role: 'group', 'aria-label': 'How to see it' }, VIEWS.map(([v, name]) => h('button', { key: v, type: 'button', className: 'quiet', 'aria-pressed': view === v, disabled: (v === '4d' || v === '5d') && !done, title: (v === '4d' || v === '5d') && !done ? 'Once the project is brought' : undefined, onClick: () => choose(v) }, name))),
    h('div', { className: 'omni-stage', ref: box },
      h('canvas', { ref: canvas, tabIndex: 0, role: 'img', 'aria-label': summary, 'aria-describedby': 'omni-about', 'data-omni': view, 'data-done': done ? 'yes' : 'no', className: view === '2d' ? 'flat' : 'deep', ...handlers }),
      tip && h('div', { className: 'tip', 'aria-hidden': true, style: { left: `${tip.x}px`, top: `${tip.y}px` } }, h('code', null, tip.path), h('strong', null, tip.became), tip.facts && h('span', null, tip.facts), tip.why && h('span', { className: 'soft' }, tip.why), view !== '2d' && h('span', { className: 'soft' }, tip.layer))),
    view !== '2d' && h('div', { className: 'row turn', role: 'group', 'aria-label': 'Turn the layers' },
      h('button', { type: 'button', className: 'quiet', onClick: () => turn(-0.3, 0), 'aria-label': 'Turn left' }, '⟲'), h('button', { type: 'button', className: 'quiet', onClick: () => turn(0.3, 0), 'aria-label': 'Turn right' }, '⟳'),
      h('button', { type: 'button', className: 'quiet', onClick: () => turn(0, 0.12), 'aria-label': 'Look from higher' }, '▲'), h('button', { type: 'button', className: 'quiet', onClick: () => turn(0, -0.12), 'aria-label': 'Look from lower' }, '▼'),
      h('button', { type: 'button', className: 'quiet', onClick: () => { o.current.yaw = -0.62; o.current.tilt = 0.55; setTip(null); request(); } }, 'Reset')),
    (view === '4d' || view === '5d') && done && h('div', { className: 'row time' },
      h('button', { type: 'button', className: 'quiet', onClick: play, 'aria-label': playing ? 'Pause' : 'Play the migration' }, playing ? '❚❚ Pause' : '▶ Play'),
      h('label', { className: 'slide' }, h('span', null, 'When: ', h('strong', null, phaseAt(t))), h('input', { type: 'range', min: 0, max: 1000, step: 1, value: Math.round(t * 1000), 'aria-valuetext': phaseAt(t), onChange: (e) => { setPlaying(false); setT(+e.target.value / 1000); } }))),
    view === '5d' && done && h('div', { className: 'row time' },
      h('label', { className: 'slide' }, h('span', null, s < 0.5 ? 'The old project, in its folders' : 'The new one, by what each file became'), h('input', { type: 'range', min: 0, max: 1000, step: 1, value: Math.round(s * 1000), 'aria-valuetext': s < 0.5 ? 'Old project' : 'New Omnifrax documents', onChange: (e) => { o.current.morphing = false; setS(+e.target.value / 1000); } }))),
    h('ul', { className: 'legend', 'aria-label': 'What the colours mean' }, legend.map((k) => h('li', { key: k }, h('i', { className: `sw sw-${k}`, 'aria-hidden': true }), OUTCOMES[k])), view !== '2d' && h('li', { className: 'soft' }, 'Height: lines of code')),
    h('p', { id: 'omni-about', className: 'soft' }, ABOUT[view]),
    (text || languages.length > 0) && h('details', null, h('summary', null, 'The same, as text and a table'),
      languages.length > 0 && h('div', { className: 'scroll' }, h('table', { className: 'langs' }, h('caption', null, 'Languages'),
        h('thead', null, h('tr', null, ['Language', 'Files', 'Converted', 'Read as words', 'Left out', 'Lines of code', 'Defines'].map((x) => h('th', { key: x, scope: 'col' }, x)))),
        h('tbody', null, languages.map((l) => h('tr', { key: l.language }, h('td', null, l.language), ...[l.files, l.converted, l.words, l.left_out, l.code, l.defines].map((v, i) => h('td', { key: i, className: 'num' }, (v || 0).toLocaleString('en-US')))))))),
      text && h('pre', { className: 'code', tabIndex: 0, 'aria-label': 'Every file, as a tree' }, text)));
}
