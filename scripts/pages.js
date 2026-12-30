// The pages of the website made from the .md files: every guide, the project's own documents, and each business
// starter and example in plain words. scripts/build.js calls writePages() after it has written the starters and
// examples, so the pages always say what the files say. The pages run no scripts, like the front page.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';

const REPO = 'https://github.com/spacetechbusiness/omnifrax';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const unesc = (s) => s.replace(/&(amp|lt|gt|quot);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"' }[e]));

// ---------- Markdown to HTML ----------
// Only what these documents use: headings, paragraphs, lists, tables, fenced code, quotes, rules, links, pictures,
// bold, italics, code, and the <details> lines that bench/report.js writes. Any other HTML is shown as text.

/** The id GitHub gives a heading, so links such as BENCHMARKS.md#hybrid-dsa work on both. */
export function slug(text, seen) {
  let s = text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
  if (seen) { const n = seen.get(s) || 0; seen.set(s, n + 1); if (n) s = `${s}-${n}`; }
  return s;
}
/** A heading or a paragraph without its Markdown: for ids, titles and descriptions. */
export function plain(s) {
  const code = []; // what is inside `code` stays as it is written, even when it looks like HTML
  return s.replace(/`([^`]*)`/g, (_, c) => `\u0000${code.push(c) - 1}\u0000`).replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*/g, '').replace(/<[^>]+>/g, '').replace(/\u0000(\d+)\u0000/g, (_, i) => code[i]).replace(/\s+/g, ' ').trim();
}

const emphasis = (s) => s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, '$1<em>$2</em>');

/** One line or paragraph of text. `ctx.url` turns a link in the .md file into one that works on the page. */
function inline(text, ctx) {
  const keep = [], hold = (html) => `\u0000${keep.push(html) - 1}\u0000`;
  let s = text.replace(/`([^`]+)`/g, (_, code) => hold(`<code>${esc(code)}</code>`));
  s = esc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
    const img = `<img src="${esc(ctx.url(unesc(url)))}" alt="${alt}" loading="lazy" decoding="async">`, narrow = ctx.narrow(unesc(url));
    return hold(narrow ? `<picture><source srcset="${esc(narrow)}" media="(max-width: 700px)">${img}</picture>` : img);
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => hold(`<a href="${esc(ctx.url(unesc(url)))}">${emphasis(label)}</a>`));
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)\u0000]*[^\s<).,;:!?\u0000])/g, (_, before, url) => `${before}${hold(`<a href="${url}">${url}</a>`)}`);
  s = emphasis(s);
  for (let k = 0; k < 4 && s.includes('\u0000'); k++) s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]);
  return s;
}

const BLANK = /^\s*$/, ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/, RULE = /^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const TABLE_LINE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const lead = (l) => /^ */.exec(l.replace(/\t/g, '    '))[0].length;
/** A line that starts a block of its own, so it can't carry on a paragraph. */
const opens = (l, next) => /^\s{0,3}(?:#{1,6}\s|```|~~~|>)/.test(l) || ITEM.test(l) || RULE.test(l) || /^<(?:\/?details|summary|!--)/.test(l) || (l.trimStart().startsWith('|') && TABLE_LINE.test(next || ''));
function cells(row) {
  const keep = []; let r = row.trim().replace(/`[^`]*`/g, (c) => `\u0001${keep.push(c) - 1}\u0001`);
  if (r.startsWith('|')) r = r.slice(1); if (r.endsWith('|') && !r.endsWith('\\|')) r = r.slice(0, -1);
  return r.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|').replace(/\u0001(\d+)\u0001/g, (_, k) => keep[k]));
}

/** Markdown in, HTML out. `ctx` is shared with what this calls, so headings get one set of ids. */
function blocks(src, ctx) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n'), out = []; let i = 0, m;
  while (i < lines.length) {
    const l = lines[i];
    if (BLANK.test(l)) { i++; continue; }
    if ((m = /^\s{0,3}(```+|~~~+)\s*([\w+-]*)/.exec(l))) {
      const fence = m[1], body = []; i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(fence)) body.push(lines[i++]);
      i++; out.push(`<pre class="code" tabindex="0"><code${m[2] ? ` class="language-${m[2]}"` : ''}>${esc(body.join('\n'))}</code></pre>`); continue;
    }
    if (l.startsWith('<!--')) { while (i < lines.length && !lines[i].includes('-->')) i++; i++; continue; }
    // The <details> and <summary> lines that bench/report.js writes, with the text inside already escaped.
    if (/^<\/?(?:details|summary)\b/.test(l)) { out.push(l.trim()); i++; continue; }
    if ((m = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))) {
      const n = m[1].length, text = plain(m[2]), id = slug(text, ctx.seen);
      if (n === 1 && !ctx.title) ctx.title = text; else if (n === 2) ctx.toc.push({ id, text });
      out.push(`<h${n} id="${id}">${inline(m[2], ctx)}</h${n}>`); i++; continue;
    }
    if (RULE.test(l)) { out.push('<hr>'); i++; continue; }
    if (l.trimStart().startsWith('|') && TABLE_LINE.test(lines[i + 1] || '')) {
      const head = cells(l), align = cells(lines[i + 1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
      const al = (k) => (align[k] ? ` class="${align[k]}"` : ''); i += 2; const rows = []; // classes: the pages allow no inline styles
      while (i < lines.length && lines[i].trimStart().startsWith('|')) rows.push(cells(lines[i++]));
      out.push(`<div class="table"><table><thead><tr>${head.map((c, k) => `<th scope="col"${al(k)}>${inline(c, ctx)}</th>`).join('')}</tr></thead><tbody>\n${rows.map((r) => `<tr>${head.map((_, k) => `<td${al(k)}>${inline(r[k] ?? '', ctx)}</td>`).join('')}</tr>`).join('\n')}\n</tbody></table></div>`);
      continue;
    }
    if (/^\s{0,3}>/.test(l)) {
      const body = []; while (i < lines.length && /^\s{0,3}>/.test(lines[i])) body.push(lines[i++].replace(/^\s{0,3}> ?/, ''));
      out.push(`<blockquote>${blocks(body.join('\n'), ctx)}</blockquote>`); continue;
    }
    if ((m = ITEM.exec(l))) {
      const ordered = /\d/.test(m[2]), first = ordered ? parseInt(m[2], 10) : 1, items = []; let loose = false;
      while (i < lines.length && (m = ITEM.exec(lines[i])) && /\d/.test(m[2]) === ordered) {
        const indent = m[1].length + m[2].length + 1, body = [m[3]]; i++;
        while (i < lines.length) {
          const n = lines[i];
          if (BLANK.test(n)) {
            let j = i; while (j < lines.length && BLANK.test(lines[j])) j++;
            if (j < lines.length && lead(lines[j]) >= indent) { while (i < j) { body.push(''); i++; } loose = true; continue; }
            break;
          }
          if (lead(n) >= indent) { body.push(n.replace(/\t/g, '    ').slice(indent)); i++; continue; }
          if (opens(n, lines[i + 1])) break;
          body.push(n.trim()); i++; // a line that carries on the item's text
        }
        items.push(body.join('\n'));
        let j = i; while (j < lines.length && BLANK.test(lines[j])) j++;
        const next = j < lines.length && ITEM.exec(lines[j]);
        if (j > i && next && /\d/.test(next[2]) === ordered && next[1].length < 2) { i = j; loose = true; }
      }
      const li = items.map((t) => { const h = blocks(t, ctx); return `<li>${!loose && /^<p>[\s\S]*<\/p>$/.test(h) && h.indexOf('<p>', 1) < 0 ? h.slice(3, -4) : h}</li>`; });
      out.push(ordered ? `<ol${first !== 1 ? ` start="${first}"` : ''}>\n${li.join('\n')}\n</ol>` : `<ul>\n${li.join('\n')}\n</ul>`); continue;
    }
    const para = [];
    while (i < lines.length && !BLANK.test(lines[i]) && !(para.length && opens(lines[i], lines[i + 1]))) para.push(lines[i++].trim());
    const text = para.join('\n'), alone = /^!\[[^\]]*\]\(([^)\s]+)\)$/.exec(text);
    if (!ctx.lead && !alone) ctx.lead = plain(text);
    out.push(alone ? `<figure class="shot${/\.svg$/i.test(alone[1]) ? ' chart' : ''}">${inline(text, ctx)}</figure>` : `<p>${inline(text, ctx)}</p>`);
  }
  return out.join('\n');
}

/**
 * Markdown in; the HTML, its title, its first paragraph and its sections out. `url` changes each link and picture;
 * `narrow` gives the narrow version of a picture, for phones, or nothing.
 */
export function markdown(src, { url = (u) => u, narrow = () => null } = {}) {
  const ctx = { url, narrow, seen: new Map(), toc: [], title: '', lead: '' };
  const html = blocks(src, ctx);
  return { html, title: ctx.title, lead: ctx.lead, toc: ctx.toc };
}

// ---------- which file becomes which page ----------
const GUIDES = [ // [file, its name in the lists, what it is about]
  ['Start here', [
    ['README.md', 'Overview', 'What Omnifrax is, what works today, and how it was tested.'],
    ['guides/business-owners.md', 'For business owners', 'From nothing to an app on your customers\' phones, without writing code.'],
    ['guides/learn.md', 'Learn in six lessons', 'Say it, check it, use it, then your first code. No experience needed.'],
    ['guides/how-it-is-built.md', 'How it is built', 'The path from words to a running app, through the code, the website and the tests.'],
  ]],
  ['Make apps', [
    ['guides/text-and-gestures.md', 'Words, voice and gestures', 'How sentences and hand shapes become JSON, and how to connect an AI model.'],
    ['guides/language.md', 'The language', 'Omnifrax code, part by part: the app, data, screens and views, and logic.'],
    ['guides/json-schema.md', 'The JSON layout', 'The one JSON document that describes a whole app.'],
    ['guides/file-formats.md', 'File formats', '.omnifrax for machines, .of for people who code, .md for everyone.'],
    ['guides/devices.md', 'Devices', 'Phones, computers, glasses and headsets: what works on each, and how it was tested.'],
    ['guides/glasses.md', 'Glasses and holographic displays', 'Meta and Google display glasses, a view for each person, and floating panels.'],
    ['guides/responsible-ai.md', 'Responsible AI and rules', 'What stops an approval, what gives a warning, and what every app gets.'],
  ]],
  ['For developers', [
    ['guides/libraries.md', 'The libraries', 'The four JavaScript libraries, with code you can copy.'],
    ['guides/moving-old-code.md', 'Moving old code', 'One file or a whole project, from GitHub, GitLab, Codeberg, a folder or a .zip, drawn in its Omni layers.'],
    ['guides/real-projects.md', 'Real projects', '19 public projects from GitHub, GitLab and Codeberg, brought in, and what came over of each.'],
    ['guides/known-parts.md', 'Making every part known', 'What isn\'t converted, how most of it became known parts, the lexicon behind it, and the plan for the rest.'],
    ['guides/one-to-many.md', 'One Omnifrax to many languages', 'An approved app out to JavaScript, Python, Java, HTML and SQL.'],
    ['guides/hybrid-dsa.md', 'Hybrid DSA', 'Number columns kept as rules, and how they answer from them.'],
    ['guides/performance.md', 'Performance', 'How fast version 0.2 is, why, and what it means for your app.'],
    ['editors/vscode-omnifrax/README.md', 'Editor support', 'Colours for .of and checks for .omnifrax in Visual Studio Code.'],
    ['guides/publish-on-github.md', 'Put it on GitHub Pages', 'Your own copy on GitHub, its website, and your own address.'],
  ]],
  ['The project', [
    ['BENCHMARKS.md', 'Benchmarks', 'Every measurement against 0.1.0, how it was made, and where it isn\'t faster.'],
    ['CHANGELOG.md', 'What changed', 'What is new and fixed in each version.'],
    ['ROADMAP.md', 'Roadmap', 'What comes next, and later.'],
    ['SECURITY.md', 'Security', 'How to report a problem, and how apps are kept safe.'],
    ['CONTRIBUTING.md', 'Contributing', 'How to help, every command, and how to test a change.'],
  ]],
];
/** Where each .md file's page is, inside docs/. */
function pagePath(file) {
  if (file === 'README.md') return 'guides/overview.html';
  if (file === 'editors/vscode-omnifrax/README.md') return 'guides/editor.html';
  if (/^[A-Z]+\.md$/.test(file)) return `guides/${file.slice(0, -3).toLowerCase()}.html`;
  if (file.startsWith('docs/')) return file.slice(5).replace(/\.md$/, '.html');
  return file.replace(/\.md$/, '.html');
}

// ---------- the page around the text ----------
function page({ at, here, title, lead, html, toc, side, source, version, eyebrow = '', buttons = '' }) {
  const root = posix.relative(posix.dirname(here), '.') || '.', to = (p) => `${root}/${p}`.replace(/^\.\//, '');
  const contents = toc.length >= 3 ? `<nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ol></nav>` : '';
  let body = contents ? html.replace(/<h2 /, `${contents}\n<h2 `) : html;
  if (eyebrow) body = `<p class="eyebrow">${eyebrow}</p>\n${body}`;
  if (buttons) body = body.replace(/(<\/h1>\n<p>[\s\S]*?<\/p>)/, `$1\n<p class="actions">${buttons}</p>`);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'">
  <title>${esc(title)} · Omnifrax</title>
  <meta name="description" content="${esc(lead.length > 200 ? `${lead.slice(0, 197).replace(/\s+\S*$/, '')}…` : lead)}">
  <meta name="theme-color" content="#0b6156">
  <link rel="icon" href="${to('icons/icon.svg')}" type="image/svg+xml">
  <link rel="apple-touch-icon" href="${to('icons/icon-180.png')}">
  <link rel="stylesheet" href="${to('site.css')}">
</head>
<body>
  <a class="skip" href="#main">Skip to the text</a>
  <header class="bar">
    <a class="brand" href="${to('index.html')}"><img src="${to('icons/icon.svg')}" alt="" width="28" height="28"> Omnifrax</a>
    <nav aria-label="Site">
      <a href="${to('index.html')}">Home</a> <a href="${to('guides/index.html')}">Guides</a> <a href="${to('index.html#starters')}">Starters</a> <a href="${to('guides/benchmarks.html')}">Speed</a> <a href="${REPO}">GitHub</a>
    </nav>
    <a class="button small" href="${to('studio.html')}">Open the studio</a>
  </header>
  <div class="doc">
    <main id="main" class="prose">
${body}
      <p class="source">This page is made from <a href="${REPO}/blob/main/${source}">${esc(source)}</a>, and changes with it.</p>
    </main>
    ${side(to)}
  </div>
  <footer>
    <p><strong>Omnifrax ${esc(version)}</strong>, a human-machine programming language. Apache-2.0. Copyright 2026 Kumaran Kanniappan.</p>
    <p><a href="${REPO}">Source code</a> <a href="${to('guides/index.html')}">Guides</a> <a href="${to('guides/changelog.html')}">What changed</a> <a href="${to('guides/security.html')}">Security</a> <a href="${to('studio.html')}">Studio</a> <a href="${to('holo.html')}">Floating panels</a> <a href="${to('glasses.html')}">Glasses</a> <a href="${to('omnifrax.schema.json')}">JSON Schema</a></p>
  </footer>
</body>
</html>
`;
}
const sideList = (title, items, here, to) => `<h2>${esc(title)}</h2><ul>${items.map(([path, label]) => `<li><a href="${to(path)}"${path === here ? ' aria-current="page"' : ''}>${esc(label)}</a></li>`).join('')}</ul>`;

/**
 * Writes every page. `at(p)` is the absolute path of p in the repository. `starters` is STARTERS' values.
 * Gives back the pages made, as [the .md file, its page in docs/].
 */
export function writePages({ at, version, starters }) {
  const made = [];
  const exists = (p) => existsSync(at(p));
  const guides = GUIDES.map(([group, list]) => [group, list.filter(([f]) => exists(f))]);
  const examples = existsSync(at('docs/examples')) ? readdirSync(at('docs/examples')).filter((f) => f.endsWith('.md')).sort() : [];
  const sources = [...guides.flatMap(([, list]) => list.map(([f]) => f)), ...starters.map((s) => `docs/starters/${s.id}.md`).filter(exists), ...examples.map((f) => `docs/examples/${f}`)];
  const pages = new Map(sources.map((f) => [f, pagePath(f)]));
  /** A link in `file`, as the page `here` needs it: pages for .md files, docs/ as served, the rest on GitHub. */
  const linker = (file, here) => (url) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return url;
    const [path, hash] = url.split('#'), target = posix.normalize(posix.join(posix.dirname(file), decodeURI(path))).replace(/\/$/, '');
    let site;
    if (pages.has(target)) site = pages.get(target);
    else if (target.startsWith('docs/')) site = target.slice(5);
    else return `${REPO}/${exists(target) && statSync(at(target)).isDirectory() ? 'tree' : 'blob'}/main/${target}${hash ? `#${hash}` : ''}`;
    return `${posix.relative(posix.dirname(here), site) || posix.basename(site)}${hash ? `#${hash}` : ''}`;
  };
  /** The narrow version of a picture in docs/ (speed.svg: speed-narrow.svg), as the page `here` needs it. */
  const narrower = (file, here) => (url) => {
    if (!/\.svg$/i.test(url) || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) return null;
    const target = posix.normalize(posix.join(posix.dirname(file), url)).replace(/\.svg$/i, '-narrow.svg');
    return target.startsWith('docs/') && exists(target) ? posix.relative(posix.dirname(here), target.slice(5)) : null;
  };
  const write = (here, text) => { mkdirSync(dirname(at(`docs/${here}`)), { recursive: true }); writeFileSync(at(`docs/${here}`), text); };
  const guideSide = (here) => (to) => `<nav class="doc-nav" aria-label="Guides">${guides.map(([group, list]) => sideList(group, list.map(([f, label]) => [pages.get(f), label]), here, to)).join('')}${sideList('Business starters', [['guides/index.html#starters', 'All 13, in plain words']], here, to)}</nav>`;

  // The guides and the project's documents.
  const read = new Map();
  for (const [, list] of guides) for (const [file] of list) {
    const here = pages.get(file), md = markdown(readFileSync(at(file), 'utf8'), { url: linker(file, here), narrow: narrower(file, here) });
    if (file === 'README.md') md.title = 'Overview';
    read.set(file, md); write(here, page({ at, here, ...md, side: guideSide(here), source: file, version })); made.push([file, here]);
  }
  // Each business starter and example, in plain words, with its files beside it.
  const starterSide = (here) => (to) => `<nav class="doc-nav" aria-label="Business starters">${sideList('Business starters', starters.filter((s) => pages.has(`docs/starters/${s.id}.md`)).map((s) => [`starters/${s.id}.html`, s.kind]), here, to)}${sideList('Guides', [['guides/index.html', 'All guides'], ['guides/business-owners.html', 'For business owners'], ['guides/file-formats.html', 'File formats']], here, to)}</nav>`;
  for (const s of starters) {
    const file = `docs/starters/${s.id}.md`; if (!pages.has(file)) continue;
    const here = pages.get(file), md = markdown(readFileSync(at(file), 'utf8'), { url: linker(file, here), narrow: narrower(file, here) });
    const eyebrow = `Business starter · ${esc(s.kind)}`, buttons = `<a class="button" href="../studio.html?starter=${s.id}">Open it in the studio</a> <a class="button quiet" href="${s.id}.omnifrax" download>Download the JSON</a>`;
    write(here, page({ at, here, ...md, title: `${md.title}: ${s.kind}`, side: starterSide(here), source: 'src/understand/starters.js', version, eyebrow, buttons })); made.push([file, here]);
  }
  for (const f of examples) {
    const file = `docs/examples/${f}`, name = f.slice(0, -3), here = pages.get(file), md = markdown(readFileSync(at(file), 'utf8'), { url: linker(file, here), narrow: narrower(file, here) });
    const files = ['omnifrax', 'of'].filter((x) => exists(`docs/examples/${name}.${x}`)).map((x) => `<a class="button quiet" href="${name}.${x}" download>Download .${x}</a>`).join(' ');
    write(here, page({ at, here, ...md, side: guideSide(here), source: `examples/${name}.omnifrax`, version, eyebrow: 'Example app, approved', buttons: files })); made.push([file, here]);
  }

  // The list of every page, with the first sentence of each.
  const here = 'guides/index.html', to = (p) => posix.relative('guides', p);
  const first = (t) => { const m = /^.*?[.!?](?=\s|$)/.exec(t); return m ? m[0] : t; };
  const card = (f, label, about) => `<li><a href="${to(pages.get(f))}"><strong>${esc(label)}</strong></a><br><span class="soft">${esc(about || first(read.get(f).lead))}</span></li>`;
  const html = `<h1 id="guides">Guides</h1>
<p class="lead">Everything about Omnifrax, from your first app to how it is built. Each page is also a file in the repository, so you can read it on GitHub or offline.</p>
${guides.map(([group, list]) => `<h2 id="${slug(group)}">${esc(group)}</h2>\n<ul class="pages">${list.map(([f, label, about]) => card(f, label, about)).join('')}</ul>`).join('\n')}
<h2 id="starters">Business starters, in plain words</h2>
<p>Each starter is a whole app. Read what it does before you open it in the studio.</p>
<ul class="pages">${starters.filter((s) => pages.has(`docs/starters/${s.id}.md`)).map((s) => `<li><a href="${to(`starters/${s.id}.html`)}"><strong>${esc(s.kind)}</strong></a><br><span class="soft">${esc(s.about)}</span></li>`).join('')}</ul>
<h2 id="examples">Example apps</h2>
<ul class="pages">${examples.map((f) => { const p = pages.get(`docs/examples/${f}`), t = markdown(readFileSync(at(`docs/examples/${f}`), 'utf8')); return `<li><a href="${to(p)}"><strong>${esc(t.title)}</strong></a><br><span class="soft">${esc(first(t.lead))}</span></li>`; }).join('')}</ul>`;
  write(here, page({ at, here, title: 'Guides', lead: 'Every Omnifrax guide, from your first app to how it is built, and each business starter in plain words.', html, toc: [], side: guideSide(here), source: 'guides', version }));
  return made;
}
