import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Languages, Plane, BedDouble, Search, ChevronRight } from 'lucide-react';
import { MetaManager } from '@/components/MetaManager';
import { ArticleByline } from '@/components/ArticleByline';
import { TravelEssentials } from '@/components/TravelEssentials';
import { GfHotelsPackOffer } from '@/components/newsletter/GfHotelsPackOffer';
import { WhatsAppChannelLink } from '@/components/newsletter/WhatsAppChannelLink';
import { SITE_AUTHOR } from '@/constants/author';
import { SUPPORTED_LANGUAGE_COUNT } from '@/constants/allergyCard';
import { AIRLINE_POLICIES } from '@/data/airlinePolicies';
import { markPrerenderNotReady, markPrerenderReady } from '@/utils/prerenderReady';
import {
  groupByRegion,
  loadGlutenHub,
  popularCities,
  type GlutenHubData,
  type HubCity,
  type HubGuide,
} from '@/utils/glutenHub';

// /gluten-free/ is the one gluten-free & celiac hub (owner, 2026-12-21): a
// celiac traveler who lands on one city guide finds every other city, the
// free celiac card and the airline policies from here, and comes back before
// the next trip. No new pages; the home page is unchanged.
//
// Every number on this page is computed from live data (src/utils/glutenHub.ts):
// city guides with at least one gluten-free / celiac guest review, the places
// each guide lists, the card's language count, the airlines compared. Nothing
// is written for the hub itself. Wording reports what guests described and
// never promises a place is safe.

const BASE_URL = 'https://www.allergy-free-travel.com';
const CANONICAL = `${BASE_URL}/gluten-free/`;
const CARD_PATH = '/allergy-translation-card/';
const AIRLINES_PATH = '/destinations/airlines/';
const GF_HOTELS_PATH = '/gluten-free-hotels/';
const AIRLINE_COUNT = AIRLINE_POLICIES.length;

const FAQS: { question: string; answer: string }[] = [
  {
    question: 'Is this only for celiac disease or also gluten sensitivity?',
    answer:
      'Both. The guides list places where a real guest review mentions gluten-free food or celiac disease, which is useful whether you have celiac disease, a wheat allergy or non-celiac gluten sensitivity. A review describes one guest\'s experience, so if you need strict celiac precautions (a separate prep area, no shared fryer or toaster), ask the place about those specifically.',
  },
  {
    question: 'How do restaurants get listed?',
    answer:
      'A restaurant or hotel is listed only when a real guest review mentions food allergies, celiac disease or a specific allergen. Places are found through Google, and each card quotes the guest review it is based on. Quotes are never invented, and no place pays to be listed.',
  },
  {
    question: 'Do you guarantee a place is safe?',
    answer:
      'No. A listing is evidence from guest reviews, not a safety guarantee, and kitchens, menus and staff change. Always confirm gluten-free preparation and cross-contamination precautions directly with the restaurant or hotel before you book and again when you order. Carry a celiac card in the local language to show the staff.',
  },
];

const linkClass = 'text-blue-700 underline underline-offset-2 hover:text-blue-900';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function guideLabel(g: HubGuide) {
  return g.kind === 'restaurant'
    ? plural(g.placeCount, 'restaurant', 'restaurants')
    : plural(g.placeCount, 'hotel', 'hotels');
}

function CityLinks({ city }: { city: HubCity }) {
  // A city can have two guides of the same kind (e.g. two Prague hotel
  // guides): the second link says so instead of repeating "4 hotels".
  const guides = [
    ...city.restaurantGuides.map((g, i) => ({ g, extra: i > 0 })),
    ...city.hotelGuides.map((g, i) => ({ g, extra: i > 0 })),
  ];
  return (
    <>
      {guides.map(({ g, extra }, i) => (
        <span key={g.path}>
          {i > 0 && <span className="text-gray-400"> · </span>}
          <Link to={g.path} className={linkClass}>
            {extra ? `${guideLabel(g)} (another guide)` : guideLabel(g)}
          </Link>
        </span>
      ))}
    </>
  );
}

const GlutenFree = () => {
  const [data, setData] = useState<GlutenHubData | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    markPrerenderNotReady();
    loadGlutenHub()
      .then(setData)
      .catch(() => setFailed(true))
      .finally(markPrerenderReady);
  }, []);

  const cities = useMemo(() => data?.cities ?? [], [data]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cities;
    return cities.filter((c) => c.city.toLowerCase().includes(q) || c.country.toLowerCase().includes(q));
  }, [cities, query]);
  const regions = useMemo(() => groupByRegion(filtered), [filtered]);
  const popular = useMemo(() => popularCities(cities, 12), [cities]);

  const guideCount = data?.guideCount ?? 0;
  const cityCount = cities.length;

  // Real counts only: without data the description names no number.
  const description = data && guideCount > 0
    ? `${guideCount} city guides in ${cityCount} destinations where real guest reviews mention gluten-free dining or celiac disease, plus a free celiac card in ${SUPPORTED_LANGUAGE_COUNT} languages.`
    : `City guides where real guest reviews mention gluten-free dining or celiac disease, plus a free celiac card in ${SUPPORTED_LANGUAGE_COUNT} languages.`;

  const pageJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Gluten-Free & Celiac Travel Guides',
    description,
    url: CANONICAL,
    inLanguage: 'en',
    ...(data?.updatedAt ? { dateModified: data.updatedAt } : {}),
    author: { '@type': 'Organization', name: SITE_AUTHOR.name, url: SITE_AUTHOR.url },
    publisher: { '@type': 'Organization', name: 'Allergy-Free Travel', url: `${BASE_URL}/` },
    ...(cities.length > 0
      ? {
          mainEntity: {
            '@type': 'ItemList',
            name: 'Gluten-free and celiac city guides',
            numberOfItems: guideCount,
            itemListElement: cities
              .flatMap((c) => [...c.restaurantGuides, ...c.hotelGuides].map((g) => ({ c, g })))
              .map(({ c, g }, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: `${c.city}: ${g.kind === 'restaurant' ? 'restaurants' : 'hotels'}`,
                url: `${BASE_URL}${g.path}`,
              })),
          },
        }
      : {}),
  };
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: { '@type': 'Answer', text: f.answer },
    })),
  };

  return (
    <div className="min-h-screen bg-white">
      <MetaManager
        dynamicData={{
          title: 'Gluten-Free & Celiac Travel Guides | Allergy-Free Travel',
          description,
          canonical: CANONICAL,
          type: 'website',
          jsonLdExtra: [pageJsonLd, faqJsonLd],
        }}
      />

      <div className="container mx-auto px-4 py-8 sm:py-10 max-w-4xl">
        <p className="text-sm text-muted-foreground mb-2">
          <Link to="/destinations/" className="hover:underline">All Destinations</Link> / Gluten-Free &amp; Celiac
        </p>

        {/* 1. Title */}
        <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">
          Gluten-Free &amp; Celiac Travel Guides
        </h1>
        <p className="text-lg text-gray-700 mb-4">
          Hotels and restaurants where real guest reviews mention gluten-free dining and celiac awareness, plus a free
          celiac card in {SUPPORTED_LANGUAGE_COUNT} languages.
        </p>
        <ArticleByline updatedAt={data?.updatedAt ?? null} />

        {/* 2. Quick answer */}
        <section aria-labelledby="quick-answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-5">
          <h2 id="quick-answer" className="font-display text-lg font-semibold text-blue-900 mb-3">
            Quick answer
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-gray-800">
            <li>
              {data && guideCount > 0 ? (
                <>
                  <strong>{guideCount} city guides</strong> in {cityCount} destinations ({data.restaurantGuideCount}{' '}
                  restaurant guides, {data.hotelGuideCount} hotel guides) list at least one place where a guest review
                  mentions gluten-free food or celiac disease.
                </>
              ) : (
                <>Every city guide below lists at least one place where a guest review mentions gluten-free food or celiac disease.</>
              )}
            </li>
            <li>
              The <Link to={CARD_PATH} className={linkClass}>free celiac and allergy card</Link> translates your
              needs into <strong>{SUPPORTED_LANGUAGE_COUNT} languages</strong> to show restaurant staff.
            </li>
            <li>
              Our <Link to={AIRLINES_PATH} className={linkClass}>airline allergy policy comparison</Link> covers{' '}
              <strong>{AIRLINE_COUNT} airlines</strong>, checked against each airline's own official pages.
            </li>
          </ul>
        </section>

        {/* 3. Find a city guide (live filter over a region-grouped A-Z list) */}
        <section aria-labelledby="find-city" className="mb-10">
          <h2 id="find-city" className="font-display text-2xl font-bold text-blue-800 mb-3">
            Find a city guide
          </h2>
          <label htmlFor="gf-city-search" className="sr-only">Search by city or country</label>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" aria-hidden="true" />
            <input
              id="gf-city-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by city or country, e.g. Rome"
              autoComplete="off"
              className="w-full rounded-lg border border-gray-300 bg-white py-3 pl-10 pr-3 text-base focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>

          {!data && !failed && <p className="text-gray-500">Loading city guides…</p>}
          {failed && (
            <p className="text-gray-600">
              The city list couldn't load. Browse <Link to="/restaurants/" className={linkClass}>all restaurant guides</Link>{' '}
              or <Link to="/destinations/" className={linkClass}>all hotel guides</Link>.
            </p>
          )}
          {data && filtered.length === 0 && (
            <p className="text-gray-600" role="status">
              No gluten-free city guide matches "{query}" yet. New guides are published every day.
            </p>
          )}

          {/* Regions start folded so the buttons and top cities stay close on a
              phone; the links are in the HTML either way (crawlers, AI agents).
              Typing a search opens every region that still has a match. */}
          <div className="space-y-2">
            {regions.map((group) => (
              <details
                key={`${group.slug}-${query ? 'q' : ''}`}
                open={query.trim() !== '' || undefined}
                className="group rounded-lg border border-gray-200"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold text-gray-900 [&::-webkit-details-marker]:hidden">
                  <span>
                    {group.label} <span className="font-normal text-gray-500">({group.cities.length})</span>
                  </span>
                  <ChevronRight className="h-5 w-5 text-gray-400 transition-transform group-open:rotate-90" aria-hidden="true" />
                </summary>
                <ul className="divide-y divide-gray-100 border-t border-gray-100">
                  {group.cities.map((c) => (
                    <li key={c.key} className="px-4 py-3 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                      <span className="font-medium text-gray-900">
                        {c.city}
                        {c.country && c.country.toLowerCase() !== c.city.toLowerCase() && (
                          <span className="font-normal text-gray-500">, {c.country}</span>
                        )}
                      </span>
                      <span className="block text-sm mt-1 sm:mt-0 sm:text-right">
                        <CityLinks city={c} />
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>

        {/* 4. Three big buttons */}
        <section aria-label="Celiac travel tools" className="mb-10 grid gap-3 sm:grid-cols-3">
          {[
            { to: CARD_PATH, icon: Languages, title: 'Free celiac card', sub: `${SUPPORTED_LANGUAGE_COUNT} languages` },
            { to: AIRLINES_PATH, icon: Plane, title: 'Airline allergy policies', sub: `${AIRLINE_COUNT} airlines compared` },
            { to: GF_HOTELS_PATH, icon: BedDouble, title: 'Gluten-free hotels', sub: 'By country, from guest reviews' },
          ].map(({ to, icon: Icon, title, sub }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-xl bg-blue-700 px-5 py-4 text-white shadow-sm hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              <Icon className="h-7 w-7 shrink-0" aria-hidden="true" />
              <span className="flex-1">
                <span className="block text-base font-semibold">{title}</span>
                <span className="block text-sm text-blue-100">{sub}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </section>

        {/* 5. Most visited city guides */}
        {popular.length > 0 && (
          <section aria-labelledby="popular" className="mb-10">
            <h2 id="popular" className="font-display text-2xl font-bold text-blue-800 mb-1">
              Most visited city guides
            </h2>
            <p className="text-sm text-gray-500 mb-4">Ranked by Google search clicks over the last 28 days.</p>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {popular.map((c) => {
                const main = c.restaurantGuides[0] ?? c.hotelGuides[0];
                return (
                  <li key={c.key} className="rounded-lg border border-gray-200 p-4">
                    <Link to={main.path} className="block font-semibold text-gray-900 hover:text-blue-800 hover:underline">
                      {c.city}
                      {c.country && c.country.toLowerCase() !== c.city.toLowerCase() && (
                        <span className="font-normal text-gray-500">, {c.country}</span>
                      )}
                    </Link>
                    <div className="text-sm mt-1">
                      <CityLinks city={c} />
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {plural(
                        [...c.restaurantGuides, ...c.hotelGuides].reduce((n, g) => n + g.glutenCount, 0),
                        'place',
                        'places',
                      )}{' '}
                      with a gluten-free or celiac guest review
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* 6. FAQ */}
        <section aria-labelledby="faq" className="mb-10 border-t pt-8">
          <h2 id="faq" className="font-display text-2xl font-bold text-blue-800 mb-6">
            Frequently asked questions
          </h2>
          <div className="space-y-6">
            {FAQS.map((f) => (
              <div key={f.question}>
                <h3 className="font-semibold text-gray-900 mb-1">{f.question}</h3>
                <p className="text-gray-700">{f.answer}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-gray-600 mt-6">
            Read the full <Link to="/about/#listing-policy" className={linkClass}>listing policy</Link>.
          </p>
        </section>

        {/* 7. Free gluten-free hotels PDF (owner, 2026-12-29; replaces the plain newsletter
            form, whose weekly emails are now the box under the field), WhatsApp line,
            SafetyWing with disclosure */}
        <section aria-labelledby="updates" className="mb-10">
          <h2 id="updates" className="sr-only">Get new gluten-free guides</h2>
          <GfHotelsPackOffer page="gluten-free-hub" placement="end" />
          <WhatsAppChannelLink placement="gluten_free_hub" className="mt-3" />
        </section>

        <div className="mb-10">
          <TravelEssentials kind="hotel" />
        </div>
      </div>
    </div>
  );
};

export default GlutenFree;
