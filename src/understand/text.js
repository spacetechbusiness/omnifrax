// Turns plain sentences into the Omnifrax JSON, without an AI model. It knows the patterns below and says
// which words it couldn't use. For free speech beyond that, plug in an AI model (see ai.js).
import { APPS, FIELDS, ROLES } from './pieces.js';
import { search, fieldFor, stem, wordsOf } from './search.js';

const one = (r) => stem(r.toLowerCase());
const idOf = (t) => (t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'n$1') || 'field').slice(0, 40);
const nice = (t) => { t = t.trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const clean = (t) => t.trim().replace(/^(?:(?:and|or|also|a|an|the|their|his|her|its|my|our|your|free|available|some|one|any)\s+)+/i, '').replace(/\s+(?:please|too|as well|also)$/i, '').replace(/[.,;:!?]+$/, '').trim();
const listOf = (t) => t.replace(/^.{0,40}?\bwith (?=\S+(?:,| and ))/i, '').split(/\s*(?:,|;|&|\band\b|\bplus\b|\bor\b)\s*/i).map(clean).filter(Boolean);
const STOP = new Set(('a an the and or of to for with in on at by from my our your their his her its it is are be can may should must will would please me i we you they them people person customer client user visitor everyone anyone someone who that which this these those so then when where app application website site page tool system make build create want need like have has get give let also only just not no do does add put show see new all each every any some as into up out if but').split(' ').map(stem));

export function blankApp(title = 'My app') { return { omnifrax: '0.1', app: { name: idOf(title), title, language: 'en' }, targets: ['web'], screens: [{ id: 'home', title: 'Home', show: [] }], origin: { from: 'sentence', words: [], notes: [] } }; }
const mainData = (doc) => { const k = Object.keys(doc.data || {})[0]; return k ? [k, doc.data[k]] : [null, null]; };
const blocks = (doc, kind) => doc.screens.flatMap((s) => s.show).filter((b) => b.kind === kind);
const fieldIn = (c, phrase) => { // a field already in the app that these words name
  if (!c) return null; const p = clean(phrase), id = idOf(p), ids = Object.keys(c.fields);
  const same = (a, b) => a === b || stem(a) === stem(b);
  const direct = ids.find((k) => same(k, id) || same(idOf(c.fields[k].label || ''), id)); if (direct) return direct;
  const known = fieldFor(p); if (known && ids.includes(known)) return known;
  const w = wordsOf(p); return ids.find((k) => w.includes(stem(k))) || null;
};
function addRole(doc, name) { const r = idOf(one(name)); doc.roles = [...new Set([...(doc.roles || []), r])]; return r; }
function makeField(doc, c, phrase, note) {
  const p = clean(phrase); if (!p) return null;
  const known = fieldFor(p), plain = wordsOf(p).length <= 2 && known;
  if (known && (plain || !['name', 'date', 'time', 'title', 'item'].includes(known))) {
    const { words, ...f } = FIELDS[known], own = idOf(p), id = plain && !['name', 'date', 'time'].includes(known) || own === known || own === known + 's' ? known : own;
    c.fields[id] ||= { ...structuredClone(f), ...(id !== known && { label: nice(p) }) }; return id;
  }
  const id = idOf(p); if (['id', 'created'].includes(id)) return null;
  c.fields[id] ||= { type: 'text', label: nice(p) };
  note('info', `"${p}" is a new kind of field to Omnifrax, so it's kept as text`); return id;
}
function askFor(doc, dataId, id) { for (const b of blocks(doc, 'form')) if (b.data === dataId && !b.ask.includes(id)) b.ask.push(id); for (const b of blocks(doc, 'list')) if (b.data === dataId && !b.shows.includes(id)) b.shows.push(id); }
const clock = (h, m, ap) => { h = Number(h); m = Number(m || 0); if (/p/i.test(ap || '') && h < 12) h += 12; if (/a/i.test(ap || '') && h === 12) h = 0; return h * 60 + m; };
const hhmm = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;

function startApp(text, note) {
  const m = /(?:make|build|create|design|develop|give|want|need|like)\s+(?:me\s+|us\s+|to have\s+)?(?:an?|the|my|our|one)?\s*((?:[\p{L}\p{N}'’&-]+\s+){0,6}?)(app|application|website|site|system|tool|page|form|tracker|list|diary|log|register|planner|survey|poll|calculator)\b(?:\s+for\s+(?:my|our|the|an?)?\s*((?:[\p{L}\p{N}'’&-]+\s*){1,6}))?/iu.exec(text);
  const what = m ? clean(m[1]) : '', who = m?.[3] ? clean(m[3].split(/\b(?:that|where|which|with|so|on|and)\b/i)[0]) : '';
  const word = m && !/^(app|application|website|site|system|tool|page)$/i.test(m[2]) ? m[2] : '';
  const said = [who.replace(/\s+in\s+(?:india|europe|the|uk|usa).*$/i, ''), what, word].filter(Boolean).join(' ').trim();
  const found = search(m ? `${m[1]} ${m[1]} ${m[2]} ${m[3] || ''} ${text}` : text, { kind: 'app', limit: 3 });
  const kind = found[0] && APPS[found[0].id], title = nice(said || kind?.title || 'My app').slice(0, 80), doc = blankApp(title);
  if (!kind) note('gap', 'Omnifrax didn\'t recognise the kind of app, so it made a simple form and list. Say what it should ask for');
  const k = kind || { data: 'records', title: 'Records', fields: [], button: 'Save' };
  const role = k.private ? 'owner' : 'staff';
  doc.roles = [role];
  doc.data = { [k.data]: { title: k.title, fields: {}, can: { add: [k.private ? role : 'anyone'], see: [role], change: [role], remove: [role] } } };
  doc.screens = [{ id: 'home', title: k.private ? 'Add' : nice(k.button || title), ...(k.private && { for: [role] }), show: [{ kind: 'form', data: k.data, ask: [], button: k.button, ...(k.thanks && { thanks: k.thanks }) }] },
    { id: k.data === 'home' ? 'all' : k.data, title: k.title, for: [role], show: [{ kind: 'list', data: k.data, shows: [] }] }];
  return { doc, kind: k, id: found[0]?.id, found };
}
function fillFields(doc, k, ids) {
  const [dataId, c] = mainData(doc);
  for (const id of ids) { if (!c.fields[id]) { const { words, ...f } = FIELDS[id]; c.fields[id] = structuredClone(f); if (k.labels?.[id]) c.fields[id].label = k.labels[id]; } askFor(doc, dataId, id); }
  if (k.one && c.fields[k.one]) { c.one_per = [[k.one]]; c.fields[k.one].required = true; }
  if (k.times && c.fields.time && !c.fields.time.options) Object.assign(c.fields.time, { type: 'choice', options: ['10:00', '11:00', '12:00', '14:00', '15:00', '16:00'], required: true });
  if (k.total && c.fields[k.total] && !blocks(doc, 'total').length) doc.screens.at(-1).show.push({ kind: 'total', data: dataId, field: k.total });
  for (const s of k.staffOnly || []) if (c.fields[s]) { c.fields[s].only = doc.roles.slice(0, 1); for (const b of blocks(doc, 'form')) b.ask = b.ask.filter((x) => x !== s); }
}

/** Things people often ask for that this version can't make. Said out loud, never dropped quietly. */
const CANT = [
  [/\b(?:send|get|receive|with)\b.{0,30}\b(?:sms|texts?|whatsapp|emails?|notifications?|reminders?|alerts?)\b|\b(?:sms|push notifications?|reminder (?:mail|sms))\b/i, 'send messages, emails or reminders'],
  [/\b(?:pay online|online payments?|take payments?|accept payments?|payment gateway|credit cards?|upi|stripe|paypal|razorpay|checkout)\b/i, 'take payments'],
  [/\b(?:upload|attach|photos?|pictures?|images?|files?|documents?|pdfs?)\b/i, 'store photos or files'],
  [/\b(?:map|maps|gps|directions|live location|track location)\b/i, 'show maps or follow a location'],
  [/\b(?:(?:sign|log) ?in with|google login|facebook login|social login|user accounts?|passwords?)\b/i, 'make personal accounts or outside sign-ins (it has one code per role)'],
  [/\b(?:live chat|video calls?|phone calls?)\b/i, 'make chats or calls'],
  [/\b(?:google calendar|outlook calendar|sync with|integrat\w+)\b/i, 'connect to other services'],
  [/\b(?:predict\w*|forecast\w*)\b/i, 'predict things'],
];
const ROLE = `(?:my |our |the )?(${ROLES.join('|')}|[a-z]+s?)`;
/** Words for headsets and holographic displays. All of them choose the floating panels. */
const XR = 'holo(?:gram|graphic|lens)\\w*|(?:vr |ar |xr |mixed reality |mixed-reality )?headsets?|(?:apple )?vision ?pro|(?:meta |oculus )quest(?: ?[23]| ?pro)?|quest ?(?:[23]|pro)|pico ?\\d?|(?:mixed|virtual|augmented|extended)[- ]reality|vr|xr|webxr|spatial (?:computing|computers?|displays?)|3d (?:displays?|screens?)';
const XR_WORD = new RegExp(XR, 'i');
/** "staff see it on glasses and the owner uses it in VR": each person, and the device they use. */
const EACH_VIEW = new RegExp(`(?:^|[,;]|\\b(?:and|while|but)\\b)\\s*(?:the |my |our |only )?([a-z]+?)s? (?:(?:can|will|should) )?(?:(?:see|use|get|open|work)s? )?(?:it |the app |this |the (?:list|bookings|orders) )?(?:on|with|through|in) (?:the |a |an |my |their |smart )*((?:google |meta |ray-?ban )?(?:glasses|web|phone|computer|laptop|${XR}))`, 'gi');
const SEE = '(?:can |may |should |must |will )?(?:be able to )?(?:see|view|read|look at)';
/** Each rule: a pattern, and what to do. `did` is what the person is told. Return false when it doesn't fit after all. */
const RULES = [
  [new RegExp(`\\bonly ${ROLE} ${SEE} (.+)$`, 'i'), (x, [, who, what]) => {
    const r = addRole(x.doc, who), c = x.c; if (!c) return false;
    const targets = listOf(what).map((p) => fieldIn(c, p) || (fieldFor(p) ? makeField(x.doc, c, p, x.note) : null)).filter(Boolean);
    if (!targets.length) { c.can.see = [r]; for (const s of x.doc.screens) if (s.show.every((b) => b.kind === 'list')) s.for = [r]; return `Only ${r} can see the ${c.title.toLowerCase()}`; }
    for (const id of new Set(targets)) { c.fields[id].only = [r]; askFor(x.doc, x.id, id); }
    if (!x.doc.screens.some((s) => s.for?.includes(r))) for (const s of x.doc.screens) if (s.for) s.for = [...s.for, r];
    for (const k of ['see', 'change', 'remove']) if (!c.can[k].includes(r) && !c.can[k].includes('anyone')) c.can[k] = [...c.can[k], r];
    return `Only ${r} can see ${[...new Set(targets)].join(', ')}`;
  }],
  [/\b(?:keep|make|hide)\s+(?:the |their )?(.+?)\s+(?:private|hidden|secret|confidential)\b/i, (x, [, what]) => { const id = fieldIn(x.c, what); if (!id) return false; x.c.fields[id].only = [x.doc.roles?.[0] || addRole(x.doc, 'staff')]; return `${id} is hidden from everyone but ${x.c.fields[id].only[0]}`; }],
  [/\b(?:everyone|everybody|anyone|the public|all (?:people|visitors|customers)) (?:can |may |should )?(?:see|view|read) (?:the |all )?(.+)$/i, (x, [, what]) => { if (!x.c) return false; const id = fieldIn(x.c, what); if (id) { delete x.c.fields[id].only; } x.c.can.see = [...new Set([...x.c.can.see, 'anyone'])]; for (const s of x.doc.screens) delete s.for; return id ? `Everyone can see ${id}` : `Everyone can see the ${x.c.title.toLowerCase()}`; }],
  [/\b(?:no double[- ]?bookings?|never (?:be )?(?:booked|double[- ]?booked)(?: twice)?|can(?:'t|not) be (?:booked|taken) twice|(?:only )?one (?:booking|order|person|appointment|reservation|visit|record) (?:per|for each|for every|at a) (?:time|slot|hour)|only once per (?:time|slot))\b/i, (x) => { const id = fieldIn(x.c, 'time') || fieldIn(x.c, 'date'); if (!id) return false; x.c.one_per = [[id]]; return `One record per ${id}`; }],
  [/\bone (?:[a-z]+ )?(?:per|for each|for every) ([a-z ]+)$/i, (x, [, what]) => { const id = fieldIn(x.c, what); if (!id) return false; x.c.one_per = [...(x.c.one_per || []), [id]]; return `One record per ${id}`; }],
  [/\b(?:from|between)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:to|and|until|till|-)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b(?:.*?\bevery\s+(half(?: an)? hour|hour|\d+)\s*(minutes?|mins?|hours?)?)?/i, (x, [, h1, m1, a1, h2, m2, a2, every, unit]) => {
    if (!x.c) return false; let id = fieldIn(x.c, 'time') || makeField(x.doc, x.c, 'time', x.note); askFor(x.doc, x.id, id);
    const end = clock(h2, m2, a2); let start = clock(h1, m1, a1); if (!a1 && Number(h1) < Number(h2) && /p/i.test(a2)) start = clock(h1, m1, 'pm'); if (start >= end) return false;
    const step = !every || /^hour$/i.test(every) ? 60 : /^half/i.test(every) ? 30 : Number(every) * (/^h/i.test(unit || '') ? 60 : 1); if (!(step >= 5)) return false;
    const options = []; for (let t = start; t < end; t += step) options.push(hhmm(t)); Object.assign(x.c.fields[id], { type: 'choice', options }); return `Times from ${options[0]} to ${options.at(-1)}, every ${step} minutes`;
  }],
  [/\b(?:keep|store|save|delete|remove|erase|forget)\b.*?\b(?:for|after|older than)\s+(\d+|a|one|two|three|six|twelve)\s+(day|week|month|year)s?\b/i, (x, [, n, unit]) => { if (!x.c) return false; n = { a: 1, one: 1, two: 2, three: 3, six: 6, twelve: 12 }[n.toLowerCase()] || Number(n); x.c.keep_days = Math.min(36500, n * { day: 1, week: 7, month: 30, year: 365 }[unit.toLowerCase()]); return `Records go after ${x.c.keep_days} days`; }],
  [/^(?:the |their )?([a-z ]{2,30}?) (?:can be|is one of|should be|is either|are either|must be|has the options|options are)\s+(.+?(?:,| or | and ).+)$/i, (x, [, what, options]) => { if (!x.c) return false; const id = fieldIn(x.c, what) || makeField(x.doc, x.c, what, x.note); askFor(x.doc, x.id, id); const o = [...new Set(listOf(options.replace(/^either /i, '')))].slice(0, 50); if (o.length < 2) return false; const f = x.c.fields[id]; Object.assign(f, { type: 'choice', options: o }); delete f.maxLength; delete f.min; delete f.max; if (f.default !== undefined && !o.includes(f.default)) f.default = o[0]; return `${id}: ${o.join(', ')}`; }],
  [/^(?:the |their )?(.+?) (?:is|are) (required|needed|optional|not required|not needed)$/i, (x, [, what, how]) => { const ids = listOf(what).map((p) => fieldIn(x.c, p)); if (!ids.length || ids.includes(null)) return false; ids.forEach((id) => { x.c.fields[id].required = /^(required|needed)$/i.test(how); }); return `${ids.join(', ')}: ${how.toLowerCase()}`; }],
  [/^(?:make )(?:the |their )?(.+?) (required|optional)$/i, (x, [, what, how]) => { const id = fieldIn(x.c, what); if (!id) return false; x.c.fields[id].required = /required/i.test(how); return `${id}: ${how.toLowerCase()}`; }],
  [/^(?:remove|delete|drop|take out|take away|don't ask for|do not ask for) (?:the |their )?(?:field )?(.+)$/i, (x, [, what]) => {
    const ids = listOf(what).map((p) => fieldIn(x.c, p)); if (!ids.length || ids.includes(null)) return false; if (Object.keys(x.c.fields).length <= ids.length) return false;
    for (const id of ids) { delete x.c.fields[id]; for (const s of x.doc.screens) { for (const b of s.show) for (const k of ['ask', 'shows']) if (b.data === x.id && b[k]) b[k] = b[k].filter((v) => v !== id); s.show = s.show.filter((b) => !(b.kind === 'total' && b.data === x.id && b.field === id)); } x.c.one_per = (x.c.one_per || []).filter((l) => !l.includes(id)); if (!x.c.one_per.length) delete x.c.one_per; } return `Took out ${ids.join(', ')}`; }],
  [/^(?:rename|change) (?:the )?(?:field )?(.+?) to (.+)$/i, (x, [, from, to]) => { if (/\b(button)\b/i.test(from)) { const b = blocks(x.doc, 'form')[0]; if (!b) return false; b.button = nice(clean(to)).slice(0, 80); return `The button says ${b.button}`; } if (/\b(app|title)\b/i.test(from)) { x.doc.app.title = nice(clean(to)).slice(0, 120); x.doc.app.name = idOf(x.doc.app.title); return `The app is called ${x.doc.app.title}`; } const id = fieldIn(x.c, from); if (!id) return false; x.c.fields[id].label = nice(clean(to)).slice(0, 120); return `${id} now says ${x.c.fields[id].label}`; }],
  [/^(?:call|name) (?:it|the app|this|this app) (.+)$/i, (x, [, to]) => { x.doc.app.title = nice(to.replace(/^["“]|["”]$/g, '')).slice(0, 120); x.doc.app.name = idOf(x.doc.app.title); return `The app is called ${x.doc.app.title}`; }],
  [/^(?:the )?button (?:should )?(?:says?|reads?) (.+)$/i, (x, [, to]) => { const b = blocks(x.doc, 'form')[0]; if (!b) return false; b.button = nice(to.replace(/^["“]|["”]$/g, '')).slice(0, 80); return `The button says ${b.button}`; }],
  [/^(?:add|show|put) (?:a |the )?(heading|title|text|line|sentence)(?: (?:that says|saying|with|called))?[:\s]+["“]?(.+?)["”]?$/i, (x, [, kind, text]) => { x.doc.screens[0].show.unshift(/heading|title/i.test(kind) ? { kind: 'heading', text: nice(text) } : { kind: 'text', text: nice(text) }); return `Added the words "${text}"`; }],
  [/\b(?:show|add up|give|see|with|and)\b[^.]*?\b(?:the )?(?:total|sum)(?: of)?(?: the| all)? ?([a-z ]*)$/i, (x, [, what]) => { if (!x.c) return false; const nums = Object.keys(x.c.fields).filter((k) => ['money', 'number', 'whole'].includes(x.c.fields[k].type)); const named = what && fieldIn(x.c, what), id = nums.includes(named) ? named : nums[0]; if (!id) return false; if (!blocks(x.doc, 'total').some((b) => b.field === id)) x.doc.screens.at(-1).show.push({ kind: 'total', data: x.id, field: id }); return `Shows the total of ${id}`; }],
  [/\b(?:ai|artificial intelligence|assistant)\b|\bsummar(?:y|ies|i[sz]e)\b/i, (x, m, s) => { if (!x.c) return false; const does = /summar/i.test(s) ? 'summarise' : /suggest|recommend/i.test(s) ? 'suggest' : /translat/i.test(s) ? 'translate' : /sort|group|categori/i.test(s) ? 'sort' : 'answer'; const roles = x.doc.roles?.length ? [x.doc.roles[0]] : [addRole(x.doc, 'staff')]; const id = `${does}_${x.id}`.slice(0, 50); if ((x.doc.ai || []).some((a) => a.id === id)) return 'The AI feature is there already';
    (x.doc.ai ||= []).push({ id, title: { summarise: 'Summary', suggest: 'Suggestions', answer: 'Ask about the records', sort: 'Sort into groups', translate: 'Translate' }[does], does, over: x.id, for: roles, about: s.slice(0, 500), ...(/\b(decide|approve|reject|hire|choose who|loan)\b/i.test(s) && { decides_about_people: true, person_checks: true }) });
    const last = x.doc.screens.at(-1); last.show.push({ kind: 'ai', use: id }); return `An AI feature that can ${does}, for ${roles[0]} only`; }],
  [new RegExp(`\\b(?:see|sees|use|uses|get|gets|open|opens|work|works) (?:it |the app |this |the (?:list|bookings|orders) )?(?:on|with|through|in) (?:the |a |an |my |their |smart |google |meta |ray-?ban )*(?:glasses|web|phone|computer|laptop|${XR})`, 'i'), (x, m, s) => {
    const views = []; let last = null;
    for (const p of s.matchAll(EACH_VIEW)) {
      const who = one(p[1]), on = XR_WORD.test(p[2]) ? 'holographic' : /google/i.test(p[2]) ? 'glasses_google' : /glasses/i.test(p[2]) ? 'glasses_meta' : 'web'; last = who;
      views.push([(x.doc.roles || []).includes(who) || ROLES.includes(who) ? addRole(x.doc, who) : 'anyone', on]);
    }
    if (views.length < 2) return false;
    x.doc.targets = [...new Set([...x.doc.targets, ...views.map((v) => v[1])])];
    x.doc.views = views.filter((v, i) => views.findIndex((w) => w[0] === v[0] && w[1] === v[1]) === i).map(([r, on]) => ({ id: `${r}_${on}`, for: r, on, screens: x.doc.screens.filter((q) => r === 'anyone' ? !q.for : !q.for || q.for.includes(r)).map((q) => q.id) })).filter((v) => v.screens.length);
    return `Its own view for ${x.doc.views.map((v) => `${v.for} on ${v.on.replace('_', ' ')}`).join(', ')}, live at the same moment`; }],
  [/\b(?:smart ?|ai ?|google|meta|ray-?ban)?\s*(?:glasses|eyewear)\b/i, (x, m, s) => { const all = !/google|meta|ray-?ban/i.test(s); x.doc.targets = [...new Set([...x.doc.targets, ...(all || /meta|ray-?ban/i.test(s) ? ['glasses_meta'] : []), ...(all || /google/i.test(s) ? ['glasses_google'] : [])])]; return 'Also made for glasses'; }],
  [new RegExp(`\\b(?:${XR})\\b`, 'i'), (x) => { x.doc.targets = [...new Set([...x.doc.targets, 'holographic'])]; return 'Also made for headsets and holographic displays, as panels floating in space'; }],
  [/\b(?:hand )?gestures?\b/i, (x) => { x.doc.input = { ...x.doc.input, gestures: { point: 'next', peace: 'back', pinch: 'choose', thumbs_up: 'yes', thumbs_down: 'no' } }; return 'Works with hand gestures'; }],
  [/\b(?:voice|by speaking|speech)\b/i, (x) => { x.doc.input = { ...x.doc.input, voice: true }; return 'Works with voice'; }],
  [/\b(?:kids|children|child|minors|pupils)\b/i, (x) => { x.doc.rules = { ...x.doc.rules, children: true }; return 'The rules for children apply'; }, true],
  [/\b(india|europe|eu|uk|britain|united kingdom|usa|america|united states)\b/i, (x, [, r]) => { const code = { india: 'IN', europe: 'EU', eu: 'EU', uk: 'UK', britain: 'UK', 'united kingdom': 'UK', usa: 'US', america: 'US', 'united states': 'US' }[r.toLowerCase()]; x.doc.rules = { ...x.doc.rules, regions: [...new Set([...(x.doc.rules?.regions || []), code])] }; return `The rules for ${code} are checked`; }, true],
  [/\b(?:contact|write to|email|questions?(?: go)? to)\b.*?([^\s@,]+@[^\s@,]+\.[a-z]{2,})/i, (x, [, mail]) => { x.doc.rules = { ...x.doc.rules, contact: mail }; return `People can ask ${mail} about their details`; }],
  [/^(?:(?:the )?purpose is|we (?:need|use|collect) (?:this|it|them|the details) (?:to|for|because)) (.+)$/i, (x, [, why]) => { x.doc.rules = { ...x.doc.rules, purpose: nice(why) }; return `The purpose is ${why}`; }],
];
const ASK_MORE = /\b(?:gives?|enters?|types?|fills? in|writes?|leaves?|provides?|asks? for|asks? (?:them|people|customers) for|picks?|chooses?|add (?:an? |the )?(?:fields?|questions?)(?: for| called)?)\s+(.+)$/i;
const ASK = /\b(?:gives?|enters?|types?|fills? in|writes?|leaves?|provides?|records?|tracks?|collects?|asks? for|asks? (?:them|people|customers) for|asking for|saves?|stores?|picks?|chooses?|selects?|says?|include|with (?:fields?|their|the|an?)|fields?(?: are| for)?:?|add (?:an? |the )?(?:fields?|questions?)(?: for| called)?|has|have|with)\s+(.+)$/i;

/** text in, { doc, heard, notes } out. Give a doc to change it; leave it out to start a new app. */
export function understand(text, doc) {
  text = String(text || '').slice(0, 20000);
  const heard = [], notes = [], note = (level, t, source) => notes.push({ level, text: t, ...(source && { source }) });
  const sentences = text.replace(/([a-z])\.([A-Z])/g, '$1. $2').split(/(?<=[.!?])\s+|\n+|;\s*/).map((s) => s.trim().replace(/[.!?]+$/, '')).filter(Boolean);
  if (!sentences.length) return { doc: doc || null, heard, notes };
  const starts = /\b(?:make|build|create|design|develop|want|need|like)\b.*\b(?:app|application|website|site|system|tool|page|form|tracker|list|diary|log|register|planner|survey|poll|calculator)\b/i;
  const fresh = !doc || /^(?:start (?:again|over)|new app)\b/i.test(sentences[0]);
  let kind = null, asked = false;
  if (fresh) {
    const lead = sentences.find((s) => starts.test(s)) || sentences[0];
    const s = startApp(starts.test(lead) ? [lead, ...sentences.filter((x) => x !== lead)].join('. ') : text, note); doc = s.doc; kind = s.kind;
    heard.push({ words: lead, did: `Started "${doc.app.title}"${s.id ? ` as ${/^[aeiou]/.test(s.id) ? "an" : "a"} ${s.id} app` : ''}`, found: s.found });
  } else doc = structuredClone(doc);
  doc.origin ||= { from: 'sentence' };
  const [id, c] = mainData(doc), x = { doc, id, c, note };
  // First what to ask for, then the rules about it, so "only staff can see the phone" finds the phone.
  const left = sentences.map((s) => ({ s, used: new Set() }));
  const use = (l, t) => wordsOf(t).forEach((w) => l.used.add(w));
  for (const l of left) {
    const lead = fresh && starts.test(l.s); if (lead) use(l, l.s.split(/\b(?:where|that|with|so)\b/i)[0]);
    const body = lead ? l.s.replace(/^.*?\b(?:app|application|website|site|system|tool|page|form|tracker|list|diary|log|register|planner|survey|poll|calculator)\b/i, '') : l.s;
    if (/\bonly\b.*\b(?:see|view|read)\b/i.test(body) || /^(?:remove|delete|drop|rename|change|call|name|keep|make|the button|button)\b/i.test(body)) continue;
    let rest = body, got = []; const find = fresh ? ASK : ASK_MORE;
    if (!c || RULES.slice(3, 6).some(([re]) => re.test(body)) && !/\b(?:give|enter|pick|choose|ask)/i.test(body)) continue;
    // "give their name and phone number and pick a free time": every verb opens its own list.
    for (let m = find.exec(rest), guard = 0; m && guard < 6; guard++) {
      const more = m[1].slice(0, m[1].search(/\band (?:pick|choose|select|give|enter|write|leave|type)s?\b|$/i)), after = m[1].slice(more.length);
      if (/^(?:a |an |the )?(?:heading|title|text|total|sum|ai\b|summary|screen)/i.test(more)) break;
      const part = more.split(/\b(?:so that|because|when they|if they|on (?:my|the|smart|google|meta)|from \d|between \d|every \d|for \d|by (?:voice|hand)|in (?:india|europe|the uk|the usa))\b/i)[0];
      for (const p of listOf(part)) {
        const w = wordsOf(p); if (!w.length || w.length > 4 || w.every((y) => STOP.has(y)) || /^(?:glasses|voice|gestures?|ai|kids|children|staff)$/i.test(p)) continue;
        const f = makeField(doc, c, p, note); if (!f) continue;
        if (/^(?:pick|choose|select)/i.test(m[0])) c.fields[f].required = true;
        askFor(doc, id, f); got.push(f); use(l, p);
      }
      use(l, m[0].slice(0, m[0].length - m[1].length)); rest = after.replace(/^and /i, ''); m = after ? find.exec(rest) : null;
    }
    if (!got.length) { const m = /^(?:also )?(?:add|ask for) (.+)$/i.exec(body); if (m && !RULES.some(([re]) => re.test(body))) for (const p of listOf(m[1])) { const f = wordsOf(p).length <= 4 && makeField(doc, c, p.replace(/^field /i, ''), note); if (f) { askFor(doc, id, f); got.push(f); use(l, m[0]); } } }
    if (got.length) { asked = true; heard.push({ words: l.s, did: `Asks for ${[...new Set(got)].join(', ')}` }); }
  }
  if (kind) fillFields(doc, kind, asked ? (kind.one && !c.fields[kind.one] ? [kind.one] : []) : kind.fields.length ? kind.fields : ['title', 'notes']);
  if (kind && asked) fillFields(doc, kind, []);
  for (const l of left) for (const [re, act, soft] of RULES) {
    const m = re.exec(l.s); if (!m) continue;
    const did = act(x, m, l.s); if (did === false) continue;
    use(l, soft ? m[0] : m.input); heard.push({ words: l.s, did });
  }
  for (const l of left) for (const [re, what] of CANT) if (re.test(l.s)) { note('gap', `Omnifrax can't ${what} yet`, l.s); use(l, l.s); }
  for (const l of left) {
    const rest = wordsOf(l.s).filter((w) => !l.used.has(w) && !STOP.has(w));
    if (rest.length && !l.used.size) note('gap', `Not understood: "${l.s}"`, l.s);
    else if (rest.length > 2 && rest.length * 2 >= wordsOf(l.s).filter((w) => !STOP.has(w)).length) note('gap', `Omnifrax can't make this part: ${rest.join(', ')}`, l.s);
    else if (rest.length > 1) note('check', `These words weren't used: ${rest.join(', ')}`, l.s);
  }
  finish(doc, kind, note);
  const old = fresh ? [] : doc.origin.notes || [];
  doc.origin.words = [...(doc.origin.words || []), text.slice(0, 4000)].slice(-50); doc.origin.notes = [...old, ...notes]; delete doc.approval;
  return { doc, heard, notes };
}
function finish(doc, kind, note) {
  const personal = Object.values(doc.data || {}).some((c) => Object.values(c.fields).some((f) => f.personal && c.can.add.includes('anyone')));
  if (personal && doc.rules?.consent === undefined) {
    doc.rules = { ...doc.rules, consent: true };
    if (!doc.rules.purpose && kind?.purpose) { doc.rules.purpose = nice(kind.purpose); note('check', `Omnifrax wrote the purpose "${doc.rules.purpose}". Change it if that isn't why you ask`); }
  }
}

// ---------- building with hands ----------
const PARTS = Object.keys(FIELDS);
export const HAND_WORDS = { point: 'next_piece', peace: 'next_tray', pinch: 'add_piece', horns: 'take_out_last', fist: 'undo', thumbs_up: 'approve', thumbs_down: 'not_yet', open: 'rest' };
/** One gesture changes the JSON by one step. state: { tray, at, added, past }. Gives { doc, state, event }. */
export function buildByHand(doc, state, gesture) {
  state = { tray: doc ? 'fields' : 'apps', at: 0, added: [], past: [], ...state };
  const event = { input: 'gesture', gesture, means: HAND_WORDS[gesture] || 'unknown' }, tray = trayOf(state, doc), piece = tray[state.at % tray.length], keep = () => { state.past = [...state.past, doc].slice(-30); };
  if (event.means === 'next_piece') { state.at = (state.at + 1) % tray.length; event.now = trayOf(state, doc)[state.at]; }
  else if (event.means === 'next_tray') { state.tray = state.tray === 'apps' && doc ? 'fields' : 'apps'; state.at = 0; event.now = state.tray; }
  else if (event.means === 'add_piece') {
    keep();
    if (state.tray === 'apps') { const k = APPS[piece], s = startApp(`make a ${k.words.split(' ')[0]} app`, () => {}); doc = s.doc; doc.app.title = k.title; doc.app.name = idOf(k.title); fillFields(doc, k, k.fields); finish(doc, k, () => {}); doc.origin = { from: 'gesture', words: [], notes: [] }; state.tray = 'fields'; state.at = 0; state.added = []; }
    else { doc = structuredClone(doc); const [id, c] = mainData(doc); makeField(doc, c, piece, () => {}); askFor(doc, id, piece); state.added = [...state.added, piece]; finish(doc, null, () => {}); }
    delete doc.approval; event.added = piece;
  } else if (event.means === 'take_out_last' && state.added.length && doc) { keep(); const last = state.added.at(-1); doc = understand(`remove ${last}`, doc).doc; state.added = state.added.slice(0, -1); event.removed = last; }
  else if (event.means === 'undo' && state.past.length) { doc = state.past.at(-1); state.past = state.past.slice(0, -1); if (!doc) state.tray = 'apps'; }
  return { doc, state, event };
}
export const trayOf = (state, doc) => { if (state?.tray === 'apps' || !doc) return Object.keys(APPS); const [, c] = mainData(doc); const t = PARTS.filter((p) => !c || !Object.hasOwn(c.fields, p)); return t.length ? t : PARTS; };
