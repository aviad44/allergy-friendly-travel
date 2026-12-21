import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { ArticleByline } from '@/components/ArticleByline';
import { TravelEssentials } from '@/components/TravelEssentials';
import { NewsletterSignup } from '@/components/newsletter/NewsletterSignup';
import { WhatsAppChannelLink } from '@/components/newsletter/WhatsAppChannelLink';
import { SITE_AUTHOR } from '@/constants/author';
import { AIRLINE_POLICIES, AIRLINE_POLICIES_CHECKED_AT, type AirlinePolicyRow } from '@/data/airlinePolicies';

// Airline Food Allergy Policies Compared (2026-12-21, replaces the old
// "best airlines" ranking that lived here). Every row comes from the owner's
// research file, checked against each airline's own policy page; the table
// data is src/data/airlinePolicies.ts. Rules from that brief: keep "Not
// clearly published" as is, keep nuts separate from milk/egg/seafood/sesame,
// the Alaska lawsuit stays labelled as allegations with no flight or filing
// date, and the DOT section keeps its official link.

const BASE_URL = 'https://www.allergy-free-travel.com';
const URL = `${BASE_URL}/destinations/airlines/`;
const PUBLISHED_AT = '2026-12-21';
const HERO_IMAGE = 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=80';
const CHECKED_LABEL = '21 December 2026';

const DOT_ORDER_URL =
  'https://www.transportation.gov/resources/individuals/aviation-consumer-protection/southwest-airlines-order-2026-3-9';
const ALASKA_LAWSUIT_URL =
  'https://www.allergicliving.com/2026/12/13/2-fliers-on-suing-alaska-airlines-over-reactions-to-cashew-in-meal/';

// Internal links carry utm_source=airline_policies (owner's brief) so clicks
// from this page can be told apart in GA4.
const utm = (path: string, content: string) =>
  `${path}?utm_source=airline_policies&utm_medium=internal&utm_campaign=airline_policies_2026&utm_content=${content}`;

const atNoonUtc = (date: string) => `${date}T12:00:00Z`;

const FAQS: { question: string; answer: string }[] = [
  {
    question: 'Which airlines do not serve peanuts?',
    answer:
      "On their official pages, Aer Lingus, Air New Zealand, Alaska Airlines (\"peanut-free airline\"), American Airlines, JetBlue, Qantas, SAS, Southwest, Swiss and United say they do not serve peanuts, and Lufthansa says it does not as a rule. British Airways meals contain no peanuts, KLM meals have no whole or ground peanuts, Cathay Pacific and Singapore Airlines serve no peanuts as a snack, and Japan Airlines removed peanuts from inflight meals in 2014. Most of these still serve tree nuts, and none guarantees a peanut-free aircraft.",
  },
  {
    question: 'Which airlines offer a buffer zone for a food allergy?',
    answer:
      'Air Canada (on advance request, 48 hours ahead) and WestJet (the adjacent bank of seats) publish buffer zones, and JetBlue offers one row in front and behind for nut allergy on request. KLM and ANA publish buffer arrangements mainly for Canada flights. American Airlines says explicitly that it has no nut buffer zones, and Southwest has no buffer zones.',
  },
  {
    question: 'Can I board early to wipe my seat?',
    answer:
      'British Airways, Virgin Atlantic, United, Delta, easyJet, Cathay Pacific, Air Canada and WestJet clearly publish early boarding (or a seat wipe at the start of boarding) to clean your seat area, and Southwest does for nut allergy. Several ask you to bring your own wipes. Ryanair says it does not pre-board and suggests Priority Boarding. In its 2026 order on Southwest, the US DOT tied this established protection to nut allergies.',
  },
  {
    question: 'Do airlines announce milk, egg, seafood or sesame allergies?',
    answer:
      "Rarely. Air Canada's and WestJet's buffer-zone wording covers any food allergen, Frontier's crew attempt to notify nearby customers of a severe food allergy, and Air Europa may inform nearby passengers with prior authorisation. Most airlines only offer special meals for these allergens, and Cathay Pacific, Emirates, Iberia and LOT say their low-lactose meal is not suitable for milk allergy.",
  },
];

const linkClass = 'text-blue-700 underline hover:text-blue-900 break-words';

const SourceLink = ({ row }: { row: AirlinePolicyRow }) =>
  row.sourceUrl ? (
    <a href={row.sourceUrl} target="_blank" rel="noopener" className={`${linkClass} inline-block py-1`}>
      {row.airline} official page
    </a>
  ) : (
    <span className="text-gray-600">No official allergy-policy URL found</span>
  );

const AirlinesPage = () => {
  const [query, setQuery] = useState('');
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? AIRLINE_POLICIES.filter((r) => r.airline.toLowerCase().includes(q)) : AIRLINE_POLICIES;
  }, [query]);

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Airline Food Allergy Policies Compared: Nuts, Buffer Zones and Early Boarding (2026-2027)',
    description:
      'The official food allergy policies of 56 airlines, including low-cost carriers, checked 21 December 2026.',
    image: [HERO_IMAGE],
    datePublished: PUBLISHED_AT,
    dateModified: AIRLINE_POLICIES_CHECKED_AT,
    mainEntityOfPage: { '@type': 'WebPage', '@id': URL },
    url: URL,
    inLanguage: 'en',
    author: { '@type': 'Organization', name: SITE_AUTHOR.name, url: SITE_AUTHOR.url },
    publisher: {
      '@type': 'Organization',
      name: 'Allergy-Free Travel',
      url: `${BASE_URL}/`,
      logo: { '@type': 'ImageObject', url: `${BASE_URL}/og-image.png` },
    },
    citation: [
      ...AIRLINE_POLICIES.filter((r) => r.sourceUrl).map((r) => ({
        '@type': 'CreativeWork',
        name: `${r.airline}: official allergy information`,
        url: r.sourceUrl,
      })),
      { '@type': 'CreativeWork', name: 'US DOT Order 2026-3-9 (Southwest Airlines)', url: DOT_ORDER_URL },
    ],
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
          title: 'Airline Food Allergy Policies Compared: 56 Airlines (2026)',
          description:
            'We checked the official allergy policies of 56 airlines, low-cost included: who serves peanuts, who announces, buffer zones, early boarding to wipe your seat.',
          image: HERO_IMAGE,
          type: 'article',
          canonical: URL,
          jsonLdExtra: [articleJsonLd, faqJsonLd],
        }}
      />

      <div className="container mx-auto px-4 py-10 max-w-6xl">
        <article>
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 mb-2">Flying with food allergies</p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">
              Airline Food Allergy Policies Compared: Nuts, Buffer Zones and Early Boarding (2026-2027)
            </h1>
            <ArticleByline publishedAt={atNoonUtc(PUBLISHED_AT)} updatedAt={atNoonUtc(AIRLINE_POLICIES_CHECKED_AT)} />

            <p className="text-lg text-gray-800 mb-6">
              We checked the official food allergy policies of 56 airlines, low-cost carriers included, on {CHECKED_LABEL}.
              Ryanair, Norwegian and Eurowings announce a nut allergy and stop selling nut products on that flight when
              you tell them. Buffer zones are rare: Air Canada and WestJet publish them, and JetBlue offers one row in
              front and behind for nut allergy. British Airways, Virgin Atlantic, United, Delta, easyJet, Cathay Pacific,
              Air Canada, WestJet and Southwest (for nut allergy) let you board early to wipe your seat.
            </p>

            <section aria-labelledby="quick-answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-5">
              <h2 id="quick-answer" className="font-display text-lg font-semibold text-blue-900 mb-3">
                Quick answer
              </h2>
              <ul className="list-disc pl-5 space-y-2 text-gray-800">
                <li>Ryanair, Norwegian and Eurowings announce and stop nut sales on your flight after you notify them.</li>
                <li>Buffer zones are rare: Air Canada, WestJet and JetBlue.</li>
                <li>Milk, egg, seafood and sesame almost never get an announcement or a buffer zone.</li>
              </ul>
            </section>

            <aside className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <strong>General information, not medical or legal advice.</strong> No airline below guarantees an
              allergen-free cabin. Policies change: confirm with the airline before every flight and carry your
              epinephrine.
            </aside>

            <section aria-labelledby="how-to-read" className="prose prose-blue max-w-none mb-8">
              <h2 id="how-to-read">How to read this table</h2>
              <p>
                This is for adults travelling with food allergies or coeliac disease, and for families. Each row is the
                airline's own official page, checked on {CHECKED_LABEL}, with nothing filled in from third-party sites.
              </p>
              <ul>
                <li>
                  <strong>Nuts are treated differently from other allergens.</strong> Airlines that do anything (stop
                  sales, announce, buffer zones, early boarding) almost always do it for nuts. Milk, egg, seafood and
                  sesame have their own column so a nut policy is never read as an allergy policy in general.
                </li>
                <li>
                  <strong>"Not clearly published"</strong> means we found no clear statement on the official page we
                  checked. It does not mean the airline will refuse a request. Ask them.
                </li>
                <li>
                  US law draws the same line: in a 2026 order the US Department of Transportation tied early boarding to
                  wipe your seat to nut allergies (<a href="#dot">details below</a>).
                </li>
              </ul>
            </section>
          </div>

          <section aria-labelledby="table" className="mb-10">
            <h2 id="table" className="font-display text-2xl font-bold text-blue-800 mb-2">
              All 56 airlines, A to Z
            </h2>
            <p className="text-sm text-gray-600 mb-4">Every row checked {CHECKED_LABEL} against the airline's official page.</p>
            <label className="block mb-4 max-w-sm">
              <span className="text-sm font-medium text-gray-700">Find an airline</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Ryanair"
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-base"
              />
            </label>
            {rows.length === 0 && <p className="text-gray-600">No airline matches "{query}".</p>}

            {/* Mobile: one card per airline. */}
            <ul className="md:hidden space-y-4">
              {rows.map((r) => (
                <li key={r.airline} className="rounded-lg border border-gray-200 p-4">
                  <h3 className="font-semibold text-lg text-blue-900 mb-2">{r.airline}</h3>
                  <dl className="space-y-2 text-sm text-gray-800">
                    <div>
                      <dt className="font-semibold">Nuts: served? announcement / buffer zone?</dt>
                      <dd>{r.nuts}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Other allergens: milk, egg, seafood, sesame</dt>
                      <dd>{r.otherAllergens}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Early boarding to wipe seat</dt>
                      <dd>{r.earlyBoarding}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold">Official source (checked {AIRLINE_POLICIES_CHECKED_AT})</dt>
                      <dd>
                        <SourceLink row={r} />
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            {/* Desktop/tablet: table, scrolls sideways with the airline column pinned. */}
            <div className="hidden md:block overflow-x-auto rounded-lg border border-gray-200">
              <table className="min-w-[960px] w-full text-sm text-left align-top">
                <caption className="sr-only">
                  Airline food allergy policies for 56 airlines, checked {CHECKED_LABEL}
                </caption>
                <thead className="bg-blue-50 text-blue-900">
                  <tr>
                    <th scope="col" className="sticky left-0 z-10 bg-blue-50 p-3 w-40">Airline</th>
                    <th scope="col" className="p-3">Nuts: served? announcement / buffer zone?</th>
                    <th scope="col" className="p-3">Other allergens: milk, egg, seafood, sesame</th>
                    <th scope="col" className="p-3 w-48">Early boarding to wipe seat</th>
                    <th scope="col" className="p-3 w-44">Official source (checked {AIRLINE_POLICIES_CHECKED_AT})</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.airline} className="border-t border-gray-200 align-top">
                      <th scope="row" className="sticky left-0 bg-white p-3 font-semibold text-gray-900">
                        {r.airline}
                      </th>
                      <td className="p-3 text-gray-800">{r.nuts}</td>
                      <td className="p-3 text-gray-800">{r.otherAllergens}</td>
                      <td className="p-3 text-gray-800">{r.earlyBoarding}</td>
                      <td className="p-3">
                        <SourceLink row={r} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="max-w-3xl">
            <section aria-labelledby="stands-out" className="prose prose-blue max-w-none mb-10">
              <h2 id="stands-out">What stands out</h2>
              <ul>
                <li>
                  <strong>Strongest published nut measures:</strong> Ryanair, Norwegian and Eurowings announce and stop
                  nut sales on that flight after notification. LOT tries to exclude nuts from service with 48 hours
                  notice. easyJet describes onboard food as nut-free and allows seat wiping at the start of boarding if
                  pre-advised.
                </li>
                <li>
                  <strong>Buffer zones are rare and narrow:</strong> Air Canada and WestJet publish them, JetBlue offers
                  one row each side for nuts, KLM and ANA/JAL publish buffer arrangements mainly for Canada flights.
                </li>
                <li>
                  <strong>Early boarding to wipe your seat</strong> is clearly published by British Airways, Virgin
                  Atlantic, United, Delta, easyJet, Cathay Pacific, Air Canada, WestJet, and Southwest for nut allergy.
                </li>
                <li>
                  <strong>Milk, egg, seafood and sesame</strong> rarely get announcement or buffer policies. Most airlines
                  only offer special meals, and low-lactose meals are repeatedly stated as not suitable for milk allergy.
                </li>
                <li>
                  <strong>Least published:</strong> El Al, Israir and Arkia had no clearly published official
                  allergy-policy page found on {CHECKED_LABEL}, and neither did Allegiant or Hawaiian Airlines. That is a
                  publication gap, not proof of onboard practice. Confirm directly before booking.
                </li>
                <li>
                  <strong>Said plainly that they won't change service:</strong> American Airlines (no nut buffer zones, no
                  withholding food on request), Emirates and Turkish Airlines (no announcement unless the law requires
                  it), and Qatar Airways (serves nuts and normal meals even with an allergic passenger aboard).
                </li>
              </ul>
            </section>

            <section aria-labelledby="before-you-fly" className="prose prose-blue max-w-none mb-10">
              <h2 id="before-you-fly">What to do before any flight</h2>
              <ol>
                <li>Tell the airline about your allergy when you book, and again at the gate and to the crew.</li>
                <li>Ask about early boarding so you can wipe your seat, tray table and armrests. Bring your own wipes.</li>
                <li>Carry two epinephrine auto-injectors in your cabin bag (see our guide to <Link to={utm('/destinations/flying-with-epipens/', 'epipens')}>flying with EpiPens</Link>).</li>
                <li>Bring your own food where possible, even if you ordered a special meal.</li>
                <li>
                  For the trip itself, make a free{' '}
                  <Link to={utm('/allergy-translation-card/', 'translation_card')}>allergy translation card</Link> in the
                  local language.
                </li>
              </ol>
            </section>

            <section aria-labelledby="alaska" className="mb-10 rounded-lg border border-gray-300 p-5">
              <h2 id="alaska" className="font-display text-xl font-bold text-gray-900 mb-1">
                Alaska Airlines lawsuit: allegations only, not findings
              </h2>
              <div className="prose prose-blue max-w-none">
                <p>
                  A lawsuit reported by{' '}
                  <a href={ALASKA_LAWSUIT_URL} target="_blank" rel="noopener">Allergic Living</a> on 13 December 2026
                  alleges that two passengers on an Alaska Airlines flight told crew about severe tree-nut,
                  cashew/pistachio and sesame allergies, were assured a pasta salad contained none of those allergens, and
                  then had anaphylaxis, alleging the salad contained cashews or cashew oil. The suit alleges negligence
                  and brings a Montreal Convention claim. Alaska said it does not comment on active litigation.{' '}
                  <strong>These are unproven allegations in a complaint, not court findings.</strong>
                </p>
                <p>
                  <strong>Alaska's published policy, separate from the lawsuit:</strong> Alaska has said it{' '}
                  <a href="https://news.alaskaair.com/alaska-airlines/alaska-airlines-adds-more-variety-food-beverages/" target="_blank" rel="noopener">
                    decided years ago to be a peanut-free airline
                  </a>
                  , lists allergens on pre-order platforms and meals, and still serves tree-nut items such as cashew
                  butter. Peanut-free does not mean tree-nut-free.
                </p>
              </div>
            </section>

            <section aria-labelledby="dot" className="prose prose-blue max-w-none mb-10">
              <h2 id="dot">US DOT: nuts versus other allergens</h2>
              <p>
                In{' '}
                <a href={DOT_ORDER_URL} target="_blank" rel="noopener">DOT Order 2026-3-9 concerning Southwest</a>, the
                US Department of Transportation treated preboarding to wipe the seating area as an established
                protection for passengers with nut allergies. For non-nut food allergies, DOT said existing rules and
                prior orders had not given carriers fair notice that preboarding must extend to every severe food
                allergy, and that expanding the obligation belongs in rulemaking. In short, in that order the
                established protection is tied to nut allergies. Extension to other severe food allergens was not
                established.
              </p>
            </section>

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
            </section>

            <section aria-labelledby="method" className="prose prose-blue max-w-none mb-10 border-t pt-8">
              <h2 id="method">Methodology and limits</h2>
              <p>
                We checked 56 airlines, including low-cost carriers, against the airlines' own official pages only, on{' '}
                {CHECKED_LABEL}. Each row links to the page we checked. Where no official allergy-policy page was found,
                the row says so instead of guessing. Policies change and a page can say less than the crew will do on
                the day, so always confirm with the airline operating your flight.
              </p>
              <p>
                This page is general information, not medical or legal advice. Confirm with the airline before every
                flight, tell the crew, wipe your seat area, bring your own food where possible, and carry two
                epinephrine auto-injectors.
              </p>
            </section>

            <section aria-labelledby="more" className="mb-10 border-t pt-8">
              <h2 id="more" className="font-display text-lg font-semibold text-blue-800 mb-3">
                More for travellers with food allergies
              </h2>
              <ul className="space-y-2">
                <li>
                  <Link to={utm('/allergy-translation-card/', 'more_card')} className={linkClass}>
                    Free allergy translation card for travel abroad
                  </Link>
                </li>
                <li>
                  <Link to={utm('/destinations/cruise-lines/', 'more_cruise')} className={linkClass}>
                    Cruise lines and food allergies
                  </Link>
                </li>
                <li>
                  <Link to={utm('/restaurants/', 'more_restaurants')} className={linkClass}>
                    City restaurant guides built from real allergy reviews
                  </Link>
                </li>
                <li>
                  <Link to={utm('/news/airline-food-allergy-policies-2026/', 'more_news')} className={linkClass}>
                    News: the FAA epinephrine proposal and other 2026 changes for flyers with allergies
                  </Link>
                </li>
              </ul>
            </section>

            <section aria-labelledby="updates" className="mb-10">
              <h2 id="updates" className="sr-only">Get updates</h2>
              <NewsletterSignup source="airline_policies" />
              <WhatsAppChannelLink placement="airline_policies" className="mt-3" />
            </section>

            <div className="mb-10">
              <TravelEssentials kind="hotel" />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

export default AirlinesPage;
