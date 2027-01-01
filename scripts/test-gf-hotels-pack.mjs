// node --experimental-strip-types scripts/test-gf-hotels-pack.mjs
// Gluten-free hotels pack (2026-12-29): the PDF builder, the signup side of the
// newsletter function and the 4 welcome emails.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { reviewHash, copiedPhrase } from './trip-pack.mjs';
import { selectGfHotels, gfPackHtml, gfSiteUrl, gfGuideRoutes } from './gf-hotels-pack.mjs';
import {
  tripPackPage, tripPackTags, tripPackConfirmEmail, tripPackLinkEmail, tripPackThanksUrl, packParam, isGfPackSource,
} from '../supabase/functions/newsletter/trip-pack.ts';
import { confirmReminderEmail } from '../supabase/functions/newsletter/reminder-email.ts';
import { welcomeEmail, dueWelcomeStep, EMAIL3_HOTELS, WELCOME_STEPS } from '../supabase/functions/newsletter/welcome-email.ts';

const picks = JSON.parse(await readFile(new URL('../src/data/tripPackGlutenFreeHotels.json', import.meta.url), 'utf8'));
assert.equal(picks.hotels.length, 7);
assert.equal(gfGuideRoutes(picks).length, 7);
for (const h of picks.hotels) {
  assert.match(h.reviewHash, /^[0-9a-f]{12}$/, h.name);
  assert.ok(h.area && h.summary && h.guideLabel, h.name);
  assert.ok(h.question.endsWith('?'), h.name);
  assert.match(h.guideRoute, /^\/destinations\/[a-z0-9-]+$/, `${h.name}: route without trailing slash, as prerender stores it`);
  assert.ok(!/["“”]/.test(h.summary), `${h.name}: summary must not quote`);
  assert.ok(!/\bsafe(ly|r)?\b/i.test(`${h.summary} ${h.question}`), `${h.name}: no "safe" in our own voice`);
}

// The real hashes belong to the live reviews, so the tests use made-up ones.
const review = (p) => `Made-up review of ${p.name} for the test`;
const testPicks = { hotels: picks.hotels.map((p) => ({ ...p, reviewHash: reviewHash(review(p)) })) };
const rowsByRoute = new Map();
for (const p of picks.hotels) {
  const rows = rowsByRoute.get(p.guideRoute) || [];
  rows.push({ name: p.name, address: '1 Test St', excerpt: review(p), warningExcerpt: '', onCard: true, booking: 'https://www.booking.com/x' });
  rowsByRoute.set(p.guideRoute, rows);
}
const hotels = selectGfHotels(testPicks, rowsByRoute);
assert.equal(hotels.length, 7);

const first = picks.hotels[0];
const withRow = (change) => new Map([...rowsByRoute].map(([k, rows]) => [k, k === first.guideRoute ? rows.map((r) => (r.name === first.name ? { ...r, ...change } : r)) : rows]));
assert.throws(() => selectGfHotels(testPicks, new Map([...rowsByRoute].filter(([k]) => k !== first.guideRoute))), /is not on/);
assert.throws(() => selectGfHotels(testPicks, withRow({ excerpt: '' })), /no guest review/);
assert.throws(() => selectGfHotels(testPicks, withRow({ onCard: false })), /no guest review/);
assert.throws(() => selectGfHotels(testPicks, withRow({ excerpt: 'Another review' })), /changed/);
assert.throws(() => selectGfHotels(testPicks, withRow({ warningExcerpt: 'I got ill' })), /problem report/);
const copying = { hotels: testPicks.hotels.map((h, i) => (i ? h : { ...h, summary: review(first) })) };
assert.throws(() => selectGfHotels(copying, rowsByRoute), /copies the review/);

const html = gfPackHtml({ hotels, airlineCount: 56, date: new Date('2026-12-29T10:00:00Z') });
assert.equal((html.match(/class="page"/g) || []).length, 8);
assert.ok(html.includes('Updated 29 December 2026'));
assert.ok(html.includes('7 hotels where coeliac guests reported gluten-free meals'));
for (const rows of rowsByRoute.values()) for (const r of rows) assert.ok(!html.includes(r.excerpt));
assert.ok(!html.includes('1 Test St'));
assert.ok(!/<blockquote|★|\d(\.\d)?\s?\/\s?5\b/.test(html));
assert.equal((html.match(/Read the guest&#39;s own words|Read the guest's own words/g) || []).length, 7);
assert.ok(!/\bsafe(ly|r|ty)?\b/i.test(html.replace(/<style>.*?<\/style>/s, '').replace(/class="[^"]*"/g, '').replace(/not a safety guarantee/g, '')));
assert.ok(!/[—–]/.test(gfPackHtml({ hotels: [], airlineCount: 56, date: new Date() })));
assert.ok(!/booking\.com|jdoqocy|safetywing|amazon/i.test(html));
// The cover says how the hotels were picked: no personal story.
assert.ok(!/class="story"|I(&#39;|')m Aviad/.test(html));
for (const [, href] of html.matchAll(/<a href="([^"]+)"/g)) {
  if (href.includes('allergy-free-travel.com')) {
    assert.match(href, /\/\?utm_source=gf_pack&amp;utm_medium=pdf&amp;utm_campaign=gluten-free-hotels$/);
  }
}
assert.equal(gfSiteUrl('/gluten-free-hotels'), 'https://www.allergy-free-travel.com/gluten-free-hotels/?utm_source=gf_pack&utm_medium=pdf&utm_campaign=gluten-free-hotels');

// Signup side (supabase/functions/newsletter/trip-pack.ts).
assert.equal(tripPackPage('gf-hotels-pack'), 'gluten-free-hotels');
assert.equal(tripPackPage('gf-hotels-pack-hub'), 'gluten-free-hub');
assert.ok(isGfPackSource('gf-hotels-pack') && isGfPackSource('gf-hotels-pack-hub'));
assert.ok(!isGfPackSource('london-trip-pack-hotels') && !isGfPackSource('footer') && !isGfPackSource(null));
assert.deepEqual(tripPackTags('gf-hotels-pack'), ['gluten-free-hotels-pack', 'gf-hotels-pack']);
assert.deepEqual(tripPackTags('london-trip-pack-hotels'), ['london-trip-pack', 'london-trip-pack-hotels']);
assert.equal(tripPackThanksUrl('gluten-free-hub'), 'https://www.allergy-free-travel.com/trip-pack/gluten-free-hotels/?from=gluten-free-hub');
assert.equal(tripPackThanksUrl('london-hotels'), 'https://www.allergy-free-travel.com/trip-pack/london/?from=london-hotels');
assert.equal(packParam('gluten-free-hotels'), 'gluten-free-hotels');
assert.equal(packParam('london-restaurants'), 'london');
const siteConstants = await readFile(new URL('../src/constants/tripPack.ts', import.meta.url), 'utf8');
for (const source of ['gf-hotels-pack', 'gf-hotels-pack-hub']) {
  assert.ok(siteConstants.includes(`"${tripPackPage(source)}": "${source}"`), `${source} differs between the site and the function`);
}

const url = 'https://www.allergy-free-travel.com/newsletter/confirm/?token=00000000-0000-4000-8000-000000000000&pack=gluten-free-hotels';
const withWeekly = tripPackConfirmEmail(url, 'gluten-free-hotels', true);
const packOnly = tripPackConfirmEmail(url, 'gluten-free-hotels', false);
assert.match(withWeekly.subject, /gluten-free hotels PDF/);
assert.ok(withWeekly.text.includes('4 short emails') && withWeekly.text.includes('once a week'));
assert.ok(packOnly.text.includes('4 short emails') && !packOnly.text.includes('once a week'));
assert.ok(packOnly.html.includes('&amp;pack=gluten-free-hotels'));
assert.match(tripPackConfirmEmail(url.replace('gluten-free-hotels', 'london')).subject, /London trip pack/);
assert.match(tripPackLinkEmail('gluten-free-hotels').subject, /gluten-free hotels PDF/);
assert.ok(tripPackLinkEmail('gluten-free-hotels').text.includes('/trip-pack/gluten-free-hotels/?from=gluten-free-hotels'));
const reminder = confirmReminderEmail(url, 'gluten-free-hotels', false);
assert.match(reminder.subject, /gluten-free hotels PDF/);
assert.ok(!reminder.text.includes('once a week') && reminder.text.includes('only reminder'));

// Welcome emails.
const DAY = 24 * 60 * 60 * 1000;
const t0 = Date.parse('2026-12-30T10:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
assert.equal(WELCOME_STEPS, 4);
assert.equal(dueWelcomeStep(0, iso(t0), null, t0), 1);
assert.equal(dueWelcomeStep(0, null, null, t0), null);
assert.equal(dueWelcomeStep(1, iso(t0), iso(t0), t0 + DAY), null);
assert.equal(dueWelcomeStep(1, iso(t0), iso(t0), t0 + 2 * DAY), 2);
assert.equal(dueWelcomeStep(2, iso(t0), iso(t0 + 2 * DAY), t0 + 4 * DAY), null);
assert.equal(dueWelcomeStep(2, iso(t0), iso(t0 + 2 * DAY), t0 + 5 * DAY), 3);
assert.equal(dueWelcomeStep(3, iso(t0), iso(t0 + 5 * DAY), t0 + 9 * DAY), 4);
assert.equal(dueWelcomeStep(4, iso(t0), iso(t0 + 9 * DAY), t0 + 30 * DAY), null);

const opts = { unsubscribeUrl: 'https://www.allergy-free-travel.com/newsletter/unsubscribe/?token=t', postalAddress: 'Test address 1', weeklyOptIn: false };
const subjects = new Set();
for (let step = 1; step <= 4; step++) {
  const m = welcomeEmail(step, opts);
  subjects.add(m.subject);
  for (const body of [m.text, m.html]) {
    assert.ok(body.includes('unsubscribe/?token=t'), `email ${step}: unsubscribe link`);
    assert.ok(body.includes('Test address 1'), `email ${step}: postal address`);
    assert.ok(!/\bsafe(ly|r)?\b/i.test(body.replace(/not a safety guarantee/g, '')), `email ${step}: no "safe"`);
    assert.ok(!/[—–]/.test(body), `email ${step}: no dashes`);
  }
  assert.ok(m.text.includes(`email ${step} of 4`), `email ${step}: pack-only footer says when they stop`);
  for (const [, href] of m.html.matchAll(/<a href="([^"]+)"/g)) {
    if (href.includes('allergy-free-travel.com/') && !href.includes('unsubscribe')) {
      assert.ok(href === 'https://www.allergy-free-travel.com/' || href.endsWith(`?utm_source=gf_pack&amp;utm_medium=email&amp;utm_campaign=welcome-${step}`), href);
    }
  }
  assert.ok(!/booking\.com\//i.test(m.html), `email ${step}: no partner links`);
}
assert.equal(subjects.size, 4);
assert.ok(welcomeEmail(1, { ...opts, weeklyOptIn: true }).text.includes('and our weekly guides'));
assert.ok(welcomeEmail(4, opts).text.includes('reply to this email'));

// Email 3's hotels: our own words, checked against the excerpts shown on their guides on 2026-12-29.
const email3Excerpts = {
  'Secret Garden Chiang Mai': 'They are very very accommodating with food allergies, I am celiac and they made sure everything was gluten and wheat free.',
  'Home Hotel Katajanokka': 'The food was delicious, with dietary requirements labelled well. My daughter had Coeliac and she was able to eat so much as lots was gluten-free, and cross-contamination was catered for.',
  'Berkeley Hotel': 'Breakfast each morning, included in our booking, was beautifully presented , with a wide range of items available including gluten free options for my wife who is a coeliac.',
};
for (const h of EMAIL3_HOTELS) {
  assert.equal(copiedPhrase(h.summary, email3Excerpts[h.name]), null, h.name);
  assert.ok(!picks.hotels.some((p) => p.name === h.name), `${h.name} is already in the PDF`);
}

console.log('gf-hotels-pack tests passed');
