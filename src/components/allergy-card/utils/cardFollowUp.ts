// What happens after a translation card is made (owner, 2026-12-20): the
// thank-you block, "Email me my card" and the share button use these.
// Nothing here touches how the card itself is generated or translated.

import { getLanguageNameFromCode } from './translationService';

export interface CardGuideLink {
  /** Shown to the visitor, e.g. "Bangkok hotels". */
  label: string;
  /** Site path with trailing slash (site URL policy). */
  path: string;
}

/**
 * Card language -> existing published guides for places where that language
 * is spoken. Only real, published guide slugs (checked against
 * seo_articles.status = 'published' on 2026-12-20). A language with no entry
 * falls back to the destinations index.
 */
const GUIDES_BY_LANGUAGE: Record<string, CardGuideLink[]> = {
  th: [
    { label: 'Bangkok hotels', path: '/destinations/food-allergy-bangkok-hotels/' },
    { label: 'Phuket', path: '/destinations/phuket-food-allergy-travel-guide/' },
    { label: 'Chiang Mai', path: '/destinations/chiang-mai-allergy-friendly-food-options/' },
  ],
  ja: [
    { label: 'Tokyo', path: '/destinations/exploring-tokyo-food-allergies/' },
    { label: 'Kyoto', path: '/destinations/navigating-food-allergies-in-kyoto/' },
    { label: 'Osaka', path: '/destinations/food-allergy-osaka-guide/' },
  ],
  it: [
    { label: 'Italy hotels', path: '/destinations/italy-allergy-friendly-hotels-guide/' },
    { label: 'Rome', path: '/destinations/rome/' },
    { label: 'Florence', path: '/destinations/florence-food-allergy-guide/' },
  ],
  es: [
    { label: 'Spain hotels', path: '/destinations/spain-allergy-friendly-hotels-guide/' },
    { label: 'Barcelona', path: '/destinations/barcelona-gluten-free-restaurants-food-allergies/' },
    { label: 'Madrid', path: '/destinations/madrid/' },
  ],
  cs: [
    { label: 'Prague hotels', path: '/destinations/prague-gluten-free-hotel-guide/' },
    { label: 'Prague restaurants', path: '/destinations/allergy-friendly-dining-prague/' },
  ],
  hu: [
    { label: 'Budapest hotels', path: '/destinations/budapest-gluten-free-lactose-free-hotel-guide/' },
    { label: 'Budapest restaurants', path: '/destinations/budapest-allergy-friendly-restaurants/' },
  ],
  de: [
    { label: 'Berlin', path: '/destinations/berlin-food-allergy-hotel-guide/' },
    { label: 'Munich', path: '/destinations/munich-food-allergy-travel-guide/' },
    { label: 'Vienna', path: '/destinations/vienna-food-allergy-guide/' },
  ],
  fr: [
    { label: 'Paris', path: '/destinations/navigating-food-allergies-in-paris/' },
    { label: 'Nice', path: '/destinations/nice-france-food-allergy-guide/' },
    { label: 'Lyon', path: '/destinations/lyon-food-allergy-travel-guide/' },
  ],
  pt: [
    { label: 'Portugal', path: '/destinations/portugal/' },
    { label: 'Lisbon', path: '/destinations/explore-lisbon-food-allergy/' },
    { label: 'Porto', path: '/destinations/porto-food-allergy-travel-guide/' },
  ],
  nl: [
    { label: 'Amsterdam', path: '/destinations/amsterdam-food-allergies-guide/' },
    { label: 'Antwerp', path: '/destinations/antwerp-food-allergy-hotel-guide/' },
  ],
  el: [
    { label: 'Greece hotels', path: '/destinations/greece-allergy-friendly-hotels-guide/' },
    { label: 'Athens', path: '/destinations/athens/' },
    { label: 'Crete', path: '/destinations/crete/' },
  ],
  tr: [{ label: 'Istanbul', path: '/destinations/istanbul-food-allergy-guide/' }],
  ko: [{ label: 'Seoul', path: '/destinations/food-allergies-in-seoul-safe-hotels/' }],
  zh: [
    { label: 'Shanghai', path: '/destinations/food-allergy-travel-shanghai-safe-hotels/' },
    { label: 'Hong Kong', path: '/destinations/food-allergy-dining-hong-kong/' },
    { label: 'Taipei', path: '/destinations/explore-taipei-best-hotels-food-allergy-travelers/' },
  ],
  pl: [
    { label: 'Krakow', path: '/destinations/krakow-food-allergies/' },
    { label: 'Warsaw', path: '/destinations/allergy-friendly-dining-warsaw/' },
  ],
  sv: [
    { label: 'Stockholm', path: '/destinations/stockholm/' },
    { label: 'Gothenburg', path: '/destinations/gothenburg-food-allergy-hotels/' },
  ],
  da: [{ label: 'Copenhagen', path: '/destinations/copenhagen-hotels-food-allergies/' }],
  fi: [{ label: 'Helsinki', path: '/destinations/helsinki-food-allergies-travel-guide/' }],
  no: [
    { label: 'Oslo', path: '/destinations/oslo-food-allergy-friendly-hotels/' },
    { label: 'Bergen', path: '/destinations/bergen-food-allergy-travel-guide/' },
  ],
  he: [
    { label: 'Tel Aviv', path: '/destinations/tel-aviv-food-allergy-guide/' },
    { label: 'Eilat', path: '/destinations/traveling-to-eilat-food-allergy-friendly-guide/' },
  ],
  ar: [
    { label: 'Dubai', path: '/destinations/dubai-vegetarian-allergy-friendly-hotel-guide/' },
    { label: 'Abu Dhabi', path: '/destinations/abu-dhabi/' },
  ],
  ro: [{ label: 'Bucharest', path: '/destinations/bucharest-food-allergy-travel-guide/' }],
  sk: [{ label: 'Bratislava', path: '/destinations/bratislava-food-allergies-travel-guide/' }],
};

export const DESTINATIONS_INDEX: CardGuideLink = { label: 'All destination guides', path: '/destinations/' };

export function guidesForLanguage(code: string | undefined | null): CardGuideLink[] {
  return (code && GUIDES_BY_LANGUAGE[code]) || [];
}

/** The one guide used in the card email: the first matched guide, else the index. */
export function primaryGuidePath(code: string | undefined | null): string {
  return guidesForLanguage(code)[0]?.path ?? DESTINATIONS_INDEX.path;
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

/** Adds the thank-you block's UTM parameters to a site path. */
export function withCardUtm(path: string, code: string | undefined | null): string {
  const params = new URLSearchParams({
    utm_source: 'allergy_card',
    utm_medium: 'thank_you',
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
