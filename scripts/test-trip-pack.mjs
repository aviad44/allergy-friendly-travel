// node --experimental-strip-types scripts/test-trip-pack.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { selectPlaces, packHtml, siteUrl, pdfPageCount } from './trip-pack.mjs';
import { tripPackPage, tripPackTags, tripPackConfirmEmail, tripPackLinkEmail } from '../supabase/functions/newsletter/trip-pack.ts';

const picks = JSON.parse(await readFile(new URL('../src/data/tripPackLondon.json', import.meta.url), 'utf8'));
assert.equal(picks.hotels.length, 7);
assert.equal(picks.restaurants.length, 12);
assert.ok(picks.hotels.every((h) => h.question.endsWith('?')));

const row = (p) => ({ name: p.name, address: '1 Test St', excerpt: `Quote for\n${p.name} & "co" <b>`, warningExcerpt: '', onCard: true });
const hotels = picks.hotels.map(row);
const restaurants = picks.restaurants.map(row);

// Name, address and quote come from the guide row, unchanged.
const places = selectPlaces(picks, hotels, restaurants);
assert.equal(places.hotels[0].quote, hotels[0].excerpt);
assert.equal(places.restaurants[3].address, '1 Test St');

// A place that left its guide, lost its quote or isn't quoted on a card stops the pack.
assert.throws(() => selectPlaces(picks, hotels.slice(1), restaurants), /not on the London hotel guide/);
assert.throws(() => selectPlaces(picks, hotels, restaurants.map((r, i) => (i ? r : { ...r, excerpt: '' }))), /no guest quote/);
assert.throws(() => selectPlaces(picks, hotels.map((h, i) => (i ? h : { ...h, onCard: false })), restaurants), /not shown on its card/);

const html = packHtml({ ...places, airlineCount: 56, date: new Date('2026-12-26T10:00:00Z') });
assert.equal((html.match(/class="page"/g) || []).length, 10);
assert.ok(html.includes('Updated 26 December 2026'));
assert.ok(html.includes('7 hotels and 12 restaurants'));
assert.ok(html.includes('&amp; &quot;co&quot; &lt;b&gt;')); // quotes are escaped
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

// A second review that reports a problem is printed, never dropped.
const warned = selectPlaces(picks, hotels.map((h, i) => (i ? h : { ...h, warningExcerpt: 'I got ill' })), restaurants);
assert.ok(packHtml({ ...warned, airlineCount: 56, date: new Date() }).includes('Another guest reported a problem: <span class="quote">"I got ill"'));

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
