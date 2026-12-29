// Guides that show the quoted "Quick answer" (src/components/EvidenceQuickAnswer.tsx)
// instead of the generic one-paragraph answer. Rolled out in batches, each
// one checked by the owner before the next (2026-12-21 request: "start with
// the 10 most-visited guides, send me the URLs, continue only after approval").
// Batch 1: the 10 guides with the most traffic in the 2026-12-14 weekly plan
// (GA4 views + Search Console clicks) plus the Swiss Alps guide, the owner's
// example. When every batch is approved, drop the list and turn it on for all.
export const EVIDENCE_GUIDE_SLUGS = new Set<string>([
  // Hotel guides (/destinations/<slug>/)
  'rome',
  'exploring-tokyo-food-allergies',
  'cancun-food-allergy-hotel-guide',
  'london',
  'crete',
  'italy-allergy-friendly-hotels-guide',
  'cyprus',
  'swiss-alps',
  // Restaurant guides (/restaurants/<slug>/)
  'allergy-friendly-dining-prague',
  'vienna-food-allergy-guide',
  'food-allergy-dining-hong-kong',
  // Owner, 2026-12-26: Mildreds Camden's review names no allergen, 17 -> 16.
  'exploring-london-food-allergies-guide',
  // Panama City pilot (2026-12-26): all 8 have a guest review naming gluten or an allergy.
  'panama-city-gluten-free-food-allergy-restaurants',
  // Gran Canaria pilot (2026-12-28): every place has a guest review naming gluten or an allergy.
  'gran-canaria-gluten-free-food-allergy-restaurants',
  'gran-canaria-hotels-gluten-free-food-allergies',
]);

export const usesEvidenceQuickAnswer = (slug: string | undefined | null) =>
  !!slug && EVIDENCE_GUIDE_SLUGS.has(slug);

// Listing policy on /about/ (2026-12-21): a place is listed only when its guest
// review mentions food allergies, celiac disease or a specific allergen. On the
// guides above, places whose stored review names none of these (e.g. only
// "dietary needs", or a pregnancy/mobility review) are left off the page.
// Set to false to show them again with a "no allergen named" tag.
export const HIDE_PLACES_WITHOUT_ALLERGY_EVIDENCE = true;

export const hidesPlacesWithoutEvidence = (slug: string | undefined | null) =>
  HIDE_PLACES_WITHOUT_ALLERGY_EVIDENCE && usesEvidenceQuickAnswer(slug);
