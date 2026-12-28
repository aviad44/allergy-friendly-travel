// Paid "Sponsored" box at the top of a restaurant guide (owner, 2026-12-28).
//
// A three-week test on the Rome guide: one restaurant at a time pays for a
// clearly labelled box above the guest-review list. Rules:
//   - only a restaurant already listed in that guide on guest-review evidence;
//   - the box never changes the list, its order, tags, "At a glance" table,
//     Quick answer or JSON-LD, which stay guest-based;
//   - its text is what the restaurant sent, with no safety promise;
//   - its link is rel="sponsored" (Google's rule for paid links).
// Add an entry only after the restaurant has paid and Aviad approved it, and
// keep the contact's name and email out of this file (it ships in the bundle).
// Empty list = no box anywhere, so merging this changes nothing on the site.

export interface SponsoredPlacement {
  /** seo_articles.slug of the restaurant guide. */
  guideSlug: string;
  restaurantName: string;
  /** The restaurant's own website or booking page. */
  url: string;
  /** One or two sentences the restaurant sent, shown as theirs. */
  text: string;
  /** First and last day shown, YYYY-MM-DD, inclusive (UTC). */
  startsOn: string;
  endsOn: string;
}

const PLACEMENTS: SponsoredPlacement[] = [];

export function sponsoredPlacementFor(
  guideSlug: string | null | undefined,
  today: string = new Date().toISOString().slice(0, 10),
): SponsoredPlacement | undefined {
  if (!guideSlug) return undefined;
  return PLACEMENTS.find((p) => p.guideSlug === guideSlug && p.startsOn <= today && today <= p.endsOn);
}
