// Evidence matching for the trip-planning service: which hotels and
// restaurants in our own data have REAL guest-review text about the
// traveler's allergies. Pure functions, no I/O, so the coverage check and
// the draft builder agree with each other.
//
// Only Google review snippets stored by content-pipeline count (Tripadvisor
// was retired 2026-12-12). Nothing here writes or rewrites a quote: quotes go
// into the plan word for word with their source link.

export const ALLERGEN_PATTERNS: Record<string, RegExp> = {
  gluten: /gluten|celiac|coeliac|celiach|senza glutine|sin gluten|sans gluten|wheat/i,
  peanuts: /peanut/i,
  "tree nuts": /tree.?nut|nut.?allerg|nut.?free|\bnuts\b|almond|hazelnut|cashew|pistachio|walnut|pecan/i,
  dairy: /dairy|lactose|\bmilk\b/i,
  eggs: /\beggs?\b.{0,30}(allerg|free|intoleran)|(allerg|free|intoleran).{0,30}\beggs?\b/i,
  fish: /\bfish\b.{0,30}allerg|allerg.{0,30}\bfish\b/i,
  shellfish: /shellfish|crustacean|seafood.{0,20}allerg|allerg.{0,30}(shrimp|prawn|seafood)/i,
  sesame: /sesame/i,
  soy: /\bsoy|\bsoya/i,
};

/** Generic mention: counts as weak evidence for any allergen (and for "other"). */
export const GENERIC_ALLERGY = /allerg/i;

export interface SourceRow {
  snippet: string | null;
  source_url: string | null;
  source_type: string | null;
}

export interface PlaceRow {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  booking_url?: string | null;
  allergy_score: number | string | null;
  sources: SourceRow[];
}

export interface MatchedQuote {
  text: string;
  sourceUrl: string;
  specific: boolean;
}

export interface MatchedPlace {
  id: string;
  name: string;
  address: string;
  bookingUrl: string | null;
  mapsUrl: string | null;
  score: number;
  /** allergens (from the request) that a quote names specifically */
  allergensCovered: string[];
  quotes: MatchedQuote[];
}

export function cleanAllergenList(list: string[]): string[] {
  return list.filter((a) => a in ALLERGEN_PATTERNS || a === "other");
}

/** Matches one place's Google review snippets against the requested allergens. */
export function matchPlace(row: PlaceRow, allergens: string[]): MatchedPlace | null {
  const seen = new Set<string>();
  const quotes: MatchedQuote[] = [];
  const covered = new Set<string>();
  let mapsUrl: string | null = null;
  for (const s of row.sources ?? []) {
    if (s.source_type !== "google" || !s.snippet || !s.source_url) continue;
    mapsUrl = mapsUrl ?? s.source_url;
    const text = s.snippet.trim();
    if (seen.has(text)) continue;
    seen.add(text);
    let specific = false;
    for (const a of allergens) {
      const re = ALLERGEN_PATTERNS[a];
      if (re && re.test(text)) {
        specific = true;
        covered.add(a);
      }
    }
    if (specific || GENERIC_ALLERGY.test(text)) quotes.push({ text, sourceUrl: s.source_url, specific });
  }
  if (quotes.length === 0) return null;
  quotes.sort((a, b) => Number(b.specific) - Number(a.specific));
  return {
    id: row.id,
    name: row.name,
    address: row.address ?? "",
    bookingUrl: row.booking_url ?? null,
    mapsUrl,
    score: Number(row.allergy_score ?? 0),
    allergensCovered: [...covered],
    quotes: quotes.slice(0, 2),
  };
}

export function rankPlaces(places: MatchedPlace[]): MatchedPlace[] {
  return [...places].sort(
    (a, b) =>
      b.allergensCovered.length - a.allergensCovered.length ||
      Number(b.quotes.some((q) => q.specific)) - Number(a.quotes.some((q) => q.specific)) ||
      b.score - a.score,
  );
}

export interface Coverage {
  city: string | null;
  hotels_in_city: number;
  restaurants_in_city: number;
  per_allergen: Record<string, { hotels: number; restaurants: number }>;
  generic_hotels: number;
  generic_restaurants: number;
  /** good: >= 2 hotels and >= 4 restaurants with specific evidence for EVERY allergen */
  verdict: "good" | "thin" | "none";
}

export function computeCoverage(
  city: string | null,
  hotelsInCity: number,
  restaurantsInCity: number,
  hotels: MatchedPlace[],
  restaurants: MatchedPlace[],
  allergens: string[],
): Coverage {
  const per: Coverage["per_allergen"] = {};
  const specificAllergens = allergens.filter((a) => a in ALLERGEN_PATTERNS);
  for (const a of specificAllergens) {
    per[a] = {
      hotels: hotels.filter((h) => h.allergensCovered.includes(a)).length,
      restaurants: restaurants.filter((r) => r.allergensCovered.includes(a)).length,
    };
  }
  const values = Object.values(per);
  const good = values.length > 0 && values.every((v) => v.hotels >= 2 && v.restaurants >= 4);
  const any = values.some((v) => v.hotels + v.restaurants > 0) || hotels.length + restaurants.length > 0;
  return {
    city,
    hotels_in_city: hotelsInCity,
    restaurants_in_city: restaurantsInCity,
    per_allergen: per,
    generic_hotels: hotels.filter((h) => h.allergensCovered.length === 0).length,
    generic_restaurants: restaurants.filter((r) => r.allergensCovered.length === 0).length,
    verdict: good ? "good" : any ? "thin" : "none",
  };
}

/** "Rome, Italy" -> "Rome". */
export function cityFromDestination(destination: string): string {
  return destination.split(/[,(\/]/)[0].trim().replace(/[%_\\]/g, "").slice(0, 80);
}

/** Same shape as src/utils/bookingAffiliate.ts bookingUrlForHotel (the page wraps it in the CJ link). */
export function bookingSearchUrl(name: string, city: string | null, existing: string | null): string {
  if (existing) {
    try {
      const host = new URL(existing).hostname.toLowerCase();
      if (host === "booking.com" || host.endsWith(".booking.com")) return existing;
    } catch {
      /* fall through */
    }
  }
  const q = [name, city].filter(Boolean).join(" ");
  return `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(q)}`;
}
