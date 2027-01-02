// Checks the Pinterest 30-day test list (src/data/pinterestTest.json) and pack
// builder (scripts/pinterest-test.mjs). Run: node scripts/test-pinterest-test.mjs
import assert from 'node:assert/strict';
import {
  loadTestList, landingUrl, publishDate, pinCsv, BOARDS, promiseIn, imageText, loadCardData, CSV_COLUMNS,
} from './pinterest-test.mjs';
import { scheduledPins } from './pinterest-feed.mjs';

const list = await loadTestList();
const data = await loadCardData();
const pins = list.pins;

// 20 pins, 5 a week, numbered 1..20, unique keys and paths.
assert.equal(pins.length, 20);
for (const w of [1, 2, 3, 4]) assert.equal(pins.filter((p) => p.week === w).length, 5, `week ${w} has 5 pins`);
assert.deepEqual(pins.map((p) => p.n), Array.from({ length: 20 }, (_, i) => i + 1));
assert.equal(new Set(pins.map((p) => p.key)).size, 20, 'utm_content values are unique');
assert.equal(new Set(pins.map((p) => p.path)).size, 20, 'landing pages are unique');

for (const p of pins) {
  const where = `#${p.n} ${p.key}`;
  // Landing URL: trailing slash, exact UTM pattern from the owner's list.
  assert.match(p.path, /^\/[a-z0-9/-]+\/$/, `${where}: path ends in /`);
  assert.equal(
    landingUrl(p, list),
    `https://www.allergy-free-travel.com${p.path}?utm_source=pinterest&utm_medium=pin&utm_campaign=pinterest_test_w${p.week}&utm_content=${p.key}`,
    `${where}: landing URL`,
  );
  assert.ok(BOARDS.includes(p.board), `${where}: board ${p.board}`);
  // Pinterest limits (bulk upload help page): title 100, description 500.
  assert.ok(p.title.length <= 100, `${where}: title length`);
  assert.ok(p.description.length <= 500, `${where}: description length ${p.description.length}`);
  assert.ok(p.alt.length >= 20 && p.alt.length <= 500, `${where}: alt text`);
  // Trust rule: confirm-directly wording in every description; guest-review
  // attribution on every guide pin (cards and the airline page aren't reviews).
  assert.match(p.description, /confirm/i, `${where}: confirm wording`);
  if (/^\/(restaurants|destinations)\//.test(p.path) && p.key !== 'airlines-56') {
    assert.match(p.description, /guest/i, `${where}: guest attribution`);
    assert.match(p.description, /not a guarantee/i, `${where}: not-a-guarantee wording`);
  }
  // No safety promise or own-voice absolute in title, description or image.
  for (const [label, text] of [['title', p.title], ['description', p.description], ['image', imageText(p, data)]]) {
    assert.equal(promiseIn(text), null, `${where}: ${label} has "${promiseIn(text)}"`);
  }
  // Counts: only numbers whose page agrees (checked live 2026-12-30).
  const nums = `${p.title} ${p.description} ${imageText(p, data)}`.match(/\b\d+\b/g) || [];
  const allowed = new Set(['2026', '21', '28', '56', '112', '119', '15', '1669', '2', '7']);
  for (const n of nums) assert.ok(allowed.has(n), `${where}: number ${n} needs a count check first`);
}
// No number at all on the three guides whose own counts disagree.
for (const key of ['rome-restaurants', 'madrid-restaurants', 'new-york-restaurants']) {
  const p = pins.find((x) => x.key === key);
  assert.doesNotMatch(`${p.title} ${p.description} ${imageText(p, data)}`, /\b\d+\b/, `${key}: no counts`);
}

// Dates: Mon..Fri, one a day, in UTC, Pinterest's format.
assert.equal(publishDate(pins[0], list), '2027-01-04T15:00:00');
assert.equal(publishDate(pins[4], list), '2027-01-08T15:00:00');
assert.equal(publishDate(pins[19], list), '2027-01-29T15:00:00');

// CSV: Pinterest's columns in order, one row per pin, empty Thumbnail.
const csv = pinCsv(pins.filter((p) => p.week === 1), list).trim().split('\n');
assert.equal(csv[0], CSV_COLUMNS.join(','));
assert.equal(csv.length, 6);
assert.match(csv[1], /^"Gluten-Free Restaurants in Rome, Reviewed by Guests",https:\/\/www\.allergy-free-travel\.com\/pinterest-test\/rome-restaurants\.jpg,Allergy friendly travel guides,,/);

// Card images use the site's own card text, not new translations.
const ja = data.languages.find((l) => l.slug === 'japanese');
assert.ok(imageText(pins.find((p) => p.key === 'japanese-allergy-card'), data).includes(ja.phrases[0].local));
assert.ok(imageText(pins.find((p) => p.key === 'thai-peanut-card'), data).includes(data.thai.title.th));

// The automatic guide feed leaves the test pages alone during the test, so a
// guide never gets an automatic pin and a test pin in the same weeks.
const testArticle = { slug: 'gluten-free-eating-in-rome', content_type: 'restaurant', title: 'Rome', hero_image_url: 'https://images.unsplash.com/x', published_at: '2027-01-05T10:00:00Z' };
const other = { ...testArticle, slug: 'some-new-guide' };
const due = scheduledPins([testArticle, other], new Date('2027-01-06T00:00:00Z'));
assert.deepEqual(due.map((a) => a.slug), ['some-new-guide']);

console.log('pinterest-test: all checks passed');
