import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { ArticleByline } from '@/components/ArticleByline';
import { NewsletterSignup } from '@/components/newsletter/NewsletterSignup';
import { SITE_AUTHOR } from '@/constants/author';
import { trackGAEvent } from '@/utils/googleAnalytics';
import { PIZZA_CITIES, PIZZA_MORE_GUIDES, PIZZA_PLACE_COUNT, type PizzaCity } from '@/data/glutenFreePizza';

// Gluten-free pizza for celiac travelers (2026-12-29, owner request, for
// National Pizza Day on 9 February). A roundup, not a new guide: most places
// are already listed on a published city guide, and every quote is a real
// Google review (src/data/glutenFreePizza.ts says where each came from and
// how it was checked). The page makes no safety claim of its own and shows no rating.
// The URL carries no year and no city names, so the page can be refreshed
// next February instead of replaced. Internal links carry ?ref=pizza-guide-*
// (not utm_*: an internal utm would overwrite the visitor's real source).

const BASE_URL = 'https://www.allergy-free-travel.com';
const URL = `${BASE_URL}/destinations/gluten-free-pizza-celiac/`;
const PUBLISHED_AT = '2027-01-02';
// Same Unsplash photo (and credit) as the Rome restaurant guide's hero.
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1552832230-c0197dd311b5?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=1200&h=630';
const HERO_CREDIT = { name: 'David Köhler', url: 'https://unsplash.com/photos/colosseum-arena-photography-VFRTXGw1VjU' };

const TITLE = `Best Gluten-Free Pizza for Celiacs: ${PIZZA_PLACE_COUNT} Pizzerias in Rome, Naples, New York & More, From Guest Reviews`;
const META_TITLE = 'Best Gluten-Free Pizza for Celiacs: Rome, Naples, New York & More';
const META_DESCRIPTION =
  'Pizzerias where celiac and gluten-free guests found good pizza, in Rome, Naples, New York, Turin, Bologna and more, each with a real guest review quote.';

const ref = (path: string, tag: string) => `${path}${path.includes('?') ? '&' : '?'}ref=pizza-guide-${tag}`;

const atNoonUtc = (date: string) => `${date}T12:00:00Z`;

const FAQS: { question: string; answer: string }[] = [
  {
    question: 'Is gluten-free pizza in Italy suitable for celiacs?',
    answer:
      'Often, but ask every time. Pizzerias stretch wheat dough by hand and dust the counter with flour, which stays in the air and settles on toppings, so gluten-free pizza from a shared counter and oven can carry gluten. Some pizzerias have a separate area and oven for gluten-free pizza. Ask whether yours does.',
  },
  {
    question: 'What does "senza glutine" mean on an Italian menu?',
    answer:
      'Gluten-free. It describes the food, not the kitchen, so it does not promise the pizza was made away from wheat. The Italian Coeliac Association (AIC) runs a program for restaurants trained in gluten-free preparation, and its members often show the AIC sign.',
  },
  {
    question: 'What should I ask a pizzeria before ordering?',
    answer:
      'Ask whether the gluten-free base is made in their kitchen or bought in sealed, whether it is baked in a separate oven or on a clean tray, whether toppings come from separate containers, and whether anything fried shares oil with breaded food. An allergy card in the local language helps.',
  },
  {
    question: 'How were these pizzerias chosen?',
    answer:
      'At each one, a guest wrote in a public Google review about eating gluten-free pizza there or about how the staff handled their celiac disease, with no warning in the review. Most are also listed on our city guides, which show places with mixed reviews too. We did not visit them, and nobody paid to be included.',
  },
];

const linkClass = 'text-blue-700 underline hover:text-blue-900';

const CitySection = ({ city }: { city: PizzaCity }) => (
  <section aria-labelledby={`city-${city.id}`} className="mb-10">
    <h2 id={`city-${city.id}`} className="font-display text-2xl font-bold text-blue-800 mb-1">
      {city.city} <span className="text-base font-normal text-gray-600">{city.country}</span>
    </h2>
    <p className="text-gray-800 mb-4">{city.intro}</p>
    <ol className="space-y-4">
      {city.places.map((p) => (
        <li key={p.sourceUrl} className="rounded-lg border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900">
            {p.name}
            {p.area && <span className="ml-2 text-sm font-normal text-gray-600">{p.area}</span>}
          </h3>
          <blockquote className="mt-2 border-l-4 border-blue-200 pl-3 italic text-gray-800">“{p.quote}”</blockquote>
          <p className="mt-2 text-xs text-gray-500">
            Guest review on Google, {p.when}
            {p.translatedFrom && <>, translated by Google from {p.translatedFrom}</>}.{' '}
            <a href={p.sourceUrl} target="_blank" rel="noopener nofollow" className="underline">
              See it on Google Maps
            </a>
          </p>
        </li>
      ))}
    </ol>
    {city.guide && (
      <p className="mt-3">
        <Link
          to={ref(city.guide.to, `${city.id}-guide`)}
          onClick={() => trackGAEvent('guide_cta_click', { placement: 'pizza_guide', destination: city.guide?.to })}
          className={linkClass}
        >
          {city.guide.label}
        </Link>
      </p>
    )}
  </section>
);

const GlutenFreePizzaPage = () => {
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: TITLE,
    description: META_DESCRIPTION,
    image: [HERO_IMAGE],
    datePublished: PUBLISHED_AT,
    dateModified: PUBLISHED_AT,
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
          title: META_TITLE,
          description: META_DESCRIPTION,
          image: HERO_IMAGE,
          type: 'article',
          canonical: URL,
          jsonLdExtra: [articleJsonLd, faqJsonLd],
        }}
      />

      <div className="container mx-auto px-4 py-10 max-w-3xl">
        <article>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 mb-2">National Pizza Day, 9 February</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">{TITLE}</h1>
          <ArticleByline publishedAt={atNoonUtc(PUBLISHED_AT)} />

          <figure className="mb-6">
            <img
              src={HERO_IMAGE}
              alt="The Colosseum in Rome"
              width={1200}
              height={630}
              className="w-full rounded-lg object-cover"
              loading="eager"
            />
            <figcaption className="mt-1 text-xs text-gray-500">
              Rome. Photo by{' '}
              <a href={HERO_CREDIT.url} target="_blank" rel="noopener" className="underline">
                {HERO_CREDIT.name}
              </a>{' '}
              on Unsplash
            </figcaption>
          </figure>

          <p className="text-lg text-gray-800 mb-6">
            Pizza is one of the foods people with celiac disease miss most when they travel. At each of these{' '}
            {PIZZA_PLACE_COUNT} pizzerias and restaurants, a guest wrote in a Google review about eating gluten-free
            pizza there or about how the staff handled their celiac disease. Their words are quoted below as they wrote
            them, with a link to the review.
          </p>

          <section aria-labelledby="quick-answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-5">
            <h2 id="quick-answer" className="font-display text-lg font-semibold text-blue-900 mb-3">
              Quick answer
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-gray-800">
              <li>
                Italy has the most places in these reviews: Rome, Naples, Turin, Bologna and Florence. Guests in Rome and
                Naples wrote about a separate part of the kitchen or a separate oven for gluten-free pizza.
              </li>
              <li>
                In New York, guests wrote about pizzerias that serve gluten-free and regular pizza side by side. There are
                more in Madrid, Paris, Amsterdam, Vancouver, Las Vegas and Seattle.
              </li>
              <li>Ask every pizzeria about a separate oven and counter: flour in the air can reach a gluten-free pizza.</li>
            </ul>
          </section>

          <aside className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>What this list is:</strong> places where a guest wrote about gluten-free pizza or celiac disease in
            a public review. It is not a safety guarantee, and kitchens and staff change. Ask about your needs every
            time you order.
          </aside>

          {PIZZA_CITIES.map((c) => (
            <CitySection key={c.id} city={c} />
          ))}

          <section aria-labelledby="more-guides" className="mb-10">
            <h2 id="more-guides" className="font-display text-2xl font-bold text-blue-800 mb-3">
              More city guides
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              {PIZZA_MORE_GUIDES.map((g) => (
                <li key={g.to}>
                  <Link
                    to={ref(g.to, 'more')}
                    onClick={() => trackGAEvent('guide_cta_click', { placement: 'pizza_guide', destination: g.to })}
                    className={linkClass}
                  >
                    {g.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to={ref('/gluten-free/', 'hub')} className={linkClass}>
                  All gluten-free and celiac guides
                </Link>
              </li>
            </ul>
          </section>

          <section aria-labelledby="plan" className="prose prose-blue max-w-none mb-10">
            <h2 id="plan">Planning a pizza trip with celiac disease</h2>
            <ul>
              <li>
                <strong>Where to stay:</strong> see our{' '}
                <Link to={ref('/destinations/rome/', 'plan-rome-hotels')}>Rome hotels for gluten-free guests</Link> and{' '}
                <Link to={ref('/destinations/italy-allergy-friendly-hotels-guide/', 'plan-italy-hotels')}>
                  Italy hotels guide
                </Link>
                , built from guest reviews that mention gluten-free breakfasts and allergies.
              </li>
              <li>
                <strong>Language:</strong> show the waiter an{' '}
                <Link to={ref('/allergy-translation-card/italian/', 'plan-card')}>allergy card in Italian</Link>, or
                make one in any language with the free{' '}
                <Link to={ref('/allergy-translation-card/', 'plan-generator')}>allergy translation card</Link>.
              </li>
              <li>
                <strong>Pasta too:</strong> in Italy, ask for gluten-free pasta to be cooked in a separate pot of fresh
                water, because busy kitchens reuse the same pasta water all service.
              </li>
            </ul>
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

          <section aria-labelledby="updates" className="mb-10">
            <h2 id="updates" className="sr-only">Get updates</h2>
            <NewsletterSignup source="pizza_guide" />
          </section>
        </article>
      </div>
    </div>
  );
};

export default GlutenFreePizzaPage;
