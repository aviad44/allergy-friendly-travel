import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { supabase } from '@/integrations/supabase/client';
import { markPrerenderNotReady, markPrerenderReady } from '@/utils/prerenderReady';
import { bookingUrlForHotel, outboundRel, withBookingAffiliate } from '@/utils/bookingAffiliate';
import { trackHotelBookingClick } from '@/utils/googleAnalytics';
import { useBookingDates } from '@/utils/bookingDates';

// /gluten-free-hotels/ (2026-12-10). Search Console showed steady demand for
// "gluten free hotels", "best gluten free hotels", "gluten free hotels spain",
// "gluten free all inclusive resorts europe", "coeliac hotels" (~400
// impressions / 28 days) landing on region and city pages at positions
// 40-70, because no page on the site is actually about gluten-free hotels.
//
// Nothing here is written for this page. It lists hotels that already appear
// in a published hotel guide AND have a real guest review excerpt about
// gluten-free / celiac food (hotel_allergy_info, allergen_type = 'gluten',
// the same rows the guides show). Excerpts that read as a complaint or a
// caveat ("no", "not", "but", "only", "however", "limited" ...) are left out,
// so a hotel is listed only on a positive, gluten-specific guest statement.
// Self-updating: a hotel appears the day content-pipeline publishes it.

const BASE_URL = 'https://www.allergy-free-travel.com';
const CANONICAL = `${BASE_URL}/gluten-free-hotels/`;

const GLUTEN_RE = /(gluten|celiac|coeliac)/i;
const CAVEAT_RE = /\b(no|not|never|wasn'?t|weren'?t|couldn'?t|didn'?t|lack|lacking|limited|unfortunately|disappoint\w*|however|but|only)\b|more gluten|n't/i;

const COUNTRY_ALIASES: Record<string, string> = {
  uk: 'United Kingdom', 'united kingdom': 'United Kingdom', scotland: 'United Kingdom', england: 'United Kingdom',
  usa: 'United States', 'united states': 'United States', us: 'United States',
  uae: 'United Arab Emirates', 'united arab emirates': 'United Arab Emirates',
};

const titleCase = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/\b\p{L}/gu, (c) => c.toUpperCase());
const normCountry = (c?: string | null) => {
  const t = (c || '').trim();
  if (!t) return '';
  return COUNTRY_ALIASES[t.toLowerCase()] || titleCase(t);
};

export interface GlutenFreeHotel {
  id: string;
  name: string;
  city: string;
  country: string;
  address: string | null;
  bookingUrl: string | null;
  quote: string;
  sourceUrl: string | null;
  guidePath: string;
  guideCity: string;
}

async function fetchGlutenFreeHotels(): Promise<GlutenFreeHotel[]> {
  const { data: articles } = await supabase
    .from('seo_articles')
    .select('slug, hotel_ids, published_at')
    .eq('status', 'published')
    .eq('content_type', 'hotel')
    .order('published_at', { ascending: false });

  // hotel id -> the newest published guide that lists it
  const guideOf = new Map<string, string>();
  const idsOfGuide = new Map<string, string[]>();
  for (const a of articles ?? []) {
    idsOfGuide.set(a.slug, a.hotel_ids ?? []);
    for (const id of a.hotel_ids ?? []) if (!guideOf.has(id)) guideOf.set(id, a.slug);
  }
  const ids = [...guideOf.keys()];
  if (ids.length === 0) return [];

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 200) chunks.push(ids.slice(i, i + 200));
  const infoRows: { hotel_id: string; notes: string | null; source_url: string | null }[] = [];
  const hotelRows: { id: string; name: string; city: string | null; country: string | null; address: string | null; booking_url: string | null }[] = [];
  await Promise.all(chunks.map(async (chunk) => {
    const [info, hotels] = await Promise.all([
      supabase.from('hotel_allergy_info').select('hotel_id, notes, source_url').eq('allergen_type', 'gluten').in('hotel_id', chunk),
      supabase.from('hotels').select('id, name, city, country, address, booking_url').in('id', chunk),
    ]);
    infoRows.push(...(info.data ?? []));
    hotelRows.push(...(hotels.data ?? []));
  }));

  const hotelById = new Map(hotelRows.map((h) => [h.id, h]));

  // Country for hotels stored without one: the country of another hotel in
  // the same guide (guides are one city each).
  const guideCountry = new Map<string, string>();
  for (const [slug, hids] of idsOfGuide) {
    const c = hids.map((id) => normCountry(hotelById.get(id)?.country)).find(Boolean);
    if (c) guideCountry.set(slug, c);
  }

  const out = new Map<string, GlutenFreeHotel>();
  for (const r of infoRows) {
    const notes = (r.notes || '').trim();
    if (!GLUTEN_RE.test(notes) || CAVEAT_RE.test(notes)) continue;
    const h = hotelById.get(r.hotel_id);
    const slug = guideOf.get(r.hotel_id);
    if (!h || !slug) continue;
    const prev = out.get(h.id);
    // keep the longest qualifying excerpt per hotel
    if (prev && prev.quote.length >= notes.length) continue;
    const country = normCountry(h.country) || guideCountry.get(slug) || '';
    const city = titleCase(h.city || '') || country;
    out.set(h.id, {
      id: h.id,
      name: h.name.trim(),
      city,
      country: country || 'Other destinations',
      address: h.address,
      bookingUrl: h.booking_url,
      quote: notes.length > 220 ? `${notes.slice(0, 217).replace(/\s+\S*$/, '')}…` : notes,
      sourceUrl: r.source_url,
      guidePath: `/destinations/${slug}/`,
      guideCity: city,
    });
  }
  return [...out.values()];
}

const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const GlutenFreeHotels = () => {
  const [hotels, setHotels] = useState<GlutenFreeHotel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  useBookingDates();

  useEffect(() => {
    markPrerenderNotReady();
    fetchGlutenFreeHotels()
      .then(setHotels)
      .finally(() => {
        setIsLoading(false);
        markPrerenderReady();
      });
  }, []);

  const byCountry = useMemo(() => {
    const m = new Map<string, GlutenFreeHotel[]>();
    for (const h of hotels) {
      const list = m.get(h.country) || [];
      list.push(h);
      m.set(h.country, list);
    }
    for (const list of m.values()) list.sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
    return [...m.entries()].sort((a, b) => {
      if (a[0] === 'Other destinations') return 1;
      if (b[0] === 'Other destinations') return -1;
      return b[1].length - a[1].length || a[0].localeCompare(b[0]);
    });
  }, [hotels]);

  const countryCount = byCountry.filter(([c]) => c !== 'Other destinations').length;
  const topCountries = byCountry.filter(([c]) => c !== 'Other destinations').slice(0, 4)
    .map(([c, list]) => `${c} (${list.length})`).join(', ');

  const title = hotels.length
    ? `Gluten-Free Hotels: ${hotels.length} Hotels With Real Celiac Guest Reviews`
    : 'Gluten-Free Hotels With Real Celiac Guest Reviews';
  const description = hotels.length
    ? `${hotels.length} hotels in ${countryCount} countries where guests wrote about safe gluten-free or celiac food: ${topCountries} and more. Real review excerpts, no marketing copy.`
    : 'Hotels where guests wrote about safe gluten-free or celiac food, from real review excerpts, grouped by country.';

  const jsonLd = hotels.length ? [
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Hotels with real gluten-free guest reviews',
      numberOfItems: hotels.length,
      itemListElement: byCountry.flatMap(([, list]) => list).slice(0, 100).map((h, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'Hotel',
          name: h.name,
          address: { '@type': 'PostalAddress', addressLocality: h.city, ...(h.country !== 'Other destinations' ? { addressCountry: h.country } : {}) },
          url: `${BASE_URL}${h.guidePath}`,
        },
      })),
    },
  ] : undefined;

  return (
    <div className="min-h-screen bg-gray-50">
      <MetaManager dynamicData={{ title, description, canonical: CANONICAL, type: 'website', jsonLdExtra: jsonLd }} />

      <section className="bg-white border-b">
        <div className="container mx-auto px-4 py-10 max-w-5xl">
          <p className="text-sm text-muted-foreground mb-2">
            <Link to="/gluten-free/" className="hover:underline">Gluten-Free &amp; Celiac</Link> / Gluten-free hotels
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">
            Gluten-Free Hotels With Real Celiac Guest Reviews
          </h1>
          <p className="text-gray-600 max-w-3xl">
            Every hotel on this page is listed because a guest wrote, in a public Google review, that the hotel served
            them safe gluten-free food: a gluten-free breakfast section, a separate toaster, a chef who cooked for a
            celiac guest. We quote the guest's own words and link to the full guide with the rest of the evidence.
          </p>

          {hotels.length > 0 && (
            <div className="mt-6 rounded-lg border border-blue-200 bg-blue-50 p-4 max-w-3xl" data-quick-answer>
              <p className="font-semibold text-blue-900 mb-1">Quick answer</p>
              <p className="text-gray-700">
                We found <strong>{hotels.length} hotels in {countryCount} countries</strong> with positive guest reviews
                about gluten-free or celiac-safe food. The most options are in {topCountries}. Gluten-free service can
                change with staff and menus, so tell the hotel about celiac disease when you book and again at check-in.
              </p>
            </div>
          )}

          {byCountry.length > 1 && (
            <nav aria-label="Countries" className="mt-6 flex flex-wrap gap-2">
              {byCountry.map(([country, list]) => (
                <a key={country} href={`#${slugify(country)}`} className="text-sm rounded-full border px-3 py-1 bg-white hover:bg-blue-50">
                  {country} ({list.length})
                </a>
              ))}
            </nav>
          )}
        </div>
      </section>

      <section className="py-8 md:py-12 container mx-auto px-4 max-w-5xl">
        {isLoading && <p className="text-gray-500">Loading hotels…</p>}
        {!isLoading && hotels.length === 0 && (
          <p className="text-gray-500">
            New hotel guides are published regularly. Meanwhile, browse all <Link to="/gluten-free/" className="underline">gluten-free guides</Link>.
          </p>
        )}

        {byCountry.map(([country, list]) => (
          <div key={country} id={slugify(country)} className="mb-10 scroll-mt-20">
            <h2 className="text-2xl font-semibold mb-4 text-gray-800">Gluten-free hotels in {country}</h2>
            <ul className="space-y-4">
              {list.map((h) => {
                const target = bookingUrlForHotel(h.name, h.address || `${h.city}, ${h.country}`, h.bookingUrl);
                const href = withBookingAffiliate(target, 'gluten-free-hotels');
                return (
                  <li key={h.id} className="rounded-lg border bg-white p-4">
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">{h.name}</h3>
                        <p className="text-sm text-gray-500">{h.city}{h.country !== 'Other destinations' && h.city !== h.country ? `, ${h.country}` : ''}</p>
                      </div>
                      <a
                        href={href}
                        target="_blank"
                        rel={outboundRel(href)}
                        onClick={() => trackHotelBookingClick(h.name, target)}
                        className="shrink-0 inline-flex items-center justify-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
                      >
                        Check prices on Booking.com
                      </a>
                    </div>
                    <blockquote className="mt-3 border-l-4 border-green-500 pl-3 text-gray-700 italic">
                      “{h.quote}”
                    </blockquote>
                    <p className="mt-1 text-xs text-gray-500">
                      Guest review excerpt{h.sourceUrl ? (
                        <> from <a href={h.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Google Maps</a></>
                      ) : null}
                    </p>
                    <p className="mt-2 text-sm">
                      <Link to={h.guidePath} className="text-blue-700 hover:underline">
                        See all reviewed hotels in our {h.guideCity} guide →
                      </Link>
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}

        <div className="mt-8 rounded-lg border bg-white p-5">
          <h2 className="text-xl font-semibold mb-2 text-gray-800">Before you book</h2>
          <ul className="list-disc pl-5 space-y-1 text-gray-700">
            <li>Email the hotel with your exact needs (celiac disease, not just a preference) and ask how they avoid cross-contamination at breakfast.</li>
            <li>Bring a <Link to="/allergy-translation-card/" className="underline">free allergy translation card</Link> in the local language for restaurant staff.</li>
            <li>Looking for places to eat too? See our <Link to="/gluten-free/" className="underline">gluten-free restaurant and city guides</Link>.</li>
          </ul>
        </div>
      </section>
    </div>
  );
};

export default GlutenFreeHotels;
