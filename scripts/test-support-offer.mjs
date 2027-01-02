// Offline test for the "Support the project" pilot (docs/support-offer-pilot.md), 2027-01-02.
//   node --experimental-strip-types scripts/test-support-offer.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SUPPORT_OFFER_SANDBOX_URL, SUPPORT_OFFER_URL, isAllowedSandboxUrl, isAllowedSupportUrl, isPreviewHost } from '../src/constants/supportOffer.ts';

// Shown on PR previews and local dev only while no provider link is set.
for (const h of ['pr-201--allergy-free-travel.netlify.app', 'localhost', '127.0.0.1']) assert.equal(isPreviewHost(h), true, h);
for (const h of ['www.allergy-free-travel.com', 'allergy-free-travel.com', 'allergy-free-travel.netlify.app', 'pr-1--x.netlify.app.evil.com', ''])
  assert.equal(isPreviewHost(h), false, h);

// Only a provider's own https page, with nothing appended.
for (const u of ['https://www.paypal.com/ncp/payment/ABC123', 'https://ko-fi.com/allergyfreetravel', 'https://buymeacoffee.com/allergyfreetravel'])
  assert.equal(isAllowedSupportUrl(u), true, u);
for (const u of ['', 'http://www.paypal.com/ncp/payment/ABC', 'https://paypal.com.evil.com/x', 'https://www.paypal.com/ncp/payment/ABC?allergies=peanuts',
  'https://example.com/pay', 'javascript:alert(1)', 'https://user:pw@ko-fi.com/x'])
  assert.equal(isAllowedSupportUrl(u), false, u);

// Whatever is committed must be empty (pilot off) or an allowed link.
assert.ok(SUPPORT_OFFER_URL === '' || isAllowedSupportUrl(SUPPORT_OFFER_URL), 'SUPPORT_OFFER_URL must be empty or a provider page');

// The sandbox link is PayPal's sandbox only, and never counts as a live link.
assert.equal(isAllowedSandboxUrl('https://www.sandbox.paypal.com/ncp/payment/ABC123'), true);
assert.equal(isAllowedSupportUrl('https://www.sandbox.paypal.com/ncp/payment/ABC123'), false);
for (const u of ['https://www.paypal.com/ncp/payment/ABC', 'https://sandbox.paypal.com.evil.com/x', 'https://www.sandbox.paypal.com/x?a=1'])
  assert.equal(isAllowedSandboxUrl(u), false, u);
assert.ok(SUPPORT_OFFER_SANDBOX_URL === '' || isAllowedSandboxUrl(SUPPORT_OFFER_SANDBOX_URL), 'SUPPORT_OFFER_SANDBOX_URL must be empty or a PayPal sandbox page');

// The offer's wording and links: "support"/"contribution", never a donation;
// the events carry no parameters; the link never sends the referrer.
const src = readFileSync(new URL('../src/components/allergy-card/components/SupportOffer.tsx', import.meta.url), 'utf8');
assert.ok(!/donat|charity|tax/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no donation/charity/tax wording in the offer');
assert.ok(src.includes('Optional. Your allergy card is always free.'));
assert.ok(src.includes('rel="noopener noreferrer"'));
assert.match(src, /trackGAEventOncePerSession\(SUPPORT_OFFER_EVENTS\.view\)/);
assert.match(src, /trackGAEventOncePerSession\(SUPPORT_OFFER_EVENTS\.click\)/);

// The download signal carries the format only.
const signal = readFileSync(new URL('../src/utils/cardDownloadSignal.ts', import.meta.url), 'utf8');
assert.match(signal, /detail: \{ format \}/);
console.log('ok: support offer');
