import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = process.argv[2];
if (!base) throw new Error('Usage: npm run check:agent -- <base URL>');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(base).hostname);
async function get(path, headers = {}) {
  const response = await fetch(new URL(path, base), { headers });
  assert.equal(response.status, 200, `${path}: HTTP status`);
  return { response, body: await response.text() };
}
const { body: robots } = await get('/robots.txt');
assert.match(robots, /^Sitemap:\s*https:\/\/jparmstrong\.vercel\.app\/sitemap-index\.xml\s*$/m);
assert.match(robots, /^Content-Signal:\s*search=yes,\s*ai-input=yes,\s*ai-train=no\s*$/m);
const { body: index } = await get('/llms.txt');
assert.match(index, /llms-full\.txt/);
const mdPaths = [...new Set([...index.matchAll(/https:\/\/jparmstrong\.vercel\.app(\/[^)\s]+\.md)/g)].map((m) => m[1]))];
assert.ok(mdPaths.includes('/index.md') && mdPaths.includes('/en/index.md') && mdPaths.some((p) => p.includes('/adr/')), 'llms.txt lists home and ADR pages');
const { body: full } = await get('/llms-full.txt');
const { body: sitemapIndex } = await get('/sitemap-index.xml');
const sitemapPaths = [...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
assert.ok(sitemapPaths.length, 'sitemap index lists sitemaps');
const sitemap = (await Promise.all(sitemapPaths.map(async (p) => (await get(p)).body))).join('\n');
const entries = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
const sitemapPages = entries.map((entry) => new URL(entry.match(/<loc>([^<]+)<\/loc>/)[1]).pathname.replace(/\/$/, '') || '/');
assert.equal(sitemapPages.length, mdPaths.length, 'every sitemap page must be listed in llms.txt');
for (const mdPath of mdPaths) {
  const page = mdPath === '/index.md' ? '/' : mdPath === '/en/index.md' ? '/en' : mdPath.slice(0, -3);
  const { response: htmlResponse, body: html } = await get(page);
  assert.match(htmlResponse.headers.get('content-type') ?? '', /text\/html/i, page);
  assert.ok(html.includes(`rel="alternate" type="text/markdown" href="https://jparmstrong.vercel.app${mdPath}"`), `${page}: Markdown alternate`);
  const { response: mdResponse, body: markdown } = await get(mdPath);
  assert.ok(markdown.startsWith('> Site index: [llms.txt](https://jparmstrong.vercel.app/llms.txt) · [llms-full.txt](https://jparmstrong.vercel.app/llms-full.txt)'), `${mdPath}: index note`);
  assert.ok(full.includes(markdown), `${mdPath}: included in llms-full.txt`);
  const entry = entries[sitemapPages.indexOf(page)];
  assert.ok(entry, `${page}: sitemap entry`);
  for (const lang of ['es', 'en']) {
    const alternate = html.match(new RegExp(`hreflang="${lang}" href="([^"]+)"`));
    assert.ok(alternate && entry.includes(`hreflang="${lang}"`) && entry.includes(`href="${alternate[1]}"`), `${page}: ${lang} sitemap alternate`);
  }
  if (!local) {
    assert.match(mdResponse.headers.get('content-type') ?? '', /text\/markdown/i, mdPath);
    assert.match(htmlResponse.headers.get('link') ?? '', /<\/llms\.txt>/i, page);
    assert.match(htmlResponse.headers.get('vary') ?? '', /\baccept\b/i, page);
    const { response: negotiated, body } = await get(page, { Accept: 'text/markdown' });
    assert.match(negotiated.headers.get('content-type') ?? '', /text\/markdown/i, page);
    assert.match(negotiated.headers.get('vary') ?? '', /\baccept\b/i, page);
    assert.match(negotiated.headers.get('link') ?? '', /<\/llms\.txt>/i, page);
    assert.equal(body, markdown, `${page}: negotiated Markdown`);
  }
}
if (local) {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url)));
  assert.ok(config.rewrites?.some((r) => r.has?.some((h) => h.type === 'header' && h.key.toLowerCase() === 'accept' && h.value.includes('text/markdown'))), 'Vercel conditional Accept rewrite');
  assert.ok(config.headers?.some((r) => r.source === '/(.*)' && r.headers.some((h) => h.key.toLowerCase() === 'vary' && /accept/i.test(h.value)) && r.headers.some((h) => h.key.toLowerCase() === 'link' && h.value.includes('/llms.txt'))), 'Vercel global Vary and Link');
  assert.ok(config.headers?.some((r) => r.source.includes('.md') && r.headers.some((h) => h.key.toLowerCase() === 'content-type' && h.value.includes('text/markdown'))), 'Vercel Markdown Content-Type');
  for (const mdPath of mdPaths) {
    const page = mdPath === '/index.md' ? '/' : mdPath === '/en/index.md' ? '/en' : mdPath.slice(0, -3);
    const rule = config.rewrites.find((r) => r.source === page || (r.source.endsWith('/:slug') && page.startsWith(r.source.slice(0, -5))));
    assert.ok(rule?.has?.some((h) => h.key === 'accept' && h.value.includes('text/markdown')), `${page}: conditional rewrite`);
    const destination = rule.destination.replace(':slug', page.split('/').pop());
    assert.equal(destination, mdPath, `${page}: rewrite destination`);
    assert.ok(config.headers.some((h) => h.source === rule.source && h.has?.some((x) => x.key === 'accept') && h.headers.some((x) => x.key.toLowerCase() === 'content-type' && x.value.includes('text/markdown'))), `${page}: negotiated Content-Type`);
  }
  console.log('Local checks passed; Vercel routing and headers require a deployed preview.');
} else console.log('Agent readiness checks passed.');
