// Offline test for the seo-geo-agent's pure analysis logic. The sandbox can't
// reach the live site, so correctness has to be provable against fixtures.
//   node scripts/test-seo-geo-analyze.mjs
import assert from 'node:assert/strict';
import {
  auditPageHtml, auditRobots, auditSitemap, auditLlmsTxt, parseSitemap, rankFixes, classifyPage,
} from '../supabase/functions/seo-geo-agent/analyze.ts';

const B = 'https://www.allergy-free-travel.com';
const codes = (a) => a.issues.map((i) => i.code);
const words = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

// --- a well-formed guide page should be clean of critical issues ---
const good = `<!doctype html><html lang="en"><head>
<title>Allergy-Friendly Hotels in Rome: Real Guest Evidence</title>
<meta name="description" content="Rome hotels where real guests reported safe handling of gluten, nut and dairy allergies, with quotes from verified Google reviews and booking links.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="${B}/destinations/rome-guide/">
<meta property="og:title" content="t"><meta property="og:description" content="d"><meta property="og:image" content="https://x/y.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
 {"@type":"Article","headline":"h","datePublished":"2026-01-01","dateModified":"2026-02-01","author":{"@type":"Organization","name":"a"},"publisher":{"@type":"Organization","name":"p"},"image":"https://x/y.png"},
 {"@type":"BreadcrumbList","itemListElement":[]}]}</script>
</head><body><h1>Rome</h1><time datetime="2026-02-01">Feb 1</time>
<h2>Which Rome hotels handle celiac disease well?</h2><ul><li>a</li></ul>
<p>${words(400)}</p>
<a href="/destinations/">a</a><a href="/restaurants/">b</a><a href="/about/">c</a>
<a href="https://www.faa.gov/x">source</a><img src="a.png" alt="a"></body></html>`;
const g = auditPageHtml(`${B}/destinations/rome-guide/`, good);
assert.deepEqual(g.issues.filter((i) => i.severity !== 'info'), [], JSON.stringify(g.issues));
assert.equal(g.stats.questionHeadings, 1);

// --- broken page: every important defect is caught ---
const bad = `<html><head><title>x</title><meta name="robots" content="noindex, follow">
<link rel="canonical" href="${B}/destinations/rome-guide"><script type="application/ld+json">{bad json</script></head>
<body><h1>a</h1><h1>b</h1><a href="/about">no slash</a></body></html>`;
const b = auditPageHtml(`${B}/destinations/rome-guide/`, bad);
for (const c of ['noindex', 'canonical-mismatch', 'description-missing', 'jsonld-invalid', 'h1-multiple', 'no-static-content', 'internal-link-no-trailing-slash', 'html-lang-missing', 'title-short']) {
  assert.ok(codes(b).includes(c), `expected ${c}, got ${codes(b)}`);
}
assert.ok(b.score < 30);

// --- SPA shell (no prerender) is flagged as an AI-visibility failure ---
const shell = auditPageHtml(`${B}/about/`, '<html lang="en"><head><title>About Allergy-Free Travel and our team</title></head><body><div id="root"></div><script>window.x=1</script></body></html>');
assert.ok(codes(shell).includes('no-static-content'));

// --- robots: blocking an AI/Bing bot is critical; crawl-delay noted ---
const r = auditRobots('User-agent: *\nAllow: /\nCrawl-delay: 1\n\nUser-agent: GPTBot\nDisallow: /\n');
assert.ok(r.some((i) => i.code === 'robots-blocks-gptbot' && i.severity === 'critical'));
assert.ok(r.some((i) => i.code === 'robots-no-sitemap'));
assert.ok(r.some((i) => i.code === 'robots-crawl-delay'));
assert.ok(!r.some((i) => i.code === 'robots-blocks-bingbot'));
assert.deepEqual(auditRobots('User-agent: *\nAllow: /\nSitemap: https://x/sitemap.xml').filter((i) => i.severity === 'critical'), []);

// --- sitemap ---
const xml = `<urlset><url><loc>${B}/</loc><lastmod>2026-11-01</lastmod></url><url><loc>${B}/about</loc></url></urlset>`;
const entries = parseSitemap(xml);
assert.equal(entries.length, 2);
const s = auditSitemap(entries);
assert.ok(s.some((i) => i.code === 'sitemap-no-trailing-slash'));
assert.ok(s.some((i) => i.code === 'sitemap-no-lastmod'));

// --- llms.txt: the exact issues the live file has today (no trailing slashes) ---
const l = auditLlmsTxt('- [Paris](https://www.allergy-free-travel.com/destinations/paris)\n- [Gone](https://www.allergy-free-travel.com/destinations/gone/)', new Set([`${B}/destinations/paris/`]));
assert.ok(l.some((i) => i.code === 'llms-txt-no-trailing-slash'));
assert.ok(l.some((i) => i.code === 'llms-txt-not-in-sitemap'));
assert.ok(auditLlmsTxt(null, new Set()).some((i) => i.code === 'llms-txt-missing'));

// --- classification + traffic-weighted ranking ---
assert.equal(classifyPage(`${B}/news/foo/`), 'news');
assert.equal(classifyPage(`${B}/destinations/`), 'other');
assert.equal(classifyPage(`${B}/restaurants/x/`), 'article');
const imp = new Map([[`${B}/destinations/rome-guide/`, 900]]);
const fixes = rankFixes([b, shell], imp);
assert.equal(fixes[0].severity, 'critical');
const nsc = fixes.find((f) => f.code === 'no-static-content');
assert.equal(nsc.pagesAffected, 2);
assert.equal(nsc.impressionsAffected, 900);

console.log('seo-geo-analyze: all assertions passed');

// ---- llms.txt build (scripts/llms-txt.mjs) ----
{
  const { buildLlmsTxt, AUTO_MARKER } = await import('./llms-txt.mjs');
  const arts = [
    { slug: 'old-rome', content_type: 'hotel', title: 'Rome [guide]', meta_description: 'Line\nbreak', published_at: '2026-01-01' },
    { slug: 'new-paris', content_type: 'hotel', title: 'Paris', published_at: '2026-12-01' },
    { slug: 'tokyo-eats', content_type: 'restaurant', title: 'Tokyo eats', published_at: '2026-06-01' },
    { slug: '', content_type: 'hotel', title: 'no slug' },
  ];
  const once = buildLlmsTxt('# Site\n\nIntro\n', arts);
  const twice = buildLlmsTxt(once, arts);
  if (once !== twice) throw new Error('llms.txt build is not idempotent');
  if (once.split(AUTO_MARKER).length !== 2) throw new Error('llms.txt marker missing or duplicated');
  if (!once.includes('- [Rome guide](https://www.allergy-free-travel.com/destinations/old-rome/): Line break')) throw new Error('llms.txt link/escaping wrong');
  if (!once.includes('(https://www.allergy-free-travel.com/restaurants/tokyo-eats/)')) throw new Error('restaurant URL wrong');
  if (once.indexOf('new-paris') > once.indexOf('old-rome')) throw new Error('llms.txt not newest-first');
  if (once.includes('no slug')) throw new Error('row without slug was listed');
  console.log('llms-txt: all assertions passed');
}

// ---- HTML comments must not be read as tags (false canonical-missing, 2026-12-04) ----
{
  const html = `<html lang="en"><head><title>Rome allergy-friendly hotel guide 2026</title>
<!-- do not add <link rel="canonical"> here, MetaManager sets it -->
<link rel="canonical" href="${B}/destinations/rome-guide/"></head><body><h1>x</h1></body></html>`;
  const r = auditPageHtml(`${B}/destinations/rome-guide/`, html);
  if (r.issues.some((i) => i.code === 'canonical-missing' || i.code === 'canonical-mismatch')) throw new Error('comment was read as a canonical tag');
  console.log('comments: all assertions passed');
}

// ---- codex-seo-derived checks (2026-12-09): markup must match visible facts ----
{
  const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`;
  const page = (head, body) => `<html lang="en"><head><title>Allergy-friendly restaurants in Lisbon guide</title>
<link rel="canonical" href="${B}/restaurants/lisbon/">${head}</head><body><h1>Lisbon restaurants for food allergies</h1>
<p>Written by the team</p>${body}</body></html>`;
  const longP = `<p>${words(120)}</p>`;
  const r = auditPageHtml(`${B}/restaurants/lisbon/`, page(
    `<link rel="canonical" href="${B}/restaurants/other/">` +
    ld({ '@type': 'Article', headline: 'Something else entirely', datePublished: '2026-05-01', dateModified: '2026-04-01' }) +
    ld({ '@type': 'LodgingBusiness', name: 'Cafe A', review: [{ '@type': 'Review', reviewRating: { ratingValue: 5 } }] }) +
    ld({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Is this hidden?', acceptedAnswer: { text: 'yes' } }] }),
    longP));
  for (const c of ['canonical-multiple', 'jsonld-third-party-reviews', 'jsonld-faq-not-visible', 'jsonld-headline-mismatch', 'jsonld-date-order', 'jsonld-wrong-entity-type', 'long-answer-first-intro']) {
    assert.ok(codes(r).includes(c), `expected ${c}, got ${codes(r)}`);
  }
  // clean version: visible FAQ, matching headline, short intro -> none of those
  const ok = auditPageHtml(`${B}/restaurants/lisbon/`, page(
    ld({ '@type': 'Article', headline: 'Lisbon restaurants for food allergies', datePublished: '2026-05-01', dateModified: '2026-06-01' }) +
    ld({ '@type': 'ItemList', itemListElement: [{ '@type': 'ListItem', position: 1, item: { '@type': 'Restaurant', name: 'Cafe A' } }] }) +
    ld({ '@type': 'FAQPage', mainEntity: [{ '@type': 'Question', name: 'Which Lisbon cafes do gluten-free?', acceptedAnswer: { text: 'Cafe A' } }] }),
    `<p>${words(40)}</p><h3>Which Lisbon cafes do gluten-free?</h3><p>Cafe A</p>`));
  for (const c of ['canonical-multiple', 'jsonld-third-party-reviews', 'jsonld-faq-not-visible', 'jsonld-headline-mismatch', 'jsonld-date-order', 'jsonld-wrong-entity-type', 'long-answer-first-intro', 'no-answer-first-intro']) {
    assert.ok(!codes(ok).includes(c), `unexpected ${c}`);
  }
  assert.equal(ok.stats.answerFirstWords, 40);
  // robots meta "none" == noindex
  assert.ok(codes(auditPageHtml(`${B}/about/`, '<html><head><meta name="robots" content="none"></head><body></body></html>')).includes('noindex'));
  // sitemap host / lastmod validity
  const sm = auditSitemap([
    { loc: 'http://allergy-free-travel.com/a/', lastmod: '2026-01-01' },
    { loc: `${B}/b/`, lastmod: 'yesterday' },
    { loc: `${B}/c/`, lastmod: '2999-01-01' },
  ]).map((i) => i.code);
  for (const c of ['sitemap-off-host', 'sitemap-lastmod-invalid', 'sitemap-lastmod-future']) assert.ok(sm.includes(c), `expected ${c}, got ${sm}`);
  // llms.txt format
  const lt = auditLlmsTxt('no title here\n- [a](https://www.allergy-free-travel.com/a/)', new Set()).map((i) => i.code);
  assert.ok(lt.includes('llms-txt-no-title') && lt.includes('llms-txt-no-summary'));
  console.log('codex-seo checks: all assertions passed');
}

// ---- site JSON-LD builders (src/utils/jsonld.ts) ----
{
  const { placesItemListJsonLd, faqJsonLdFromMarkdown, touristDestinationJsonLd } = await import('../src/utils/jsonld.ts');
  const list = placesItemListJsonLd([{ name: 'Hotel A', address: '1 Rd' }, { name: ' ' }, { name: 'Hotel B' }], { type: 'LodgingBusiness', name: 'x' });
  assert.equal(list.numberOfItems, 2);
  assert.equal(list.itemListElement[0].item['@type'], 'LodgingBusiness');
  assert.ok(!JSON.stringify(list).includes('ratingValue'), 'no invented ratings');
  assert.equal(placesItemListJsonLd([], { type: 'Restaurant', name: 'x' }), null);
  const md = `Intro\n\n## Hotel A\ntext\n\n## Frequently Asked Questions\n\n### Which hotel handles **nut** allergies?\nHotel A, per a [guest](https://x) review.\n\n### Not a question\nskip\n\n## Tips\nconfirm`;
  const faq = faqJsonLdFromMarkdown(md);
  assert.equal(faq.mainEntity.length, 1);
  assert.equal(faq.mainEntity[0].name, 'Which hotel handles nut allergies?');
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, 'Hotel A, per a guest review.');
  assert.equal(faqJsonLdFromMarkdown('## Hotel A\ntext'), null);
  const td = touristDestinationJsonLd({ baseUrl: B, destId: 'rome', name: 'Rome', country: 'Italy' });
  assert.equal(td['@type'], 'TouristDestination');
  assert.equal(td.url, `${B}/destinations/rome/`);
  console.log('jsonld builders: all assertions passed');
}
