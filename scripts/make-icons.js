// Draws the Omnifrax mark as PNG icons for phones, tablets and desktops (docs/icons). No libraries: each pixel is
// worked out from the shapes, with soft edges, and the PNG is packed with Node's own zlib.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ICON_SVG } from '../src/build/pwa.js';

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8); out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) { raw[y * (size * 4 + 1)] = 0; for (let x = 0; x < size; x++) { const [r, g, b, a] = pixel((x + 0.5) / size, (y + 0.5) / size, 1 / size); raw.set([r, g, b, a], y * (size * 4 + 1) + 1 + x * 4); } }
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 6; // 8 bits, RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
const cover = (d, px) => Math.min(1, Math.max(0, 0.5 - d / px)); // how much of a pixel a shape at signed distance d covers
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const TEAL = [11, 97, 86], DEEP = [4, 52, 61], WHITE = [255, 255, 255], GLOW = [127, 230, 255];

/** The mark: a ring (the app), a dot inside (the person), and a small arc of light (the many devices). */
function mark(x, y, px, { round = true, scale = 1 } = {}) {
  const cx = (x - 0.5) / scale, cy = (y - 0.5) / scale, p = px / scale;
  // a square with round corners: inside it the distance is below zero
  const square = round ? Math.hypot(Math.max(Math.abs(x - 0.5) - 0.28, 0), Math.max(Math.abs(y - 0.5) - 0.28, 0)) - 0.22 : -1;
  const back = cover(square, px);
  let c = mix(TEAL, DEEP, Math.min(1, Math.max(0, (x + y) / 2)));
  const r = Math.hypot(cx, cy), ring = Math.abs(r - 0.25) - 0.06, dot = Math.hypot(cx - 0.0, cy - 0.0) - 0.075;
  const ang = Math.atan2(cy, cx), arc = Math.abs(r - 0.36) - 0.022, onArc = ang > -2.6 && ang < -0.55;
  c = mix(c, GLOW, cover(onArc ? arc : 1, p) * 0.95);
  c = mix(c, WHITE, Math.max(cover(ring, p), cover(dot, p)));
  return [...c.map(Math.round), Math.round(255 * back)];
}

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
mkdirSync(at('docs/icons'), { recursive: true });
for (const size of [32, 180, 192, 512]) writeFileSync(at(`docs/icons/icon-${size}.png`), png(size, (x, y, px) => mark(x, y, px)));
// Maskable: the background fills the square and the mark sits inside the middle 80%, as Android crops it to a shape.
writeFileSync(at('docs/icons/icon-maskable-512.png'), png(512, (x, y, px) => mark(x, y, px, { round: false, scale: 0.8 })));
writeFileSync(at('docs/icons/icon.svg'), ICON_SVG);
