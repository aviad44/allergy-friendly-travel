import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { AllergyCardGenerator } from '@/components/allergy-card/AllergyCardGenerator';
import { withCardUtm } from '@/components/allergy-card/utils/cardFollowUp';
import {
  ALLERGY_CARD_LANGUAGES,
  allergyCardLanguagePath,
  type AllergyCardLanguage,
} from '@/data/allergyCardLanguages';

// Language landing page for the allergy translation card (owner, 2026-12-20):
// /allergy-translation-card/<language>/. One template, content per language
// in src/data/allergyCardLanguages.ts. Order of sections follows the owner's
// brief: direct answer, generator with the language pre-selected, allergen
// table, staff phrases, local traps, matching restaurant guide, FAQ.

const SITE = 'https://www.allergy-free-travel.com';
const CARD_PATH = '/allergy-translation-card/';
const OG_IMAGE = `${SITE}/assets/og/allergy-translation-card.png`;

const AllergyCardLanguagePage = ({ language }: { language: AllergyCardLanguage }) => {
  const l = language;
  const pageUrl = `${SITE}${allergyCardLanguagePath(l.slug)}`;
  const guideHref = withCardUtm(l.guide.path, l.code, 'language_page');
  const others = ALLERGY_CARD_LANGUAGES.filter((o) => o.slug !== l.slug);

  return (
    <>
      <Helmet>
        <title>{l.title}</title>
        <meta name="description" content={l.description} />
        <link rel="canonical" href={pageUrl} />
        <meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1" />
        {/* article, not website: Pinterest builds Rich Pins only from
            og:type article (Pinterest test audit, 2026-12-30). The generator
            hub stays website. */}
        <meta property="og:type" content="article" />
        <meta property="og:title" content={l.title} />
        <meta property="og:description" content={l.description} />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:image" content={OG_IMAGE} />
        <meta property="og:image:secure_url" content={OG_IMAGE} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={l.title} />
        <meta name="twitter:description" content={l.description} />
        <meta name="twitter:image" content={OG_IMAGE} />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: l.title,
            description: l.description,
            url: pageUrl,
            inLanguage: 'en',
            about: [
              { '@type': 'Thing', name: 'Food allergy' },
              { '@type': 'Language', name: l.name, alternateName: l.nativeName },
            ],
            mainEntity: {
              '@type': 'WebApplication',
              name: `Free ${l.name} Allergy Card Generator`,
              url: pageUrl,
              applicationCategory: 'HealthApplication',
              operatingSystem: 'Web',
              isAccessibleForFree: true,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
            isPartOf: { '@type': 'WebSite', name: 'Allergy-Free Travel', url: `${SITE}/` },
          })}
        </script>
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
              { '@type': 'ListItem', position: 2, name: 'Allergy Translation Card Generator', item: `${SITE}${CARD_PATH}` },
              { '@type': 'ListItem', position: 3, name: `${l.name} Allergy Card`, item: pageUrl },
            ],
          })}
        </script>
        {/* Kept word-for-word identical to the visible FAQ below (Google's
            structured-data rules, same as the main card page). */}
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: l.faq.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          })}
        </script>
      </Helmet>

      <main id={`allergy-card-${l.slug}`} className="container mx-auto px-4 py-6 max-w-4xl">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-gray-500">
          <ol className="flex flex-wrap gap-x-2">
            <li><Link to="/" className="hover:text-primary">Home</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link to={CARD_PATH} className="hover:text-primary">Allergy Translation Card</Link></li>
            <li aria-hidden="true">›</li>
            <li className="text-gray-700">{l.name}</li>
          </ol>
        </nav>

        {/* Direct answer first: this paragraph is what search and AI answer engines quote. */}
        <header className="mb-6">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            <span aria-hidden="true">{l.flag} </span>{l.h1}
          </h1>
          <p className="text-lg text-gray-700 mb-3">{l.answer}</p>
          <p className="text-sm text-gray-600">
            Always confirm the exact allergen directly with the restaurant. This card is not medical advice; carry
            your medication.
          </p>
        </header>

        {/* GENERATOR, language pre-selected */}
        <section
          id="generator"
          aria-labelledby="generator-heading"
          className="border border-gray-200 rounded-lg p-4 sm:p-6 mb-8 bg-gradient-to-br from-white to-gray-50"
        >
          <h2 id="generator-heading" className="text-2xl font-semibold mb-2 text-center">
            Make your {l.name} allergy card
          </h2>
          <p className="text-center text-gray-600 mb-6">
            {l.name} is already selected. Pick your allergens, then download a PDF or PNG, or save it to your phone.
          </p>
          <AllergyCardGenerator initialLanguage={l.code} utmMedium="language_page" />
        </section>

        {/* ALLERGEN WORDS */}
        <section className="mb-8" aria-labelledby="allergens-heading">
          <h2 id="allergens-heading" className="text-2xl font-semibold mb-3">
            Allergen words in {l.name}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-300">
                  <th scope="col" className="py-2 pr-3">English</th>
                  <th scope="col" className="py-2 pr-3">{l.name}</th>
                  <th scope="col" className="py-2">{l.sayLabel}</th>
                </tr>
              </thead>
              <tbody>
                {l.allergens.map((a) => (
                  <tr key={a.en} className="border-b border-gray-200 align-top">
                    <th scope="row" className="py-2 pr-3 font-medium">
                      {a.en}
                      {a.note && <span className="block text-xs font-normal text-gray-600 mt-1">{a.note}</span>}
                    </th>
                    <td className="py-2 pr-3 text-lg" lang={l.htmlLang}>{a.local}</td>
                    <td className="py-2 text-gray-600 italic">{a.say}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-gray-700">{l.allergenNote}</p>
        </section>

        {/* PHRASES */}
        <section className="mb-8" aria-labelledby="phrases-heading">
          <h2 id="phrases-heading" className="text-2xl font-semibold mb-3">
            Phrases to show restaurant staff in {l.name}
          </h2>
          <ul className="space-y-3">
            {l.phrases.map((p) => (
              <li key={p.en} className="rounded-lg border border-gray-200 bg-white p-4">
                <p className="text-xl font-medium text-gray-900" lang={l.htmlLang}>{p.local}</p>
                <p className="text-sm text-gray-700 mt-1">{p.en}</p>
                <p className="text-xs text-gray-500 italic mt-1">{p.say}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Before your first meal out, ask {/^[AEIOU]/.test(l.name) ? 'an' : 'a'} {l.name} speaker, such as your hotel&apos;s front desk, to read your card
            and these phrases back to you and confirm they say what you need.
          </div>
        </section>

        {/* EMERGENCY */}
        <section className="mb-8" aria-labelledby="emergency-heading">
          <h2 id="emergency-heading" className="text-2xl font-semibold mb-3">
            Emergency numbers in {l.country}
          </h2>
          <ul className="flex flex-wrap gap-3 mb-3">
            {l.emergency.map((e) => (
              <li key={e.number} className="rounded-lg border-2 border-red-200 bg-red-50 px-4 py-2">
                <a href={`tel:${e.number}`} className="text-2xl font-bold text-red-800">{e.number}</a>
                <span className="block text-sm text-red-900">{e.label}</span>
              </li>
            ))}
          </ul>
          <p className="text-gray-700">
            {l.emergencyNote} If you have a reaction, use your adrenaline auto-injector as your doctor told you, then call.
          </p>
        </section>

        {/* LOCAL TRAPS: written per country, the part that makes each page different */}
        <section className="mb-8" aria-labelledby="traps-heading">
          <h2 id="traps-heading" className="text-2xl font-semibold mb-3">
            Allergy traps in {l.country}
          </h2>
          <p className="text-gray-700 mb-4">{l.trapsIntro}</p>
          <div className="space-y-4">
            {l.traps.map((t) => (
              <div key={t.title} className="border-l-4 border-teal-200 pl-3">
                <h3 className="font-semibold">{t.title}</h3>
                <p className="text-gray-700">{t.body}</p>
              </div>
            ))}
          </div>
          {l.slug === 'thai' && (
            <p className="mt-4 text-sm">
              Peanut allergy only?{' '}
              <Link to="/allergy-translation-card/thai-peanut-allergy/" className="font-medium text-primary underline underline-offset-2">
                Get the ready-made Thai peanut allergy card
              </Link>
              , with Thai dishes that often contain peanuts.
            </p>
          )}
        </section>

        {/* MATCHING RESTAURANT GUIDE */}
        <section className="mb-8 rounded-xl border border-teal-100 bg-teal-50/50 p-5" aria-labelledby="guide-heading">
          <h2 id="guide-heading" className="text-xl font-semibold mb-2">
            Heading to {l.guide.city}?
          </h2>
          <p className="text-gray-700 mb-3">
            See {l.guide.city} restaurants that guests with food allergies rated well, with quotes from their reviews.
          </p>
          <Link
            to={guideHref}
            className="inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90"
          >
            {l.guide.label} →
          </Link>
        </section>

        {/* FAQ */}
        <section className="mb-8" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-2xl font-semibold mb-3">
            {l.name} allergy card questions
          </h2>
          <div className="space-y-4">
            {l.faq.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold">{f.q}</h3>
                <p className="text-gray-700">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* MORE CARDS */}
        <nav aria-label="Allergy cards in other languages" className="mb-8">
          <h2 className="text-xl font-semibold mb-3">Allergy cards in other languages</h2>
          <ul className="grid sm:grid-cols-3 gap-3">
            {others.map((o) => (
              <li key={o.slug}>
                <Link to={allergyCardLanguagePath(o.slug)} className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                  <span aria-hidden="true">{o.flag} </span>
                  <span className="font-semibold text-primary">{o.name} allergy card</span>
                </Link>
              </li>
            ))}
            <li>
              <Link to={CARD_PATH} className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                <span className="font-semibold text-primary">All 28 languages</span>
                <span className="block text-sm text-gray-600">Main allergy translation card generator</span>
              </Link>
            </li>
          </ul>
        </nav>
      </main>
    </>
  );
};

export default AllergyCardLanguagePage;
