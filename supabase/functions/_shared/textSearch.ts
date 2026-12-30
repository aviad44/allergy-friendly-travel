// Text Search for discovery: place IDs only, from Places API (New) (2026-12-30).
//
// The legacy Text Search bills Contact and Atmosphere Data on every results
// page (each page is a request, up to 3 per query), most of the Google bill.
// A Text Search (New) request whose field mask asks only for place IDs is the
// "Text Search Essentials (IDs Only)" SKU: no charge and no monthly cap
// (Google Maps Platform price list, checked 2026-12-30). Everything else a
// discovery run needs (name, address, location, reviews) comes from the
// legacy Place Details call it already pays for, where name, address and
// location are Basic Data with no extra charge. Known places are skipped with
// place_checks before any Details call, so a known place now costs nothing.
//
// If the New API refuses the request (not enabled for the project, or the key
// restricted to the legacy API), the search falls back to the legacy Text
// Search, as before, and every legacy page is counted as a billed call.
//
// No imports, so the Edge Functions and the Node test
// (scripts/test-text-search.mjs) use this same file.

export const NEW_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
// IDs only. Adding any place field here (displayName, formattedAddress...)
// moves every request to a paid SKU.
export const ID_ONLY_FIELD_MASK = 'places.id,nextPageToken';
export const MAX_PAGES = 3;

export interface FoundPlace {
  place_id: string;
  // Only from the legacy fallback, where the address comes with the result.
  formatted_address?: string;
}

export interface TextSearchOutcome {
  places: FoundPlace[];
  api: 'new' | 'legacy';
  // Requests Google bills (legacy pages). ID-only New requests are free.
  billedCalls: number;
  freeCalls: number;
  // Why the New API wasn't used, when it fell back.
  fallbackReason?: string;
}

type FetchLike = (url: string, init?: any) => Promise<any>;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function searchNew(query: string, apiKey: string, type: string, fetchImpl: FetchLike) {
  const ids: string[] = [];
  let calls = 0;
  let pageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchImpl(NEW_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': ID_ONLY_FIELD_MASK },
      body: JSON.stringify({ textQuery: query, includedType: type, languageCode: 'en', pageSize: 20, ...(pageToken ? { pageToken } : {}) }),
    });
    calls++;
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return { ids, calls, error: `HTTP ${res.status}: ${String(body).slice(0, 200)}` };
    }
    const data = await res.json();
    for (const p of data.places || []) if (p?.id) ids.push(p.id);
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return { ids, calls, error: undefined as string | undefined };
}

async function searchLegacy(query: string, apiKey: string, type: string, fetchImpl: FetchLike, pageDelayMs: number) {
  const baseUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=${type}&language=en&key=${apiKey}`;
  const places: FoundPlace[] = [];
  let calls = 0;
  let nextPageToken: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchImpl(nextPageToken ? `${baseUrl}&pagetoken=${nextPageToken}` : baseUrl);
    calls++; // every page is a billed request
    const data = await res.json();
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      console.error(`Legacy Text Search failed: ${data.status}`);
      break;
    }
    for (const r of data.results || []) if (r?.place_id) places.push({ place_id: r.place_id, formatted_address: r.formatted_address });
    nextPageToken = data.next_page_token;
    if (!nextPageToken) break;
    // A freshly issued legacy next_page_token isn't valid for a few seconds.
    await wait(pageDelayMs);
  }
  return { places, calls };
}

export async function searchPlaceIds(
  query: string,
  apiKey: string,
  type: 'lodging' | 'restaurant',
  opts: { fetchImpl?: FetchLike; legacyPageDelayMs?: number } = {},
): Promise<TextSearchOutcome> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  let newResult: Awaited<ReturnType<typeof searchNew>> | null = null;
  try {
    newResult = await searchNew(query, apiKey, type, fetchImpl);
  } catch (err) {
    newResult = { ids: [], calls: 1, error: String((err as any)?.message || err).slice(0, 200) };
  }
  // A page that failed after an earlier one worked keeps what it has.
  if (!newResult.error || newResult.ids.length > 0) {
    return { places: newResult.ids.map((id) => ({ place_id: id })), api: 'new', billedCalls: 0, freeCalls: newResult.calls };
  }
  console.log(`Text Search (New) unavailable, using the legacy search: ${newResult.error}`);
  const legacy = await searchLegacy(query, apiKey, type, fetchImpl, opts.legacyPageDelayMs ?? 2000);
  return { places: legacy.places, api: 'legacy', billedCalls: legacy.calls, freeCalls: 0, fallbackReason: newResult.error };
}
