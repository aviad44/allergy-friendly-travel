// Is a place really in the guide's country? (2026-12-21)
//
// Google text search for "gluten free restaurant Athens" also returns Athens,
// Georgia (USA), and discovery saved every result under the destination it was
// searching for, so six US restaurants were stored as city "Athens", country
// "Greece" and listed in the Athens, Greece guide. The stored country can
// therefore not be trusted on its own: the country Google puts at the end of
// the formatted address is compared with it.
//
// No imports, so the site (src/pages/RestaurantDetail.tsx), the Edge Function
// and the Node test (scripts/test-place-country.mjs) all use this one file.

// Different spellings of one country, in Google addresses and in our tables.
const SAME_AS: Record<string, string> = {
  'united states': 'usa',
  'united states of america': 'usa',
  us: 'usa',
  'united kingdom': 'uk',
  scotland: 'uk',
  england: 'uk',
  wales: 'uk',
  'northern ireland': 'uk',
  'united arab emirates': 'uae',
  czechia: 'czech republic',
  'türkiye': 'turkey',
  turkiye: 'turkey',
  'republic of korea': 'south korea',
  'hong kong': 'china', // stored as country "China"; Google ends with "Hong Kong"
};

// Countries an address may end with. An ending that isn't here (Japanese and
// Korean addresses often end with a building name) means "unknown".
const KNOWN = new Set([
  'usa', 'uk', 'uae', 'czech republic', 'turkey', 'south korea', 'china',
  'argentina', 'aruba', 'australia', 'austria', 'belgium', 'brazil', 'bulgaria', 'canada', 'chile', 'colombia',
  'costa rica', 'croatia', 'cyprus', 'denmark', 'dominican republic', 'ecuador', 'egypt', 'estonia', 'finland',
  'france', 'georgia', 'germany', 'greece', 'hungary', 'iceland', 'india', 'indonesia', 'ireland', 'israel',
  'italy', 'jamaica', 'japan', 'jordan', 'kenya', 'latvia', 'lithuania', 'malaysia', 'maldives', 'malta',
  'mexico', 'morocco', 'nepal', 'netherlands', 'new zealand', 'norway', 'peru', 'poland', 'portugal',
  'puerto rico', 'qatar', 'romania', 'serbia', 'singapore', 'slovakia', 'slovenia', 'south africa', 'spain',
  'sri lanka', 'sweden', 'switzerland', 'taiwan', 'thailand', 'the bahamas', 'tunisia', 'vietnam',
]);

export function canonicalCountry(country: string | null | undefined): string {
  const c = (country ?? '').trim().toLowerCase();
  return SAME_AS[c] ?? c;
}

/** Country at the end of a Google formatted address, or null when it can't be told. */
export function countryFromAddress(address: string | null | undefined): string | null {
  // "..., Athens, GA 30601, USA" -> "USA"; "... - Dubai - United Arab Emirates" -> the last part.
  const tail = (address ?? '').split(/,|\s-\s/).pop()?.trim() ?? '';
  if (!tail) return null;
  // Some addresses put the postcode in the last part: "1056 Hungary", "Zagreb 10000 Croatia".
  const words = tail.split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const c = canonicalCountry(words.slice(i).join(' '));
    if (KNOWN.has(c)) return c;
  }
  return null;
}

/**
 * True only when the address clearly names another country than `country`.
 * An unknown address or a missing country is never a mismatch, so a place is
 * not dropped because of an unusual address format.
 */
export function isInAnotherCountry(address: string | null | undefined, country: string | null | undefined): boolean {
  const expected = canonicalCountry(country);
  const actual = countryFromAddress(address);
  return Boolean(expected && actual && actual !== expected);
}
