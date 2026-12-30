// Checked-place registry for Google Places calls (2026-12-30).
//
// Before this, nothing remembered which places we had already paid to check,
// so every discovery run paid again for the same places: 2,046 of
// content-pipeline's 2,986 Google calls in December 2026 (69%) were repeat
// runs for a city that had been scanned before (search_log). This module is
// the one place that decides whether a place's reviews need a paid Place
// Details call, and records each paid check in public.place_checks.
//
// What is stored (Google's terms): only the place ID, which the Places API
// policies let us keep indefinitely, plus our own data (verdict, the
// allergens our classifier saw, our own row id, dates). Never review text,
// authors, ratings, addresses or coordinates from Google.
//
// No imports, so the Edge Functions and the Node test
// (scripts/test-place-checks.mjs) use this same file.

export type PlaceKind = 'hotel' | 'restaurant';
export type Verdict = 'pass' | 'fail' | 'hold';

// Days until a checked place is worth paying for again. A place with no food
// allergy mention in its reviews today may get one later, so FAIL places come
// back after six months, not never. PASS places are only re-read by discovery
// after the same six months; live search still reads them fresh (it shows the
// quote and keeps no review text in this table). HOLD (for example
// temporarily closed) comes back after a month.
export const RECHECK_DAYS: Record<Verdict, number> = { pass: 180, fail: 180, hold: 30 };

// The minimum Place Details fields for a guest quote with attribution:
//   reviews  Atmosphere Data, the one paid field we can't drop. Each review
//            already carries author_name, author_url, profile_photo_url and
//            the date, which Google requires next to a shown review.
//   url      Basic Data (no extra charge): the Google Maps link for the place.
// `website` (Contact Data, billed on every call) is no longer asked for
// during the scan: see WEBSITE_FIELDS.
export const REVIEW_FIELDS = 'reviews,url';

// Asked for only once a place has passed and needs its own website for the
// card link: one Details call per passing place instead of one per checked
// place (about 300 a month instead of about 5,000).
export const WEBSITE_FIELDS = 'website';

// Discovery finds places by ID only (Text Search (New), ../_shared/textSearch.ts),
// so its Details call also asks for the name, address and location. On the
// legacy Place Details these are Basic Data: no extra charge on top of the
// reviews (2026-12-30).
export const DISCOVERY_DETAILS_FIELDS = `${REVIEW_FIELDS},name,formatted_address,geometry`;

export interface PlaceCheck {
  place_id: string;
  kind: PlaceKind;
  verdict: Verdict;
  allergens: string[];
  row_id: string | null;
  checked_at: string;
  recheck_after: string;
  check_count: number;
}

export function recheckAfter(verdict: Verdict, now: Date = new Date()): string {
  return new Date(now.getTime() + RECHECK_DAYS[verdict] * 24 * 60 * 60 * 1000).toISOString();
}

// Does this place need a paid Details call?
//   - never checked, or due for a re-check: yes
//   - refresh=true (an explicit, by-hand refresh): yes
//   - discovery (needsRow=true) and a PASS with no row id of ours: yes, so
//     the place gets its hotels/restaurants row (live search records FAIL
//     only, but a PASS without a row id can come from an older check)
//   - otherwise no
export function needsPaidCheck(
  check: PlaceCheck | undefined,
  opts: { now?: Date; refresh?: boolean; needsRow?: boolean } = {},
): boolean {
  if (opts.refresh) return true;
  if (!check) return true;
  const now = opts.now ?? new Date();
  if (new Date(check.recheck_after).getTime() <= now.getTime()) return true;
  if (opts.needsRow && check.verdict === 'pass' && !check.row_id) return true;
  return false;
}

// Loads the registry rows for these place IDs. Fails open: if the lookup
// fails, the caller pays as it did before this change (the monthly budget
// guard still applies), rather than losing a run.
export async function loadPlaceChecks(supabase: any, placeIds: string[]): Promise<Map<string, PlaceCheck>> {
  const out = new Map<string, PlaceCheck>();
  const ids = [...new Set(placeIds.filter(Boolean))];
  for (let i = 0; i < ids.length; i += 100) {
    try {
      const { data, error } = await supabase
        .from('place_checks')
        .select('place_id, kind, verdict, allergens, row_id, checked_at, recheck_after, check_count')
        .in('place_id', ids.slice(i, i + 100));
      if (error) {
        console.log('⚠️ place_checks lookup failed, paying as before:', error.message);
        return new Map();
      }
      for (const row of data || []) out.set(row.place_id, row as PlaceCheck);
    } catch (err) {
      console.log('⚠️ place_checks lookup threw, paying as before:', err);
      return new Map();
    }
  }
  return out;
}

export interface CheckRecord {
  placeId: string;
  kind: PlaceKind;
  city?: string | null;
  country?: string | null;
  verdict: Verdict;
  allergens?: string[];
  rowId?: string | null;
  reviewsSeen: number;
  checkedBy: string;
}

// The row written for one paid check. Keeps an earlier row id when this
// check has none (live search doesn't know our row ids).
export function buildCheckRow(rec: CheckRecord, previous: PlaceCheck | undefined, now: Date = new Date()) {
  return {
    place_id: rec.placeId,
    kind: rec.kind,
    city: rec.city ?? null,
    country: rec.country ?? null,
    verdict: rec.verdict,
    allergens: rec.allergens ?? [],
    row_id: rec.rowId ?? previous?.row_id ?? null,
    reviews_seen: rec.reviewsSeen,
    checked_by: rec.checkedBy,
    checked_at: now.toISOString(),
    recheck_after: recheckAfter(rec.verdict, now),
    check_count: (previous?.check_count ?? 0) + 1,
  };
}

// Best-effort: a failed write never fails the search or the run.
export async function recordPlaceCheck(supabase: any, rec: CheckRecord, previous?: PlaceCheck): Promise<void> {
  try {
    const { error } = await supabase
      .from('place_checks')
      .upsert(buildCheckRow(rec, previous), { onConflict: 'place_id' });
    if (error) console.log('⚠️ place_checks write failed:', error.message);
  } catch (err) {
    console.log('⚠️ place_checks write threw:', err);
  }
}
