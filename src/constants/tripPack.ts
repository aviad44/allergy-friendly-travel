import londonPack from "@/data/tripPackLondon.json";
import gfPack from "@/data/tripPackGlutenFreeHotels.json";

// London trip pack: a free PDF for people who join the email list (owner,
// 2026-12-26). An extra only: the guides and the allergy card stay open with
// no signup. The PDF is built by scripts/trip-pack.mjs at deploy time.

export const TRIP_PACK_PDF_PATH = "/downloads/london-trip-pack.pdf";
export const TRIP_PACK_THANKS_PATH = "/trip-pack/london/";

/** Page the visitor signed up from: `page_source` in GA4. */
export type TripPackPage = "london-hotels" | "london-restaurants";

/** Signup source stored with the subscriber. Must match supabase/functions/newsletter/trip-pack.ts. */
export const TRIP_PACK_SIGNUP_SOURCE: Record<TripPackPage, string> = {
  "london-hotels": "london-trip-pack-hotels",
  "london-restaurants": "london-trip-pack-restaurants",
};

const PAGE_BY_SLUG = new Map<string, TripPackPage>([
  ["london", "london-hotels"],
  ["exploring-london-food-allergies-guide", "london-restaurants"],
]);

/** Which trip pack page a guide slug is, if it has the offer. */
export const tripPackPageFor = (slug: string | null | undefined): TripPackPage | undefined =>
  slug ? PAGE_BY_SLUG.get(slug) : undefined;

export const isTripPackPage = (value: unknown): value is TripPackPage =>
  value === "london-hotels" || value === "london-restaurants";

export const TRIP_PACK_COUNTS = {
  hotels: londonPack.hotels.length,
  restaurants: londonPack.restaurants.length,
};

// ---------------------------------------------------------------------------
// Gluten-free hotels pack (owner approved, 2026-12-29): a free PDF of 7 hotels
// from our guides where guests reported gluten-free meals, built by
// scripts/gf-hotels-pack.mjs. Offered on /gluten-free-hotels/, /gluten-free/ and,
// since 2027-01-02, on gluten-free city guides.
// The weekly newsletter is a separate, unticked box; without it the signup
// gets the PDF and the 4 welcome emails only (newsletter/welcome-email.ts).

export const GF_PACK_PDF_PATH = "/downloads/gluten-free-hotels-pack.pdf";
export const GF_PACK_THANKS_PATH = "/trip-pack/gluten-free-hotels/";

/** Page the visitor signed up from: `page_source` in GA4. */
export type GfPackPage = "gluten-free-hotels" | "gluten-free-hub";

/** Signup source stored with the subscriber. Must match supabase/functions/newsletter/trip-pack.ts. */
export const GF_PACK_SIGNUP_SOURCE: Record<GfPackPage, string> = {
  "gluten-free-hotels": "gf-hotels-pack",
  "gluten-free-hub": "gf-hotels-pack-hub",
};

/**
 * Where the pack offer is shown. "guide" = a city guide whose title is about
 * gluten-free / coeliac travel (2027-01-02, isGlutenFreeGuide). Guide signups
 * reuse the gf-hotels-pack source, so the newsletter function and the welcome
 * emails need no change; signup_page (audience fields) says which guide.
 */
export type GfPackOfferPage = GfPackPage | "guide";

export const gfPackSignupSource = (page: GfPackOfferPage): string =>
  GF_PACK_SIGNUP_SOURCE[page === "guide" ? "gluten-free-hotels" : page];

export const isGfPackPage = (value: unknown): value is GfPackPage =>
  value === "gluten-free-hotels" || value === "gluten-free-hub";

export const GF_PACK_HOTEL_COUNT = gfPack.hotels.length;
