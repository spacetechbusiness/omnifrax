// A small zip writer with no dependencies. Files are stored as they are, which every zip tool can open.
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
