// Post-prerender SEO audit of every page Google gets as static HTML
// (dist/<route>/index.html). Added 2026-12-26 with the full technical SEO
// audit (CHANGELOG). Runs after verify-seo in the deploy workflow.
//
// It reads what a crawler receives *without* running JavaScript, so it also
// catches a page that prerendered as an empty shell.
//
// Fails the build (exit 1) only on real indexing blockers:
//   - a public page (sitemap route) saved with robots noindex
//   - a page with more than one canonical tag
//   - a JSON-LD block that isn't valid JSON (Google drops the whole block)
// Everything else is a warning listed in the job summary: missing or
// duplicate title/description, missing Open Graph tags, og:url that differs
// from the canonical, no <h1>, no BreadcrumbList on a nested page, very
// little text (an empty shell), and doubled place labels ("Cyprus, Cyprus").
//
// Usage: node scripts/audit-seo-pages.mjs [distDir]
import { readFile, readdir, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE_URL = 'https://www.allergy-free-travel.com';

// Routes that are client-only and noindex on purpose; never in the sitemap.
const NOINDEX_OK = [/^\/latest\/$/, /^\/trip-pack\//, /^\/newsletter\//, /^\/search-results\//, /^\/reviews\/(confirm|moderate)\//, /^\/get-the-badge\/confirm\//];

// Country names in English, for the doubled-label check ("Cyprus, Cyprus").
// Doubled street/district names in real addresses ("Sayan, Sayan") are fine.
const COUNTRIES = (() => {
  const names = new Set(['Singapore', 'Monaco', 'Hong Kong', 'Macau', 'Luxembourg']);
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const n = dn.of(code);
      if (n && n !== code) names.add(n);
    }
  } catch { /* no Intl region names: keep the short list */ }
  return names;
})();

const decode = (s) => s
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');

function attr(tag, name) {
  const m = tag.match(new RegExp(`\\b${name}="([^"]*)"`));
  return m ? decode(m[1]) : null;
}

function metaContent(html, key, value) {
  for (const tag of html.match(/<meta\b[^>]*>/g) || []) {
    if (attr(tag, key) === value) return attr(tag, 'content');
  }
  return null;
}

export function auditHtml(route, html) {
  const head = (html.split(/<\/head>/i)[0]) || html;
  const body = html.slice(head.length);
  const issues = [];
  const add = (severity, code, detail = '') => issues.push({ severity, code, detail });

  const robots = (metaContent(head, 'name', 'robots') || '').toLowerCase();
  const noindex = robots.includes('noindex');

  const canonicals = (head.match(/<link\b[^>]*>/g) || []).filter((t) => attr(t, 'rel') === 'canonical' && attr(t, 'href'));
  const canonical = canonicals[0] ? attr(canonicals[0], 'href') : null;
  if (canonicals.length > 1) add('error', 'canonical-multiple', canonicals.map((t) => attr(t, 'href')).join(' | '));

  const titleM = head.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = titleM ? decode(titleM[1]).trim() : '';
  const description = (metaContent(head, 'name', 'description') || '').trim();

  const og = {
    title: metaContent(head, 'property', 'og:title'),
    description: metaContent(head, 'property', 'og:description'),
    url: metaContent(head, 'property', 'og:url'),
    image: metaContent(head, 'property', 'og:image'),
  };

  const text = decode(body
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim();

  const ldTypes = [];
  for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (n) => {
        if (Array.isArray(n)) return n.forEach(walk);
        if (n && typeof n === 'object') {
          if (n['@type']) [].concat(n['@type']).forEach((t) => ldTypes.push(t));
          if (n['@graph']) walk(n['@graph']);
        }
      };
      walk(JSON.parse(m[1]));
    } catch (e) {
      add('error', 'jsonld-invalid', String(e.message).slice(0, 120));
    }
  }

  if (!noindex) {
    if (!canonical) add('warn', 'canonical-missing');
    if (!title) add('warn', 'title-missing');
    else if (title.length > 70) add('warn', 'title-long', `${title.length} chars`);
    if (!description) add('warn', 'description-missing');
    else if (description.length < 70 || description.length > 175) add('warn', 'description-length', `${description.length} chars`);
    for (const k of ['title', 'description', 'url', 'image']) if (!og[k]) add('warn', `og-${k}-missing`);
    if (og.url && canonical && og.url !== canonical) add('warn', 'og-url-not-canonical', `${og.url} vs ${canonical}`);
    const h1s = (body.match(/<h1\b/gi) || []).length;
    if (h1s === 0) add('warn', 'h1-missing');
    if (route.split('/').filter(Boolean).length >= 2 && !ldTypes.includes('BreadcrumbList')) add('warn', 'breadcrumb-jsonld-missing');
    if (text.length < 600) add('warn', 'thin-static-html', `${text.length} chars of text without JavaScript`);
    for (const m of text.matchAll(/\b([A-Z][a-z]+(?: [A-Z][a-z]+)?), \1\b/g)) {
      if (COUNTRIES.has(m[1])) { add('warn', 'doubled-place-label', m[0]); break; }
    }
  }

  // Crawlable internal links (<a href>) in the static HTML, as routes.
  const links = new Set();
  for (const m of body.matchAll(/<a\b[^>]*\bhref="([^"#?]*)[^"]*"/gi)) {
    let href = decode(m[1]);
    if (href.startsWith(BASE_URL)) href = href.slice(BASE_URL.length) || '/';
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    if (!href.endsWith('/') && !/\.[a-z0-9]+$/i.test(href)) href += '/';
    links.add(href);
  }

  return { route, noindex, canonical, title, description, ldTypes: [...new Set(ldTypes)], textLength: text.length, links: [...links], issues };
}

async function findIndexFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await findIndexFiles(full)));
    else if (entry.name === 'index.html') out.push(full);
  }
  return out;
}

async function main() {
  const DIST = path.resolve(process.argv[2] || 'dist');
  if (!existsSync(DIST)) {
    console.error(`[audit-seo] ${DIST} not found; run build + prerender first`);
    process.exit(1);
  }
  const files = await findIndexFiles(DIST);
  const pages = [];
  for (const f of files) {
    const rel = path.relative(DIST, path.dirname(f)).split(path.sep).join('/');
    const route = rel ? `/${rel}/` : '/';
    pages.push(auditHtml(route, await readFile(f, 'utf8')));
  }

  // Duplicate titles/descriptions across indexable pages.
  const indexable = pages.filter((p) => !p.noindex);
  for (const field of ['title', 'description']) {
    const by = new Map();
    for (const p of indexable) if (p[field]) by.set(p[field], [...(by.get(p[field]) || []), p]);
    for (const [, group] of by) if (group.length > 1) {
      for (const p of group) p.issues.push({ severity: 'warn', code: `${field}-duplicate`, detail: `shared with ${group.filter((g) => g !== p).map((g) => g.route).join(', ')}` });
    }
  }

  // Orphans: indexable pages no other prerendered page links to with a
  // plain <a href> (Google finds them only through the sitemap).
  const inbound = new Map();
  for (const p of pages) for (const l of p.links) if (l !== p.route) inbound.set(l, (inbound.get(l) || 0) + 1);
  for (const p of indexable) {
    if (p.route !== '/' && !inbound.get(p.route)) p.issues.push({ severity: 'warn', code: 'orphan-no-internal-links' });
  }
  // Internal links to a route that has no prerendered page (would be served
  // the SPA shell or a 404).
  const known = new Set(pages.map((p) => p.route));
  const dead = new Map();
  for (const p of pages) for (const l of p.links) {
    if (known.has(l) || /\.[a-z0-9]+$/i.test(l) || /^\/(downloads|badges|pins|\.netlify)\//.test(l)) continue;
    if (NOINDEX_OK.some((re) => re.test(l))) continue;
    dead.set(l, [...(dead.get(l) || []), p.route]);
  }
  for (const [l, from] of dead) {
    const p = pages.find((x) => x.route === from[0]);
    p.issues.push({ severity: 'warn', code: 'link-to-unprerendered-route', detail: `${l} (linked from ${from.length} page(s))` });
  }

  // A prerendered public page with noindex is an indexing blocker, unless it
  // is one of the deliberate noindex routes.
  for (const p of pages) {
    if (p.noindex && !NOINDEX_OK.some((re) => re.test(p.route))) {
      p.issues.push({ severity: 'error', code: 'noindex-on-public-page' });
    }
  }

  const all = pages.flatMap((p) => p.issues.map((i) => ({ ...i, route: p.route })));
  const errors = all.filter((i) => i.severity === 'error');
  const counts = {};
  for (const i of all) counts[`${i.severity}:${i.code}`] = (counts[`${i.severity}:${i.code}`] || 0) + 1;

  const lines = [
    `## SEO page audit (${pages.length} prerendered pages, ${indexable.length} indexable)`,
    '',
    '| Issue | Pages |', '|---|---|',
    ...Object.entries(counts).sort().map(([k, n]) => `| ${k} | ${n} |`),
    '',
  ];
  for (const code of [...new Set(all.map((i) => i.code))].sort()) {
    const ex = all.filter((i) => i.code === code).slice(0, 8);
    lines.push(`<details><summary>${code} (${all.filter((i) => i.code === code).length})</summary>`, '');
    for (const i of ex) lines.push(`- \`${i.route}\`${i.detail ? ` ${i.detail}` : ''}`);
    lines.push('', '</details>');
  }
  const report = lines.join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report + '\n');

  if (errors.length) {
    console.error(`[audit-seo] ${errors.length} indexing blocker(s); failing the build.`);
    process.exit(1);
  }
  console.log(`[audit-seo] OK: no indexing blockers in ${pages.length} pages (${all.length} warnings).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => { console.error('[audit-seo] Unexpected error:', err); process.exit(1); });
}
