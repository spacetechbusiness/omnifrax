// Projects on git hosts: GitHub, GitLab (gitlab.com or a company's own), Bitbucket, and Codeberg, Gitea or Forgejo.
// Each one lists the project's files and gives each file, the way a web page may ask for them (all four allow it).
// GitLab and Codeberg give the whole project as one .zip instead, when it isn't too large. GitLab doesn't give it to a
// web page, so in the studio each file of a project on GitLab is asked for.
// Only public projects are read without signing in. The command line can pass a token for a private one.
// A .zip address is fetched as a whole. Nothing is sent to a host except which project and files to give.
import { fromZip } from './sources.js';

const enc = encodeURIComponent, encPath = (p) => p.split('/').map(enc).join('/');
export const HOSTS = { github: 'GitHub', gitlab: 'GitLab', bitbucket: 'Bitbucket', gitea: 'Codeberg, Gitea or Forgejo' };

/** Where an address points: { kind, origin, parts, ref, folder }, or null when it isn't the address of a project.
 *  kind is github, gitlab, bitbucket, gitea, zip, or null for a host Omnifrax doesn't know by name. With bare,
 *  owner/project means a project on GitHub. */
export function parseAddress(address, { bare = false } = {}) {
  let s = String(address ?? '').trim(); if (!s || s.length > 2000) return null;
  const ssh = /^(?:ssh:\/\/)?git@([^:/\s]+)[:/](\S+)$/i.exec(s); if (ssh) s = `https://${ssh[1]}/${ssh[2]}`;
  // GitHub names have no dots, so gitlab.com/group isn't one.
  if (bare && /^[a-z0-9][a-z0-9-]{0,38}\/[\w.-]+$/i.test(s)) s = `https://github.com/${s}`;
  if (!/^https?:\/\//i.test(s)) { if (/^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S/i.test(s)) s = `https://${s}`; else return null; }
  let u; try { u = new URL(s); } catch { return null; }
  const host = u.hostname.toLowerCase(), origin = `${u.protocol}//${u.host}`;
  // The "Download ZIP" links of the hosts lead to the project itself, which a web page may read where it may not fetch the zip.
  const archive = /^\/([^/]+)\/([^/]+)\/archive\/(?:refs\/(?:heads|tags)\/)?(.+)\.zip$/i.exec(u.pathname);
  if (archive && /^(www\.)?github\.com$/.test(host)) return { kind: 'github', origin: 'https://github.com', parts: [archive[1], archive[2]], ref: decodeURIComponent(archive[3]), folder: '' };
  const lab = /^\/(.+?)\/-\/archive\/([^/]+)\/[^/]+\.zip$/i.exec(u.pathname);
  if (lab) return { kind: 'gitlab', origin, parts: lab[1].split('/').map(decodeURIComponent), ref: decodeURIComponent(lab[2]), folder: '' };
  const bucket = /^\/([^/]+)\/([^/]+)\/get\/(.+)\.zip$/i.exec(u.pathname);
  if (bucket && /^(www\.)?bitbucket\.org$/.test(host)) return { kind: 'bitbucket', origin: 'https://bitbucket.org', parts: [bucket[1], bucket[2]], ref: decodeURIComponent(bucket[3]), folder: '' };
  if (/\.zip$/i.test(u.pathname)) return { kind: 'zip', url: u.href, name: decodeURIComponent(u.pathname.split('/').pop()).replace(/\.zip$/i, '') };
  let segs; try { segs = u.pathname.replace(/\/+$/, '').replace(/\.git$/i, '').split('/').filter(Boolean).map(decodeURIComponent); } catch { return null; }
  if (segs.length < 2) return null;
  const at = (how, ref, rest) => ({ ref: ref || null, folder: how === 'tree' || how === 'src' ? rest.join('/') : how === 'blob' ? rest.slice(0, -1).join('/') : '' });
  if (host === 'github.com' || host === 'www.github.com') { const [owner, repo, how, ref, ...rest] = segs; return { kind: 'github', origin: 'https://github.com', parts: [owner, repo], ...(['tree', 'blob'].includes(how) ? at(how, ref, rest) : at()) }; }
  if (host === 'bitbucket.org' || host === 'www.bitbucket.org') { const [ws, repo, how, ref, ...rest] = segs; return { kind: 'bitbucket', origin: 'https://bitbucket.org', parts: [ws, repo], ...(how === 'src' ? at('src', ref, rest) : at()) }; }
  // GitLab: group/subgroup/project/-/tree/branch/folder. Groups can sit inside groups, so the project is everything before /-/.
  const dash = segs.indexOf('-');
  if (dash > 1 || host === 'gitlab.com' || /(^|\.)gitlab\./.test(host)) {
    const parts = dash > 1 ? segs.slice(0, dash) : segs, [how, ref, ...rest] = dash > 1 ? segs.slice(dash + 1) : [];
    return { kind: 'gitlab', origin, parts, ...(['tree', 'blob'].includes(how) ? at(how, ref, rest) : at()) };
  }
  // Codeberg, Gitea and Forgejo: owner/project/src/branch/main/folder
  const [owner, repo, how, what, ref, ...rest] = segs;
  if (host === 'codeberg.org' || host === 'gitea.com' || /(^|\.)(gitea|forgejo|codeberg)\./.test(host) || how === 'src') return { kind: 'gitea', origin, parts: [owner, repo], ...(how === 'src' && ['branch', 'tag', 'commit'].includes(what) ? at('src', ref, rest) : at()) };
  return { kind: null, origin, parts: segs, ref: null, folder: '' };
}

/** Asks a host, and turns its refusals into sentences a person can act on. */
async function ask(get, url, headers, host, init = {}) {
  let r; try { r = await get(url, { ...init, headers }); } catch { throw Object.assign(new Error(`${host} can't be reached from here. Check the connection, or download the project as a .zip and open that`), { unreachable: true }); }
  if (r.ok) return r;
  const left = r.headers.get('x-ratelimit-remaining') ?? r.headers.get('ratelimit-remaining');
  if (r.status === 429 || (r.status === 403 && left === '0')) throw Object.assign(new Error(`${host} lets each address ask only so many times without signing in, and that is used up for now. Try again in an hour, or download the project as a .zip and open that`), { limited: true });
  if (r.status === 404) throw Object.assign(new Error(`${host} has no public project there. Check the address. A private project needs a token, on the command line`), { status: 404 });
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error(`${host} says this project is private. On the command line a token opens it`), { status: r.status });
  throw Object.assign(new Error(`${host} answered ${r.status}`), { status: r.status });
}
const json = async (get, url, headers, host) => { const r = await ask(get, url, headers, host); try { return await r.json(); } catch { throw Object.assign(new Error(`${host} didn't answer as a git host does`), { status: 0 }); } };

// GitLab and Codeberg give a whole project as one .zip: two questions to the host instead of one for each file. Since
// 2026, GitLab.com answers only 60 questions an hour from one address without signing in, as GitHub does. Above this
// size, or when a web page isn't let to fetch the .zip, each file is asked for instead.
export const ARCHIVE_LIMIT = 40_000_000;
/** The bytes of an answer, or null when there are more than limit of them. Stops reading as soon as there are. */
async function upTo(r, limit) {
  if (Number(r.headers.get('content-length') || 0) > limit) { try { await r.body?.cancel(); } catch { /* already gone */ } return null; }
  if (!r.body?.getReader) { const b = new Uint8Array(await r.arrayBuffer()); return b.length > limit ? null : b; }
  const reader = r.body.getReader(), parts = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > limit) { await reader.cancel(); return null; } parts.push(value); }
  const out = new Uint8Array(size); let p = 0; for (const x of parts) { out.set(x, p); p += x.length; } return out;
}
/** The whole project from the .zip the host makes of it: { files, read, notes }, or null when it can't be had so, and
 *  each file is asked for instead. A host may limit its .zip files on their own (GitLab.com, to 5 a minute), so a
 *  refusal here doesn't mean each file would be refused too. When it would, the next question says so. */
async function wholeZip(get, url, headers, host, init) {
  let r; try { r = await ask(get, url, headers, host, init); } catch { return null; }
  let bytes; try { bytes = await upTo(r, ARCHIVE_LIMIT); } catch { return null; }
  if (!bytes) return null;
  try { const z = fromZip(bytes); return { files: z.list(), read: z.read, notes: z.notes }; } catch { return null; }
}

/** Each host: what it calls the project, how it lists the files, and how it gives one. */
const READ = {
  async github(a, get, token) {
    const [owner, repo] = a.parts, api = `https://api.github.com/repos/${enc(owner)}/${enc(repo)}`, h = { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) };
    const info = await json(get, api, h, 'GitHub'), ref = a.ref || info.default_branch || 'main', tree = await json(get, `${api}/git/trees/${encPath(ref)}?recursive=1`, h, 'GitHub');
    return { name: info.name || repo, about: info.description || '', ref, web: `https://github.com/${owner}/${repo}`, cut: !!tree.truncated,
      files: (tree.tree || []).filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: e.size || 0 })),
      read: (path) => ask(get, `https://raw.githubusercontent.com/${enc(owner)}/${enc(repo)}/${encPath(ref)}/${encPath(path)}`, token ? { Authorization: `Bearer ${token}` } : {}, 'GitHub') };
  },
  async gitlab(a, get, token) {
    const api = `${a.origin}/api/v4/projects/${enc(a.parts.join('/'))}`, h = token ? { Authorization: `Bearer ${token}` } : {}, host = a.origin === 'https://gitlab.com' ? 'GitLab' : new URL(a.origin).host;
    const info = await json(get, api, h, host), ref = a.ref || info.default_branch || 'main', web = info.web_url || `${a.origin}/${a.parts.join('/')}`;
    // GitLab refuses a .zip to a request that says a script on another site made it (Sec-Fetch-Mode: cors), so that other
    // sites can't link its downloads into theirs. Node's fetch says that of every request, unless it is made same-origin.
    // A browser never sends a same-origin request to another site, so in the studio each file is asked for instead.
    const whole = await wholeZip(get, `${api}/repository/archive.zip?sha=${enc(ref)}`, h, host, { mode: 'same-origin' });
    if (whole) return { name: info.name || a.parts.at(-1), about: info.description || '', ref, web, cut: false, ...whole };
    const files = []; let cut = true;
    for (let page = 1; page <= 300; page++) {
      const r = await ask(get, `${api}/repository/tree?recursive=true&per_page=100&page=${page}&ref=${enc(ref)}${a.folder ? `&path=${enc(a.folder)}` : ''}`, h, host), list = await r.json();
      files.push(...list.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: 0 })));
      if (list.length < 100 || r.headers.get('x-next-page') === '') { cut = false; break; }
    }
    return { name: info.name || a.parts.at(-1), about: info.description || '', ref, web, cut, files,
      read: (path) => ask(get, `${api}/repository/files/${enc(path)}/raw?ref=${enc(ref)}`, h, host) };
  },
  async bitbucket(a, get, token) {
    const [ws, repo] = a.parts, api = `https://api.bitbucket.org/2.0/repositories/${enc(ws)}/${enc(repo)}`, h = token ? { Authorization: `Bearer ${token}` } : {};
    const info = await json(get, api, h, 'Bitbucket'), ref = a.ref || info.mainbranch?.name || 'main', files = [];
    let url = `${api}/src/${encPath(ref)}/${a.folder ? `${encPath(a.folder)}/` : ''}?max_depth=50&pagelen=100`, page = 0;
    for (; url && page < 300; page++) { const j = await json(get, url, h, 'Bitbucket'); files.push(...(j.values || []).filter((e) => e.type === 'commit_file').map((e) => ({ path: e.path, size: e.size || 0 }))); url = typeof j.next === 'string' && j.next.startsWith('https://api.bitbucket.org/') ? j.next : null; }
    return { name: info.name || repo, about: info.description || '', ref, web: `https://bitbucket.org/${ws}/${repo}`, cut: !!url, files,
      read: (path) => ask(get, `${api}/src/${encPath(ref)}/${encPath(path)}`, h, 'Bitbucket') };
  },
  async gitea(a, get, token) {
    const [owner, repo] = a.parts, api = `${a.origin}/api/v1/repos/${enc(owner)}/${enc(repo)}`, h = token ? { Authorization: `token ${token}` } : {}, host = a.origin === 'https://codeberg.org' ? 'Codeberg' : new URL(a.origin).host;
    const info = await json(get, api, h, host), ref = a.ref || info.default_branch || 'main';
    const whole = await wholeZip(get, `${api}/archive/${encPath(ref)}.zip`, h, host);
    if (whole) return { name: info.name || repo, about: info.description || '', ref, web: info.html_url || `${a.origin}/${owner}/${repo}`, cut: false, ...whole };
    const files = []; let seen = 0, cut = true;
    for (let page = 1; page <= 100; page++) {
      const j = await json(get, `${api}/git/trees/${encPath(ref)}?recursive=true&per_page=1000&page=${page}`, h, host), tree = j.tree || []; seen += tree.length;
      files.push(...tree.filter((e) => e.type === 'blob').map((e) => ({ path: e.path, size: e.size || 0 })));
      if (!tree.length || (!j.truncated && seen >= (j.total_count || 0))) { cut = false; break; }
    }
    return { name: info.name || repo, about: info.description || '', ref, web: info.html_url || `${a.origin}/${owner}/${repo}`, cut, files,
      read: (path) => ask(get, `${api}/raw/${encPath(path)}?ref=${enc(ref)}`, h, host) };
  },
};

/** A project on a git host, as a source for bringProject. token opens a private project; give it only on a computer you trust.
 *  It goes in the Authorization header, which browsers and Node leave out when a host sends the request on to another one. */
export async function fromGitHost(address, { fetch: get = globalThis.fetch, token } = {}) {
  const a = parseAddress(address, { bare: true });
  if (!a) throw new Error('That isn\'t the address of a project. It looks like https://github.com/owner/project or https://gitlab.com/group/project');
  if (a.kind === 'zip') {
    const host = new URL(a.url).host, r = await ask(get, a.url, {}, host).catch((e) => { throw e.unreachable ? new Error(`${host} can't be reached from here. A web page can fetch projects from GitHub, GitLab, Bitbucket and Codeberg. Download the .zip and open it instead`) : e; });
    return { ...fromZip(new Uint8Array(await r.arrayBuffer()), { name: a.name }), address: a.url, host };
  }
  let got, kind = a.kind;
  if (kind) got = await READ[kind](a, get, token);
  else { // A host Omnifrax doesn't know by name: a company's own GitLab, Gitea or Forgejo answers like the ones it knows.
    // Asked too often is an answer from the right kind of host: trying the next kind would only be refused as well.
    for (const k of ['gitlab', 'gitea']) { try { got = await READ[k](k === 'gitea' ? { ...a, parts: a.parts.slice(0, 2) } : a, get, token); kind = k; break; } catch (e) { if (e.limited) throw e; /* not this kind */ } }
    if (!got) throw new Error(`${new URL(a.origin).host} isn't a host Omnifrax can read. It reads GitHub, GitLab, Bitbucket, Codeberg, Gitea and Forgejo. Download the project as a .zip and open that`);
  }
  const folder = a.folder ? `${a.folder.replace(/^\/+|\/+$/g, '')}/` : '', files = got.files.filter((f) => f.path.startsWith(folder)).map((f) => ({ ...f, path: f.path.slice(folder.length) }));
  if (folder && !files.length) throw new Error(`There is no folder ${a.folder} in this project`);
  const named = { github: 'GitHub', gitlab: 'GitLab', bitbucket: 'Bitbucket', gitea: 'Codeberg' }[kind], host = /^https:\/\/(github\.com|gitlab\.com|bitbucket\.org|codeberg\.org)$/.test(a.origin) ? named : new URL(a.origin).host;
  return {
    name: folder ? folder.slice(0, -1).split('/').pop() : got.name, about: folder ? '' : got.about, host,
    address: `${got.web}${a.ref || folder ? `${kind === 'gitlab' ? '/-' : ''}/${kind === 'bitbucket' || kind === 'gitea' ? 'src' : 'tree'}/${kind === 'gitea' ? 'branch/' : ''}${got.ref}${folder ? `/${folder.slice(0, -1)}` : ''}` : ''}`,
    notes: [...(got.notes || []), ...(got.cut ? [{ level: 'check', text: `${host} listed only part of this project, because it is very large. Download it as a .zip and open that to bring all of it` }] : [])],
    list: () => files,
    // From the .zip, a file is its bytes; asked for alone, it is the host's answer.
    read: async (path) => { const x = await got.read(folder + path); return x instanceof Uint8Array ? x : new Uint8Array(await x.arrayBuffer()); },
  };
}
