// Where a quoted guest review came from (2026-12-31, privacy/legal fix).
// Shown under each quote on hotel and restaurant cards: the source
// (Google), when we retrieved it, and a link to the place on Google Maps.
//
// What the stored data allows: `hotel_sources` / `restaurant_sources` keep
// the place's Google Maps URL (`source_url`, Google's own `url` field) and
// when we fetched it (`scraped_at` / `created_at`). They do NOT keep the
// reviewer's name or the review's own date, so neither can be shown. See
// docs/google-review-attribution-plan.md for how to close that gap.

export type QuoteSource = {
  /** Google Maps page of the place (maps.google.com/?cid=...). */
  url?: string | null;
  /** When we retrieved the excerpt (ISO time). */
  retrievedAt?: string | null;
};

/** Only a Google Maps link on a Google host, https: never an arbitrary URL from the DB. */
export function googleMapsSourceUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    const ok = host === 'maps.google.com' || host === 'www.google.com' || host === 'google.com' || host === 'goo.gl' || host === 'maps.app.goo.gl';
    if (!ok) return null;
    if ((host === 'www.google.com' || host === 'google.com') && !u.pathname.startsWith('/maps')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** "Oct 2026", or null when the date is missing or invalid. */
export function formatRetrieved(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

type SourceRow = { snippet?: string | null; raw_text?: string | null; source_url?: string | null; retrieved_at?: string | null };

/** The stored row a picked quote came from (pickReviews returns text only). */
export function sourceForQuote(rows: SourceRow[], quote?: string | null): QuoteSource | undefined {
  if (!quote) return undefined;
  const want = quote.trim();
  const row = rows.find((r) => (r.raw_text || r.snippet || '').trim() === want);
  if (!row) return undefined;
  return { url: row.source_url ?? null, retrievedAt: row.retrieved_at ?? null };
}
