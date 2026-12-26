// Checks a value against a JSON Schema. Covers the parts of draft 2020-12 that Omnifrax uses.
import schema from './schema-data.js';

const typeOf = (v) => v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;
const fits = (v, t) => { const k = typeOf(v); return k === t || (t === 'number' && k === 'integer'); };

export function check(value, node, root = node, path = '', out = []) {
  if (out.length > 50) return out;
  if (node.$ref) return check(value, node.$ref.split('/').slice(1).reduce((n, k) => n[k], root), root, path, out);
  const bad = (text) => out.push({ path: path || '/', text });
  if (node.type && ![].concat(node.type).some((t) => fits(value, t))) { bad(`should be ${[].concat(node.type).join(' or ')}, not ${typeOf(value)}`); return out; }
  if ('const' in node && value !== node.const) bad(`should be ${JSON.stringify(node.const)}`);
  if (node.enum && !node.enum.includes(value)) bad(`should be one of ${node.enum.join(', ')}`);
  if (node.not && !check(value, node.not, root, path).length) bad(`${JSON.stringify(value)} isn't allowed here`);
  if (typeof value === 'string') {
    if (node.minLength > value.length) bad('is empty or too short');
    if (node.maxLength < value.length) bad(`is longer than ${node.maxLength} characters`);
    if (node.pattern && !new RegExp(node.pattern, 'u').test(value)) bad(`${JSON.stringify(value.slice(0, 80))} has characters that aren't allowed here`);
  }
  if (typeof value === 'number') {
    if (value < node.minimum) bad(`should be at least ${node.minimum}`);
    if (value > node.maximum) bad(`should be at most ${node.maximum}`);
  }
  if (Array.isArray(value)) {
    if (value.length < node.minItems) bad('needs at least one entry');
    if (value.length > node.maxItems) bad(`has more than ${node.maxItems} entries`);
    if (node.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) bad('has the same entry twice');
    if (node.items) value.forEach((v, i) => check(v, node.items, root, `${path}/${i}`, out));
  } else if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    for (const k of node.required || []) if (!Object.hasOwn(value, k)) bad(`${k} is missing`);
    if (keys.length < node.minProperties) bad('needs at least one entry');
    if (keys.length > node.maxProperties) bad(`has more than ${node.maxProperties} entries`);
    for (const k of keys) {
      if (node.propertyNames) check(k, node.propertyNames, root, `${path}/${k}`, out);
      const known = node.properties && Object.hasOwn(node.properties, k);
      if (known) check(value[k], node.properties[k], root, `${path}/${k}`, out);
      else if (node.additionalProperties === false) bad(`${k} isn't part of the layout`);
      else if (node.additionalProperties) check(value[k], node.additionalProperties, root, `${path}/${k}`, out);
    }
  }
  if (node.oneOf) {
    // Pick the shape the author most likely meant, so the message is about that one.
    let best = null, hits = 0;
    for (const option of node.oneOf) {
      const errors = check(value, option, root, path);
      if (!errors.length) hits++;
      const near = shapeScore(value, option);
      if (!best || near > best.near) best = { near, errors };
    }
    if (hits === 0) out.push(...best.errors);
    else if (hits > 1) bad('fits more than one shape');
  }
  return out;
}
function shapeScore(value, option) {
  if (!value || typeof value !== 'object' || !option.properties) return 0;
  if (option.properties.kind?.const) return option.properties.kind.const === value.kind ? 100 : 0;
  return (option.required || []).filter((k) => Object.hasOwn(value, k)).length * 3 - Object.keys(value).filter((k) => !option.properties[k]).length * 2;
}

/** Layout check, then the checks a schema can't express: does every name point at something real? */
export function validate(doc) {
  const errors = check(doc, schema);
  if (errors.length) return errors;
  const bad = (path, text) => errors.push({ path, text });
  const roles = new Set(['anyone', ...(doc.roles || [])]);
  const data = doc.data || {}, fns = doc.logic?.functions || {};
  const has = (o, k) => Object.hasOwn(o, k);
  const role = (names, path) => (names || []).forEach((r) => roles.has(r) || bad(path, `${r} isn't one of the roles`));
  for (const [id, c] of Object.entries(data)) {
    for (const [k, f] of Object.entries(c.fields)) {
      role(f.only, `/data/${id}/fields/${k}/only`);
      if (f.type === 'choice' && !f.options) bad(`/data/${id}/fields/${k}`, 'a choice needs options');
      if (['id', 'created'].includes(k)) bad(`/data/${id}/fields/${k}`, `${k} is kept for Omnifrax itself`);
    }
    (c.one_per || []).flat().forEach((k) => has(c.fields, k) || bad(`/data/${id}/one_per`, `${k} isn't a field`));
    Object.entries(c.can || {}).forEach(([k, v]) => role(v, `/data/${id}/can/${k}`));
    if (c.before_add && !has(fns, c.before_add)) bad(`/data/${id}/before_add`, `there is no function ${c.before_add}`);
  }
  const ids = new Set();
  doc.screens.forEach((s, i) => {
    if (ids.has(s.id)) bad(`/screens/${i}`, `two screens are called ${s.id}`);
    ids.add(s.id); role(s.for, `/screens/${i}/for`);
  });
  doc.screens.forEach((s, i) => s.show.forEach((b, j) => {
    const path = `/screens/${i}/show/${j}`;
    role(b.for, `${path}/for`);
    if (b.data && !has(data, b.data)) return bad(path, `there is no data called ${b.data}`);
    if (b.kind !== 'run') for (const k of [...(b.ask || []), ...(b.shows || []), ...(b.field ? [b.field] : [])]) if (!has(data[b.data].fields, k)) bad(path, `${b.data} has no field ${k}`);
    if (b.kind === 'run' && !has(fns, b.function)) bad(path, `there is no function ${b.function}`);
    if (b.kind === 'go' && !ids.has(b.screen)) bad(path, `there is no screen ${b.screen}`);
    if (b.kind === 'ai' && !(doc.ai || []).some((a) => a.id === b.use)) bad(path, `there is no AI feature ${b.use}`);
  }));
  const views = new Set();
  (doc.views || []).forEach((v, i) => {
    if (views.has(v.id)) bad(`/views/${i}`, `two views are called ${v.id}`);
    views.add(v.id); role([v.for], `/views/${i}/for`);
    if (!doc.targets.includes(v.on)) bad(`/views/${i}/on`, `${v.on} isn't one of the targets`);
    v.screens.forEach((s) => ids.has(s) || bad(`/views/${i}/screens`, `there is no screen ${s}`));
  });
  (doc.ai || []).forEach((a, i) => { role(a.for, `/ai/${i}/for`); if (!has(data, a.over)) bad(`/ai/${i}`, `there is no data called ${a.over}`); });
  return errors;
}
export { schema };
