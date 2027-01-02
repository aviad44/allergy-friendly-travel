// Offline test: discovery's Text Search asks Places API (New) for place IDs
// only (free), and counts every legacy page when it has to fall back
// (supabase/functions/_shared/textSearch.ts).
//   node --experimental-strip-types scripts/test-text-search.mjs
import assert from 'node:assert/strict';
import { searchPlaceIds, ID_ONLY_FIELD_MASK, NEW_TEXT_SEARCH_URL } from '../supabase/functions/_shared/textSearch.ts';
import { DISCOVERY_DETAILS_FIELDS } from '../supabase/functions/_shared/placeChecks.ts';

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) });

// The field mask asks for IDs (and the page token) only: anything more is billed.
assert.equal(ID_ONLY_FIELD_MASK, 'places.id,nextPageToken');
// Details gets name/address/location (Basic Data) and still no website.
assert.equal(DISCOVERY_DETAILS_FIELDS, 'reviews,url,name,formatted_address,geometry');
assert.ok(!DISCOVERY_DETAILS_FIELDS.includes('website'));

// New API, 3 pages: 0 billed, 3 free, all IDs kept in order.
{
  const calls = [];
  const pages = [
    { places: [{ id: 'a' }, { id: 'b' }], nextPageToken: 't1' },
    { places: [{ id: 'c' }], nextPageToken: 't2' },
    { places: [{ id: 'd' }], nextPageToken: 't3' },
  ];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return json(200, pages[calls.length - 1]); };
  const out = await searchPlaceIds('gluten free hotel Valletta', 'KEY', 'lodging', { fetchImpl });
  assert.equal(out.api, 'new');
  assert.equal(out.billedCalls, 0);
  assert.equal(out.freeCalls, 3);
  assert.deepEqual(out.places.map((p) => p.place_id), ['a', 'b', 'c', 'd']);
  assert.equal(calls.length, 3, 'stops at 3 pages');
  assert.equal(calls[0].url, NEW_TEXT_SEARCH_URL);
  assert.equal(calls[0].init.headers['X-Goog-FieldMask'], ID_ONLY_FIELD_MASK);
  const body0 = JSON.parse(calls[0].init.body);
  assert.equal(body0.includedType, 'lodging');
  assert.equal(body0.pageToken, undefined);
  assert.equal(JSON.parse(calls[1].init.body).pageToken, 't1');
}

// New API refused (not enabled for the key): legacy fallback, every page billed.
{
  let n = 0;
  const fetchImpl = async (url) => {
    n++;
    if (url === NEW_TEXT_SEARCH_URL) return json(403, { error: { status: 'PERMISSION_DENIED' } });
    if (!url.includes('pagetoken')) return json(200, { status: 'OK', results: [{ place_id: 'x', formatted_address: 'Valletta, Malta' }], next_page_token: 'p2' });
    return json(200, { status: 'OK', results: [{ place_id: 'y', formatted_address: 'Athens, GA 30601, USA' }] });
  };
  const out = await searchPlaceIds('allergy friendly restaurants in Valletta', 'KEY', 'restaurant', { fetchImpl, legacyPageDelayMs: 0 });
  assert.equal(out.api, 'legacy');
  assert.equal(out.billedCalls, 2, 'both legacy pages are billed');
  assert.equal(out.freeCalls, 0);
  assert.match(out.fallbackReason, /403/);
  assert.deepEqual(out.places, [
    { place_id: 'x', formatted_address: 'Valletta, Malta' },
    { place_id: 'y', formatted_address: 'Athens, GA 30601, USA' },
  ]);
  assert.equal(n, 3);
}

// New API: zero results is a normal answer, not a fallback.
{
  const out = await searchPlaceIds('celiac friendly hotel Nowhere', 'KEY', 'lodging', { fetchImpl: async () => json(200, {}) });
  assert.equal(out.api, 'new');
  assert.equal(out.places.length, 0);
  assert.equal(out.billedCalls, 0);
}

// A later New page failing keeps the IDs already found (no paid fallback).
{
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? json(200, { places: [{ id: 'a' }], nextPageToken: 't' }) : json(500, {}));
  const out = await searchPlaceIds('q', 'KEY', 'lodging', { fetchImpl });
  assert.equal(out.api, 'new');
  assert.deepEqual(out.places.map((p) => p.place_id), ['a']);
  assert.equal(out.billedCalls, 0);
}

// Network error on the New API: legacy fallback.
{
  const fetchImpl = async (url) => {
    if (url === NEW_TEXT_SEARCH_URL) throw new Error('connection reset');
    return json(200, { status: 'ZERO_RESULTS', results: [] });
  };
  const out = await searchPlaceIds('q', 'KEY', 'lodging', { fetchImpl, legacyPageDelayMs: 0 });
  assert.equal(out.api, 'legacy');
  assert.equal(out.billedCalls, 1);
}

console.log('text search tests passed');
