// HTML and SQL to the screens and data of an Omnifrax document.
import { JavaScript } from './javascript.js';

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' ')), RAW = new Set(['script', 'style', 'textarea', 'title']);
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', euro: '€', pound: '£', hellip: '…', mdash: ', ', ndash: '-', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', times: '×', middot: '·', bull: '•', rarr: '→', larr: '←' };
const plain = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (a, n) => n[0] === '#' ? String.fromCodePoint(Math.min(0x10ffff, /x/i.test(n[1]) ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10)) || 32) : NAMED[n.toLowerCase()] ?? a);
const tidy = (s) => plain(s).replace(/\s+/g, ' ').trim();
const idOf = (t) => (String(t).normalize('NFKD').replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'n$1') || 'field').slice(0, 45);

/** A forgiving HTML reader: a tree of { tag, attrs, kids, line } and text. */
export function readHtml(src) {
  const root = { tag: '#root', attrs: {}, kids: [], line: 1 }, stack = [root]; let line = 1, at = 0; const top = () => stack.at(-1), text = (s) => { if (s) top().kids.push({ text: s, line }); };
  // A tag's name, its spaces, the names of its attributes and their bare values are each taken whole: (?=(x))\n takes
  // all of x and can't give part of it back. Taken in pieces, a tag that doesn't close as it should, as in
  // <x a="" ="">, was tried split every way its names can be split, which took minutes for one line.
  // Groups: 1 the name of a closing tag, 2 the name of a tag, 3 its attributes, 7 the / of one that closes itself.
  const re = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\?[\s\S]*?(?:\?>|$)|<\/([A-Za-z][\w:-]*)[^>]*>|<(?=([A-Za-z][\w:-]*))\2((?:(?=(\s+))\4|\/(?!>)|(?=([^\s"'<>/=]+))\5(?:\s*=\s*(?:"[^"]*"|'[^']*'|(?=([^\s"'>]+))\6))?)*)\s*(\/?)>/g;
  for (let m; (m = re.exec(src)); ) {
    text(src.slice(at, m.index)); line += (src.slice(at, m.index).match(/\n/g) || []).length; at = re.lastIndex;
    if (m[0].startsWith('<?')) root.kids.push({ tag: '?', attrs: {}, kids: [], line, code: m[0] });
    if (m[1]) { const n = m[1].toLowerCase(), k = stack.findLastIndex((x) => x.tag === n); if (k > 0) stack.length = k; }
    else if (m[2]) {
      const tag = m[2].toLowerCase(), attrs = {}; for (const a of m[3].matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attrs[a[1].toLowerCase()] ??= plain(a[2] ?? a[3] ?? a[4] ?? '');
      const shut = { li: ['li'], p: ['p'], tr: ['tr', 'td', 'th'], td: ['td', 'th'], th: ['td', 'th'], option: ['option'], dt: ['dt', 'dd'], dd: ['dt', 'dd'] }[tag] || (/^(div|section|h[1-6]|ul|ol|table|form|p|pre|header|footer|main|nav|article)$/.test(tag) ? ['p'] : []); while (shut.includes(top().tag)) stack.pop();
      const node = { tag, attrs, kids: [], line }; top().kids.push(node); if (RAW.has(tag) && !m[7]) { const end = new RegExp(`</${tag}\\s*>`, 'i').exec(src.slice(at)), stop = end ? at + end.index : src.length; node.raw = src.slice(at, stop); node.rawLine = line + (m[0].match(/\n/g) || []).length; at = re.lastIndex = end ? stop + end[0].length : src.length; line += (m[0] + node.raw).split('\n').length - 1; continue; }
      if (!VOID.has(tag) && !m[7]) stack.push(node);
    } line += (m[0].match(/\n/g) || []).length;
  }
  text(src.slice(at)); return root;
}
const words = (n) => n.text !== undefined ? n.text : ['script', 'style'].includes(n.tag) ? '' : n.tag === 'br' ? ' ' : n.kids.map(words).join('') + (n.raw && n.tag !== 'textarea' ? n.raw : '');
const all = (n, test, out = []) => { for (const k of n.kids || []) { if (k.tag && test(k)) out.push(k); all(k, test, out); } return out; };

// A script a page loads that the project has but leaves out, by why it does: each is a known part, told as one.
const LEFT_SCRIPT = {
  made: (src) => `The page loads ${src}, which a tool made from other code, so it is left out. What the page does with it is in its own scripts`,
  folders: (src) => `The page loads ${src} from a folder of other people's code, so it is left out. What the page does with it is in its own scripts`,
  worker: (src) => `The page loads ${src}, an offline worker: every Omnifrax web app has its own, so this one is left out`,
  settings: (src) => `The page loads ${src}, a setting of the old project's tools, so it is left out`,
};
// Scripts a framework serves itself when the old app runs: they aren't in the project.
const SERVED = [[/^\/?_framework\//, 'Blazor'], [/^\/?_next\//, 'Next.js'], [/^\/?socket\.io\/socket\.io(?:\.min)?\.js$/, 'Socket.IO'], [/^\/?__\/firebase\//, 'Firebase Hosting']];

/** scripts(src), when given, finds the code of a script the page loads from its own project, or says with { words:
 *  language } that the project has it in a language read as words only, or with { left: group } that the project
 *  leaves it out. A script from another site, or one its framework serves, is a known part too. Others stay gaps. */
export function fromHtml(src, { scripts } = {}) {
  const notes = [], note = (level, text, n, source) => notes.push({ level, text, ...(n?.line && { line: n.line }), ...(source && { source: source.slice(0, 1000) }) });
  const tree = readHtml(src.replace(/\r/g, '')), data = {}, show = [], title = tidy(all(tree, (n) => n.tag === 'title')[0]?.raw || '') || tidy(words(all(tree, (n) => n.tag === 'h1')[0] || { text: '' })) || 'My page';
  const lang = all(tree, (n) => n.tag === 'html')[0]?.attrs.lang; let looks = 0; const calls = new Set(), logic = { functions: {}, kinds: {} }, start = [];
  const link = (u) => /^(https?:\/\/|mailto:|tel:|#|\.{0,2}\/|[A-Za-z0-9_-][A-Za-z0-9_./?=&%#-]*$)/.test(u) && !/^[a-z]+:/i.test(u.replace(/^(https?|mailto|tel):/i, ''));
  // Code first, so buttons know which functions there are.
  for (const s of all(tree, (n) => n.tag === 'script')) {
    if (s.attrs.type && !/javascript|module/i.test(s.attrs.type)) { note('check', `A script of the kind ${s.attrs.type} was left out`, s); continue; }
    // A script from the same project is read as if it were written in the page. Its notes say which file they are about.
    const own = s.attrs.src !== undefined ? scripts?.(s.attrs.src) : null;
    if (s.attrs.src !== undefined && typeof own !== 'string') {
      // What the page loads is a known part when the project reads it as words or leaves it out for a reason, when it
      // is another site's, or when its framework serves it. Each is told as what it is, rather than as a gap.
      const src = s.attrs.src.trim(), host = /^(?:https?:)?\/\/([^/?#]+)/i.exec(src)?.[1], served = SERVED.find(([re]) => re.test(src.split(/[?#]/)[0]));
      if (typeof own?.words === 'string') note('check', `The page starts its code from ${src}, written in ${own.words}. It is read as words with the project's other ${own.words} files, not converted, so the screens come from this page`, s);
      else if (LEFT_SCRIPT[own?.left]) note('check', LEFT_SCRIPT[own.left](src), s);
      else if (host && !own) note('check', `The page loads ${src.split(/[?#]/)[0]}, another site's code (${host}), which an Omnifrax app doesn't run. What the page does with it is in its own scripts`, s);
      else if (served && !own) note('check', `The page loads ${src}, which ${served[1]} serves when the old app runs: it isn't in the project, and an Omnifrax app has its own`, s);
      else note('gap', `The page loads other code (${src}), which wasn't converted`, s);
      continue;
    }
    const r = new JavaScript(typeof own === 'string' ? own : '\n'.repeat(s.rawLine - 1) + s.raw).convert(); Object.assign(logic.functions, r.logic.functions); Object.assign(logic.kinds, r.logic.kinds); start.push(...(r.logic.start || []));
    notes.push(...(typeof own === 'string' ? r.notes.map((n) => ({ ...n, text: `In ${s.attrs.src}: ${n.text}`.slice(0, 2000) })) : r.notes));
  }
  let run = []; const flush = () => { const s = tidy(run.map(words).join('')); run = []; if (s) show.push({ kind: 'text', text: s.slice(0, 20000) }); };
  const inline = new Set('a abbr b bdi bdo br cite code data del dfn em i ins kbd label mark q s samp small span strong sub sup time u var wbr'.split(' '));
  const walk = (n) => {
    for (const k of n.kids) {
      if (k.text !== undefined) { run.push(k); continue; } if (k.attrs.style !== undefined || k.attrs.class !== undefined) looks++;
      for (const a of Object.keys(k.attrs)) if (/^on/.test(a) && !(k.tag === 'button' && a === 'onclick')) note('gap', `${a} on <${k.tag}> wasn't converted`, k, k.attrs[a]);
      if (k.tag === 'a' && k.attrs.href !== undefined) { const t = tidy(words(k)); const alone = !run.some((x) => tidy(words(x))); if (!t && all(k, (x) => x.tag === 'img').length) { flush(); walk(k); } else if (!alone || !t) run.push(k); if (t) { if (!link(k.attrs.href)) note('gap', 'This link has an address Omnifrax doesn\'t allow, such as javascript:', k, k.attrs.href); else { if (!alone) k.later = true; (alone ? show : later).push({ kind: 'link', text: t.slice(0, 1000), to: k.attrs.href }); } } continue; }
      if (inline.has(k.tag) && !all(k, (x) => ['a', 'img', 'input', 'button', 'select', 'textarea'].includes(x.tag)).length) { run.push(k); continue; } if (inline.has(k.tag)) { walk(k); continue; }
      flush(); after(); const t = tidy(words(k));
      if (/^h[1-6]$/.test(k.tag)) { if (t) show.push({ kind: 'heading', text: t.slice(0, 500), level: Number(k.tag[1]) }); for (const i of all(k, (x) => x.tag === 'img')) image(i); } else if (k.tag === 'ul' || k.tag === 'ol') bullets(k); else if (k.tag === 'table') table(k); else if (k.tag === 'img') image(k); else if (k.tag === 'form') form(k); else if (k.tag === 'button' || (k.tag === 'input' && /^(button|submit)$/i.test(k.attrs.type || ''))) button(k, t);
      else if (['input', 'select', 'textarea'].includes(k.tag)) loose.push(k); else if (['script', 'title', 'head', 'meta', 'link', 'base', 'hr', 'noscript', 'template'].includes(k.tag)) { if (k.tag === 'head') walk({ kids: k.kids.filter((x) => x.tag === 'style' || x.tag === 'link') }); if (k.tag === 'link' && /stylesheet/i.test(k.attrs.rel || '')) looks++; } else if (k.tag === 'style') looks++; else if (['iframe', 'video', 'audio', 'canvas', 'svg', 'object', 'embed', 'map', 'dialog'].includes(k.tag)) note('gap', `<${k.tag}> isn't supported`, k); else if (k.tag === '?') note('gap', 'Server code in this page wasn\'t converted. Convert it as PHP', k, k.code); else walk(k);
      flush(); after();
    }
  };
  let later = []; const loose = [], after = () => { show.push(...later); later = []; };
  const image = (k) => { const src_ = k.attrs.src || ''; if (!link(src_)) return note('gap', 'This picture has an address Omnifrax doesn\'t allow', k, src_.slice(0, 200)); if (k.attrs.alt === undefined) note('check', 'This picture has no description for people who can\'t see it', k, src_); show.push({ kind: 'image', src: src_, alt: k.attrs.alt || '' }); };
  const bullets = (k) => { const items = [], links = []; const go = (l, deep) => { for (const li of l.kids) if (li.tag === 'li') { const own = { kids: li.kids.filter((x) => !['ul', 'ol'].includes(x.tag)) }; items.push((deep ? `${'· '.repeat(deep)}` : '') + tidy(words(own))); links.push(...all(own, (x) => x.tag === 'a' && x.attrs.href)); li.kids.filter((x) => ['ul', 'ol'].includes(x.tag)).forEach((x) => go(x, deep + 1)); } }; go(k, 0); if (links.length && links.length === items.length) links.forEach((a) => link(a.attrs.href) && show.push({ kind: 'link', text: tidy(words(a)) || a.attrs.href, to: a.attrs.href })); else { show.push({ kind: 'bullets', items: items.map((x) => x.slice(0, 5000)), ...(k.tag === 'ol' && { ordered: true }) }); links.forEach((a) => link(a.attrs.href) && show.push({ kind: 'link', text: tidy(words(a)), to: a.attrs.href })); } };
  const table = (k) => { const rows = all(k, (x) => x.tag === 'tr').map((r) => r.kids.filter((c) => c.tag === 'td' || c.tag === 'th')); if (rows.some((r) => r.some((c) => c.attrs.colspan > 1 || c.attrs.rowspan > 1))) note('check', 'Joined cells in this table were taken apart', k); const cells = (r) => r.map((c) => tidy(words(c)).slice(0, 2000)); const caption = all(k, (x) => x.tag === 'caption')[0]; if (caption) show.push({ kind: 'heading', text: tidy(words(caption)), level: 3 }); const head = rows[0]?.length && rows[0].every((c) => c.tag === 'th'); show.push({ kind: 'table', ...(head && { columns: cells(rows[0]) }), rows: rows.slice(head ? 1 : 0).map(cells) }); };
  const button = (k, t) => { const text = t || k.attrs.value || 'OK', code = k.attrs.onclick; const m = /^\s*(?:return\s+)?([A-Za-z_$][\w$]*)\s*\(\s*\)\s*;?\s*$/.exec(code || ''); if (m && Object.hasOwn(logic.functions, m[1])) { calls.add(m[1]); show.push({ kind: 'run', function: m[1], ask: logic.functions[m[1]].takes.slice(), button: text.slice(0, 80), title: text.slice(0, 200) }); } else note('gap', `The button "${text}" does something Omnifrax couldn't convert`, k, code || ''); };
  const labels = (scope) => { const by = {}; for (const l of all(scope, (n) => n.tag === 'label')) { const inside = all(l, (x) => ['input', 'select', 'textarea'].includes(x.tag))[0], text = tidy(words(strip(l))).replace(/\s*[:*]+\s*$/, ''); if (l.attrs.for) by[l.attrs.for] = text; if (inside) inside.label = text; } return by; };
  const strip = (l) => ({ kids: l.kids.map((k) => k.tag ? ['select', 'textarea', 'button', 'input'].includes(k.tag) ? { text: '' } : { ...strip(k), tag: k.tag } : k) });
  function form(k) {
    const by = labels(k), fields = {}, ask = [], groups = {}; let send = 'Send';
    for (const x of all(k, (n) => ['input', 'select', 'textarea', 'button'].includes(n.tag))) {
      const a = x.attrs, type = (a.type || (x.tag === 'button' ? 'submit' : 'text')).toLowerCase(); if (x.tag === 'button' || ['submit', 'image', 'button', 'reset'].includes(type)) { if (['submit', 'image'].includes(type)) send = tidy(words(x)) || a.value || send; else if (type === 'button') button(x, tidy(words(x))); continue; }
      const label = x.label || by[a.id] || a['aria-label'] || a.placeholder, name = a.name || a.id || label; if (type === 'hidden') { note('check', `The hidden value ${name} was left out. The server decides such things now`, x); continue; } if (type === 'password') { note('gap', 'A password field wasn\'t converted. Omnifrax apps sign people in with a code per role', x); continue; } if (type === 'file') { note('gap', 'Sending files isn\'t supported', x); continue; } if (!name) { note('gap', 'A field without a name was left out', x); continue; }
      let id = idOf(name); if (['id', 'created'].includes(id)) id += '_field';
      if (type === 'radio') { const g = groups[name] ||= { x, options: [] }; g.options.push(x.label || by[a.id] || a.value || 'yes'); const f = fields[id] ||= { type: 'choice', options: g.options, label: tidy(words(legend(k, x) || { text: '' })) || nice(name) }; if ('checked' in a) f.default = g.options.at(-1); if ('required' in a) f.required = true; if (!ask.includes(id)) ask.push(id); continue; }
      if (type === 'checkbox' && all(k, (n) => n.tag === 'input' && n.attrs.type === 'checkbox' && n.attrs.name === a.name).length > 1) id = idOf(`${name}_${x.label || by[a.id] || a.value}`);
      const f = { type: { email: 'email', tel: 'phone', url: 'link', number: 'number', range: 'number', date: 'date', time: 'time', 'datetime-local': 'date_time', checkbox: 'yes_no' }[type] || (x.tag === 'textarea' ? 'long_text' : 'text'), label: (label || nice(name)).slice(0, 120) };
      if (x.tag === 'select') { const o = all(x, (n) => n.tag === 'option').filter((n) => n.attrs.value !== ''  && !('disabled' in n.attrs)).map((n) => tidy(words(n))); if ('multiple' in a) note('gap', `${f.label} lets people pick several. Here they pick one`, x); f.type = 'choice'; f.options = [...new Set(o)]; if (!o.length) { note('gap', `${f.label} has nothing to choose from`, x); continue; } const on = all(x, (n) => n.tag === 'option' && 'selected' in n.attrs)[0]; if (on && o.includes(tidy(words(on)))) f.default = tidy(words(on)); }
      if (f.type === 'number' && (a.step === undefined || /^\d+$/.test(a.step))) f.type = 'whole'; if ('required' in a) f.required = true; if (['whole', 'number'].includes(f.type)) { if (a.min) f.min = Number(a.min); if (a.max) f.max = Number(a.max); if (a.value) f.default = Number(a.value); } if (a.maxlength && ['text', 'long_text'].includes(f.type)) f.maxLength = Math.max(1, Math.min(20000, Number(a.maxlength) || 500)); if (f.type === 'yes_no') f.default = 'checked' in a; else if (a.value && f.type === 'text') f.default = a.value; if (a.pattern) note('check', `${f.label} had a rule of its own (${a.pattern}), which was left out`, x); if (f.type === 'phone' || f.type === 'email' || /(^|_)(name|address|phone|mobile)(_|$)/.test(id)) f.personal = true; if (type === 'color' || type === 'month' || type === 'week') note('check', `${f.label} became plain text`, x);
      fields[id] = f; ask.push(id);
    }
    if (!ask.length) return note('gap', 'A form without fields was left out', k); let id = idOf(k.attrs.id || k.attrs.name || (k.attrs.action || '').split(/[?#]/)[0].split('/').pop().replace(/\.\w+$/, '') || 'answers'); while (data[id]) id += '_2'; if (k.attrs.action) note('info', `The form sent its answers to ${k.attrs.action}. Now they are saved in ${id}`, k);
    for (const f of Object.values(fields)) if (f.default !== undefined && typeof f.default === 'number' && Number.isNaN(f.default)) delete f.default; data[id] = { title: nice(id), fields, can: { add: ['anyone'], see: ['staff'], change: ['staff'], remove: ['staff'] } };
    const inside = { kids: k.kids.map(function drop(n) { return n.tag ? ['label', 'input', 'select', 'textarea', 'button', 'legend', 'fieldset', 'datalist'].includes(n.tag) && n.tag !== 'fieldset' ? { text: '' } : { ...n, kids: n.kids.map(drop) } : n; }) }; walk(inside); flush(); show.push({ kind: 'form', data: id, ask, button: send.slice(0, 80) });
  }
  const legend = (f, x) => all(f, (n) => n.tag === 'fieldset' && all(n, (y) => y === x).length).flatMap((n) => n.kids.filter((c) => c.tag === 'legend'))[0], nice = (s) => { s = String(s).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim(); return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase(); };
  walk(tree); flush(); after(); if (loose.length) { note('check', 'Some fields stood outside a form. They became a form of their own', loose[0]); form({ tag: 'form', attrs: { id: 'answers' }, kids: loose, line: loose[0].line }); } if (looks) note('info', 'Colours, fonts and layout (CSS) were left out. Omnifrax draws the app in its own style, so it also fits glasses');
  for (const [n, f] of Object.entries(logic.functions)) if (!calls.has(n)) note('info', `${n} was converted, but no button on the page uses it directly`); for (const k of ['functions', 'kinds']) if (!Object.keys(logic[k]).length) delete logic[k]; if (start.length) logic.start = start;
  const screens = [{ id: 'home', title: title.slice(0, 200), show }], roles = Object.keys(data).length ? ['staff'] : undefined; for (const [id, c] of Object.entries(data)) screens.push({ id: screens.some((s) => s.id === id) ? `${id}_list` : id, title: c.title, for: ['staff'], show: [{ kind: 'list', data: id, shows: Object.keys(c.fields).slice(0, 8) }] });
  return { doc: { omnifrax: '0.1', app: { name: idOf(title), title: title.slice(0, 120), ...(lang && /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang) && { language: lang }) }, targets: ['web'], ...(roles && { roles }), ...(Object.keys(data).length && { data }), screens, ...(Object.keys(logic).length && { logic }) }, notes };
}

export function fromSql(src) {
  const notes = [], data = {}, note = (level, text, line, source) => notes.push({ level, text, ...(line && { line }), ...(source && { source: source.trim().slice(0, 1000) }) }); src = src.replace(/\r/g, '');
  // Remarks out, line numbers kept; then one statement at a time.
  const clean = src.replace(/('(?:[^']|'')*')|--[^\n]*|\/\*[\s\S]*?\*\//g, (a, q) => q || a.replace(/[^\n]/g, ' ')), list = []; let from = 0; for (const m of clean.matchAll(/'(?:[^']|'')*'|;/g)) if (m[0] === ';') { list.push([from, clean.slice(from, m.index)]); from = m.index + 1; } if (clean.slice(from).trim()) list.push([from, clean.slice(from)]);
  const name = (s) => idOf(s.replace(/["`[\]]/g, '').split('.').pop()), cutAt = (s) => { const out = []; let d = 0, q = false, a = 0; for (let i = 0; i < s.length; i++) { if (s[i] === "'") q = !q; if (q) continue; if (s[i] === '(') d++; if (s[i] === ')') d--; if (s[i] === ',' && !d) { out.push(s.slice(a, i)); a = i + 1; } } out.push(s.slice(a)); return out.map((x) => x.trim()).filter(Boolean); }, value = (v) => { v = v.trim(); if (/^null$/i.test(v)) return undefined; if (/^'/.test(v)) return v.slice(1, -1).replaceAll("''", "'"); if (/^(true|false)$/i.test(v)) return /^t/i.test(v); return /^[-+]?\d+(\.\d+)?$/.test(v) ? Number(v) : null; }, order = {};
  for (const [at, s] of list) {
    if (!s.trim()) continue; const line = clean.slice(0, at + s.search(/\S/)).split('\n').length; let m;
    if ((m = /^\s*CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([\w."`[\]]+)\s*\(([\s\S]*)\)[^)]*$/i.exec(s))) {
      const id = name(m[1]), c = data[id] = { title: m[1].replace(/["`[\]]/g, '').split('.').pop().replaceAll('_', ' ').replace(/^./, (x) => x.toUpperCase()), fields: {}, can: { add: ['staff'], see: ['staff'], change: ['staff'], remove: ['staff'] } }, unique = []; order[id] = [];
      for (const p of cutAt(m[2])) {
        let k; if ((k = /^(?:CONSTRAINT\s+\S+\s+)?(PRIMARY\s+KEY|UNIQUE(?:\s+KEY)?(?:\s+\w+)?|FOREIGN\s+KEY|CHECK|INDEX|KEY)\b\s*(?:\w+\s*)?\(([^)]*)\)/i.exec(p))) { if (/^unique/i.test(k[1])) unique.push(k[2].split(',').map(name)); else if (/^primary/i.test(k[1])) { const l = k[2].split(',').map(name); if (l.length > 1) unique.push(l); } else if (/^foreign/i.test(k[1])) note('check', 'A link to another table (FOREIGN KEY) was left out. Omnifrax doesn\'t check such links yet', line, p); else note('check', `${k[1].toUpperCase()} was left out`, line, p); continue; }
        k = /^([\w"`[\]]+)\s+([A-Za-z]+)(?:\s*\(([^)]*)\))?([\s\S]*)$/.exec(p); if (!k) { note('gap', 'This column can\'t be read', line, p); continue; } let col = name(k[1]); const type = k[2].toUpperCase(), rest = k[4], auto = /AUTO_?INCREMENT|SERIAL|IDENTITY/i.test(type + rest), key = /PRIMARY\s+KEY/i.test(rest); order[id].push(col); if (key && (auto || col === 'id')) { c.auto = col; note('info', `${id}.${col} was a number the database gave out. Omnifrax gives every record its own id`, line); continue; } if (['id', 'created'].includes(col)) { order[id].pop(); col += '_field'; order[id].push(col); }
        const f = { type: /^(INT|INTEGER|SMALLINT|BIGINT|TINYINT|MEDIUMINT|SERIAL|BIGSERIAL)$/.test(type) ? 'whole' : /^(DECIMAL|NUMERIC|MONEY)$/.test(type) ? (k[3]?.split(',')[1]?.trim() === '2' || type === 'MONEY' ? 'money' : 'number') : /^(FLOAT|DOUBLE|REAL)$/.test(type) ? 'number' : /^BOOL/.test(type) || type === 'BIT' ? 'yes_no' : type === 'DATE' ? 'date' : type === 'TIME' ? 'time' : /^(DATETIME|TIMESTAMP)/.test(type) ? 'date_time' : /^(TEXT|CLOB|LONGTEXT|MEDIUMTEXT)$/.test(type) ? 'long_text' : /^(VARCHAR|CHAR|NVARCHAR|NCHAR|VARCHAR2|CHARACTER)$/.test(type) ? 'text' : type === 'ENUM' ? 'choice' : null }; if (!f.type) { note('gap', `Columns of the kind ${type} aren't supported`, line, p); order[id][order[id].length - 1] = null; continue; }
        if (f.type === 'text' && k[3]) f.maxLength = Math.min(20000, Number(k[3])) || 500; if (f.type === 'choice') f.options = cutAt(k[3]).map(value); if (/NOT\s+NULL/i.test(rest) || key) f.required = f.type !== 'yes_no' || undefined; if (!f.required) delete f.required; const d = /\bDEFAULT\s+('(?:[^']|'')*'|[-\w.]+)/i.exec(rest); if (d) { const v = value(d[1]); if (v === null) note('check', `The starting value ${d[1]} of ${id}.${col} was left out`, line); else if (v !== undefined) f.default = f.type === 'yes_no' ? !!v : v; } if (/\bUNIQUE\b/i.test(rest) || key) unique.push([col]); if (/\bCHECK\b/i.test(rest)) note('check', `A CHECK on ${id}.${col} was left out`, line, p); if (/\bREFERENCES\b/i.test(rest)) note('check', `The link from ${id}.${col} to another table was left out. Omnifrax doesn't check such links yet`, line); if (/(^|_)email(_|$)/.test(col) && f.type === 'text') { f.type = 'email'; delete f.maxLength; } if (/(^|_)(email|phone|mobile|address|birth)(_|$)/.test(col) || /(^|_)name(_|$)/.test(col) && /customer|client|user|member|patient|student|employee|staff|person|people|contact|guest|teacher|author|owner/.test(`${id} ${col}`)) f.personal = true; else if (/(^|_)name(_|$)/.test(col)) f.personal = false; if (/(^|_)(password|passwd|pin|cvv)(_|$)/.test(col)) { note('gap', `${id}.${col} holds a secret, so it was left out. Omnifrax stores only scrambled sign-in codes, on its own`, line); order[id][order[id].length - 1] = null; continue; } c.fields[col] = f;
      } const ok = unique.filter((l) => l.every((k) => c.fields[k])); if (ok.length) c.one_per = ok; if (!Object.keys(c.fields).length) { delete data[id]; note('gap', `${id} has no columns Omnifrax could use`, line); }
    } else if ((m = /^\s*INSERT\s+INTO\s+([\w."`[\]]+)\s*(?:\(([^)]*)\))?\s*VALUES\s*([\s\S]+)$/i.exec(s)) && data[name(m[1])]) {
      const id = name(m[1]), c = data[id], cols = m[2] ? m[2].split(',').map(name).map((k) => c.fields[k] ? k : c.fields[`${k}_field`] ? `${k}_field` : null) : order[id].map((k) => c.fields[k] ? k : null);
      for (const row of cutAt(m[3])) { const v = cutAt(row.slice(1, -1)), r = {}; let bad = v.length !== cols.length; cols.forEach((k, i) => { if (!k || bad) return; let x = value(v[i]); if (x === null) { bad = true; return; } if (x === undefined) return; if (c.fields[k].type === 'yes_no') x = !!x; if (c.fields[k].type === 'date_time') x = String(x).replace(' ', 'T').slice(0, 16); if (c.fields[k].type === 'time') x = String(x).slice(0, 5); r[k] = x; }); if (bad) note('gap', 'This row wasn\'t converted', line, row); else (c.start_with ||= []).push(r); }
    } else note('gap', /^\s*SELECT/i.test(s) ? 'Questions to the data (SELECT) aren\'t converted. Lists and totals on a screen do that job' : 'This kind of SQL isn\'t supported', line, s);
  }
  for (const c of Object.values(data)) delete c.auto; const ids = Object.keys(data), screens = ids.map((id) => ({ id, title: data[id].title, for: ['staff'], show: [{ kind: 'form', data: id, ask: Object.keys(data[id].fields), button: 'Add' }, { kind: 'list', data: id, shows: Object.keys(data[id].fields).slice(0, 8) }] })); if (!ids.length) { note('gap', 'There is no CREATE TABLE here, so there is nothing to build'); screens.push({ id: 'home', title: 'Data', show: [] }); }
  return { doc: { omnifrax: '0.1', app: { name: 'data', title: ids.length ? `${data[ids[0]].title}${ids.length > 1 ? ' and more' : ''}` : 'Data' }, targets: ['web'], roles: ['staff'], ...(ids.length && { data }), screens }, notes };
}
