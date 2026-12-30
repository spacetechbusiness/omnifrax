// A small zip writer and reader with no dependencies. Files are written as they are, which every zip tool can open.
// The reader also opens packed (deflated) files, the kind GitHub and most zip tools make.
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** zip({ 'folder/file.txt': 'text or bytes' }) gives the bytes of a zip file. */
export function zip(files, { at = new Date() } = {}) {
  const enc = new TextEncoder(), parts = [], list = []; let offset = 0;
  const time = (at.getHours() << 11) | (at.getMinutes() << 5) | (at.getSeconds() >> 1), date = ((Math.max(1980, at.getFullYear()) - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate();
  const block = (size, ...fields) => { const v = new DataView(new ArrayBuffer(size)); let p = 0; for (const [bytes, n] of fields) { if (bytes === 4) v.setUint32(p, n, true); else v.setUint16(p, n, true); p += bytes; } return new Uint8Array(v.buffer); };
  const add = (b) => { parts.push(b); offset += b.length; };
  for (const [path, content] of Object.entries(files)) {
    if (/^\/|\\|(^|\/)\.\.(\/|$)|\0/.test(path)) throw new Error(`${path} can't go in a zip`);
    const name = enc.encode(path), data = typeof content === 'string' ? enc.encode(content) : content, crc = crc32(data), start = offset;
    const same = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, crc], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    add(block(30, [4, 0x04034b50], ...same)); add(name); add(data);
    list.push([block(46, [4, 0x02014b50], [2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, start]), name]);
  }
  const start = offset; for (const [head, name] of list) { add(head); add(name); }
  add(block(22, [4, 0x06054b50], [2, 0], [2, 0], [2, list.length], [2, list.length], [4, offset - start], [4, start], [2, 0]));
  const out = new Uint8Array(offset); let p = 0; for (const b of parts) { out.set(b, p); p += b.length; } return out;
}

const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** The files in a zip, from the list at its end: [{ path, size, packed, method, at, locked }]. Nothing is unpacked here. */
export function zipEntries(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = view(b), out = [], names = new TextDecoder();
  let end = -1; for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Error('This isn\'t a .zip file, or it is damaged');
  const count = v.getUint16(end + 10, true), start = v.getUint32(end + 16, true);
  if (count === 0xffff || start === 0xffffffff) throw new Error('This .zip file is too large to open here. Unpack it and open the folder');
  for (let i = 0, p = start; i < count; i++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new Error('This .zip file is damaged');
    const n = v.getUint16(p + 28, true), more = v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    out.push({ path: names.decode(b.subarray(p + 46, p + 46 + n)), method: v.getUint16(p + 10, true), packed: v.getUint32(p + 20, true), size: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true), locked: !!(v.getUint16(p + 8, true) & 1) });
    p += 46 + n + more;
  }
  return out;
}
/** Unpacks deflated bytes in the browser, or in Node 20.12 and newer. No more than `limit` bytes come out. */
export async function inflateRaw(data, limit) {
  if (typeof DecompressionStream !== 'function') throw new Error('This browser can\'t unpack .zip files. Unpack it and open the folder instead');
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > limit) { await reader.cancel(); throw new Error('it is too large once unpacked'); } parts.push(value); }
  const out = new Uint8Array(size); let p = 0; for (const x of parts) { out.set(x, p); p += x.length; } return out;
}
/** The bytes of one file in a zip, from an entry zipEntries gave. inflate(bytes, limit) unpacks a deflated file. */
export async function unzipEntry(bytes, entry, { inflate = inflateRaw, limit = 4_000_000 } = {}) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), v = view(b), at = entry.at;
  if (entry.locked) throw new Error('it is locked with a password');
  if (at + 30 > b.length || v.getUint32(at, true) !== 0x04034b50) throw new Error('the .zip file is damaged');
  const from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
  if (from + entry.packed > b.length) throw new Error('the .zip file is damaged');
  const data = b.subarray(from, from + entry.packed);
  if (entry.method === 0) { if (data.length > limit) throw new Error('it is too large'); return data; }
  if (entry.method === 8) return inflate(data, limit);
  throw new Error('it is packed in a way Omnifrax can\'t open');
}
