// node --experimental-strip-types scripts/test-trip-pack.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectPlaces, packHtml, siteUrl, pdfPageCount, reviewHash, copiedPhrase } from './trip-pack.mjs';
import { tripPackPage, tripPackTags, tripPackConfirmEmail, tripPackLinkEmail } from '../supabase/functions/newsletter/trip-pack.ts';

const picks = JSON.parse(await readFile(new URL('../src/data/tripPackLondon.json', import.meta.url), 'utf8'));
assert.equal(picks.hotels.length, 7);
assert.equal(picks.restaurants.length, 12);
assert.ok(picks.hotels.every((h) => h.question.endsWith('?')));

// The real hashes belong to the live reviews, so the tests use made-up ones.
const review = (p) => `Made-up review of ${p.name} for the test`;
const withHash = (p) => ({ ...p, reviewHash: reviewHash(review(p)) });
const row = (p) => ({ name: p.name, address: '1 Test St', excerpt: review(p), warningExcerpt: '', onCard: true });
for (const p of [...picks.hotels, ...picks.restaurants]) {
  assert.match(p.reviewHash, /^[0-9a-f]{12}$/);
  assert.ok(p.area && p.summary, p.name);
  assert.ok(!/["“”]/.test(p.summary), `${p.name}: summary must not quote`);
}
const testPicks = { hotels: picks.hotels.map(withHash), restaurants: picks.restaurants.map(withHash) };
const hotels = picks.hotels.map(row);
const restaurants = picks.restaurants.map(row);
const places = selectPlaces(testPicks, hotels, restaurants);

// A place that left its guide, lost its review or got another one stops the pack.
const changeFirst = (rows, change) => rows.map((r, i) => (i ? r : { ...r, ...change }));
assert.throws(() => selectPlaces(testPicks, hotels.slice(1), restaurants), /not on the London hotel guide/);
assert.throws(() => selectPlaces(testPicks, hotels, changeFirst(restaurants, { excerpt: '' })), /no guest review/);
assert.throws(() => selectPlaces(testPicks, changeFirst(hotels, { onCard: false }), restaurants), /no guest review/);
assert.throws(() => selectPlaces(testPicks, changeFirst(hotels, { excerpt: 'Another review' }), restaurants), /changed/);

// Copied wording stops it too, whatever the case, punctuation or apostrophes.
assert.equal(copiedPhrase('They said the STAFF brought us, gluten-free bread', 'The staff brought us gluten free bread.'), 'the staff brought us gluten');
assert.equal(copiedPhrase('Staff brought gluten-free bread', 'The staff brought us gluten free bread.'), null);
const copying = { ...testPicks, hotels: changeFirst(testPicks.hotels, { summary: review(picks.hotels[0]) }) };
assert.throws(() => selectPlaces(copying, hotels, restaurants), /copies the review/);

const html = packHtml({ ...places, airlineCount: 56, date: new Date('2026-12-26T10:00:00Z') });
assert.equal((html.match(/class="page"/g) || []).length, 10);
assert.ok(html.includes('Updated 26 December 2026'));
assert.ok(html.includes('7 hotels and 12 restaurants'));
// Our own words only: no review text, street address or rating.
for (const r of [...hotels, ...restaurants]) assert.ok(!html.includes(r.excerpt));
assert.ok(!html.includes('1 Test St'));
assert.ok(!/<blockquote|★|\d(\.\d)?\s?\/\s?5\b/.test(html));
assert.equal((html.match(/Read the guest&#39;s own words|Read the guest's own words/g) || []).length, 19);
// "safe" only in the sentences that say there is no guarantee.
assert.ok(!/\bsafe(ly|r|ty)?\b/i.test(html.replace(/<style>.*?<\/style>/s, '').replace(/class="[^"]*"/g, '').replace(/not a safety guarantee/g, '')));
assert.ok(!html.includes('Another guest reported a problem'));

// Our own text: no em dashes, no partner links, UTM on every site link.
const ownText = packHtml({ hotels: [], restaurants: [], airlineCount: 56, date: new Date() });
assert.ok(!/[—–]/.test(ownText));
assert.ok(!/booking\.com|jdoqocy|safetywing|amazon/i.test(html));
for (const [, href] of html.matchAll(/<a href="([^"]+)"/g)) {
  if (href.includes('allergy-free-travel.com')) {
    assert.match(href, /\/\?utm_source=trip_pack&amp;utm_medium=pdf&amp;utm_campaign=london$/);
  }
}
assert.equal(siteUrl('/gluten-free'), 'https://www.allergy-free-travel.com/gluten-free/?utm_source=trip_pack&utm_medium=pdf&utm_campaign=london');

// A second review that reports a problem is mentioned, never dropped.
const warned = selectPlaces(testPicks, changeFirst(hotels, { warningExcerpt: 'I got ill' }), restaurants);
const warnedHtml = packHtml({ ...warned, airlineCount: 56, date: new Date() });
assert.ok(warnedHtml.includes('Another guest reported a problem.'));
assert.ok(!warnedHtml.includes('I got ill'));

assert.equal(pdfPageCount('/Type /Pages /Type /Page\n/Type/Page>>'), 2);

// Signup side (supabase/functions/newsletter/trip-pack.ts).
assert.equal(tripPackPage('london-trip-pack-hotels'), 'london-hotels');
assert.equal(tripPackPage('london-trip-pack-restaurants'), 'london-restaurants');
assert.equal(tripPackPage('footer'), null);
assert.equal(tripPackPage(null), null);
assert.deepEqual(tripPackTags('london-trip-pack-hotels'), ['london-trip-pack', 'london-trip-pack-hotels']);
assert.deepEqual(tripPackTags('footer'), []);
const siteConstants = await readFile(new URL('../src/constants/tripPack.ts', import.meta.url), 'utf8');
for (const source of ['london-trip-pack-hotels', 'london-trip-pack-restaurants']) {
  assert.ok(siteConstants.includes(`"${tripPackPage(source)}": "${source}"`), `${source} differs between the site and the function`);
}
const confirm = tripPackConfirmEmail('https://www.allergy-free-travel.com/newsletter/confirm/?token=abc&pack=london');
assert.ok(confirm.text.includes('?token=abc&pack=london'));
assert.ok(confirm.html.includes('href="https://www.allergy-free-travel.com/newsletter/confirm/?token=abc&amp;pack=london"'));
assert.ok(tripPackLinkEmail('london-hotels').html.includes('/trip-pack/london/?from=london-hotels'));

console.log('trip-pack tests passed');
