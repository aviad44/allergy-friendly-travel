// Offline test for the "Support the project" pilot (docs/support-offer-pilot.md), 2027-01-02.
//   node --experimental-strip-types scripts/test-support-offer.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SUPPORT_DEFAULT_AMOUNT, SUPPORT_TIERS, isAllowedSandboxUrl, isAllowedSupportUrl, isPreviewHost, isSupportOfferLive, supportOfferButtons,
} from '../src/constants/supportOffer.ts';

// Shown on PR previews and local dev only while no live link is set.
for (const h of ['pr-201--allergy-free-travel.netlify.app', 'localhost', '127.0.0.1']) assert.equal(isPreviewHost(h), true, h);
for (const h of ['www.allergy-free-travel.com', 'allergy-free-travel.com', 'allergy-free-travel.netlify.app', 'pr-1--x.netlify.app.evil.com', ''])
  assert.equal(isPreviewHost(h), false, h);

// Only a provider's own https page, with nothing appended.
for (const u of ['https://www.paypal.com/ncp/payment/ABC123', 'https://ko-fi.com/allergyfreetravel', 'https://buymeacoffee.com/allergyfreetravel'])
  assert.equal(isAllowedSupportUrl(u), true, u);
for (const u of ['', 'http://www.paypal.com/ncp/payment/ABC', 'https://paypal.com.evil.com/x', 'https://www.paypal.com/ncp/payment/ABC?allergies=peanuts',
  'https://example.com/pay', 'javascript:alert(1)', 'https://user:pw@ko-fi.com/x', 'https://www.sandbox.paypal.com/ncp/payment/ABC'])
  assert.equal(isAllowedSupportUrl(u), false, u);
assert.equal(isAllowedSandboxUrl('https://www.sandbox.paypal.com/ncp/payment/ABC123'), true);
for (const u of ['https://www.paypal.com/ncp/payment/ABC', 'https://sandbox.paypal.com.evil.com/x', 'https://www.sandbox.paypal.com/x?a=1'])
  assert.equal(isAllowedSandboxUrl(u), false, u);

// Three amounts, $5 the default; committed links must be empty or allowed.
assert.deepEqual(SUPPORT_TIERS.map((t) => t.amount), [5, 10, 20]);
assert.equal(SUPPORT_DEFAULT_AMOUNT, 5);
for (const t of SUPPORT_TIERS) {
  assert.ok(t.url === '' || isAllowedSupportUrl(t.url), `url for $${t.amount}`);
  assert.ok(t.sandboxUrl === '' || isAllowedSandboxUrl(t.sandboxUrl), `sandboxUrl for $${t.amount}`);
}

const live = 'https://www.paypal.com/ncp/payment/';
const sb = 'https://www.sandbox.paypal.com/ncp/payment/';
const none = [{ amount: 5, url: '', sandboxUrl: '' }, { amount: 10, url: '', sandboxUrl: '' }, { amount: 20, url: '', sandboxUrl: '' }];
// Production with no links: nothing. Preview: three placeholders.
assert.deepEqual(supportOfferButtons(none, false), []);
assert.deepEqual(supportOfferButtons(none, true).map((b) => [b.amount, b.href]), [[5, ''], [10, ''], [20, '']]);
// Preview with sandbox links: the sandbox links, never on production.
const withSb = none.map((t) => ({ ...t, sandboxUrl: sb + t.amount }));
assert.deepEqual(supportOfferButtons(withSb, true).map((b) => b.href), [sb + 5, sb + 10, sb + 20]);
assert.deepEqual(supportOfferButtons(withSb, false), [], 'sandbox never on production');
// Live only when $5 has a link; an amount without a link is left out.
const only10 = none.map((t) => (t.amount === 10 ? { ...t, url: live + 10 } : t));
assert.equal(isSupportOfferLive(only10), false);
assert.deepEqual(supportOfferButtons(only10, false), []);
const fiveAndTwenty = none.map((t) => (t.amount !== 10 ? { ...t, url: live + t.amount, sandboxUrl: sb + t.amount } : t));
assert.equal(isSupportOfferLive(fiveAndTwenty), true);
assert.deepEqual(supportOfferButtons(fiveAndTwenty, true).map((b) => [b.amount, b.href]), [[5, live + 5], [20, live + 20]]);

// Wording: "support"/"contribution", never a donation; the click event carries
// the amount tier only; the links never send the referrer.
const src = readFileSync(new URL('../src/components/allergy-card/components/SupportOffer.tsx', import.meta.url), 'utf8');
assert.ok(!/donat|charity|tax/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no donation/charity/tax wording in the offer');
assert.ok(src.includes('Optional. Your allergy card is always free.'));
assert.ok(src.includes('rel="noopener noreferrer"'));
assert.match(src, /trackGAEventOncePerSession\(SUPPORT_OFFER_EVENTS\.view\)/);
assert.match(src, /trackGAEventOncePerSession\(SUPPORT_OFFER_EVENTS\.click, \{ amount_tier: String\(amount\) \}\)/);

// The download signal carries the format only.
const signal = readFileSync(new URL('../src/utils/cardDownloadSignal.ts', import.meta.url), 'utf8');
assert.match(signal, /detail: \{ format \}/);
console.log('ok: support offer');
