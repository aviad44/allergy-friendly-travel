// Offline test for the Rome Celiac Shortlist pilot (supabase/functions/trip-plan).
//   node --experimental-strip-types scripts/test-trip-pilot.mjs
// FICTITIOUS DATA ONLY: invented places, invented reviews, invented travelers,
// an in-memory store and a fake mailer that records instead of sending. Nothing
// here touches Supabase, Resend or a payment provider.
import assert from 'node:assert/strict';
import { handle } from '../supabase/functions/trip-plan/handler.ts';
import { assessCoverage, PILOT } from '../supabase/functions/trip-plan/pilot.ts';

const SECRET = 'test-secret';
const PAY = 'https://pay.example.test/rome-shortlist';
const DASH = 'https://dashboard.example.test/trip_plan_requests';

// ---- fictitious places ----
const POSITIVE_REVIEWS = [
  'The staff brought me gluten free bread and croissants every morning at breakfast.',
  'They had a full gluten-free menu and the waiter knew exactly what celiac means.',
  'Gluten free pasta was available and it was delicious.',
];
const WARNING_REVIEW = 'They had gluten free bread but it was toasted in the same toaster as regular bread.';
let n = 0;
function place(kind, reviews, lat = 41.899, lng = 12.477) {
  n += 1;
  return {
    id: `fake-${kind}-${n}`,
    name: `Fictitious ${kind} ${n}`,
    address: `Via Finta ${n}, 00186 Roma RM, Italy`,
    latitude: lat,
    longitude: lng,
    booking_url: null,
    sources: reviews.map((snippet, i) => ({
      snippet,
      source_type: 'google',
      source_url: `https://maps.example.test/${kind}-${n}-${i}`,
    })),
  };
}
const positive = (kind, i) => place(kind, [POSITIVE_REVIEWS[i % POSITIVE_REVIEWS.length]]);
const warningOnly = (kind) => place(kind, [WARNING_REVIEW]);
const many = (count, f) => Array.from({ length: count }, (_, i) => f(i));

const DATASETS = {
  full: { hotels: many(3, (i) => positive('hotel', i)), restaurants: many(6, (i) => positive('restaurant', i)) },
  short: { hotels: many(2, (i) => positive('hotel', i)), restaurants: many(4, (i) => positive('restaurant', i)) },
  warnings: { hotels: many(3, () => warningOnly('hotel')), restaurants: many(6, () => warningOnly('restaurant')) },
  // 2 real hotels + 1 warning-only hotel, 4 real restaurants + 2 warning-only: still not enough.
  mixed: {
    hotels: [...many(2, (i) => positive('hotel', i)), warningOnly('hotel')],
    restaurants: [...many(4, (i) => positive('restaurant', i)), ...many(2, () => warningOnly('restaurant'))],
  },
};

// ---- in-memory store + recording mailer ----
function setup(dataset, { paid = 0 } = {}) {
  const rows = [];
  for (let i = 0; i < paid; i++) rows.push({ id: `paid-${i}`, pilot: PILOT.id, status: 'paid', paid_at: '2026-12-01T00:00:00Z', created_at: '2026-12-01T00:00:00Z' });
  let seq = 0;
  const repo = {
    async countSince(iso) { return rows.filter((r) => r.created_at >= iso).length; },
    async countByEmailSince(email, iso) { return rows.filter((r) => r.contact_email === email && r.created_at >= iso).length; },
    async paidCount() { return rows.filter((r) => ['paid', 'drafted', 'delivered', 'followed_up'].includes(r.status)).length; },
    async insert(row) {
      seq += 1;
      const id = `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`;
      rows.push({ ...row, id, status: 'new', created_at: new Date().toISOString(), view_token: crypto.randomUUID() });
      return { id };
    },
    async remove(id) { rows.splice(rows.findIndex((r) => r.id === id), 1); },
    async get(id) { return rows.find((r) => r.id === id) ?? null; },
    async getByToken(t) { return rows.find((r) => r.view_token === t) ?? null; },
    async update(id, patch, from) {
      const r = rows.find((x) => x.id === id);
      if (!r || (from && !from.includes(r.status))) return false;
      Object.assign(r, patch);
      return true;
    },
    async loadRome() { return DATASETS[dataset]; },
    async pilotRows() { return rows.filter((r) => r.pilot === PILOT.id); },
    async dueFollowups() { return []; },
  };
  const sent = [];
  const mailer = { owner: 'owner@example.test', async send(to, subject, paras) { sent.push({ to, subject, text: paras.join('\n') }); } };
  const deps = { repo, mailer, cronSecret: SECRET, dashboardUrl: DASH, paymentUrl: PAY, pilotOpen: true, now: () => new Date(), log: () => {} };
  const call = async (body, owner = false) => {
    const res = await handle(new Request('https://fn.example.test/trip-plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(owner ? { 'x-cron-secret': SECRET } : {}) },
      body: JSON.stringify(body),
    }), deps);
    return { status: res.status, body: await res.json() };
  };
  return { rows, sent, call, deps };
}

const TRAVELER = {
  action: 'submit',
  contact_name: 'Testa Fictitious',
  contact_email: 'testa.fictitious@example.test',
  destination: 'Rome',
  start_date: '2027-04-10',
  end_date: '2027-04-15',
  lodging_area: 'centro',
  budget: '150_300',
  adults: 2,
  children_count: 1,
  consent: true,
  source: 'rome-guide',
};
const SENSITIVE = [TRAVELER.contact_name, 'Testa', TRAVELER.contact_email, 'Rome', 'Roma', '2027-04', 'celiac', 'coeliac', 'gluten', 'centro', '150', 'child', 'adult'];
const hasPaymentLink = (sent) => sent.some((m) => m.text.includes(PAY));

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push(`PASS  ${name}`);
  } catch (e) {
    results.push(`FAIL  ${name}\n      ${e.message.split('\n')[0]}`);
    process.exitCode = 1;
  }
}

await test('Rome request with 3 hotels + 6 restaurants waits for manual approval (no link at submit)', async () => {
  const t = setup('full');
  const r = await t.call(TRAVELER);
  assert.equal(r.status, 200);
  assert.equal(r.body.in_scope, true);
  const row = t.rows.at(-1);
  assert.equal(row.status, 'new');
  assert.equal(row.coverage.eligible, true);
  assert.equal(row.coverage.supporting_hotels, 3);
  assert.equal(row.coverage.supporting_restaurants, 6);
  assert.equal(hasPaymentLink(t.sent), false, 'no payment link before the owner approves');
  assert.equal(t.sent.length, 2, 'one receipt to the traveler, one note to the owner');
});

await test('Only the owner can send the payment link: quote without the secret is refused', async () => {
  const t = setup('full');
  await t.call(TRAVELER);
  const r = await t.call({ action: 'quote', id: t.rows.at(-1).id });
  assert.equal(r.status, 401);
  assert.equal(hasPaymentLink(t.sent), false);
});

await test('Owner approval (quote with the secret) on a 3+6 Rome request sends the $19 link', async () => {
  const t = setup('full');
  await t.call(TRAVELER);
  const r = await t.call({ action: 'quote', id: t.rows.at(-1).id }, true);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(t.rows.at(-1).status, 'quoted');
  assert.equal(t.rows.at(-1).price_amount, 19);
  assert.equal(hasPaymentLink(t.sent), true);
});

for (const [dataset, label] of [['short', '2 hotels + 4 restaurants'], ['warnings', 'warning-only reviews'], ['mixed', '2+4 supporting plus warning-only places']]) {
  await test(`${label}: not eligible, and even the owner cannot send a link`, async () => {
    const t = setup(dataset);
    await t.call(TRAVELER);
    const row = t.rows.at(-1);
    assert.equal(row.coverage.eligible, false);
    if (dataset === 'warnings') {
      assert.equal(row.coverage.supporting_hotels, 0);
      assert.equal(row.coverage.supporting_restaurants, 0);
      assert.equal(row.coverage.warning_only_hotels, 3);
    }
    const q = await t.call({ action: 'quote', id: row.id }, true);
    assert.equal(q.status, 409);
    assert.equal(q.body.code, 'not_enough_matches');
    const d = await t.call({ action: 'decline', id: row.id }, true);
    assert.equal(d.status, 200);
    assert.equal(row.status, 'declined');
    assert.equal(hasPaymentLink(t.sent), false);
  });
}

await test('Another destination: declined automatically, no payment offered, quote refused', async () => {
  const t = setup('full');
  const r = await t.call({ ...TRAVELER, destination: 'Paris', lodging_area: undefined });
  assert.equal(r.body.in_scope, false);
  const row = t.rows.at(-1);
  assert.equal(row.status, 'declined');
  assert.equal(row.declined_reason, 'out_of_scope');
  const receipt = t.sent.find((m) => m.to === TRAVELER.contact_email);
  assert.match(receipt.text, /only covers Rome/);
  assert.doesNotMatch(receipt.text, /payment link|\$19|pay/i);
  const q = await t.call({ action: 'quote', id: row.id }, true);
  assert.equal(q.status, 409);
  assert.equal(hasPaymentLink(t.sent), false);
});

await test('Owner notification email carries only the request id and the protected-dashboard link', async () => {
  const t = setup('full');
  await t.call(TRAVELER);
  const note = t.sent.find((m) => m.to === 'owner@example.test');
  assert.ok(note.text.includes(t.rows.at(-1).id));
  assert.ok(note.text.includes(DASH));
  for (const s of SENSITIVE) assert.ok(!`${note.subject}\n${note.text}`.toLowerCase().includes(s.toLowerCase()), `owner email leaks "${s}"`);
});

await test('Traveler receipt does not repeat form details back', async () => {
  const t = setup('full');
  await t.call(TRAVELER);
  const receipt = t.sent.find((m) => m.to === TRAVELER.contact_email);
  for (const s of [TRAVELER.contact_email, '2027-04', 'centro', '150']) assert.ok(!receipt.text.includes(s), `receipt repeats "${s}"`);
});

await test('Owner "list" (printed in a public Actions summary) has counts only, no personal details', async () => {
  const t = setup('full');
  await t.call(TRAVELER);
  await t.call({ action: 'log_time', id: t.rows.at(-1).id, minutes_review: 12, minutes_prep: 0, minutes_correspondence: 5 }, true);
  const r = await t.call({ action: 'list' }, true);
  const text = JSON.stringify(r.body).toLowerCase();
  // "rome" appears in the pilot's own name (rome-celiac-2026, from_rome_guide); everything else must not.
  for (const s of SENSITIVE.filter((x) => !['Rome', 'Roma', 'celiac'].includes(x))) assert.ok(!text.includes(s.toLowerCase()), `list leaks "${s}"`);
  assert.equal(r.body.requests, 1);
  assert.equal(r.body.from_rome_guide, 1);
  assert.ok(!text.includes('testa') && !text.includes('example.test') && !text.includes('2027'), 'no name, email or dates');
  assert.deepEqual(r.body.minutes, { review: 12, prep: 0, correspondence: 5 });
});

await test('After 3 paid orders the pilot stops: no new requests, no more links', async () => {
  const t = setup('full', { paid: 3 });
  const s = await t.call({ action: 'pilot_status' });
  assert.equal(s.body.open, false);
  const r = await t.call(TRAVELER);
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'pilot_full');
  assert.equal(t.sent.length, 0);
});

await test('A request that came in before the pilot filled cannot be quoted once 3 are paid', async () => {
  const t = setup('full', { paid: 2 });
  await t.call(TRAVELER);
  const id = t.rows.at(-1).id;
  t.rows.push({ id: 'paid-x', pilot: PILOT.id, status: 'paid', paid_at: '2026-12-02T00:00:00Z', created_at: '2026-12-02T00:00:00Z' });
  const q = await t.call({ action: 'quote', id }, true);
  assert.equal(q.body.code, 'pilot_full');
  assert.equal(hasPaymentLink(t.sent), false);
});

await test('The draft holds 3 hotels + 6 restaurants with quote, what it does not confirm, and questions', async () => {
  const t = setup('full');
  await t.call(TRAVELER);
  const id = t.rows.at(-1).id;
  await t.call({ action: 'quote', id }, true);
  await t.call({ action: 'mark_paid', id, payment_ref: 'TEST-1' }, true);
  const d = await t.call({ action: 'draft', id }, true);
  assert.equal(d.status, 200, JSON.stringify(d.body));
  const plan = t.rows.at(-1).plan;
  assert.equal(plan.hotels.length, 3);
  assert.equal(plan.restaurants.length, 6);
  for (const p of [...plan.hotels, ...plan.restaurants]) {
    assert.ok(p.quotes.length >= 1 && p.notConfirmed && p.askBeforeBooking.length >= 1 && Array.isArray(p.warnings));
  }
  const del = await t.call({ action: 'deliver', id }, true);
  assert.equal(del.body.code, 'draft_markers_left', 'cannot deliver an unedited draft');
});

await test('Coverage ignores places outside Rome even if filed under Rome', async () => {
  const outside = { ...positive('hotel', 0), address: 'Viale Fittizio 1, 48015 Milano Marittima RA, Italy' };
  const c = assessCoverage('Rome', [outside, ...DATASETS.short.hotels], DATASETS.full.restaurants);
  assert.equal(c.supporting_hotels, 2);
  assert.equal(c.eligible, false);
});

await test('Form validation: no consent or a bad email is rejected and nothing is stored', async () => {
  const t = setup('full');
  assert.equal((await t.call({ ...TRAVELER, consent: false })).status, 400);
  assert.equal((await t.call({ ...TRAVELER, contact_email: 'nope' })).status, 400);
  assert.equal(t.rows.length, 0);
});

console.log(results.join('\n'));
console.log(process.exitCode ? '\nSome tests failed.' : `\nAll ${results.length} tests passed (fictitious data only).`);
