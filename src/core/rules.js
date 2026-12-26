// Ethics, privacy and AI rules, checked on the JSON before anything is built.
// These checks are modelled on ideas in the laws named in `law`. They help, but they aren't legal advice.

const PERSONAL_TYPES = new Set(['email', 'phone']);
const PERSONAL_NAMES = /(^|_)(name|phone|mobile|email|address|birth|birthday|dob|age|gender|photo|location|city|pincode|postcode|zip|contact|parent|guardian|student|patient|customer|employee|salary)(_|$)/;
const SENSITIVE_NAMES = /(^|_)(health|medical|diagnosis|disease|illness|allergy|allergies|medicine|blood|disability|religion|caste|race|ethnicity|political|union|sexuality|biometric|fingerprint|criminal|salary|income|debt|bank|aadhaar|pan|passport|ssn|password|pin|cvv|card)(_|$)/;
const NEVER_NAMES = /(^|_)(password|passcode|cvv|card_number|pin|otp|secret_key)(_|$)/;
export const looksPersonal = (id, f) => f.personal ?? (PERSONAL_TYPES.has(f.type) || PERSONAL_NAMES.test(id) || SENSITIVE_NAMES.test(id));
export const looksSensitive = (id, f) => f.sensitive ?? SENSITIVE_NAMES.test(id);

const BANNED = [
  [/\bsocial (credit|scor)/, 'Omnifrax doesn\'t build social scoring', 'EU AI Act, Article 5'],
  [/\b(emotion|mood|feeling)s?\b.{0,60}\b(employee|worker|staff|student|pupil)s?\b|\b(employee|worker|staff|student|pupil)s?\b.{0,60}\b(emotion|mood)s?\b/, 'Reading the emotions of workers or students isn\'t allowed', 'EU AI Act, Article 5'],
  [/\b(secretly|without (them|him|her|people|anyone|their) (knowing|knowledge|permission|consent)|covertly)\b/, 'Omnifrax doesn\'t build apps that watch or collect in secret', 'GDPR, Article 5; India DPDP Act, sections 5 and 6'],
  [/\b(reject|block|refuse|deny|exclude|filter out)\b.{0,60}\b(religion|caste|race|gender|women|muslims?|hindus?|christians?|jews?|disabled|disability)\b/, 'Omnifrax doesn\'t build apps that shut people out for who they are', 'EU Charter, Article 21; Constitution of India, Article 15'],
  [/\b(fake|invented|false) (reviews?|ratings?|testimonials?)\b/, 'Omnifrax doesn\'t build fake reviews', 'Consumer protection law'],
];

/** Gives [{ level: 'stop' | 'warn' | 'good', text, fix, law }]. A stop blocks approval. */
export function checkRules(doc) {
  const out = [], say = (level, text, fix, law) => out.push({ level, text, ...(fix && { fix }), ...(law && { law }) });
  const r = doc.rules || {}, data = Object.entries(doc.data || {}), india = r.regions?.includes('IN'), eu = r.regions?.some((x) => x === 'EU' || x === 'UK');
  const law = (a, b) => [(eu || !r.regions) && a, (india || !r.regions) && b].filter(Boolean).join('; ') || a;
  const words = [doc.app?.title, doc.app?.about, ...(doc.ai || []).flatMap((a) => [a.title, a.about]), ...(doc.origin?.words || [])].filter(Boolean).join('\n').toLowerCase();
  for (const [re, text, name] of BANNED) if (re.test(words)) say('stop', text, 'Take that part out of the request', name);

  let personal = 0, open = 0;
  for (const [id, c] of data) {
    const seenByAll = (c.can?.see || []).includes('anyone');
    for (const [k, f] of Object.entries(c.fields)) {
      const label = f.label || k;
      if (NEVER_NAMES.test(k)) say('stop', `${label} in ${id} can't be stored. Passwords, card codes and PINs don't belong in app data`, `Remove ${k}. Sign-in is already handled by the backend`, 'Security');
      if (!looksPersonal(k, f)) continue;
      personal++;
      const shownToAll = seenByAll && (!f.only || f.only.includes('anyone'));
      if (shownToAll && looksSensitive(k, f)) say('stop', `Everyone could see ${label} in ${id}, and it's sensitive`, `Say who may see it, such as only staff`, law('GDPR, Article 9', 'India DPDP Act, section 8'));
      else if (shownToAll) { open++; say(PERSONAL_TYPES.has(f.type) ? 'stop' : 'warn', `Everyone can see ${label} in ${id}, and it's a personal detail`, 'Say who may see it, such as only staff', law('GDPR, Article 5', 'India DPDP Act, section 8')); }
    }
    if (Object.entries(c.fields).some(([k, f]) => looksPersonal(k, f)) && !c.keep_days) say('warn', `Nothing says how long ${id} keeps personal details`, 'Say a number of days, such as keep for 90 days', law('GDPR, Article 5(1)(e)', 'India DPDP Act, section 8(7)'));
    if (['change', 'remove'].some((k) => c.can?.[k]?.includes('anyone'))) say('warn', `Anyone can change or remove ${id}`, 'Limit that to a role such as staff', 'Security');
  }
  if (personal) {
    if (!r.purpose) say('warn', 'The app collects personal details without saying why', 'Add a purpose in words the person will read', law('GDPR, Article 13', 'India DPDP Act, section 5'));
    if (!r.consent) say('warn', 'The app doesn\'t ask for consent before it keeps personal details', 'Turn consent on, unless another legal ground fits', law('GDPR, Article 6', 'India DPDP Act, section 6'));
    if (!r.contact) say('warn', 'People can\'t see who to ask about their details', 'Add a contact', law('GDPR, Article 13', 'India DPDP Act, section 5'));
    if (!open) say('good', 'Personal details are hidden from people who shouldn\'t see them');
  }
  if (r.children && personal) say('warn', 'Details about children need the consent of a parent or guardian, checked by you', 'Collect as little as you can, and check who gives the consent', law('GDPR, Article 8', 'India DPDP Act, section 9'));
  for (const a of doc.ai || []) {
    const name = a.title || a.id;
    if (a.decides_about_people && !a.person_checks) say('stop', `${name} would decide about people with nobody checking`, 'Let a person confirm every result', law('GDPR, Article 22; EU AI Act, Article 14', ''));
    if (a.for.includes('anyone')) say('warn', `Anyone can use ${name}, which can cost money when an AI model is connected`, 'Limit it to a role such as staff', 'Security');
    say('good', `${name} always says that its answer was made by AI, or made without it`, null, 'EU AI Act, Article 50');
  }
  return out;
}
