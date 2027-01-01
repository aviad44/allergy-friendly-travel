// Offline test: audience data plan (docs/audience-data-plan.md).
//   node --experimental-strip-types scripts/test-audience.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  guideTopicFor, sanitizeCampaign, urlHasVisitorAllergies, captureLandingCampaign, getLandingCampaign,
  setGuideContext, getGuideContext, signupContext, resetAudienceContextForTests, toSlugPart,
} from '../src/utils/audienceContext.ts';
import {
  parseSignupAudience, audienceKitTags, topicTagsEnabled, audienceColumns,
} from '../supabase/functions/newsletter/audience.ts';
import {
  buildAudienceDashboard, audienceMarkdown, rates, reasonFor, signupStats, NO_EVENTS_REASON,
} from '../supabase/functions/weekly-content-plan/audience.ts';

// --- guide topic: what the PAGE is about ---
assert.equal(guideTopicFor('gluten-free-hotels-rome', 'Gluten-free hotels in Rome'), 'gluten');
assert.equal(guideTopicFor('celiac-friendly-restaurants-dublin'), 'gluten');
assert.equal(guideTopicFor('prague-allergy-friendly-hotels', 'Allergy-friendly hotels in Prague'), 'general');
assert.equal(guideTopicFor('nut-free-restaurants-london'), 'nuts');
assert.equal(guideTopicFor('dairy-and-gluten-free-paris'), 'multiple');
assert.equal(guideTopicFor('nutrition-tips'), 'general', 'nutrition is not nuts');
assert.equal(guideTopicFor('buckwheat-pancakes'), 'general', 'buckwheat is not wheat');
assert.equal(guideTopicFor('shellfish-free-lisbon'), 'shellfish');

// --- slug parts and campaigns ---
assert.equal(toSlugPart('Kraków'), 'krakow');
assert.equal(toSlugPart('New York City'), 'new-york-city');
assert.equal(sanitizeCampaign('Pinterest_Test_W1'), 'pinterest_test_w1');
assert.equal(sanitizeCampaign('a b/c?d'), 'a-b-c-d');
assert.equal(sanitizeCampaign(null), '');

resetAudienceContextForTests();
captureLandingCampaign('?utm_source=fb&utm_campaign=NYE_2026&fbclid=x');
assert.equal(getLandingCampaign(), 'nye_2026');
captureLandingCampaign('?utm_campaign=second');
assert.equal(getLandingCampaign(), 'nye_2026', 'first touch only, once per page load');

// --- Meta guard: the visitor's own allergies in the address ---
assert.equal(urlHasVisitorAllergies('?destination=Rome&allergies=peanuts&mode=hotels'), true);
assert.equal(urlHasVisitorAllergies('?destination=Rome'), false);
assert.equal(urlHasVisitorAllergies(''), false);

// --- signup context sent by the forms ---
setGuideContext({ destination: 'Prague', topic: 'general' });
assert.deepEqual(getGuideContext(), { destination: 'prague', topic: 'general' });
assert.deepEqual(signupContext('/destinations/prague-hotels/'), {
  signup_page: '/destinations/prague-hotels/', signup_destination: 'prague', signup_topic: null, signup_campaign: 'nye_2026',
});
setGuideContext({ destination: 'Rome', topic: 'gluten' });
assert.equal(signupContext('/x/').signup_topic, 'gluten');
setGuideContext(null);
assert.equal(signupContext('/').signup_destination, null);

// --- server: parse + Kit tags ---
const body = { signup_page: '/destinations/rome-hotels/', signup_destination: 'rome', signup_topic: 'gluten', signup_campaign: 'nye_2026' };
assert.equal(topicTagsEnabled('true'), true);
assert.equal(topicTagsEnabled('TRUE'), false);
assert.equal(topicTagsEnabled(undefined), false);
const off = parseSignupAudience(body, false);
assert.equal(off.signup_topic, null, 'no topic stored while the switch is off');
assert.equal(off.signup_destination, 'rome');
assert.equal(parseSignupAudience(body, true).signup_topic, 'gluten');
assert.equal(parseSignupAudience({ ...body, signup_topic: 'peanut allergy' }, true).signup_topic, null, 'free text dropped');
assert.equal(parseSignupAudience({ signup_page: 'https://evil.example/', signup_destination: '<b>' }, true).signup_page, null);
assert.equal(parseSignupAudience({ signup_destination: 'a'.repeat(41) }, true).signup_destination, null);
assert.deepEqual(audienceColumns(off), { signup_page: '/destinations/rome-hotels/', signup_destination: 'rome', signup_campaign: 'nye_2026' });
assert.deepEqual(audienceKitTags({ signup_destination: 'rome', signup_campaign: 'nye_2026', signup_topic: 'gluten' }, false), ['dest-rome', 'campaign-nye_2026']);
assert.deepEqual(audienceKitTags({ signup_destination: 'rome', signup_topic: 'gluten' }, true), ['dest-rome', 'topic-gluten']);
assert.deepEqual(audienceKitTags({}, true), []);
for (const t of audienceKitTags({ signup_destination: 'x'.repeat(40), signup_campaign: 'y'.repeat(40) }, true)) {
  assert.match(t, /^[a-z0-9_-]{1,64}$/);
}

// --- dashboard: no estimates, "not measured" with a reason ---
assert.match(reasonFor(new Error('Analytics Data API 400: Field customEvent:city is not a valid dimension')), /"city" is not registered/);
const fakeGa4 = async (q) => {
  if (q.dimensions.some((d) => d === 'customEvent:city')) throw new Error('400 Field customEvent:city is not a valid dimension');
  if (q.event === 'search_no_result') return [];
  if (q.event === 'email_signup' && q.dimensions[0] === 'pagePath') return [{ d: ['/a/'], n: 2 }, { d: ['/b/'], n: 1 }];
  if (q.event === 'page_view') return [{ d: ['/a/'], n: 100 }, { d: ['/b/'], n: 0 }];
  if (q.event === 'guide_view' && q.dimensions[0] === 'customEvent:topic') return [{ d: ['(not set)'], n: 5 }];
  if (!q.event && q.dimensions.length === 0) return [{ d: [], n: 500 }];
  return [{ d: q.dimensions.map(() => 'x'), n: 3 }];
};
const subs = [
  { source: 'footer', status: 'confirmed', created_at: '2026-12-26T10:00:00Z', confirmed_at: '2026-12-26T11:00:00Z', signup_campaign: 'nye_2026', signup_destination: null, signup_topic: null },
  { source: 'prague-guide', status: 'pending', created_at: '2026-12-31T23:59:00Z', confirmed_at: null },
  { source: 'old', status: 'confirmed', created_at: '2026-11-01T00:00:00Z', confirmed_at: '2026-11-02T00:00:00Z' },
  { source: 'allergy-card-thai', status: 'pending', created_at: '2026-12-27T10:00:00Z', confirmed_at: null, newsletter_requested_at: null },
  { source: 'allergy-card-greek', status: 'pending', created_at: '2026-12-28T10:00:00Z', confirmed_at: null, newsletter_requested_at: '2026-12-28T10:00:00Z' },
];
const dash = await buildAudienceDashboard({
  ga4: fakeGa4, subscribers: subs, columnsReady: true, topicTagsOn: false, window: { start: '2026-12-25', end: '2026-12-31' },
});
assert.deepEqual(dash.visits.sessions, { status: 'ok', value: 500 });
assert.equal(dash.booking_clicks.by_city.status, 'not_measured');
assert.match(dash.booking_clicks.by_city.reason, /city/);
assert.deepEqual(dash.search_no_result.total, { status: 'no_events', reason: NO_EVENTS_REASON }, 'no rows is "no events", never 0');
assert.equal(dash.top_topics.ga4_guide_views.status, 'not_measured', 'all (not set) = not measured');
assert.equal(dash.top_topics.signups.status, 'not_measured', 'topic switch off');
assert.deepEqual(dash.signups.conversion_by_page, { status: 'ok', rows: [{ key: '/a/', value: 2, rate: 2 }] }, 'page with 0 views dropped, no guessed rate');
assert.deepEqual(dash.signups.database.requests, { status: 'ok', value: 4 }, 'window includes its last day');
assert.deepEqual(dash.signups.database.list_requests, { status: 'ok', value: 3 }, 'a card with the box ticked is a list request');
assert.deepEqual(dash.signups.database.card_only, { status: 'ok', value: 1 }, 'a card without the box is not a signup');
assert.deepEqual(dash.signups.database.list_confirmed, { status: 'ok', value: 1 });
assert.deepEqual(dash.signups.database.confirmed, { status: 'ok', value: 1 });
const noGa = await buildAudienceDashboard({ ga4: null, ga4Off: 'GA4 not configured', subscribers: null, columnsReady: false, topicTagsOn: false, window: { start: '2026-12-25', end: '2026-12-31' } });
assert.equal(noGa.visits.sessions.status, 'not_measured');
assert.equal(noGa.signups.database.requests.status, 'not_measured');
assert.equal(noGa.signups.database.list_requests.status, 'not_measured');
assert.equal(signupStats(subs, { start: '2026-12-25', end: '2026-12-31' }, false).by_campaign.status, 'not_measured');
assert.deepEqual(rates({ status: 'no_events', reason: 'r' }, { status: 'ok', rows: [] }), { status: 'no_events', reason: 'r' });
const md = audienceMarkdown(dash);
assert.match(md, /לא נמדד/);
assert.doesNotMatch(md, /@/, 'no email address in the dashboard');

// --- static checks on the site code ---
const indexHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.match(indexHtml, /fbq\.disablePushState = true/, 'Meta history tracking off');
assert.match(indexHtml, /fbq\('set', 'autoConfig', false/, 'Meta automatic events off');
assert.doesNotMatch(indexHtml, /\n\s*fbq\('track', 'PageView'\);\n/, 'no unconditional Meta PageView');
assert.match(indexHtml, /allergies\|allergens\)=\/\.test\(location\.search\)\) fbq\('track', 'PageView'\)/);
const meta = readFileSync(new URL('../src/utils/metaPixel.ts', import.meta.url), 'utf8');
assert.doesNotMatch(meta, /allerg(y|ies|en)\s*:/i, 'no allergen parameter in a Meta event');
const ga = readFileSync(new URL('../src/utils/googleAnalytics.ts', import.meta.url), 'utf8');
assert.doesNotMatch(ga, /\ballergies\s*:/, 'no visitor allergies in a GA4 event');
assert.doesNotMatch(ga, /email\s*:/, 'no email in a GA4 event');

console.log('audience tests: all passed');
