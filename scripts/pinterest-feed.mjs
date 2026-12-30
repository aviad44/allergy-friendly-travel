// Builds dist/pinterest-feed.xml at deploy time: an RSS 2.0 feed of every
// published hotel and restaurant guide, for Pinterest's "Auto-publish from
// RSS feed" (Settings -> Create Pins in bulk -> Connect RSS feed).
//
// Why a feed rather than only the API: our Pinterest app is still on Trial
// access, which refuses every production pin (code 29), so 0 of ~150 guides
// have ever been pinned. Pinterest's own RSS auto-publish needs no API access
// tier: a business account with this site claimed reads the feed once a day
// and pins new items (oldest first, up to 200/day) to the chosen board.
//
// Rules this follows (same as pinterest-poster / social-poster):
// - Titles, descriptions and links come straight from seo_articles; nothing
//   is written or invented here.
// - Never sends a Google Places photo off-site (not licensed for that):
//   such items are left out, see isGooglePlacesPhotoUrl().
// - Every link has the trailing slash the host redirects to.
//
// Do not also turn on the API poster (PINTEREST_ENABLED) while this feed is
// connected, or each guide gets pinned twice.

import { SITE, articleUrl } from './llms-txt.mjs';
import pinterestTest from '../src/data/pinterestTest.json' with { type: 'json' };

export const FEED_PATH = '/pinterest-feed.xml';

export function isGooglePlacesPhotoUrl(url) {
  return /maps\.googleapis\.com\/maps\/api\/place\/photo/i.test(String(url || ''));
}

function xml(text) {
  return String(text ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function oneLine(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

function imageType(url) {
  const ext = String(url).split('?')[0].split('.').pop().toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  return 'image/jpeg';
}

function rfc822(date) {
  const d = new Date(date);
  return Number.isNaN(d.getTime()) ? null : d.toUTCString();
}

export function pinnableArticles(articles) {
  return articles.filter((a) =>
    a.slug && a.title &&
    /^https:\/\//i.test(String(a.hero_image_url || '')) &&
    !isGooglePlacesPhotoUrl(a.hero_image_url));
}

// ---- Vertical, keyword-rich pins (2026-12-11) ------------------------------
// The first RSS batch pinned every guide with its landscape hero photo and no
// text. Each guide now gets a NEW item (new guid, so Pinterest pins it again)
// with a vertical 2:3 image that carries the title (scripts/pin-image.mjs)
// and a keyword-rich description. Pinterest pins a guid only once, so:
// - guides published from VERTICAL_LAUNCH on get their vertical pin the day
//   they publish;
// - older guides (already pinned once) are released PER_DAY a day, newest
//   first, so 150 fresh pins of the same site don't land in one day;
// - the feed only carries items released in the last WINDOW_DAYS (older ones
//   are already pinned, and the build only renders images for what's in it).
export const VERTICAL_LAUNCH = '2026-12-11T00:00:00Z';
export const PER_DAY = 8;
export const WINDOW_DAYS = 7;
const DAY = 86400000;

export const pinGuid = (a) => `${articleUrl(a)}#pin-vertical`;

// Seasonal campaigns (2026-12-12, owner request): guides whose vertical pin
// should go out on a fixed date instead of waiting for their turn in the
// older-guide queue. Seasonal content needs lead time on Pinterest, and the
// Christmas-market guides (published 2026-10-01) were queued for 19-20 Dec.
// Each slug is released once, at `at`, and taken out of the regular queue.
export const PIN_CAMPAIGNS = [
  {
    at: '2026-12-13T00:00:00Z',
    slugs: [
      'vienna-christmas-markets-allergy-friendly-hotels',
      'strasbourg-christmas-market-allergy-friendly-hotel',
      'cologne-christmas-markets-allergy-friendly-hotels',
      'innsbruck-christmas-markets-allergy-friendly-hotels',
    ],
  },
  {
    at: '2026-12-14T00:00:00Z',
    slugs: [
      'montreal-christmas-market-allergy-friendly-hotel',
      'new-york-holiday-season-allergy-friendly-hotels',
      'boston-holiday-season-allergy-friendly-hotel',
    ],
  },
];

// Pinterest 30-day test (src/data/pinterestTest.json, 2026-12-30): its 20
// pages get fresh pins uploaded by hand with their own campaign UTMs. During
// the test and the 60-day follow-up the automatic feed releases no pin for
// those guides, so a click is never split between a feed pin and a test pin.
const TEST_SLUGS = new Set(pinterestTest.pins.map((p) => p.path.split('/').filter(Boolean).pop()));
const TEST_FROM = Date.parse(`${pinterestTest.weekStarts[0]}T00:00:00Z`);
const TEST_UNTIL = TEST_FROM + 60 * 86400000;
export const inPinterestTest = (a, at) => TEST_SLUGS.has(a.slug) && at >= TEST_FROM && at < TEST_UNTIL;

export function scheduledPins(articles, now = new Date(), campaigns = PIN_CAMPAIGNS) {
  const launch = Date.parse(VERTICAL_LAUNCH);
  const list = pinnableArticles(articles);
  const campaignAt = new Map();
  for (const c of campaigns) for (const s of c.slugs) if (!campaignAt.has(s)) campaignAt.set(s, Date.parse(c.at));
  const isNew = (a) => Date.parse(a.published_at) >= launch;
  const older = list
    .filter((a) => !isNew(a) && !campaignAt.has(a.slug))
    .sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || ''))
      || a.slug.localeCompare(b.slug)); // same-time guides: keep a stable order
  const releases = [
    ...list.filter(isNew).map((a) => ({ a, at: Date.parse(a.published_at) })),
    ...list.filter((a) => !isNew(a) && campaignAt.has(a.slug)).map((a) => ({ a, at: campaignAt.get(a.slug) })),
    ...older.map((a, i) => ({ a, at: launch + Math.floor(i / PER_DAY) * DAY })),
  ];
  const t = now.getTime();
  return releases
    .filter((r) => r.at <= t && r.at > t - WINDOW_DAYS * DAY)
    .filter((r) => !inPinterestTest(r.a, r.at))
    .sort((x, y) => y.at - x.at)
    .map((r) => ({ ...r.a, pin_release_at: new Date(r.at).toISOString() }));
}

// Allergens this guide's own text talks about (never guessed).
const ALLERGENS = [
  { label: 'Gluten-free', re: /gluten|celiac|coeliac/i },
  { label: 'Nut allergy', re: /\b(peanut|tree[- ]nut|nut[- ]free|nut allerg|nuts)\b/i },
  { label: 'Dairy-free', re: /dairy|lactose/i },
  { label: 'Egg allergy', re: /\begg[- ]free|egg allerg/i },
  { label: 'Shellfish', re: /shellfish|crustacean/i },
  { label: 'Vegan', re: /\bvegan\b/i },
];

export function allergenLabels(a) {
  const text = `${a.title || ''} ${a.meta_description || ''} ${a.content_markdown || ''}`;
  return ALLERGENS.filter((x) => x.re.test(text)).map((x) => x.label);
}

// ---- Tracked links and no safety promises (2026-12-26, owner approved) -----
// Guides published from this moment on, plus the last older guides that were
// still waiting for their vertical pin, get UTM links and copy without safety
// promises. Every other guide is already on Pinterest, and Pinterest doesn't
// document whether it matches feed items by guid or by link, so those keep
// their old link and copy rules rather than risk being pinned twice. The older
// guides are listed by name because a guide's place in the release queue can
// shift, and a pin's link must never change once it is in the feed.
export const TRACKED_COPY_FROM = '2026-12-27T00:00:00Z';
const TRACKED_OLDER_GUIDES = new Set([
  'prague-gluten-free-hotel-guide',
  'salou-spain-allergy-friendly-hotel-guide',
  'explore-lisbon-food-allergy',
  'osaka-travel-guide-food-allergies',
  'berlin-food-allergies-restaurants-guide',
  'navigating-food-allergies-in-kyoto',
  'allergy-friendly-dining-prague',
  'vienna-food-allergy-guide',
  'montreal-food-allergy-guide',
  'vancouver-food-allergies-travel-guide',
  'los-angeles-food-allergy-travel-guide',
  'zurich-food-allergy-travel-guide',
  'copenhagen-hotels-food-allergies',
  'dublin-food-allergy-hotels',
]);

const isTrackedPin = (a) =>
  Date.parse(a.published_at) >= Date.parse(TRACKED_COPY_FROM) || TRACKED_OLDER_GUIDES.has(a.slug);

// The guides hold guest reports, never a guarantee, but many titles, meta
// descriptions and keywords (written for Google) say "safe", "worry-free"...
const PROMISE = /\bsafe(?:r|st|ly|ty)?\b|worry[- ]free|without worr|stress[- ]free|peace of mind|\bconfiden(?:ce|t|tly)\b|\bensur(?:e|es|ing)\b|guarantee|allergen[- ]free|allergy[- ]free|\bwith ease\b|\bfor everyone\b|\b(?:all|every) dietary\b/i;

export const hasSafetyPromise = (text) => PROMISE.test(String(text || ''));

export function pinLink(a) {
  const url = articleUrl(a);
  if (!isTrackedPin(a)) return url;
  const utm = new URLSearchParams({
    utm_source: 'pinterest', utm_medium: 'social', utm_campaign: 'rss_pins', utm_content: a.slug,
  });
  return `${url}?${utm}`;
}

// The title drawn on the pin image, and the base of the pin's own title.
export function pinHeadline(a) {
  const title = oneLine(a.title);
  if (!isTrackedPin(a) || !hasSafetyPromise(title)) return title;
  const kind = a.content_type === 'restaurant' ? 'Restaurant' : 'Hotel';
  const topic = oneLine(a.focus_keyword);
  return topic && !hasSafetyPromise(topic)
    ? `${topic.charAt(0).toUpperCase()}${topic.slice(1)}: What ${kind} Guests Reported`
    : `Food Allergies: What ${kind} Guests Reported`;
}

export function pinTitle(a) {
  const t = pinHeadline(a);
  const withKw = /allerg|gluten|celiac|coeliac/i.test(t) ? t : `${t}: Food Allergy Guide`;
  return withKw.slice(0, 100);
}

// Whole sentences that promise safety are dropped, never reworded.
function withoutPromises(text) {
  return oneLine(text).split(/(?<=[.!?])\s+/).filter((s) => !hasSafetyPromise(s)).join(' ');
}

export function pinDescription(a) {
  const tracked = isTrackedPin(a);
  const kind = a.content_type === 'restaurant' ? 'restaurants' : 'hotels';
  const labels = allergenLabels(a).map((l) => l.toLowerCase());
  const kws = [a.focus_keyword, ...(Array.isArray(a.related_keywords) ? a.related_keywords : [])]
    .map(oneLine).filter((k) => k && !(tracked && hasSafetyPromise(k)));
  const uniq = [...new Set(kws.map((k) => k.toLowerCase()))].map((k) => kws.find((x) => x.toLowerCase() === k));
  const intro = tracked
    ? withoutPromises(a.meta_description) || `What guests reported about food allergies at these ${kind}.`
    : oneLine(a.meta_description || a.title);
  const parts = [
    intro,
    `Allergy-friendly ${kind} picked from real guest reviews${labels.length ? `, covering ${labels.join(', ')}` : ''}.`,
    tracked ? `Guest reports only: always confirm your needs with the ${kind.slice(0, -1)}.` : '',
    uniq.length ? `Save this for trip planning: ${uniq.join(', ')}.` : 'Save this for your food allergy trip planning.',
  ].filter(Boolean);
  const tags = ['#foodallergytravel', labels.includes('gluten-free') ? '#glutenfreetravel' : '#allergyfriendly', '#travelwithallergies'];
  let out = parts.join(' ');
  if (out.length + 1 + tags.join(' ').length <= 500) out += ` ${tags.join(' ')}`;
  return out.slice(0, 500);
}

// renderedSlugs: guides whose vertical image was written to dist/pins/. A
// guide whose image failed falls back to its hero photo, so the feed never
// points at a missing file.
export function buildPinterestFeed(articles, now = new Date(), renderedSlugs = new Set()) {
  const items = scheduledPins(articles, now).map((a) => {
    const url = pinLink(a);
    const vertical = renderedSlugs.has(a.slug);
    const imgUrl = vertical ? `${SITE}/pins/${a.slug}.jpg` : a.hero_image_url;
    const img = xml(imgUrl);
    const pub = rfc822(a.pin_release_at);
    return [
      '    <item>',
      `      <title>${xml(pinTitle(a))}</title>`,
      `      <link>${xml(url)}</link>`,
      `      <guid isPermaLink="false">${xml(pinGuid(a))}</guid>`,
      `      <description>${xml(pinDescription(a))}</description>`,
      pub ? `      <pubDate>${pub}</pubDate>` : null,
      `      <enclosure url="${img}" length="0" type="${vertical ? 'image/jpeg' : imageType(imgUrl)}"/>`,
      `      <media:content url="${img}" medium="image"${vertical ? ' width="1000" height="1500"' : ''}/>`,
      '    </item>',
    ].filter(Boolean).join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>Allergy-Free Travel: hotel and restaurant guides</title>',
    `    <link>${SITE}/</link>`,
    `    <atom:link href="${SITE}${FEED_PATH}" rel="self" type="application/rss+xml"/>`,
    '    <description>Hotels and restaurants with real evidence of food-allergy accommodation, from guest reviews.</description>',
    '    <language>en</language>',
    `    <lastBuildDate>${now.toUTCString()}</lastBuildDate>`,
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
