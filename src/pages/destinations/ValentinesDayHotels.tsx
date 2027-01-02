import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { NewsletterSignup } from '@/components/newsletter/NewsletterSignup';
import { supabase } from '@/integrations/supabase/client';
import { markPrerenderNotReady, markPrerenderReady } from '@/utils/prerenderReady';
import { bookingUrlForHotel, isAffiliateActive, outboundRel, withBookingAffiliate } from '@/utils/bookingAffiliate';
import { trackGAEvent, trackHotelBookingClick } from '@/utils/googleAnalytics';
import { useBookingDates } from '@/utils/bookingDates';
import { evidenceTags, tagText } from '@/utils/venueEvidence';
import { classifyGlutenEvidence } from '../../../supabase/functions/content-pipeline/evidence.ts';
import { PARTNER_RE, VALENTINE_GROUPS, VALENTINE_HOTELS, type ValentineGroupId } from '@/data/valentinesHotels';

// Valentine's Day hotels for couples with a food allergy (2026-12-29, owner
// request). The hotel list is hand-picked in src/data/valentinesHotels.ts;
// the quote, its Google Maps link and the guide link are loaded from the same
// tables the city guides use, so every quote on this page is a stored guest
// review excerpt, shown in full (never shortened: a cut can drop a warning).
// No "safe", no "romantic" claim about a hotel, no rating, no byline: the
// byline question is still open with the owner. The URL carries no year so
// the page can be refreshed each February.

const BASE_URL = 'https://www.allergy-free-travel.com';
const PATH = '/destinations/valentines-day-allergy-friendly-hotels/';
const URL = `${BASE_URL}${PATH}`;
const UPDATED_AT = '2026-12-29';
const PLACEMENT = 'valentines-hotels';
// Same Unsplash photo (and credit) as the Dubrovnik hotel guide.
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1575540291670-8d3b26f7d327?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=1200&h=630';
const HERO_CREDIT = { name: 'Matthias Mullie', url: 'https://unsplash.com/photos/aerial-photo-of-city-RvDc461s1EI' };

export interface ValentineHotelView {
  id: string;
  group: ValentineGroupId;
  name: string;
  place: string;
  address: string | null;
  bookingUrl: string | null;
  quote: string;
  quoteTruncated: boolean;
  sourceUrl: string | null;
  tags: string[];
  guidePath: string;
}

async function fetchValentineHotels(): Promise<ValentineHotelView[]> {
  const ids = VALENTINE_HOTELS.map((h) => h.id);
  const [articles, hotels, info] = await Promise.all([
    supabase.from('seo_articles').select('slug, hotel_ids, published_at').eq('status', 'published').eq('content_type', 'hotel').overlaps('hotel_ids', ids).order('published_at', { ascending: false }),
    supabase.from('hotels').select('id, name, address, booking_url').in('id', ids),
    supabase.from('hotel_allergy_info').select('hotel_id, notes, source_url').in('hotel_id', ids),
  ]);

  const guideOf = new Map<string, string>();
  for (const a of articles.data ?? []) for (const id of a.hotel_ids ?? []) if (!guideOf.has(id)) guideOf.set(id, a.slug);
  const hotelById = new Map((hotels.data ?? []).map((h) => [h.id, h]));
  const rowsOf = new Map<string, { notes: string; source_url: string | null }[]>();
  for (const r of info.data ?? []) {
    const notes = (r.notes || '').trim();
    if (!notes) continue;
    rowsOf.set(r.hotel_id, [...(rowsOf.get(r.hotel_id) ?? []), { notes, source_url: r.source_url }]);
  }

  const out: ValentineHotelView[] = [];
  for (const pick of VALENTINE_HOTELS) {
    const h = hotelById.get(pick.id);
    const slug = guideOf.get(pick.id);
    const rows = rowsOf.get(pick.id) ?? [];
    if (!h || !slug || rows.length === 0) continue;
    // Any stored report of a gluten problem at this hotel keeps it off a list
    // of good experiences (same rule as /gluten-free-hotels/).
    if (rows.some((r) => ['negative', 'mixed'].includes(classifyGlutenEvidence(r.notes).verdict))) continue;
    // The quote: a guest writing about their partner, with a positive report.
    const best = rows
      .filter((r) => PARTNER_RE.test(r.notes) && evidenceTags(r.notes).some((t) => t.tone === 'positive'))
      .sort((a, b) => b.notes.length - a.notes.length)[0];
    if (!best) continue;
    out.push({
      id: pick.id,
      group: pick.group,
      name: pick.displayName || h.name.trim(),
      place: pick.place,
      address: h.address,
      bookingUrl: h.booking_url,
      quote: best.notes,
      quoteTruncated: classifyGlutenEvidence(best.notes).truncated || /(\.\.\.|…)$/.test(best.notes),
      sourceUrl: best.source_url,
      tags: evidenceTags(best.notes).filter((t) => t.tone === 'positive').map(tagText),
      guidePath: `/destinations/${slug}/`,
    });
  }
  return out;
}

const FAQS: { question: string; answer: string }[] = [
  {
    question: "How do I book a Valentine's dinner with a food allergy?",
    answer:
      "Book early and tell the restaurant about the allergy when you book, not on the night. Many restaurants serve a fixed set menu on 14 February, so ask which courses they can change and whether the kitchen can prepare your partner's dishes separately. Ask again when you sit down.",
  },
  {
    question: "Which Valentine's treats often contain allergens?",
    answer:
      'Chocolate truffles and pralines often contain hazelnuts or almonds, and many chocolates are made on lines shared with nuts or milk. Macarons are made with almond flour. Cakes and many desserts contain wheat, egg and milk. Read the label, or ask the hotel or pastry shop what is in it.',
  },
  {
    question: 'Can a food allergy be triggered by a kiss?',
    answer:
      "Yes, it can. Food proteins can stay in the mouth after eating, so a kiss can cause a reaction in a partner with a severe allergy. Brushing teeth does not always remove them. If one of you has a severe allergy, the other can avoid that food for the trip, and talk to your allergist about how long to wait.",
  },
  {
    question: 'How did you choose these hotels?',
    answer:
      "Each hotel is already in one of our hotel guides, and a guest who stayed there with their partner wrote in a Google review how the hotel handled the partner's food allergy or coeliac disease. We quote that guest's words in full. We do not rate hotels, and a hotel cannot pay to be listed.",
  },
];

const linkClass = 'text-blue-700 underline hover:text-blue-900';

const HotelItem = ({ h }: { h: ValentineHotelView }) => {
  const target = bookingUrlForHotel(h.name, h.address || h.place, h.bookingUrl);
  const href = withBookingAffiliate(target, PLACEMENT);
  return (
    <li className="rounded-lg border border-gray-200 bg-white p-4" data-hotel={h.id}>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">{h.name}</h3>
          <p className="text-sm text-gray-500">{h.place}</p>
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
      {h.tags.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-2 text-xs">
          {h.tags.map((t) => (
            <span key={t} className="rounded-full bg-green-50 border border-green-200 px-2 py-0.5 text-green-900">{t}</span>
          ))}
        </p>
      )}
      <blockquote className="mt-3 border-l-4 border-rose-400 pl-3 text-gray-700 italic">“{h.quote}”</blockquote>
      <p className="mt-1 text-xs text-gray-500">
        Guest review excerpt{h.sourceUrl ? (
          <> from <a href={h.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Google Maps</a></>
        ) : null}
        {h.quoteTruncated ? ' (shortened when it was saved; read the full review there)' : null}
      </p>
      <p className="mt-2 text-sm">
        <Link
          to={`${h.guidePath}?ref=valentines-guide`}
          onClick={() => trackGAEvent('guide_cta_click', { placement: 'valentines_guide', destination: h.guidePath })}
          className="text-blue-700 hover:underline"
        >
          See all reviewed hotels in this guide →
        </Link>
      </p>
    </li>
  );
};

const ValentinesDayHotels = () => {
  const [hotels, setHotels] = useState<ValentineHotelView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  useBookingDates();

  useEffect(() => {
    markPrerenderNotReady();
    fetchValentineHotels()
      .then(setHotels)
      .finally(() => {
        setIsLoading(false);
        markPrerenderReady();
      });
  }, []);

  const groups = useMemo(
    () => VALENTINE_GROUPS.map((g) => ({ ...g, list: hotels.filter((h) => h.group === g.id) })).filter((g) => g.list.length > 0),
    [hotels],
  );
  const count = hotels.length;

  const title = "Valentine's Day Hotels for Couples With Food Allergies";
  // Kept under the audit's title (60-65) and description (160) lengths.
  const metaTitle = count ? `Valentine's Hotels for Couples With Food Allergies: ${count} Picks` : title;
  const description = `A Valentine's trip when one of you has a food allergy or coeliac disease: ${count || 'hotels'}${count ? ' hotels' : ''} where a guest described how their partner's allergy was handled.`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: title,
      description,
      image: [HERO_IMAGE],
      datePublished: UPDATED_AT,
      dateModified: UPDATED_AT,
      mainEntityOfPage: { '@type': 'WebPage', '@id': URL },
      url: URL,
      inLanguage: 'en',
      publisher: {
        '@type': 'Organization',
        name: 'Allergy-Free Travel',
        url: `${BASE_URL}/`,
        logo: { '@type': 'ImageObject', url: `${BASE_URL}/og-image.png` },
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
    },
    ...(count
      ? [{
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: 'Hotels where a guest described how their partner\'s food allergy was handled',
          numberOfItems: count,
          itemListElement: groups.flatMap((g) => g.list).map((h, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            item: { '@type': 'Hotel', name: h.name, address: { '@type': 'PostalAddress', addressLocality: h.place }, url: `${BASE_URL}${h.guidePath}` },
          })),
        }]
      : []),
  ];

  return (
    <div className="min-h-screen bg-white">
      <MetaManager dynamicData={{ title: metaTitle, description, image: HERO_IMAGE, type: 'article', canonical: URL, jsonLdExtra: jsonLd }} />

      <div className="container mx-auto px-4 py-10 max-w-3xl">
        <article>
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700 mb-2">Valentine's Day, 14 February</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">{title}</h1>
          <p className="text-sm text-muted-foreground mb-6">
            Updated <time dateTime={UPDATED_AT}>December 29, 2026</time>
          </p>

          <figure className="mb-6">
            <img src={HERO_IMAGE} alt="The old town of Dubrovnik from above" width={1200} height={630} className="w-full rounded-lg object-cover" loading="eager" />
            <figcaption className="mt-1 text-xs text-gray-500">
              Dubrovnik. Photo by{' '}
              <a href={HERO_CREDIT.url} target="_blank" rel="noopener" className="underline">{HERO_CREDIT.name}</a>{' '}
              on Unsplash
            </figcaption>
          </figure>

          <p className="text-lg text-gray-800 mb-6">
            A trip for two is harder to relax into when one of you has a food allergy or coeliac disease. Each hotel
            below is here because a guest who stayed with their partner wrote in a review how the staff handled the
            partner's allergy: gluten-free bread brought to the table, a tasting menu changed, a dessert made specially.
            We quote those guests' own words.
          </p>

          <section aria-labelledby="quick-answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-5" data-quick-answer>
            <h2 id="quick-answer" className="font-display text-lg font-semibold text-blue-900 mb-3">Quick answer</h2>
            <ul className="list-disc pl-5 space-y-2 text-gray-800">
              {count > 0 && (
                <li>
                  We found <strong>{count} hotels</strong> in our guides where a guest described how their partner's food
                  allergy or coeliac disease was handled, from city breaks to the sea.
                </li>
              )}
              <li>Tell the hotel about the allergy when you book and again at check-in, and ask how breakfast and dinner are prepared.</li>
              <li>Book a Valentine's dinner early: many restaurants serve a set menu on 14 February.</li>
            </ul>
          </section>

          <aside className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>What this list is:</strong> one guest's experience at each hotel, in their words. It is not a
            safety guarantee: staff and menus change. Ask about the allergy every time, at every meal.
          </aside>

          {isLoading && <p className="text-gray-500">Loading hotels…</p>}

          {groups.map((g) => (
            <section key={g.id} aria-labelledby={`group-${g.id}`} className="mb-10">
              <h2 id={`group-${g.id}`} className="font-display text-2xl font-bold text-blue-800 mb-4">{g.title}</h2>
              <ul className="space-y-4">
                {g.list.map((h) => <HotelItem key={h.id} h={h} />)}
              </ul>
            </section>
          ))}

          {isAffiliateActive() && (
            <p className="mb-10 text-xs text-gray-500">
              Booking.com links are affiliate links: if you book through them we may earn a commission, at no extra
              cost to you. It never affects which hotels are on this page.
            </p>
          )}

          <section aria-labelledby="plan" className="prose prose-blue max-w-none mb-10">
            <h2 id="plan">Planning a Valentine's trip around a food allergy</h2>
            <ul>
              <li>
                <strong>Before you book:</strong> email the hotel with the exact allergy (coeliac disease, not a
                preference) and ask how they keep food apart at breakfast and dinner.
              </li>
              <li>
                <strong>Dinner on the 14th:</strong> restaurants are full and many serve a set menu. Book early, tell
                them about the allergy when you book, and ask which courses they can change.
              </li>
              <li>
                <strong>Sweets and gifts:</strong> chocolates and pralines often contain nuts or milk, and macarons are
                made with almond flour. Read the label before a surprise gift.
              </li>
              <li>
                <strong>Language:</strong> make a free{' '}
                <Link to="/allergy-translation-card/?ref=valentines-plan-card">allergy translation card</Link> in the
                local language and show it to the waiter and the kitchen.
              </li>
              <li>
                <strong>Coeliac disease:</strong> see all{' '}
                <Link to="/gluten-free-hotels/?ref=valentines-plan-gf">hotels where guests reported gluten-free options</Link>.
              </li>
              <li>
                <strong>Flying there:</strong> read our guide to{' '}
                <Link to="/destinations/flying-with-epipens/?ref=valentines-plan-epipens">flying with EpiPens</Link>.
              </li>
            </ul>
          </section>

          <section aria-labelledby="faq" className="mb-10 border-t pt-8">
            <h2 id="faq" className="font-display text-2xl font-bold text-blue-800 mb-6">Frequently asked questions</h2>
            <div className="space-y-6">
              {FAQS.map((f) => (
                <div key={f.question}>
                  <h3 className="font-semibold text-gray-900 mb-1">{f.question}</h3>
                  <p className="text-gray-700">{f.answer}</p>
                </div>
              ))}
            </div>
          </section>

          <section aria-labelledby="updates" className="mb-10">
            <h2 id="updates" className="sr-only">Get updates</h2>
            <NewsletterSignup source="valentines_guide" />
          </section>

          <p className="text-sm text-gray-600">
            More trips: <Link to="/destinations/?ref=valentines-more" className={linkClass}>all destination guides</Link>.
          </p>
        </article>
      </div>
    </div>
  );
};

export default ValentinesDayHotels;
