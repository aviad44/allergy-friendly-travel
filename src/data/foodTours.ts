// Food tour box on restaurant guides (owner, 2026-12-26). Pilot: Rome only.
//
// Why: GA4 for the last 90 days showed most restaurant-guide readers plan the
// trip from abroad (UK, US) rather than being in the city already, so a tour
// they can book ahead fits them better than a table booking. Rome had the
// most restaurant clicks per view of any guide.
//
// `affiliateUrl` stays EMPTY until the owner has an approved Viator partner
// account and pastes the link Viator's own dashboard generates for this
// tour (it carries his partner ID). While it is empty the box is not shown
// at all: no placeholder or plain link renders on the site, same rule as
// src/constants/affiliates.ts.
//
// Copy is limited to what the tour's own Viator listing says (checked
// 2026-12-26). No price or rating, since both change.

export interface FoodTour {
  city: string;
  title: string;
  /** Facts from the listing, shown as short lines. */
  facts: string[];
  /** The operator's own limits, shown so nobody books on a wrong assumption. */
  caveat: string;
  /** Viator affiliate link from the partner dashboard. '' hides the box. */
  affiliateUrl: string;
}

// Keyed by restaurant guide slug (seo_articles.slug).
export const FOOD_TOURS: Record<string, FoodTour> = {
  "gluten-free-eating-in-rome": {
    city: "Rome",
    title: "Gluten-Free Food & Wine Tour of Rome with Local Guide",
    facts: [
      "About 4 hours with a local guide, in small family-run places",
      "All food on the tour is gluten-free, drinks included",
    ],
    caveat:
      "The operator says the tour is not certified by a celiac association, cross-contact is possible, and it isn't suitable for severe nut allergies or vegan and dairy-free diets. Ask them about your allergy before you book.",
    // Viator listing: /tours/Rome/Gluten-Free-Food-and-Wine-Tour-of-Rome-with-local-guide-and-sightseeing/d511-71453P5
    affiliateUrl: "",
  },
};

export function foodTourFor(slug: string | null | undefined): FoodTour | null {
  if (!slug) return null;
  const tour = FOOD_TOURS[slug];
  return tour && tour.affiliateUrl.trim().length > 0 ? tour : null;
}

/** True once any food tour has an affiliate link (footer disclosure). */
export function isViatorActive(): boolean {
  return Object.values(FOOD_TOURS).some((t) => t.affiliateUrl.trim().length > 0);
}
