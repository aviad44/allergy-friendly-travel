// Non-Booking affiliate partners shown in the "Plan your trip" box on guide
// pages (src/components/TravelEssentials.tsx). Booking.com lives separately
// in src/utils/bookingAffiliate.ts (CJ, already live).
//
// Every value here is EMPTY until the user has a real, approved account and
// pastes in their own ID/link. An empty value hides that partner's card
// completely: no placeholder or fake ID ever renders on the site. To switch a
// partner off again, set its value back to ''.

// SafetyWing Ambassador program (travel medical insurance). After approval,
// copy your personal referral link from the Ambassador dashboard, e.g.
// 'https://safetywing.com/?referenceID=XXXXXXXX'. Leave '' until then.
export const SAFETYWING_REFERRAL_URL =
  'https://safetywing.com/?referenceID=26650920&utm_source=26650920&utm_medium=Ambassador';

// Amazon Associates tracking ID (looks like 'yourname-20' on amazon.com).
// Found in Associates Central, top right. Leave '' until approved.
export const AMAZON_ASSOCIATES_TAG = 'allergyfreetr-20';

// Amazon store the links point to. amazon.com ships to Israel and most of our
// readers are English speakers; the tag above must belong to this store.
export const AMAZON_STORE_HOST = 'www.amazon.com';

// Generic product searches, not specific products: we never claim a
// particular item is tested or recommended, we only point to the category.
export const AMAZON_ESSENTIALS: { label: string; query: string }[] = [
  { label: 'Epinephrine auto-injector carry cases', query: 'epipen carrying case insulated' },
  { label: 'Allergy medical ID bracelets', query: 'allergy medical alert bracelet' },
  { label: 'Travel medicine organizers', query: 'travel medicine organizer bag' },
];

export function isSafetyWingActive(): boolean {
  return SAFETYWING_REFERRAL_URL.trim().length > 0;
}

export function isAmazonActive(): boolean {
  return AMAZON_ASSOCIATES_TAG.trim().length > 0;
}

export function amazonSearchUrl(query: string): string {
  const params = new URLSearchParams({ k: query, tag: AMAZON_ASSOCIATES_TAG.trim() });
  return `https://${AMAZON_STORE_HOST}/s?${params.toString()}`;
}

// rel for every affiliate link: Google requires paid links to be marked
// `sponsored` (nofollow kept for crawlers that don't read `sponsored`).
export const AFFILIATE_REL = 'sponsored nofollow noopener noreferrer';
