import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { ArticleByline } from '@/components/ArticleByline';
import { NewsletterSignup } from '@/components/newsletter/NewsletterSignup';
import { WhatsAppChannelLink } from '@/components/newsletter/WhatsAppChannelLink';
import { SITE_AUTHOR } from '@/constants/author';
import { trackGAEvent } from '@/utils/googleAnalytics';
import { NYE_CITY_COUNT, NYE_EUROPE, NYE_FARTHER, type NyeCity, type NyeGuideLink } from '@/data/newYearsEveCities';

// New Year's Eve with food allergies (2026-12-26, owner request). A hub, not
// a guide: it makes no hotel or restaurant claim itself and links to the
// published city guides (src/data/newYearsEveCities.ts). The URL and title
// carry no year so the page can be refreshed each December instead of
// replaced. Internal links carry ?ref=nye-guide-* (not utm_*: an internal
// utm would overwrite the visitor's real source in GA4, e.g. a Meta ad).

const BASE_URL = 'https://www.allergy-free-travel.com';
const URL = `${BASE_URL}/destinations/new-years-eve-food-allergies/`;
const PUBLISHED_AT = '2026-12-26';
// Same Unsplash photo (and credit) as the Prague Christmas-markets guide.
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1564511287568-54483b52a35e?crop=entropy&cs=tinysrgb&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=1200&h=630';
const HERO_CREDIT = { name: 'Martin Krchnacek', url: 'https://unsplash.com/photos/gray-concrete-bridge-near-buildings-OyoaCpMCR0U' };

const TITLE = `New Year's Eve With Food Allergies: ${NYE_CITY_COUNT} Cities With Guest-Reviewed Hotels & Restaurants`;
const META_TITLE = `New Year's Eve With Food Allergies: ${NYE_CITY_COUNT} City Guides`;
const META_DESCRIPTION =
  'Going away for New Year\'s Eve with a food allergy or coeliac disease? Hotels and restaurants guests with allergies reported on in London, Prague, Vienna, Rome, Tokyo and more, plus holiday foods to watch for.';

const ref = (path: string, tag: string) => `${path}${path.includes('?') ? '&' : '?'}ref=nye-guide-${tag}`;

const atNoonUtc = (date: string) => `${date}T12:00:00Z`;

const FAQS: { question: string; answer: string }[] = [
  {
    question: "Can restaurants handle a food allergy on New Year's Eve?",
    answer:
      "Many restaurants serve a fixed set menu on 31 December, and some can't change it on the night. Tell them about your allergy when you book, ask which courses can be adapted, and get the answer in writing if you can. The city restaurant guides above list places where guests with allergies reported good experiences.",
  },
  {
    question: 'Which New Year foods often contain allergens?',
    answer:
      'Marzipan lucky pigs in Germany and Austria are made from almonds. Oliebollen in the Netherlands and Pfannkuchen in Germany usually contain wheat, egg and milk. Hogmanay black bun is a wheat pastry, often with almonds. Toshikoshi soba in Japan is buckwheat, usually mixed with wheat, and osechi boxes often hold shrimp, fish roe and egg.',
  },
  {
    question: 'What should I carry on New Year\'s Eve with a food allergy?',
    answer:
      'Carry two epinephrine auto-injectors on you, not in the hotel room: crowds and closed streets around fireworks can make it slow to get back. Add an allergy card in the local language and know the emergency number: 112 across the EU and in the UK (999 also works there), 911 in the US, 000 in Australia, 119 for an ambulance in Japan.',
  },
  {
    question: 'Is the 1 January breakfast a problem?',
    answer:
      'It can be. Shops and some pharmacies keep holiday hours on 1 January, so pack enough medication and a few snacks you know are fine for you, and ask your hotel the day before whether breakfast can be prepared for your allergy.',
  },
];

const linkClass = 'text-blue-700 underline hover:text-blue-900';

const GuideLinks = ({ city, kind, links }: { city: NyeCity; kind: 'hotels' | 'restaurants' | 'card'; links: NyeGuideLink[] }) => (
  <>
    {links.map((l) => (
      <Link
        key={l.to}
        to={ref(l.to, `${city.id}-${kind}`)}
        onClick={() => trackGAEvent('guide_cta_click', { placement: 'nye_guide', destination: l.to })}
        className={`${linkClass} inline-block py-1`}
      >
        {l.label}
      </Link>
    ))}
  </>
);

const CityRow = ({ city }: { city: NyeCity }) => (
  <li className="rounded-lg border border-gray-200 p-4">
    <h3 className="font-display text-lg font-semibold text-blue-900">
      {city.city} <span className="text-sm font-normal text-gray-600">{city.country}</span>
    </h3>
    <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:gap-x-5">
      {city.hotels && <GuideLinks city={city} kind="hotels" links={city.hotels} />}
      {city.restaurants && <GuideLinks city={city} kind="restaurants" links={city.restaurants} />}
      {city.card && <GuideLinks city={city} kind="card" links={[city.card]} />}
    </div>
    {city.watchFor && (
      <p className="mt-2 text-sm text-gray-700">
        <strong>Watch for:</strong> {city.watchFor}
      </p>
    )}
  </li>
);

const NewYearsEvePage = () => {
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
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700 mb-2">Holiday trips with food allergies</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">{TITLE}</h1>
          <ArticleByline publishedAt={atNoonUtc(PUBLISHED_AT)} />

          <figure className="mb-6">
            <img
              src={HERO_IMAGE}
              alt="Charles Bridge and the Old Town of Prague"
              width={1200}
              height={630}
              className="w-full rounded-lg object-cover"
              loading="eager"
            />
            <figcaption className="mt-1 text-xs text-gray-500">
              Prague. Photo by{' '}
              <a href={HERO_CREDIT.url} target="_blank" rel="noopener" className="underline">
                {HERO_CREDIT.name}
              </a>{' '}
              on Unsplash
            </figcaption>
          </figure>

          <p className="text-lg text-gray-800 mb-6">
            A New Year's Eve trip means set menus, party food and late nights, which is a lot to plan around with a food
            allergy or coeliac disease. Below are {NYE_CITY_COUNT} popular New Year cities where we already have guides
            to hotels and restaurants that guests with food allergies wrote about in their reviews, with the holiday
            foods worth asking about in each.
          </p>

          <section aria-labelledby="quick-answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-5">
            <h2 id="quick-answer" className="font-display text-lg font-semibold text-blue-900 mb-3">
              Quick answer
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-gray-800">
              <li>Book New Year's Eve dinner early and tell the restaurant about your allergy when you book: many serve a fixed menu that night.</li>
              <li>Ask about the local holiday foods: marzipan (almonds), doughnuts (wheat, egg, milk), shellfish platters.</li>
              <li>Keep two epinephrine auto-injectors on you in the crowds, and carry an allergy card in the local language.</li>
            </ul>
          </section>

          <aside className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>What these guides are:</strong> hotels and restaurants where guests wrote about their food allergy
            in a review. They are not a safety guarantee. Ask about your allergy every time, at every meal.
          </aside>

          <section aria-labelledby="europe" className="mb-10">
            <h2 id="europe" className="font-display text-2xl font-bold text-blue-800 mb-4">
              Europe: New Year city breaks
            </h2>
            <ul className="space-y-3">
              {NYE_EUROPE.map((c) => (
                <CityRow key={c.id} city={c} />
              ))}
            </ul>
          </section>

          <section aria-labelledby="farther" className="mb-10">
            <h2 id="farther" className="font-display text-2xl font-bold text-blue-800 mb-4">
              Farther away: New York, Dubai, Bangkok, Tokyo and Sydney
            </h2>
            <ul className="space-y-3">
              {NYE_FARTHER.map((c) => (
                <CityRow key={c.id} city={c} />
              ))}
            </ul>
          </section>

          <section aria-labelledby="plan" className="prose prose-blue max-w-none mb-10">
            <h2 id="plan">Planning New Year's Eve around a food allergy</h2>
            <ul>
              <li>
                <strong>Dinner on the 31st:</strong> many restaurants and hotels serve a set menu or a gala buffet that
                night. Ask when you book which dishes they can change, and whether the kitchen can keep your meal apart.
                A buffet is the hardest place to avoid cross-contact.
              </li>
              <li>
                <strong>Drinks:</strong> amaretto and orgeat (almond syrup) appear in cocktails, beer is brewed from
                barley or wheat, and cream liqueurs contain milk. Ask the bar what is in a drink.
              </li>
              <li>
                <strong>Midnight and after:</strong> keep your epinephrine on you, not in the hotel room. Streets close
                around fireworks and getting back can take a long time.
              </li>
              <li>
                <strong>1 January:</strong> shops and some pharmacies keep holiday hours, so pack enough medication and
                snacks you know are fine, and ask your hotel the day before about breakfast.
              </li>
              <li>
                <strong>Language:</strong> make a free{' '}
                <Link to={ref('/allergy-translation-card/', 'plan-card')}>allergy translation card</Link> in the local
                language and show it to the waiter and the kitchen.
              </li>
              <li>
                <strong>Flying there:</strong> see our guide to{' '}
                <Link to={ref('/destinations/flying-with-epipens/', 'plan-epipens')}>flying with EpiPens</Link> and the{' '}
                <Link to={ref('/destinations/airlines/', 'plan-airlines')}>airline allergy policies compared</Link>.
              </li>
            </ul>
            <p>
              Still in the Christmas season? Some markets stay open into January: see our{' '}
              <Link to={ref('/destinations/christmas-markets-food-allergies-hotel-guide/', 'christmas')}>
                Christmas markets guide
              </Link>
              .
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

          <section aria-labelledby="updates" className="mb-10">
            <h2 id="updates" className="sr-only">Get updates</h2>
            <NewsletterSignup source="nye_guide" />
            <WhatsAppChannelLink placement="nye_guide" className="mt-3" />
          </section>
        </article>
      </div>
    </div>
  );
};

export default NewYearsEvePage;
