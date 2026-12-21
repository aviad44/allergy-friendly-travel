// Data for the gluten-free & celiac hub, /gluten-free/ (2026-12-21).
//
// Nothing here is written for the hub. It reads the same published guides,
// venues and stored guest-review excerpts the city guides already show, and
// turns them into one entry per city:
//   - a guide is on the hub only if at least one place it lists has a stored
//     review excerpt about gluten-free food or celiac disease that the shared
//     classifier (content-pipeline/evidence.ts, also used by
//     /gluten-free-hotels/ and the guides) reads as "positive" or "mixed".
//     A keyword, a wish or a warning on its own doesn't put a guide here.
//   - counts are the places the guide page itself lists (active venues; on
//     the evidence-reviewed guides, only places whose review names an
//     allergen, same filter as RestaurantDetail/ArticleDetail).
//   - popularity is the guide's rank by Search Console clicks over the last
//     28 days (RPC popular_guide_paths, only path + rank leave the database).
// Self-updating: a city appears the day content-pipeline publishes a guide
// for it with gluten-free evidence.

import { supabase } from '@/integrations/supabase/client';
import { getRegionForCountry, REGIONS, type RegionSlug } from '@/utils/regions';
import { hidesPlacesWithoutEvidence } from '@/data/evidenceGuides';
import { pickReviews } from '@/utils/venueEvidence';
import { classifyGlutenEvidence } from '../../supabase/functions/content-pipeline/evidence.ts';

export type GuideKind = 'restaurant' | 'hotel';

export interface HubGuide {
  slug: string;
  path: string;
  kind: GuideKind;
  /** Places the guide page lists. */
  placeCount: number;
  /** Of those, places with a gluten-free / celiac review (positive or mixed). */
  glutenCount: number;
  publishedAt: string | null;
  /** 1 = most clicked guide in Search Console over the last 28 days. */
  rank: number | null;
}

export interface HubCity {
  key: string;
  city: string;
  country: string;
  region: RegionSlug | 'other';
  restaurantGuides: HubGuide[];
  hotelGuides: HubGuide[];
  /** Best (lowest) rank of any of the city's guides. */
  rank: number | null;
}

export interface GlutenHubData {
  cities: HubCity[];
  guideCount: number;
  restaurantGuideCount: number;
  hotelGuideCount: number;
  /** Newest published_at among the guides on the hub. */
  updatedAt: string | null;
}

const GLUTEN_TYPES = ['gluten', 'celiac disease'];
// Restaurants hand-checked as fully vegan stay listed on evidence-reviewed guides.
const INFO_TYPES = [...GLUTEN_TYPES, 'vegan_verified'];
const CHUNK = 100;

const COUNTRY_ALIASES: Record<string, string> = {
  uk: 'United Kingdom', 'united kingdom': 'United Kingdom', scotland: 'United Kingdom', england: 'United Kingdom',
  usa: 'United States', 'united states': 'United States', us: 'United States',
  uae: 'United Arab Emirates', 'united arab emirates': 'United Arab Emirates',
};

const titleCase = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/(^|[\s-])(\p{L})/gu, (_m, p, c) => p + c.toUpperCase());

export const normCountry = (c?: string | null) => {
  const t = (c || '').trim();
  if (!t) return '';
  return COUNTRY_ALIASES[t.toLowerCase()] || titleCase(t);
};

const normCity = (c?: string | null) => {
  const t = (c || '').trim().replace(/\s+/g, ' ');
  if (!t) return '';
  // Stored city names are mostly "Hong Kong", a few are lower-case ("majorca").
  return t === t.toLowerCase() ? titleCase(t) : t;
};

function chunks<T>(xs: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += CHUNK) out.push(xs.slice(i, i + CHUNK));
  return out;
}

function mostCommon(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = '';
  let bestN = 0;
  for (const [v, n] of counts) if (n > bestN) { best = v; bestN = n; }
  return best;
}

type Venue = { id: string; city: string | null; country: string | null };
type Info = { id: string; type: string; notes: string | null };
type Source = { id: string; text: string };

const PAGE = 1000;

/** Reads every row of a query, 1000 at a time (PostgREST's default cap). */
async function readAll<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

// Few, whole-table reads instead of one request per id chunk: the venue and
// allergy tables are small (~1-2k rows), and the prerender only waits 12 s
// for the page, so the request count matters more than the bytes. Table
// names stay literal so the generated Supabase types check every column.
async function loadVenues(kind: GuideKind, needSources: string[]) {
  const [venues, info, sources] = await Promise.all([
    readAll<Venue>((a, b) =>
      kind === 'restaurant'
        ? supabase.from('restaurants').select('id, city, country').order('id').range(a, b)
        : supabase.from('hotels').select('id, city, country').order('id').range(a, b),
    ),
    kind === 'restaurant'
      ? readAll((a, b) =>
          supabase.from('restaurant_allergy_info').select('restaurant_id, allergen_type, notes')
            .in('allergen_type', INFO_TYPES).order('id').range(a, b),
        ).then((rows) => rows.map((r): Info => ({ id: r.restaurant_id, type: r.allergen_type, notes: r.notes })))
      : readAll((a, b) =>
          supabase.from('hotel_allergy_info').select('hotel_id, allergen_type, notes')
            .in('allergen_type', GLUTEN_TYPES).order('id').range(a, b),
        ).then((rows) => rows.map((r): Info => ({ id: r.hotel_id, type: r.allergen_type, notes: r.notes }))),
    Promise.all(chunks(needSources).map((chunk) =>
      kind === 'restaurant'
        ? supabase.from('restaurant_sources').select('restaurant_id, snippet, raw_text').eq('source_type', 'google').in('restaurant_id', chunk)
            .then(({ data, error }) => {
              if (error) throw error;
              return (data ?? []).map((r): Source => ({ id: r.restaurant_id, text: r.raw_text || r.snippet || '' }));
            })
        : supabase.from('hotel_sources').select('hotel_id, snippet, raw_text').eq('source_type', 'google').in('hotel_id', chunk)
            .then(({ data, error }) => {
              if (error) throw error;
              return (data ?? []).map((r): Source => ({ id: r.hotel_id, text: r.raw_text || r.snippet || '' }));
            }),
    )).then((parts) => parts.flat()),
  ]);
  return { venues, info, sources };
}

export async function loadGlutenHub(): Promise<GlutenHubData> {
  const [articlesRes, popularRes] = await Promise.all([
    supabase
      .from('seo_articles')
      .select('slug, content_type, hotel_ids, restaurant_ids, published_at')
      .eq('status', 'published')
      .in('content_type', ['hotel', 'restaurant']),
    supabase.rpc('popular_guide_paths' as never, { max_rows: 200 } as never),
  ]);
  if (articlesRes.error) throw articlesRes.error;
  // Popularity is optional: without it the hub still lists every city.
  const rankByPath = new Map<string, number>(
    ((popularRes.data ?? []) as { path: string; rank: number }[]).map((r) => [r.path, r.rank]),
  );

  const articles = (articlesRes.data ?? []).map((a) => {
    const kind: GuideKind = a.content_type === 'restaurant' ? 'restaurant' : 'hotel';
    const ids: string[] = (kind === 'restaurant' ? a.restaurant_ids : a.hotel_ids) ?? [];
    return { slug: a.slug as string, kind, ids, publishedAt: (a.published_at as string | null) ?? null };
  });

  // Review excerpts are only needed for the evidence-reviewed guides (a few).
  const needSources = (kind: GuideKind) => [
    ...new Set(articles.filter((a) => a.kind === kind && hidesPlacesWithoutEvidence(a.slug)).flatMap((a) => a.ids)),
  ];

  const [rest, hot] = await Promise.all([
    loadVenues('restaurant', needSources('restaurant')),
    loadVenues('hotel', needSources('hotel')),
  ]);

  const build = (data: typeof rest) => {
    const venueById = new Map(data.venues.map((v) => [v.id, v]));
    const glutenIds = new Set(
      data.info
        .filter((r) => {
          if (!GLUTEN_TYPES.includes(r.type)) return false;
          const verdict = classifyGlutenEvidence((r.notes || '').trim()).verdict;
          return verdict === 'positive' || verdict === 'mixed';
        })
        .map((r) => r.id),
    );
    const veganIds = new Set(data.info.filter((r) => r.type === 'vegan_verified').map((r) => r.id));
    const sourcesOf = (id: string) => data.sources.filter((s) => s.id === id).map((s) => s.text);
    return { venueById, glutenIds, veganIds, sourcesOf };
  };
  const byKind = { restaurant: build(rest), hotel: build(hot) };

  const cities = new Map<string, HubCity>();
  let updatedAt: string | null = null;

  for (const a of articles) {
    const { venueById, glutenIds, veganIds, sourcesOf } = byKind[a.kind];
    // Same "listed" rule as the guide page (RestaurantDetail/ArticleDetail):
    // active venues only (RLS hides the rest), and on evidence-reviewed guides
    // only places whose review names an allergen, plus hand-checked fully
    // vegan restaurants.
    const listed = a.ids
      .map((id) => venueById.get(id))
      .filter((v): v is Venue => !!v)
      .filter((v) =>
        !hidesPlacesWithoutEvidence(a.slug) ||
        (a.kind === 'restaurant' && veganIds.has(v.id)) ||
        pickReviews(sourcesOf(v.id)).evidence,
      );
    const glutenCount = listed.filter((v) => glutenIds.has(v.id)).length;
    if (glutenCount === 0) continue;

    const city = mostCommon(listed.map((v) => normCity(v.city)));
    const country = mostCommon(listed.map((v) => normCountry(v.country)));
    if (!city) continue;

    const path = `/${a.kind === 'restaurant' ? 'restaurants' : 'destinations'}/${a.slug}/`;
    const guide: HubGuide = {
      slug: a.slug,
      path,
      kind: a.kind,
      placeCount: listed.length,
      glutenCount,
      publishedAt: a.publishedAt,
      rank: rankByPath.get(path) ?? null,
    };
    if (a.publishedAt && (!updatedAt || a.publishedAt > updatedAt)) updatedAt = a.publishedAt;

    // One entry per city name: a guide whose venues were stored without a
    // country (e.g. one Vienna hotel guide) joins the city's other guides.
    const key = city.toLowerCase();
    let entry = cities.get(key);
    if (entry && !entry.country && country) {
      entry.country = country;
      entry.region = getRegionForCountry(country) ?? entry.region;
    }
    if (!entry) {
      entry = {
        key,
        city,
        country,
        region: getRegionForCountry(country) ?? getRegionForCountry(city) ?? 'other',
        restaurantGuides: [],
        hotelGuides: [],
        rank: null,
      };
      cities.set(key, entry);
    }
    (a.kind === 'restaurant' ? entry.restaurantGuides : entry.hotelGuides).push(guide);
    if (guide.rank !== null && (entry.rank === null || guide.rank < entry.rank)) entry.rank = guide.rank;
  }

  const list = [...cities.values()];
  for (const c of list) {
    const byCount = (x: HubGuide, y: HubGuide) => y.placeCount - x.placeCount;
    c.restaurantGuides.sort(byCount);
    c.hotelGuides.sort(byCount);
  }
  list.sort((x, y) => x.city.localeCompare(y.city, 'en'));

  const all = list.flatMap((c) => [...c.restaurantGuides, ...c.hotelGuides]);
  return {
    cities: list,
    guideCount: all.length,
    restaurantGuideCount: all.filter((g) => g.kind === 'restaurant').length,
    hotelGuideCount: all.filter((g) => g.kind === 'hotel').length,
    updatedAt,
  };
}

/** Region sections in display order, each with its cities A-Z. */
export function groupByRegion(cities: HubCity[]) {
  const order: (RegionSlug | 'other')[] = [...REGIONS.map((r) => r.slug).filter((s) => s !== 'worldwide'), 'other'];
  const label = (slug: RegionSlug | 'other') =>
    slug === 'other' ? 'Other destinations' : REGIONS.find((r) => r.slug === slug)?.label ?? slug;
  return order
    .map((slug) => ({ slug, label: label(slug), cities: cities.filter((c) => c.region === slug) }))
    .filter((g) => g.cities.length > 0);
}

/** Up to `max` cities, most-clicked first. Cities whose guides have no Search Console data yet are left out. */
export function popularCities(cities: HubCity[], max = 12) {
  return cities
    .filter((c) => c.rank !== null)
    .sort((x, y) => (x.rank ?? 0) - (y.rank ?? 0))
    .slice(0, max);
}
