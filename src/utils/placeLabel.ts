// "Portugal, Portugal" / "Cyprus, Cyprus": several destinations are a whole
// country (or a city-state such as Singapore), so name === country. Join the
// two only when they differ, and use sameAsCountry() to hide a country line
// under a title that already says it.
export const sameAsCountry = (name?: string | null, country?: string | null): boolean =>
  !!name && !!country && name.trim().toLowerCase() === country.trim().toLowerCase();

export const placeLabel = (name?: string | null, country?: string | null): string => {
  const n = (name || '').trim();
  const c = (country || '').trim();
  if (!c || sameAsCountry(n, c)) return n || c;
  if (!n) return c;
  return `${n}, ${c}`;
};
