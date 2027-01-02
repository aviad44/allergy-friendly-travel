// Offline test: the checked-place registry decides when a Google Places
// Details call is paid for (supabase/functions/_shared/placeChecks.ts).
//   node --experimental-strip-types scripts/test-place-checks.mjs
import assert from 'node:assert/strict';
import {
  needsPaidCheck, recheckAfter, buildCheckRow, loadPlaceChecks, recordPlaceCheck,
  REVIEW_FIELDS, WEBSITE_FIELDS, RECHECK_DAYS,
} from '../supabase/functions/_shared/placeChecks.ts';

const now = new Date('2026-12-30T12:00:00Z');
const day = 24 * 60 * 60 * 1000;
const check = (over = {}) => ({
  place_id: 'ChIJ_test', kind: 'hotel', verdict: 'fail', allergens: [], row_id: null,
  checked_at: new Date(now.getTime() - 10 * day).toISOString(),
  recheck_after: new Date(now.getTime() + 170 * day).toISOString(), check_count: 1, ...over,
});

// Minimum fields: reviews (the quote, with its author) + url (Basic, free). No website in the scan.
assert.equal(REVIEW_FIELDS, 'reviews,url');
assert.ok(!REVIEW_FIELDS.includes('website'));
assert.equal(WEBSITE_FIELDS, 'website');

// Never checked: pay.
assert.equal(needsPaidCheck(undefined, { now }), true);
// Checked, FAIL, not due: no charge.
assert.equal(needsPaidCheck(check(), { now }), false);
// Due again: pay.
assert.equal(needsPaidCheck(check({ recheck_after: new Date(now.getTime() - 1).toISOString() }), { now }), true);
// Explicit refresh: pay.
assert.equal(needsPaidCheck(check(), { now, refresh: true }), true);
// PASS with our row id: discovery skips it.
assert.equal(needsPaidCheck(check({ verdict: 'pass', row_id: '00000000-0000-0000-0000-000000000001' }), { now, needsRow: true }), false);
// PASS without a row id: discovery pays once, to create our row.
assert.equal(needsPaidCheck(check({ verdict: 'pass', row_id: null }), { now, needsRow: true }), true);
// ...but live search doesn't need a row.
assert.equal(needsPaidCheck(check({ verdict: 'pass', row_id: null }), { now }), false);

// Re-check windows.
assert.equal(new Date(recheckAfter('fail', now)).getTime() - now.getTime(), RECHECK_DAYS.fail * day);
assert.equal(new Date(recheckAfter('hold', now)).getTime() - now.getTime(), 30 * day);

// The stored row holds only the place ID and our own data, never Google content.
const row = buildCheckRow({
  placeId: 'ChIJ_x', kind: 'restaurant', city: 'Las Palmas', country: 'Spain', verdict: 'pass',
  allergens: ['gluten'], rowId: 'r1', reviewsSeen: 5, checkedBy: 'content-pipeline',
}, undefined, now);
assert.deepEqual(Object.keys(row).sort(), [
  'allergens', 'check_count', 'checked_at', 'checked_by', 'city', 'country', 'kind', 'place_id',
  'recheck_after', 'reviews_seen', 'row_id', 'verdict',
]);
assert.equal(row.check_count, 1);
// A later check without a row id keeps the earlier row id and counts up.
const again = buildCheckRow({ placeId: 'ChIJ_x', kind: 'restaurant', verdict: 'fail', reviewsSeen: 5, checkedBy: 'restaurants-search' },
  { ...check(), row_id: 'r1', check_count: 2 }, now);
assert.equal(again.row_id, 'r1');
assert.equal(again.check_count, 3);

// Lookup fails open (pay as before) and chunks long lists.
const failing = { from: () => ({ select: () => ({ in: async () => ({ data: null, error: { message: 'down' } }) }) }) };
assert.equal((await loadPlaceChecks(failing, ['a', 'b'])).size, 0);
const calls = [];
const ok = { from: () => ({ select: () => ({ in: async (_c, ids) => { calls.push(ids.length); return { data: ids.map((id) => check({ place_id: id })), error: null }; } }) }) };
const ids = Array.from({ length: 150 }, (_, i) => `p${i}`);
const got = await loadPlaceChecks(ok, [...ids, 'p1', '']);
assert.equal(got.size, 150);
assert.deepEqual(calls, [100, 50]);
// A failed write doesn't throw.
const throwing = { from: () => { throw new Error('x'); } };
await recordPlaceCheck(throwing, { placeId: 'a', kind: 'hotel', verdict: 'fail', reviewsSeen: 0, checkedBy: 't' });

console.log('place-checks: all cases pass');
