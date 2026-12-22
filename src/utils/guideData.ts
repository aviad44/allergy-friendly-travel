import { supabase } from "@/integrations/supabase/client";

// Loading a guide (/destinations/:slug/, /restaurants/:slug/) in the browser.
//
// Why this exists (2026-12-12): Search Console's URL Inspection reported 19
// published guides (18 of them restaurant guides) as "Excluded by 'noindex'
// tag", with Google crawls as recent as 2026-12-10, while the same URLs
// served as plain HTML are `index, follow`. Google renders the page with
// JavaScript, and the detail pages used to treat ANY failed Supabase request
// as "article does not exist" and render NotFound, which is noindex. One
// slow or aborted request in Google's renderer was enough to tell Google the
// guide should be dropped. Pages rendering an identical NotFound/Loading
// shell is also the likely reason Google grouped unrelated guides as
// duplicates (Chicago and Malaga -> Singapore, Kyoto -> Stockholm).
//
// Rule now: NotFound (noindex) only when Supabase answers successfully that
// there is no such published guide. A request error is retried, and if it
// still fails the page shows a "could not load" message with NO robots meta,
// so a transient error can never deindex a real guide.
export type GuideLoad<T> =
  | { state: "ok"; data: T }
  | { state: "missing" }
  | { state: "error"; message: string };

const RETRY_DELAYS_MS = [600, 1800];

export async function loadPublishedGuide<T>(
  slug: string,
  contentType: "hotel" | "restaurant",
  columns: string,
): Promise<GuideLoad<T>> {
  let lastError = "unknown error";
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt - 1]));
    try {
      const { data, error } = await supabase
        .from("seo_articles")
        .select(columns)
        .eq("slug", slug)
        .eq("status", "published")
        .eq("content_type", contentType)
        .limit(1)
        .maybeSingle();
      if (!error) return data ? { state: "ok", data: data as T } : { state: "missing" };
      lastError = error.message;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  return { state: "error", message: lastError };
}

export interface RelatedGuide {
  slug: string;
  title: string;
  content_type: string;
  href: string;
}

// Words that appear in almost every guide title and say nothing about the
// place, so they must not make two guides look related.
const STOP_WORDS = new Set([
  "a", "an", "and", "the", "in", "of", "for", "to", "with", "your", "best", "top", "guide", "guides",
  "food", "allergy", "allergies", "allergic", "allergen", "friendly", "free", "gluten", "dairy", "nut",
  "celiac", "coeliac", "hotel", "hotels", "restaurant", "restaurants", "dining", "dine", "eating", "eat",
  "travel", "traveling", "travelling", "travelers", "navigating", "options", "needs", "safe", "stay",
  "stays", "where", "how", "what", "tips", "real", "guest", "guests", "reviews", "2025", "2026", "2027",
  "christmas", "market", "markets", "holiday", "season", "notes", "from", "explore", "exploring", "discover",
  "discovering", "enjoy", "visiting", "staying", "visit", "spots", "reviewed", "picks", "choices", "recommendations",
  "accommodation", "accommodations", "culinary", "essential", "must", "try", "incredible", "diverse", "cuisine",
  "ease", "safety", "sensitivities", "sensitive", "gourmet", "adventures", "eateries", "await", "those", "while",
  "that", "cater", "you", "consider", "compared", "city", "traveler", "lactose", "vegan", "vegetarian", "plant",
  "based", "diners", "near", "country", "destination", "experience", "found", "spots", "resorts", "sensitivity",
]);

function placeWords(text: string): Set<string> {
  return new Set(
    text.toLowerCase().split(/[^a-zÀ-ɏ]+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w)),
  );
}

// Small stable string hash (FNV-1a) so the "other guides" pick is the same
// on every build and in every browser, but differs from page to page.
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function guideHref(slug: string, contentType: string): string {
  return `/${contentType === "restaurant" ? "restaurants" : "destinations"}/${slug}/`;
}

// Internal links between guides. Before this, a hotel guide linked only the
// 3 newest hotel guides and a restaurant guide linked no other guide at all,
// so every older guide got its only internal links from the long listing
// pages. Google treats pages nobody links to as low priority ("Discovered -
// currently not indexed"). Now each guide links:
//   1. guides about the same place (shared place words in the title, e.g.
//      the hotel and restaurant guides for the same city), then
//   2. a stable, page-specific pick of other guides, so the inbound links
//      are spread over every published guide instead of the newest few.
export function pickRelatedGuides(
  current: { slug: string; title: string },
  all: { slug: string; title: string; content_type: string }[],
  limit = 6,
): RelatedGuide[] {
  const mine = placeWords(current.title);
  const others = all.filter((g) => g.slug !== current.slug && g.title);
  const scored = others.map((g) => {
    let overlap = 0;
    for (const w of placeWords(g.title)) if (mine.has(w)) overlap++;
    return { g, overlap, h: hash(`${current.slug}|${g.slug}`) };
  });
  const samePlace = scored.filter((x) => x.overlap > 0).sort((a, b) => b.overlap - a.overlap || a.h - b.h).slice(0, 3);
  const taken = new Set(samePlace.map((x) => x.g.slug));
  const rest = scored.filter((x) => !taken.has(x.g.slug)).sort((a, b) => a.h - b.h).slice(0, limit - samePlace.length);
  return [...samePlace, ...rest].map(({ g }) => ({ ...g, href: guideHref(g.slug, g.content_type) }));
}

export async function loadRelatedGuides(current: { slug: string; title: string }): Promise<RelatedGuide[]> {
  try {
    const { data, error } = await supabase
      .from("seo_articles")
      .select("slug, title, content_type")
      .eq("status", "published")
      .in("content_type", ["hotel", "restaurant"])
      .limit(1000);
    if (error || !data) return [];
    return pickRelatedGuides(current, data as { slug: string; title: string; content_type: string }[]);
  } catch {
    return [];
  }
}

// ---------------------------------------------------------------------------
// Nearby restaurant guides (conversion blocks on restaurant guides, owner
// 2026-12-20): 2-3 other restaurant guides in the same country first, then the
// same region, each labelled with its city. City/country come from each
// guide's first restaurant row, like the region hubs (/restaurants/region/...).

export interface NearbyRestaurantGuide {
  slug: string;
  city: string;
  country: string;
  href: string;
}

// The restaurants table spells some countries two ways.
const COUNTRY_SAME_AS: Record<string, string> = {
  "united states": "usa",
  "united kingdom": "uk",
  scotland: "uk",
  england: "uk",
  wales: "uk",
  "united arab emirates": "uae",
};

export function normalizeCountry(country: string | null | undefined): string {
  const c = (country ?? "").trim().toLowerCase();
  return COUNTRY_SAME_AS[c] ?? c;
}

export function pickNearbyRestaurantGuides(
  currentSlug: string,
  all: { slug: string; city: string; country: string }[],
  regionOf: (country: string) => string | undefined,
  limit = 3,
): NearbyRestaurantGuide[] {
  const me = all.find((g) => g.slug === currentSlug);
  if (!me) return [];
  const myCountry = normalizeCountry(me.country);
  const myRegion = regionOf(myCountry);
  const myCity = me.city.trim().toLowerCase();
  const others = all
    .filter((g) => g.slug !== currentSlug && g.city && g.city.trim().toLowerCase() !== myCity)
    .map((g) => ({ g, h: hash(`${currentSlug}|${g.slug}`) }));
  const sameCountry = others.filter((x) => normalizeCountry(x.g.country) === myCountry).sort((a, b) => a.h - b.h);
  const sameRegion = myRegion
    ? others
        .filter((x) => normalizeCountry(x.g.country) !== myCountry && regionOf(normalizeCountry(x.g.country)) === myRegion)
        .sort((a, b) => a.h - b.h)
    : [];
  return [...sameCountry, ...sameRegion]
    .slice(0, limit)
    .map(({ g }) => ({ ...g, href: guideHref(g.slug, "restaurant") }));
}

export async function loadNearbyRestaurantGuides(
  currentSlug: string,
  regionOf: (country: string) => string | undefined,
): Promise<NearbyRestaurantGuide[]> {
  try {
    const { data: rows, error } = await supabase
      .from("seo_articles")
      .select("slug, restaurant_ids")
      .eq("status", "published")
      .eq("content_type", "restaurant")
      .limit(1000);
    if (error || !rows) return [];
    const firstIds = rows.map((r) => r.restaurant_ids?.[0]).filter((id): id is string => Boolean(id));
    if (firstIds.length === 0) return [];
    const { data: places, error: placesError } = await supabase
      .from("restaurants")
      .select("id, city, country")
      .in("id", firstIds);
    if (placesError || !places) return [];
    const byId = new Map(places.map((p) => [p.id, p]));
    const guides = rows
      .map((r) => {
        const p = r.restaurant_ids?.[0] ? byId.get(r.restaurant_ids[0]) : undefined;
        return p?.city && p?.country ? { slug: r.slug, city: p.city, country: p.country } : null;
      })
      .filter((g): g is { slug: string; city: string; country: string } => g !== null);
    return pickNearbyRestaurantGuides(currentSlug, guides, regionOf);
  } catch {
    return [];
  }
}
