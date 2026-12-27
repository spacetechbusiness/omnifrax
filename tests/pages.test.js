// The website's pages made from the .md files (scripts/pages.js): the converter itself, and every page npm run build
// made. Each link must lead somewhere: to a file in docs/, to a heading that is there, or to a file in this repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markdown, slug } from '../scripts/pages.js';

const root = fileURLToPath(new URL('..', import.meta.url)), docs = join(root, 'docs');
const REPO = 'https://github.com/spacetechbusiness/omnifrax/';

test('Markdown becomes HTML: headings, lists, tables, code, quotes, links and pictures', () => {
  const md = markdown(`# Title

A *first* paragraph with **bold**, \`code <b>\` and [a link](other.md#part).
It carries on here, and a bare http://localhost:4000.

## Part one

- one
- two, with \`a | b\`

1. first
2. second

| A | B |
| --- | ---: |
| \`x\` | 2 |

> said once

\`\`\`js
const a = 1 < 2;
\`\`\`

![a chart](media/speed.svg)

<!-- left out -->
---

## Part one`, { url: (u) => u.replace(/\.md\b/, '.html') });
  assert.equal(md.title, 'Title'); assert.match(md.lead, /^A first paragraph with bold, code <b> and a link\./);
  assert.deepEqual(md.toc, [{ id: 'part-one', text: 'Part one' }, { id: 'part-one-1', text: 'Part one' }]);
  for (const part of ['<h1 id="title">Title</h1>', '<em>first</em>', '<strong>bold</strong>', '<code>code &lt;b&gt;</code>', '<a href="other.html#part">a link</a>', '<a href="http://localhost:4000">http://localhost:4000</a>.',
    '<ul>\n<li>one</li>\n<li>two, with <code>a | b</code></li>\n</ul>', '<ol>\n<li>first</li>\n<li>second</li>\n</ol>', '<th scope="col" class="right">B</th>', '<td><code>x</code></td>',
    '<blockquote><p>said once</p></blockquote>', '<code class="language-js">const a = 1 &lt; 2;</code>', '<figure class="shot chart"><img src="media/speed.svg" alt="a chart"', '<hr>']) assert.ok(md.html.includes(part), part);
  assert.ok(!md.html.includes('left out'));
  // HTML in the text is shown as text, never run.
  assert.ok(markdown('Look: <script>alert(1)</script>').html.includes('&lt;script&gt;'));
  assert.equal(slug('Where 0.2.0 is not faster'), 'where-020-is-not-faster'); assert.equal(slug('`omnifrax_nosql.js`'.replace(/`/g, '')), 'omnifrax_nosqljs');
});

test('every page made from a .md file has working links, its headings, and no Markdown left over', () => {
  const pages = ['guides', 'starters', 'examples'].flatMap((d) => readdirSync(join(docs, d)).filter((f) => f.endsWith('.html')).map((f) => `${d}/${f}`));
  assert.ok(pages.length >= 38, `${pages.length} pages`);
  const ids = new Map(), html = new Map();
  for (const p of pages) { const h = readFileSync(join(docs, p), 'utf8'); html.set(p, h); ids.set(p, new Set([...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))); }
  const idsOf = (p) => { if (!ids.has(p)) { const f = join(docs, p); ids.set(p, new Set(existsSync(f) ? [...readFileSync(f, 'utf8').matchAll(/ id="([^"]+)"/g)].map((m) => m[1]) : [])); } return ids.get(p); };
  const broken = [];
  for (const [p, h] of html) {
    const text = h.replace(/<pre[\s\S]*?<\/pre>|<code>[\s\S]*?<\/code>/g, '').replace(/<[^>]+>/g, ' ');
    for (const left of ['**', '](', '```', '<!--']) assert.ok(!text.includes(left) && !h.replace(/<pre[\s\S]*?<\/pre>/g, '').includes(left === '<!--' ? left : '\u0000'), `${p}: "${left}" is left over`);
    assert.match(h, /<title>[^<]+ · Omnifrax<\/title>/, p); assert.match(h, /<h1 id="/, p);
    assert.match(h, /script-src 'none'/, `${p} runs no scripts`); assert.ok(!/<script/i.test(h.replace(/<pre[\s\S]*?<\/pre>/g, '')), p);
    assert.ok(!/ style="/.test(h), `${p}: the pages allow no inline styles`);
    for (const [, url] of h.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const u = url.replace(/&amp;/g, '&');
      if (u.startsWith(REPO)) { const file = u.slice(REPO.length).replace(/^(?:blob|tree)\/main\//, '').split('#')[0]; if (file && !existsSync(join(root, file))) broken.push(`${p}: ${u}`); continue; }
      if (/^(?:[a-z]+:|\/\/)/i.test(u)) continue;
      const [path, hash] = u.split('#'), target = path ? posix.normalize(posix.join(posix.dirname(p), path.split('?')[0])) : p;
      if (!existsSync(join(docs, target))) { broken.push(`${p}: ${u}`); continue; }
      if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) broken.push(`${p}: ${u} (no #${hash} there)`);
    }
  }
  assert.deepEqual(broken, []);
});

test('the front page links to the pages, not to the .md files', () => {
  const front = readFileSync(join(docs, 'index.html'), 'utf8');
  assert.ok(front.includes('href="guides/index.html"') && front.includes('href="starters/salon.html"') && front.includes('href="guides/how-it-is-built.html"'));
  assert.ok(!/href="[^"]+\.md"/.test(front));
});
