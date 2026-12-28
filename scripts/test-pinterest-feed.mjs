// Run: node scripts/test-pinterest-feed.mjs
import assert from 'node:assert/strict';
import {
  buildPinterestFeed, hasSafetyPromise, pinDescription, pinGuid, pinHeadline, pinLink, pinTitle, scheduledPins,
} from './pinterest-feed.mjs';

const guide = {
  slug: 'mexico-city-hotels', content_type: 'hotel',
  title: 'Food Allergies in Mexico City: Safe Hotels and Tips',
  meta_description: 'Discover hotels in Mexico City with gluten-free options. Enjoy a worry-free, safe stay!',
  focus_keyword: 'Mexico City food allergies', related_keywords: ['safe hotels in Mexico City', 'gluten-free Mexico City'],
  hero_image_url: 'https://images.unsplash.com/photo-1', content_markdown: 'gluten',
};
const before = { ...guide, published_at: '2026-12-26T14:48:00Z' };
const after = { ...guide, published_at: '2026-12-27T14:48:00Z' };
const url = 'https://www.allergy-free-travel.com/destinations/mexico-city-hotels/';

// Pins already on Pinterest don't change.
assert.equal(pinLink(before), url);
assert.equal(pinTitle(before), guide.title);
assert.match(pinDescription(before), /worry-free, safe stay/);

// New pins: UTM link, no promise, real text kept.
assert.equal(pinLink(after), `${url}?utm_source=pinterest&utm_medium=social&utm_campaign=rss_pins&utm_content=mexico-city-hotels`);
assert.equal(pinHeadline(after), 'Mexico City food allergies: What Hotel Guests Reported');
const d = pinDescription(after);
assert.ok(!hasSafetyPromise(pinTitle(after)) && !hasSafetyPromise(d), d);
assert.match(d, /^Discover hotels in Mexico City with gluten-free options\. /);
assert.match(d, /gluten-free Mexico City/);
assert.match(d, /always confirm your needs with the hotel\./);
assert.equal(pinTitle({ ...after, title: 'Hotels in Oslo for Food Allergies' }), 'Hotels in Oslo for Food Allergies');
assert.ok(!hasSafetyPromise(pinDescription({ ...after, meta_description: 'Safe dining.' })));

// The guid stays the same, and "&" in the link is escaped in the XML.
assert.equal(pinGuid(after), pinGuid(before));
const xml = buildPinterestFeed([{ ...guide, published_at: '2026-12-27T10:00:00Z' }], new Date('2026-12-27T12:00:00Z'));
assert.match(xml, /<link>[^<]*\?utm_source=pinterest&amp;utm_medium=social/);

// A pin's link doesn't depend on its release date, and guides published at the
// same moment keep one order whatever order the database returns them in.
assert.equal(pinLink({ ...before, pin_release_at: '2026-12-28T00:00:00Z' }), url);
assert.match(pinLink({ ...guide, slug: 'dublin-food-allergy-hotels', published_at: '2026-07-11T10:21:45Z' }), /utm_source=pinterest/);
const tied = Array.from({ length: 12 }, (_, i) => ({ ...guide, slug: `guide-${i}`, published_at: '2026-08-02T10:18:01Z' }));
const order = (list) => scheduledPins(list, new Date('2026-12-12T12:00:00Z')).map((a) => `${a.slug} ${a.pin_release_at}`).sort();
assert.deepEqual(order(tied), order([...tied].reverse()));
console.log('pinterest-feed: all tests passed');
