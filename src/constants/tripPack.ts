import londonPack from "@/data/tripPackLondon.json";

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
