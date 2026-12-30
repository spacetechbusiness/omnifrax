// Writes schema/omnifrax.schema.json. Edit the layout here, then run: npm run build
import { writeFileSync } from 'node:fs';

const ref = (n) => ({ $ref: `#/$defs/${n}` });
const list = (items, more = {}) => ({ type: 'array', items, ...more });
const obj = (properties, required = [], more = {}) => ({ type: 'object', properties, required, additionalProperties: false, ...more });
const text = (maxLength = 500, more = {}) => ({ type: 'string', maxLength, ...more });
const yes = { type: 'boolean' };
const banned = { not: { enum: ['__proto__', 'constructor', 'prototype'] } };

const expr = {
  description: 'A value or a calculation. Exactly one shape per object.',
  oneOf: [
    obj({ value: { type: ['string', 'number', 'boolean', 'null'] } }, ['value']),
    obj({ big: { type: 'string', pattern: '^-?[0-9]{1,2000}$' } }, ['big'], { description: 'A whole number too large for a JSON number' }),
    obj({ name: ref('codeName') }, ['name']),
    obj({ list: list(ref('expr')) }, ['list']),
    obj({ record: list(obj({ key: ref('expr'), value: ref('expr') }, ['key', 'value'])) }, ['record']),
    obj({ do: { enum: ['+', '-', '*', '/', '^', 'is', 'is not', '<', '<=', '>', '>=', 'and', 'or', 'in'] }, left: ref('expr'), right: ref('expr') }, ['do', 'left', 'right']),
    obj({ not: ref('expr') }, ['not']),
    obj({ minus: ref('expr') }, ['minus']),
    obj({ call: ref('codeName'), with: list(ref('expr')) }, ['call', 'with']),
    obj({ method: ref('codeName'), on: ref('expr'), with: list(ref('expr')) }, ['method', 'on', 'with']),
    obj({ new: ref('codeName'), with: list(ref('expr')) }, ['new', 'with']),
    obj({ item: ref('expr'), at: ref('expr') }, ['item', 'at']),
    obj({ field: ref('codeName'), of: ref('expr') }, ['field', 'of']),
    obj({ when: ref('expr'), then: ref('expr'), else: ref('expr') }, ['when', 'then', 'else']),
    obj({ given: list(ref('codeName')), give: ref('expr') }, ['given', 'give']),
    obj({ todo: text(4000), line: { type: 'integer' } }, ['todo']),
  ],
};
const stmt = {
  description: 'One step of logic. Exactly one shape per object.',
  oneOf: [
    obj({ set: ref('expr'), to: ref('expr') }, ['set', 'to']),
    obj({ show: list(ref('expr')) }, ['show'], { description: 'Writes the values with a space between them, then a new line' }),
    obj({ write: list(ref('expr')) }, ['write'], { description: 'Writes the values with nothing between them and no new line' }),
    obj({ if: list(obj({ when: ref('expr'), do: ref('steps') }, ['when', 'do']), { minItems: 1 }), otherwise: ref('steps') }, ['if']),
    obj({ while: ref('expr'), do: ref('steps'), each: ref('steps'), first: yes }, ['while', 'do'], { description: 'each runs after every turn; first means the body runs once before the check' }),
    obj({ for: ref('codeName'), in: ref('expr'), do: ref('steps') }, ['for', 'in', 'do']),
    obj({ give: ref('expr') }, ['give']),
    obj({ stop: { enum: ['loop', 'turn', 'function', 'program'] } }, ['stop']),
    obj({ run: ref('expr') }, ['run']),
    obj({ try: ref('steps'), as: ref('codeName'), failed: ref('steps') }, ['try', 'failed']),
    obj({ fail: ref('expr') }, ['fail']),
    obj({ share: list(ref('codeName'), { minItems: 1 }) }, ['share'], { description: 'Lets a function change these names outside itself' }),
    obj({ todo: text(4000), line: { type: 'integer' } }, ['todo'], { description: 'Old code that was not converted. Running it stops with an error.' }),
  ],
};
const fn = obj({ takes: list(ref('codeName')), defaults: { type: 'object', additionalProperties: ref('expr') }, do: ref('steps') }, ['takes', 'do']);

const field = obj({
  type: { enum: ['text', 'long_text', 'number', 'whole', 'money', 'yes_no', 'date', 'time', 'date_time', 'email', 'phone', 'link', 'choice', 'rating'] },
  label: text(120),
  required: yes,
  min: { type: 'number' }, max: { type: 'number' },
  maxLength: { type: 'integer', minimum: 1, maximum: 20000 },
  options: list(text(200), { minItems: 1, maxItems: 500 }),
  default: { type: ['string', 'number', 'boolean'] },
  personal: { type: 'boolean', description: 'Says something about a person' },
  sensitive: { type: 'boolean', description: 'Health, belief, money trouble, identity numbers and the like' },
  only: list(ref('role'), { description: 'Who may see this field. Left out: everyone who may see the record.' }),
  help: text(300),
}, ['type']);

const block = {
  oneOf: [
    obj({ kind: { const: 'heading' }, text: text(), level: { type: 'integer', minimum: 1, maximum: 6 } }, ['kind', 'text']),
    obj({ kind: { const: 'text' }, text: text(20000) }, ['kind', 'text']),
    obj({ kind: { const: 'bullets' }, items: list(text(5000)), ordered: yes }, ['kind', 'items']),
    obj({ kind: { const: 'table' }, columns: list(text(2000)), rows: list(list(text(5000))) }, ['kind', 'rows']),
    obj({ kind: { const: 'image' }, src: ref('safeLink'), alt: text(1000) }, ['kind', 'src', 'alt']),
    obj({ kind: { const: 'link' }, text: text(1000), to: ref('safeLink') }, ['kind', 'text', 'to']),
    obj({ kind: { const: 'form' }, data: ref('id'), ask: list(ref('id'), { minItems: 1 }), button: text(80), thanks: text(300) }, ['kind', 'data', 'ask']),
    obj({ kind: { const: 'list' }, data: ref('id'), shows: list(ref('id'), { minItems: 1 }), title: text(200), for: list(ref('role')) }, ['kind', 'data', 'shows']),
    obj({ kind: { const: 'total' }, data: ref('id'), field: ref('id'), title: text(200), for: list(ref('role')) }, ['kind', 'data', 'field']),
    obj({ kind: { const: 'run' }, function: ref('codeName'), ask: list(ref('codeName')), button: text(80), title: text(200) }, ['kind', 'function', 'ask'], { description: 'A small form that runs one function and shows the answer' }),
    obj({ kind: { const: 'go' }, text: text(200), screen: ref('id') }, ['kind', 'text', 'screen']),
    obj({ kind: { const: 'ai' }, use: ref('id') }, ['kind', 'use']),
  ],
};

const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Omnifrax app',
  description: 'The one layout everything in Omnifrax is built on: what people see, what the server does, what is stored, the logic, the AI features and the rules. It never mentions pixels, so the same file can be drawn on the web and on glasses.',
  ...obj({
    omnifrax: { const: '0.1' },
    app: obj({ name: ref('id'), title: text(120, { minLength: 1 }), about: text(2000), language: { type: 'string', pattern: '^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$' } }, ['name', 'title']),
    targets: list({ enum: ['web', 'glasses_meta', 'glasses_google', 'holographic'] }, { minItems: 1, uniqueItems: true, description: 'Where the app should appear. web covers phones and computers; holographic draws the screens as floating 3D panels for headsets and holographic displays.' }),
    roles: list(ref('role'), { uniqueItems: true, description: 'Kinds of people who sign in. anyone is always there.' }),
    data: { type: 'object', propertyNames: ref('id'), additionalProperties: ref('collection'), maxProperties: 100 },
    screens: list(obj({ id: ref('id'), title: text(200), for: list(ref('role')), show: list(ref('block')) }, ['id', 'title', 'show']), { minItems: 1 }),
    views: list(obj({ id: ref('id'), title: text(120), for: ref('role'), on: { enum: ['web', 'glasses_meta', 'glasses_google', 'holographic'] }, screens: list(ref('id'), { minItems: 1 }) }, ['id', 'for', 'on', 'screens']), { description: 'Parallel views: what each kind of person sees on each device, all fed by the same live data. Left out: everyone gets the screens their role allows.' }),
    logic: obj({
      functions: { type: 'object', propertyNames: ref('codeName'), additionalProperties: ref('fn') },
      kinds: { type: 'object', propertyNames: ref('codeName'), additionalProperties: obj({ create: ref('fn'), can: { type: 'object', propertyNames: ref('codeName'), additionalProperties: ref('fn') } }, ['can']) },
      start: ref('steps'),
    }),
    ai: list(obj({
      id: ref('id'), title: text(120), does: { enum: ['summarise', 'suggest', 'answer', 'sort', 'translate'] },
      over: ref('id'), for: list(ref('role')), about: text(1000),
      decides_about_people: { type: 'boolean', description: 'True when the result affects someone, such as a loan or a job' },
      person_checks: { type: 'boolean', description: 'A person confirms before the result is used' },
    }, ['id', 'does', 'over', 'for'])),
    input: obj({ voice: yes, gestures: { type: 'object', propertyNames: ref('gesture'), additionalProperties: { enum: ['next', 'back', 'choose', 'open', 'close', 'yes', 'no', 'nothing'] } } }),
    rules: obj({
      regions: list({ enum: ['IN', 'EU', 'UK', 'US', 'other'] }, { uniqueItems: true }),
      purpose: text(1000, { description: 'Why personal details are collected, in words the person will read' }),
      consent: yes,
      contact: text(300, { description: 'Who a person can write to about their details' }),
      children: { type: 'boolean', description: 'The app is meant for children, or collects details about them' },
    }),
    origin: obj({
      from: { enum: ['sentence', 'gesture', 'ai', 'html', 'javascript', 'python', 'java', 'c', 'php', 'basic', 'cobol', 'sql', 'json', 'omnifrax', 'project'] },
      file: text(300), words: list(text(4000)),
      notes: list(obj({ level: { enum: ['info', 'check', 'gap'] }, line: { type: 'integer' }, text: text(2000), source: text(4000) }, ['level', 'text'])),
    }, ['from'], { description: 'Where this came from. A gap is something Omnifrax did not understand or did not convert.' }),
    approval: obj({ by: text(120, { minLength: 1 }), at: text(40), fingerprint: { type: 'string', pattern: '^[0-9a-f]{64}$' }, gaps_accepted: yes }, ['by', 'at', 'fingerprint']),
  }, ['omnifrax', 'app', 'targets', 'screens']),
  $defs: {
    id: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,49}$', ...banned },
    codeName: { type: 'string', pattern: '^[A-Za-z_][A-Za-z0-9_]{0,99}$', ...banned },
    role: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,29}$', ...banned },
    gesture: { enum: ['pinch', 'fist', 'point', 'peace', 'open', 'thumbs_up', 'thumbs_down', 'horns'] },
    safeLink: { type: 'string', maxLength: 4000, pattern: '^(https?://|mailto:|tel:|#|\\.{0,2}/|[A-Za-z0-9_-][A-Za-z0-9_./?=&%#-]*$)' },
    field,
    collection: obj({
      title: text(120),
      fields: { type: 'object', propertyNames: ref('id'), additionalProperties: ref('field'), minProperties: 1, maxProperties: 200 },
      one_per: list(list(ref('id'), { minItems: 1 }), { description: 'No two records may share these fields, such as one booking per time' }),
      can: obj({ add: list(ref('role')), see: list(ref('role')), change: list(ref('role')), remove: list(ref('role')) }, [], { description: 'Left out: only signed-in roles. anyone opens it to everybody.' }),
      keep_days: { type: 'integer', minimum: 1, maximum: 36500 },
      before_add: ref('codeName'),
      start_with: list({ type: 'object' }, { maxItems: 5000 }),
    }, ['fields']),
    block, fn, steps: list(ref('stmt')), stmt, expr,
  },
};
export default schema;
const file = new URL('../schema/omnifrax.schema.json', import.meta.url);
writeFileSync(file, JSON.stringify(schema, null, 2) + '\n');
writeFileSync(new URL('../src/core/schema-data.js', import.meta.url), '// Made by scripts/make-schema.js. Do not edit.\nexport default ' + JSON.stringify(schema) + ';\n');
