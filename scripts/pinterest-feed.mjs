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

export function buildPinterestFeed(articles, now = new Date()) {
  const items = pinnableArticles(articles)
    .sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || '')))
    .map((a) => {
      const url = articleUrl(a);
      const title = oneLine(a.title).slice(0, 100);
      const description = oneLine(a.meta_description || a.title).slice(0, 500);
      const img = xml(a.hero_image_url);
      const pub = rfc822(a.published_at);
      return [
        '    <item>',
        `      <title>${xml(title)}</title>`,
        `      <link>${xml(url)}</link>`,
        `      <guid isPermaLink="true">${xml(url)}</guid>`,
        `      <description>${xml(description)}</description>`,
        pub ? `      <pubDate>${pub}</pubDate>` : null,
        `      <enclosure url="${img}" length="0" type="${imageType(a.hero_image_url)}"/>`,
        `      <media:content url="${img}" medium="image"/>`,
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
