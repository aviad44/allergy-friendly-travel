// What happens after a translation card is made (owner, 2026-12-20): the
// thank-you block, "Email me my card" and the share button use these.
// Nothing here touches how the card itself is generated or translated.

import { getLanguageNameFromCode } from './translationService';

export interface CardGuideLink {
  /** Shown to the visitor, e.g. "Madrid restaurants". */
  label: string;
  /** Site path with trailing slash (site URL policy). */
  path: string;
}

export interface CardLanguageGuides {
  /** City named in "Heading to <city>?". A language is not a destination, so it's phrased as an option. */
  city: string;
  /** Restaurant city guides, first one is the main link. */
  restaurants: CardGuideLink[];
  /** Destination/hotel guides, only where one exists for that place. */
  stays?: CardGuideLink[];
}

const r = (city: string, slug: string): CardGuideLink => ({ label: `${city} restaurants`, path: `/restaurants/${slug}/` });
const c = (city: string, slug: string): CardGuideLink => ({ label: city, path: `/restaurants/${slug}/` });
const d = (label: string, slug: string): CardGuideLink => ({ label, path: `/destinations/${slug}/` });

/**
 * Card language -> existing restaurant city guides (owner's list, 2026-12-20;
 * every slug checked as a published `content_type = 'restaurant'` article).
 * A destination/hotel guide is added second only where one exists (Rome,
 * Madrid, Abu Dhabi, Cyprus, Crete, Portugal, Swiss Alps). No country guides.
 * Russian, Vietnamese, Hindi, Georgian (no guide yet) fall back to the
 * restaurant guides index; English gets a short most-searched list.
 */
const GUIDES_BY_LANGUAGE: Record<string, CardLanguageGuides> = {
  es: {
    city: 'Madrid',
    restaurants: [r('Madrid', 'gluten-free-dining-madrid-food-allergies'), c('Barcelona', 'barcelona-gluten-free-restaurants-food-allergies'), c('Malaga', 'food-allergy-dining-malaga'), c('Seville', 'food-allergy-dining-seville'), c('Bilbao', 'gluten-free-dining-bilbao-food-allergy-guide')],
    stays: [d('Madrid destination guide', 'madrid')],
  },
  it: { city: 'Rome', restaurants: [r('Rome', 'gluten-free-eating-in-rome')], stays: [d('Rome destination guide', 'rome')] },
  fr: { city: 'Paris', restaurants: [r('Paris', 'navigating-food-allergies-in-paris')] },
  th: { city: 'Bangkok', restaurants: [r('Bangkok', 'food-allergies-bangkok-restaurants-guide')] },
  ja: {
    city: 'Tokyo',
    restaurants: [r('Tokyo', 'gluten-free-dining-tokyo-food-allergies'), c('Osaka', 'food-allergy-osaka-guide'), c('Kyoto', 'gluten-free-dining-options-kyoto')],
  },
  de: {
    city: 'Berlin',
    restaurants: [r('Berlin', 'berlin-food-allergies-restaurants-guide'), c('Munich', 'munich-food-allergy-friendly-restaurants'), c('Hamburg', 'food-allergy-dining-hamburg'), c('Vienna', 'vienna-food-allergy-guide'), c('Salzburg', 'allergy-friendly-dining-salzburg')],
    stays: [d('Swiss Alps destination guide', 'swiss-alps')],
  },
  pt: {
    city: 'Lisbon',
    restaurants: [r('Lisbon', 'explore-lisbon-food-allergy'), c('Porto', 'porto-food-allergy-travel-guide')],
    stays: [d('Portugal destination guide', 'portugal')],
  },
  he: { city: 'Tel Aviv', restaurants: [r('Tel Aviv', 'tel-aviv-food-allergy-guide')] },
  ar: {
    city: 'Dubai',
    restaurants: [r('Dubai', 'gluten-free-dining-dubai'), c('Abu Dhabi', 'dining-in-abu-dhabi-restaurants-for-food-allergies')],
    stays: [d('Abu Dhabi destination guide', 'abu-dhabi')],
  },
  zh: { city: 'Hong Kong', restaurants: [r('Hong Kong', 'food-allergy-dining-hong-kong')] },
  ko: { city: 'Seoul', restaurants: [r('Seoul', 'navigating-food-allergies-seoul')] },
  nl: {
    city: 'Amsterdam',
    restaurants: [r('Amsterdam', 'amsterdam-food-allergies-guide'), c('Brussels', 'brussels-food-allergies-guide'), c('Antwerp', 'antwerp-allergy-friendly-eateries')],
  },
  tr: { city: 'Istanbul', restaurants: [r('Istanbul', 'dining-in-istanbul-food-allergies')] },
  pl: { city: 'Warsaw', restaurants: [r('Warsaw', 'allergy-friendly-dining-warsaw'), c('Krakow', 'food-allergy-friendly-dining-krakow')] },
  el: {
    city: 'Athens',
    restaurants: [r('Athens', 'athens')],
    stays: [d('Crete destination guide', 'crete'), d('Cyprus destination guide', 'cyprus')],
  },
  sv: { city: 'Stockholm', restaurants: [r('Stockholm', 'stockholm')] },
  da: { city: 'Copenhagen', restaurants: [r('Copenhagen', 'copenhagen-dining-food-allergy-travelers')] },
  fi: { city: 'Helsinki', restaurants: [r('Helsinki', 'food-allergy-friendly-restaurants-helsinki')] },
  no: { city: 'Oslo', restaurants: [r('Oslo', 'oslo-allergy-friendly-dining'), c('Bergen', 'food-allergy-friendly-dining-bergen-norway')] },
  cs: { city: 'Prague', restaurants: [r('Prague', 'allergy-friendly-dining-prague')] },
  hu: { city: 'Budapest', restaurants: [r('Budapest', 'budapest-allergy-friendly-restaurants')] },
  ro: { city: 'Bucharest', restaurants: [r('Bucharest', 'bucharest-best-restaurants-food-allergies')] },
  sk: { city: 'Bratislava', restaurants: [r('Bratislava', 'bratislava-restaurants-food-allergies')] },
};

/** English: no single place, so a short most-searched list. */
export const ENGLISH_POPULAR: CardGuideLink[] = [
  c('New York', 'new-york-food-allergy-restaurants'),
  c('London', 'exploring-london-food-allergies-guide'),
  c('Rome', 'gluten-free-eating-in-rome'),
  c('Paris', 'navigating-food-allergies-in-paris'),
  c('Athens', 'athens'),
];

export const RESTAURANTS_INDEX: CardGuideLink = { label: 'All restaurant guides', path: '/restaurants/' };

export function guidesForLanguage(code: string | undefined | null): CardLanguageGuides | null {
  return (code && GUIDES_BY_LANGUAGE[code]) || null;
}

/** The one guide used in the card email: the first restaurant guide, else the restaurant index. */
export function primaryGuidePath(code: string | undefined | null): string {
  return guidesForLanguage(code)?.restaurants[0]?.path ?? RESTAURANTS_INDEX.path;
}

/** "thai", "japanese"... Used for utm_campaign and the Kit tag. */
export function languageSlug(code: string | undefined | null): string {
  if (!code) return 'unknown';
  const slug = getLanguageNameFromCode(code)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'unknown';
}

/**
 * Where a card link sits, sent as utm_medium: the thank-you block under the
 * generator, or a language landing page (/allergy-translation-card/<language>/).
 */
export type CardUtmMedium = 'thank_you' | 'language_page';

/** Adds the card's UTM parameters to a site path. */
export function withCardUtm(
  path: string,
  code: string | undefined | null,
  medium: CardUtmMedium = 'thank_you',
): string {
  const params = new URLSearchParams({
    utm_source: 'allergy_card',
    utm_medium: medium,
    utm_campaign: languageSlug(code),
  });
  return `${path}?${params.toString()}`;
}

/**
 * Newsletter `source` for signups from this page. The newsletter function
 * turns "allergy-card-<language>" into two Kit tags: "allergy-card" and
 * "allergy-card-<language>" (see supabase/functions/newsletter/kit.ts).
 */
export function cardNewsletterSource(code: string | undefined | null): string {
  return code ? `allergy-card-${languageSlug(code)}`.slice(0, 64) : 'allergy-card';
}

export const CARD_PAGE_URL = 'https://www.allergy-free-travel.com/allergy-translation-card/';
