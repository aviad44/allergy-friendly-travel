// The hotels feed for AI agents and answer engines (2026-12-21,
// owner-approved): /hotels.json and /hotels.txt, rebuilt on every deploy.
//
// Built from the rendered guide pages themselves, not from a separate query:
// prerender.mjs reads the data-agent-* attributes of each hotel row in the
// "At a glance" table (src/components/GuideSummaryTable.tsx), so every hotel,
// tag and excerpt here is exactly what that guide page shows, after the
// page's own listing policy and evidence rules (src/utils/venueEvidence.ts).
// Nothing is written or invented here.
//
// Booking links carry the CJ affiliate tag with sub-ID "aft-agent", so CJ
// reports show bookings that came through an agent separately from clicks
// on the page ("aft-guide", "aft-guide-table").

import { SITE } from './llms-txt.mjs';

const TONE = [
  ['✅', 'positive'],
  ['⚠️', 'warning'],
  ['ℹ️', 'info'],
];

// "✅ Gluten-free breakfast reported" -> { label, tone }. Other card tags
// (none today on hotel cards) are kept as info.
export function parseTag(text) {
  const t = String(text || '').trim();
  for (const [prefix, tone] of TONE) {
    if (t.startsWith(prefix)) return { label: t.slice(prefix.length).replace(/^\uFE0F?\s*/u, '').trim(), tone };
  }
  return { label: t, tone: 'info' };
}

function parseTags(json) {
  try {
    const list = JSON.parse(json || '[]');
    return Array.isArray(list)
      ? list.map(parseTag).filter((t) => t.label && t.label !== 'No review excerpt stored')
      : [];
  } catch {
    return [];
  }
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/**
 * rows: [{ guideUrl, guideTitle, name, city, country, address, tags (JSON
 * string), excerpt, warningExcerpt, evidence, booking }] as read from the
 * rendered pages.
 * Only rows whose quoted review names a food allergy, celiac or allergen
 * (evidence, the site's listing-policy test) are kept: some guides not yet in
 * the evidence rollout still show places without it, and the feed says it
 * lists only hotels with such a review.
 * One entry per hotel (same name + city across guides is merged, keeping
 * every guide it appears in), sorted by country (unknown last), city, name.
 */
export function collectHotels(rows) {
  const byKey = new Map();
  for (const r of rows) {
    const name = clean(r.name);
    if (!name || !r.guideUrl || r.evidence !== true) continue;
    const key = `${name.toLowerCase()}|${clean(r.city).toLowerCase()}`;
    const guide = { title: clean(r.guideTitle), url: r.guideUrl };
    const existing = byKey.get(key);
    if (existing) {
      if (!existing.guides.some((g) => g.url === guide.url)) existing.guides.push(guide);
      if (!existing.guest_review_excerpt && clean(r.excerpt)) existing.guest_review_excerpt = clean(r.excerpt);
      continue;
    }
    byKey.set(key, {
      name,
      city: clean(r.city) || null,
      country: clean(r.country) || null,
      address: clean(r.address) || null,
      guest_reports: parseTags(r.tags),
      guest_review_excerpt: clean(r.excerpt) || null,
      other_guest_review_reporting_a_problem: clean(r.warningExcerpt) || null,
      guides: [guide],
      booking_url: r.booking || null,
    });
  }
  return [...byKey.values()].sort((a, b) =>
    (a.country ? 0 : 1) - (b.country ? 0 : 1)
    || String(a.country || '').localeCompare(String(b.country || ''))
    || String(a.city || '').localeCompare(String(b.city || ''))
    || a.name.localeCompare(b.name));
}

const ABOUT = [
  'Hotels listed in Allergy-Free Travel destination guides whose quoted real, public guest review (Google)',
  'names a food allergy, celiac disease or a specific allergen. guest_reports are short factual tags taken only',
  'from the quoted review excerpts (a warning tag means a guest reported a problem). Nothing is invented.',
  'Reviews describe one guest\'s experience: confirm current allergy handling directly with the hotel before booking.',
].join(' ');

const BOOKING_NOTE = 'booking_url opens the hotel on Booking.com through our affiliate link (we may earn a commission, at no extra cost to the traveler). Prices and availability are on Booking.com.';

export function buildHotelsJson(hotels, now = new Date()) {
  return JSON.stringify({
    name: 'Allergy-Free Travel: allergy-friendly hotels',
    url: `${SITE}/hotels.json`,
    generated_at: now.toISOString(),
    about: ABOUT,
    booking_note: BOOKING_NOTE,
    methodology_url: `${SITE}/about/#listing-policy`,
    count: hotels.length,
    hotels,
  }, null, 1) + '\n';
}

export function buildHotelsTxt(hotels, now = new Date()) {
  const lines = [
    '# Allergy-Free Travel: allergy-friendly hotels',
    '',
    `> ${ABOUT}`,
    '',
    BOOKING_NOTE,
    '',
    `Updated ${now.toISOString().slice(0, 10)}. ${hotels.length} hotels. The same data as JSON: ${SITE}/hotels.json`,
    '',
  ];
  let country;
  for (const h of hotels) {
    if (h.country !== country) {
      country = h.country;
      lines.push(`## ${country || 'Other destinations'}`, '');
    }
    lines.push(`### ${h.name}${h.city ? `, ${h.city}` : ''}`);
    if (h.address) lines.push(`- Address: ${h.address}`);
    if (h.guest_reports.length) {
      lines.push(`- Guest reports: ${h.guest_reports.map((t) => (t.tone === 'warning' ? `WARNING: ${t.label}` : t.label)).join('; ')}`);
    }
    if (h.guest_review_excerpt) lines.push(`- Guest review excerpt (Google review): "${h.guest_review_excerpt}"`);
    if (h.other_guest_review_reporting_a_problem) lines.push(`- Another guest's review reporting a problem (Google review): "${h.other_guest_review_reporting_a_problem}"`);
    lines.push(`- Guide: ${h.guides.map((g) => `[${g.title}](${g.url})`).join(', ')}`);
    if (h.booking_url) lines.push(`- Book on Booking.com: ${h.booking_url}`);
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}

// Appended to dist/llms.txt (after its auto-generated guide lists) so agents
// reading llms.txt find the feed.
export function llmsTxtFeedSection(count) {
  return [
    '',
    '## Hotel data for AI agents',
    `Every hotel listed in the guides above (${count} hotels), with what guests reported about food allergies, the quoted review excerpt, the guide it appears in, and a Booking.com link.`,
    '',
    `- [All hotels, plain text](${SITE}/hotels.txt)`,
    `- [All hotels, JSON](${SITE}/hotels.json)`,
    '',
  ].join('\n');
}
