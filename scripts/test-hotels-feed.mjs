// node scripts/test-hotels-feed.mjs
import assert from 'node:assert/strict';
import { parseTag, collectHotels, buildHotelsJson, buildHotelsTxt, llmsTxtFeedSection } from './hotels-feed.mjs';

assert.deepEqual(parseTag('✅ Gluten-free breakfast reported'), { label: 'Gluten-free breakfast reported', tone: 'positive' });
assert.deepEqual(parseTag('⚠️ Mixed guest report: read the review'), { label: 'Mixed guest report: read the review', tone: 'warning' });
assert.deepEqual(parseTag('ℹ️ Gluten-free mentioned'), { label: 'Gluten-free mentioned', tone: 'info' });

const g1 = { guideUrl: 'https://www.allergy-free-travel.com/destinations/rome/', guideTitle: 'Rome' };
const g2 = { guideUrl: 'https://www.allergy-free-travel.com/destinations/italy-gf/', guideTitle: 'Italy' };
const row = (over) => ({ ...g1, name: 'Hotel Virgilio', city: 'Rome', country: 'Italy', address: 'Via X 1', tags: '["✅ Celiac guest review","ℹ️ No review excerpt stored"]', excerpt: '  great  gf breakfast ', warningExcerpt: '', evidence: true, booking: 'https://www.jdoqocy.com/click?sid=aft-agent', ...over });
const hotels = collectHotels([
  row({}),
  row({ ...g2 }), // same hotel in a second guide: merged
  row({ name: 'Aleph', city: 'Rome', tags: 'not json', excerpt: '', warningExcerpt: 'got sick' }),
  row({ name: 'Zed', city: 'Athens', country: 'Greece' }),
  row({ name: 'Nowhere Inn', city: 'Bali', country: '' }), // unknown country: last
  row({ name: 'Vegan Retreat', evidence: false }), // no allergy evidence: left out
  row({ name: '' }), // dropped
]);
assert.equal(hotels.length, 4);
assert.deepEqual(hotels.map((h) => h.name), ['Zed', 'Aleph', 'Hotel Virgilio', 'Nowhere Inn']); // Greece < Italy < unknown
assert.equal(hotels[1].other_guest_review_reporting_a_problem, 'got sick');
const v = hotels[2];
assert.equal(v.guides.length, 2);
assert.equal(v.guest_review_excerpt, 'great gf breakfast');
assert.deepEqual(v.guest_reports, [{ label: 'Celiac guest review', tone: 'positive' }]); // "no excerpt" note dropped
assert.deepEqual(hotels[1].guest_reports, []);
assert.equal(hotels[1].guest_review_excerpt, null);

const now = new Date('2026-12-21T12:00:00Z');
const json = JSON.parse(buildHotelsJson(hotels, now));
assert.equal(json.count, 4);
assert.equal(json.generated_at, '2026-12-21T12:00:00.000Z');
const txt = buildHotelsTxt(hotels, now);
assert.match(txt, /## Greece/);
assert.match(txt, /## Other destinations\n\n### Nowhere Inn, Bali/);
assert.match(txt, /Another guest's review reporting a problem \(Google review\): "got sick"/);
assert.match(txt, /### Hotel Virgilio, Rome/);
assert.match(txt, /Guide: \[Rome\]\(https:\/\/www\.allergy-free-travel\.com\/destinations\/rome\/\), \[Italy\]/);
assert.match(txt, /Book on Booking\.com: https:\/\/www\.jdoqocy\.com/);
assert.match(buildHotelsTxt([{ ...v, guest_reports: [{ label: 'Mixed', tone: 'warning' }] }], now), /Guest reports: WARNING: Mixed/);
assert.match(llmsTxtFeedSection(3), /\(3 hotels\)[\s\S]*hotels\.txt[\s\S]*hotels\.json/);
console.log('hotels-feed: all tests passed');
