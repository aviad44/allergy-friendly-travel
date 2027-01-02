// node scripts/test-go-links.mjs
// Checks the /go/<slug> short links (netlify/go-links.mjs, edge function
// netlify/edge-functions/go-links.js). Runs in the "Deploy site" workflow
// before the build, so a bad slug map never ships.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GO_LINKS, resolveGoLink } from '../netlify/go-links.mjs';
import handler, { config } from '../netlify/edge-functions/go-links.js';

const require = createRequire(import.meta.url);
const { STATIC_PATHS } = require('../netlify/functions/sitemap.cjs');
const ROOT = fileURLToPath(new URL('..', import.meta.url));

// --- The slug map --------------------------------------------------------
const staticPaths = new Set(STATIC_PATHS.map((p) => p.path));
const seen = new Set();
for (const link of GO_LINKS) {
  assert.match(link.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, `bad slug ${link.slug}`);
  assert.ok(!seen.has(link.slug), `duplicate slug ${link.slug}`);
  seen.add(link.slug);
  // A path on this site with its trailing slash: never external (no open redirect).
  assert.match(link.to, /^\/[a-z0-9/-]*\/$/, `${link.slug}: "to" must be a site path ending in /`);
  assert.ok(!link.to.startsWith('/go/'), `${link.slug}: points at another short link`);
  const path = link.to.replace(/\/$/, '') || '/';
  const isGuide = /^\/(destinations|restaurants|news)\/[a-z0-9-]+$/.test(path);
  assert.ok(staticPaths.has(path) || isGuide, `${link.slug}: ${link.to} is not a known page`);
  for (const key of ['source', 'medium', 'campaign']) {
    assert.match(link.utm?.[key] ?? '', /^[a-z0-9_]+$/, `${link.slug}: utm ${key} missing or not lowercase_with_underscores`);
  }
  for (const key of Object.keys(link.utm)) {
    assert.ok(['source', 'medium', 'campaign', 'content', 'term'].includes(key), `${link.slug}: unknown utm key ${key}`);
  }
  assert.match(link.added, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(link.note, `${link.slug}: add a note`);
}

// --- Resolving ------------------------------------------------------------
assert.equal(
  resolveGoLink('https://www.allergy-free-travel.com/go/nye-fb'),
  'https://www.allergy-free-travel.com/destinations/new-years-eve-food-allergies/?utm_source=facebook&utm_medium=social&utm_campaign=nye_2026',
);
// Trailing slash and upper case are the same link.
assert.equal(resolveGoLink('https://www.allergy-free-travel.com/go/CARD/'), resolveGoLink('https://www.allergy-free-travel.com/go/card'));
// Other production hosts go straight to www (no extra 301); previews stay on their host.
assert.ok(resolveGoLink('https://allergy-free-travel.com/go/card').startsWith('https://www.allergy-free-travel.com/allergy-translation-card/?'));
assert.ok(resolveGoLink('https://pr-190--allergy-free-travel.netlify.app/go/card').startsWith('https://pr-190--allergy-free-travel.netlify.app/allergy-translation-card/?'));
// Destination UTMs win; other parameters on the short link are kept.
const merged = new URL(resolveGoLink('https://www.allergy-free-travel.com/go/nye-fb/?fbclid=abc&utm_source=spam&utm_content=post1'));
assert.equal(merged.searchParams.get('utm_source'), 'facebook');
assert.equal(merged.searchParams.getAll('utm_source').length, 1);
assert.equal(merged.searchParams.get('utm_content'), 'post1'); // not set by the slug, so the short link's value is kept
assert.equal(merged.searchParams.get('fbclid'), 'abc');
// Unknown or malformed: not ours (falls through to the site's 404).
for (const bad of ['/go/', '/go', '/go/nope', '/go/card/extra', '/gone/card', '/destinations/go/card', '/go/%E0%A4%A']) {
  assert.equal(resolveGoLink(`https://www.allergy-free-travel.com${bad}`), null, bad);
}

// --- The edge function ----------------------------------------------------
assert.equal(config.path, '/go/*');
for (const link of GO_LINKS) {
  const res = await handler(new Request(`https://www.allergy-free-travel.com/go/${link.slug}`));
  assert.equal(res.status, 302, link.slug);
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal(res.headers.get('cache-control'), 'no-store');
  const loc = new URL(res.headers.get('location'));
  assert.equal(loc.pathname, link.to);
  assert.equal(loc.searchParams.get('utm_source'), link.utm.source);
  assert.equal(loc.searchParams.get('utm_medium'), link.utm.medium);
  assert.equal(loc.searchParams.get('utm_campaign'), link.utm.campaign);
}
assert.equal(await handler(new Request('https://www.allergy-free-travel.com/go/nope')), undefined);

// --- Never in the sitemap or in an internal link ---------------------------
assert.ok(![...staticPaths].some((p) => p === '/go' || p.startsWith('/go/')), 'a /go/ path is in the sitemap');
const sitemapSrc = await readFile(join(ROOT, 'netlify/functions/sitemap.cjs'), 'utf8');
assert.ok(!/['"`]\/go[/'"`]/.test(sitemapSrc), 'sitemap.cjs mentions /go/');

const SKIP = new Set(['netlify/go-links.mjs', 'netlify/edge-functions/go-links.js', 'scripts/test-go-links.mjs']);
const LINK = /(["'`(=]|allergy-free-travel\.com)\/go\/[a-z0-9]/i;
async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') yield* files(full);
    } else if (/\.(tsx?|jsx?|mjs|cjs|html|json|xml|txt|md)$/.test(entry.name)) {
      yield full;
    }
  }
}
const offenders = [];
for (const dir of ['src', 'public', 'scripts', 'netlify', 'supabase/functions']) {
  for await (const file of files(join(ROOT, dir))) {
    const rel = relative(ROOT, file);
    if (SKIP.has(rel)) continue;
    if (LINK.test(await readFile(file, 'utf8'))) offenders.push(rel);
  }
}
assert.deepEqual(offenders, [], `internal links must go to the real page, not /go/: ${offenders.join(', ')}`);

console.log(`go-links: ${GO_LINKS.length} slugs ok`);
for (const link of GO_LINKS) console.log(`  /go/${link.slug}/ -> ${resolveGoLink(`https://www.allergy-free-travel.com/go/${link.slug}`)}`);
