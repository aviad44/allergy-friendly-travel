// Short campaign links: /go/<slug> -> a page on this site with its UTM tags
// (owner, 2026-12-31). This file is the one place the slugs live: to add a
// link, add one line to GO_LINKS. The edge function
// netlify/edge-functions/go-links.js answers every /go/* request from it, and
// scripts/test-go-links.mjs checks it on every deploy run.
//
// Rules (see docs/go-links.md):
// - 302 (temporary), so a slug can point somewhere else later and search
//   engines keep the destination, not the short URL.
// - X-Robots-Tag: noindex on the redirect. /go/ is NOT disallowed in
//   robots.txt: a blocked URL can still be listed by Google without content,
//   and Facebook/WhatsApp previews have to follow the redirect to read the
//   destination's OG tags.
// - Never in the sitemap and never in an internal link (the test fails on
//   either). Internal links go to the real page.
// - `to` is a path on this site with its trailing slash (CLAUDE.md), never an
//   external URL, so /go/ can't be used as an open redirect.
// - The destination's UTM tags win. Query parameters on the short link are
//   kept only when the destination doesn't already set that key, so
//   go/nye-fb?fbclid=X keeps fbclid, and go/nye-fb?utm_source=x stays
//   utm_source=facebook.
//
// Fields: slug (a-z, 0-9, dashes), to, utm (source, medium, campaign, and
// optionally content/term), added (date), note (what the link is for).

export const GO_LINKS = [
  { slug: 'nye-fb', to: '/destinations/new-years-eve-food-allergies/', utm: { source: 'facebook', medium: 'social', campaign: 'nye_2026' }, added: '2026-12-31', note: 'New Year\'s Eve hub, Facebook posts' },
  { slug: 'card', to: '/allergy-translation-card/', utm: { source: 'shortlink', medium: 'referral', campaign: 'allergy_card' }, added: '2026-12-31', note: 'Free allergy translation card, any channel' },
  { slug: 'london-pack', to: '/destinations/london/', utm: { source: 'shortlink', medium: 'referral', campaign: 'london_trip_pack' }, added: '2026-12-31', note: 'London hotels guide, where the free London trip pack is offered' },
  { slug: 'airlines', to: '/destinations/airlines/', utm: { source: 'shortlink', medium: 'referral', campaign: 'airline_policies' }, added: '2026-12-31', note: 'Airline allergy policies compared' },
];

const CANONICAL_ORIGIN = 'https://www.allergy-free-travel.com';
// Production hosts (apex, www, the old domain, the netlify.app name) all send
// the visitor straight to the canonical www host, saving the extra 301 that
// public/_redirects would add. Previews and local runs stay on their own host.
const PRODUCTION_HOSTS = new Set([
  'www.allergy-free-travel.com',
  'allergy-free-travel.com',
  'allergyfreetravel.com',
  'www.allergyfreetravel.com',
  'allergy-free-travel.netlify.app',
]);

const UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'];

const BY_SLUG = new Map(GO_LINKS.map((link) => [link.slug, link]));

/** The destination URL (absolute) for a /go/ request URL, or null for an unknown slug. */
export function resolveGoLink(requestUrl) {
  const url = new URL(requestUrl);
  const match = url.pathname.match(/^\/go\/([^/]+)\/?$/);
  if (!match) return null;
  let slug;
  try {
    slug = decodeURIComponent(match[1]).toLowerCase();
  } catch {
    return null; // malformed %-escape: treat as unknown
  }
  const link = BY_SLUG.get(slug);
  if (!link) return null;

  const origin = PRODUCTION_HOSTS.has(url.hostname) ? CANONICAL_ORIGIN : url.origin;
  const dest = new URL(link.to, origin);
  for (const key of UTM_KEYS) {
    if (link.utm[key]) dest.searchParams.set(`utm_${key}`, link.utm[key]);
  }
  for (const [key, value] of url.searchParams) {
    if (!dest.searchParams.has(key)) dest.searchParams.append(key, value);
  }
  return dest.toString();
}
