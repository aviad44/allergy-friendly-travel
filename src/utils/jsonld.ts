type OrganizationInput = {
  name: string;
  url: string;
  logo?: string;
};

export function organizationJsonLd({ name, url, logo }: OrganizationInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url,
    ...(logo ? { logo } : {}),
  };
}

type BreadcrumbInput = {
  baseUrl: string;
  pathname: string;
};

export function breadcrumbJsonLd({ baseUrl, pathname }: BreadcrumbInput) {
  const segments = pathname.split('/').filter(Boolean);
  const items = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: `${baseUrl}/`,
    },
  ];

  let currentPath = '';
  segments.forEach((seg, idx) => {
    currentPath += `/${seg}`;
    const name = seg
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (m) => m.toUpperCase());
    items.push({
      '@type': 'ListItem',
      position: idx + 2,
      name,
      // Trailing slash: matches the URL every non-root path on this site
      // actually resolves to (see buildCanonical in utils/seo.ts).
      item: `${baseUrl}${currentPath}/`,
    });
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  };
}

type DestinationInput = {
  baseUrl: string;
  destId: string;
  name: string;
  country?: string;
  image?: string;
};

// A destination page is *about a place*, not a hotel. This used to emit a
// LodgingBusiness named "Allergy-Friendly Hotels in X", which told search
// and AI engines the page itself was a hotel. TouristDestination (+ the
// place's real name/country from destinations-list) is the truthful entity.
export function touristDestinationJsonLd({ baseUrl, destId, name, country, image }: DestinationInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'TouristDestination',
    name,
    url: `${baseUrl}/destinations/${destId}/`,
    ...(country && country !== name ? { containedInPlace: { '@type': 'Country', name: country } } : {}),
    ...(image ? { image } : {}),
    touristType: 'Travelers with food allergies, celiac disease or other dietary restrictions',
  };
}

type PlaceInput = {
  name: string;
  address?: string;
  /** Plain-text summary of what the quoted guest review reports (guestReportDescription). */
  description?: string;
};

// Card tags ("✅ Gluten-free breakfast reported", "⚠️ Mixed guest report: read
// the review") as one plain sentence for a place's JSON-LD description, so AI
// engines get the allergy facts with the entity. It says where they come
// from (the guest reviews quoted on the page) rather than presenting them as
// the venue's own amenities. Only the review-evidence tags count (the ✅ ⚠️ ℹ️
// prefixes of venueEvidence.tagText); cuisine tags, the hand-checked vegan
// menu label and the "no excerpt" note are left out.
const EVIDENCE_PREFIX_RE = /^(✅|⚠️|ℹ️)\s*/u;
export function guestReportDescription(features?: string[]): string | undefined {
  const labels = (features || [])
    .filter((f) => EVIDENCE_PREFIX_RE.test(f))
    .map((f) => f.replace(EVIDENCE_PREFIX_RE, '').trim())
    .filter((f) => f && f !== 'No review excerpt stored');
  if (labels.length === 0) return undefined;
  return `Guest reviews quoted on this page: ${labels.join('; ')}.`;
}

// The hotels/restaurants listed on a guide page, as an ItemList of real
// entities (name + address only, both shown on the page).
//
// Deliberately NO Review / AggregateRating markup. The previous builder
// (destinationHotelsJsonLd) copied the Google-review excerpt into a Review
// node and, when no rating was known, filled in `ratingValue: 5` — an
// invented star rating (no-fabrication policy, CLAUDE.md). Separately,
// Google's review-snippet guidelines say "Don't aggregate reviews or ratings
// from other websites", which is exactly what re-marking-up Google reviews
// is. The review excerpts stay visible on the page, which is what AI answer
// engines read and quote anyway.
export function placesItemListJsonLd(
  places: PlaceInput[],
  opts: { type: 'LodgingBusiness' | 'Restaurant'; name: string; pageUrl?: string },
) {
  const items = places.filter((p) => p.name?.trim());
  if (items.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: opts.name,
    ...(opts.pageUrl ? { url: opts.pageUrl } : {}),
    numberOfItems: items.length,
    itemListElement: items.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': opts.type,
        name: p.name.trim(),
        ...(p.address?.trim() ? { address: p.address.trim() } : {}),
        ...(p.description ? { description: p.description } : {}),
      },
    })),
  };
}

// FAQPage built only from a FAQ section that is *visible* in the article's
// Markdown: a "## Frequently Asked Questions" (or "## FAQ") H2 followed by
// "### <question>?" H3s, each answered by the paragraph(s) under it. Returns
// null when there is no such section, so nothing is ever marked up that a
// reader can't see. (Google stopped showing FAQ rich results in May 2026; the
// markup is kept because it is valid, harmless, and gives AI answer engines an
// explicit question -> answer map of on-page text.)
export function faqJsonLdFromMarkdown(markdown: string | null | undefined) {
  if (!markdown) return null;
  const lines = markdown.split('\n');
  const start = lines.findIndex((l) => /^##\s+.*\b(faq|faqs|frequently asked questions)\b/i.test(l.trim()));
  if (start < 0) return null;
  const qa: { q: string; a: string[] }[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    const t = lines[i].trim();
    if (/^##\s/.test(t)) break; // next H2 ends the FAQ section
    const h3 = t.match(/^###\s+(.+)$/);
    if (h3) { qa.push({ q: h3[1].replace(/[*_`]/g, '').trim(), a: [] }); continue; }
    if (t && qa.length) qa[qa.length - 1].a.push(t);
  }
  const clean = (s: string) => s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const entities = qa
    .map(({ q, a }) => ({ q: clean(q), a: clean(a.join(' ')) }))
    .filter(({ q, a }) => q.endsWith('?') && a.length > 0);
  if (entities.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entities.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}
