# "Support the project" pilot: a voluntary one-time contribution after the allergy card

Owner's request, 2027-01-02. Goal: the first real payment from a visitor who
chose to pay for value they already got, with no ad spend, no monthly cost
and no harm to trust. Small, quick and reversible.

## What the visitor sees

1. They make and download the allergy card exactly as today (free, every
   language and format, no signup).
2. Only after a PDF or PNG was handed to the browser (the existing download
   functions resolve `true`), a small box appears inside `CardThankYou`,
   after the matched guide links and before the newsletter form.
3. At most once per browser session (`sessionStorage` key
   `aft_support_offer_shown`): a second download, a re-mount or a reload in
   the same tab doesn't show it again. Never a popup, never blocks anything,
   never a subscription.

Amounts (owner, 2027-01-02): three buttons, $5 highlighted as the default
("Support the project · $5"), then $10 and $20 as outlined buttons. Each is
its own fixed-price PayPal payment link.

Wording (owner's): "Did this allergy card help you?" / independent project
built by a parent of a child with food allergies / "a one-time contribution
of $5 or more helps keep it free..." (was "a one-time $5 contribution",
changed to fit three amounts) /
"Optional. Your allergy card is always free." Always "support" or
"contribution", never "donation" or "charity": the site is not a charity and
promises no tax benefit.

## Code

- `src/constants/supportOffer.ts`: `SUPPORT_TIERS` ($5, $10, $20, each with
  `url` and `sandboxUrl`; the offer is off on production until the $5 `url`
  is set, and an amount without a link is left out), `isAllowedSupportUrl()`
  (https, provider host only, no query string), `isPreviewHost()` (PR
  previews and local dev show the box with placeholder or sandbox buttons and
  a "Preview only" line).
- `src/utils/cardDownloadSignal.ts`: `notifyCardDownloaded(format)` window
  event, fired from `useAllergyCardSharing` after a successful download;
  carries the format only. `claimSupportOfferForSession()`.
- `src/components/allergy-card/components/SupportOffer.tsx`: the box.
- Card generation (`cardGeneration.ts`) is not touched.
- Test: `node --experimental-strip-types scripts/test-support-offer.mjs`
  (also in the Deploy site job).

Test payments: each `sandboxUrl` (a `www.sandbox.paypal.com` link) is used
on PR previews and local dev only, never on production.

To go live: set each `url` to its hosted PayPal page. To stop: set the $5
`url` back to `''` and deploy.

## Payment provider (compared 2027-01-02, for an Israeli seller)

| Provider | Israel | Fee on a one-off $5 | Net per $5 (estimate) | Notes |
|---|---|---|---|---|
| PayPal payment link (recommended; owner picked it 2027-01-02) | Yes, business account, no setup or monthly fee | 4.40% + $0.30 (US, Canada, Europe payers), 5.40% + $0.30 (others), plus 18% VAT on the fee | about $4.39 (US/EU), $4.33 (others); about $4.26 / $4.20 after converting to shekels (2.95% incl. VAT) | Sandbox for test payments, fixed amount, card without a PayPal account, refunds free (the fee isn't returned), dispute fee 30 ILS + VAT. Withdrawal to an Israeli bank: 8 ILS + VAT under 1,000 ILS, free above. |
| Ko-fi on PayPal | Yes, through PayPal (Stripe is not available in Israel) | Ko-fi 0% on one-off tips, then the same PayPal fee | same as PayPal | Nicer tip page, but no test environment, no return to the site, Ko-fi branding. |
| Buy Me a Coffee | Yes, payouts through Stripe Express | 5% + Stripe 2.9% + $0.30, +1.5% for non-US cards | about $4.31 (US card), $4.23 (other cards), before 1.25% + $0.50 per cross-border payout and currency conversion | Apple Pay / Google Pay through Stripe. Highest cost; a new Stripe Express onboarding. |

Sources: PayPal Israel merchant fees (updated 6 July 2026), PayPal payment
links FAQ, Ko-fi help (fees, payment methods), Buy Me a Coffee help (payout
countries, charges). Fees and VAT treatment to be confirmed in the account
itself; PayPal's micropayment rate (6% + $0.05, needs PayPal's approval)
would be cheaper on $5 but changes every payment on the account.

Not checked: Israeli receipts. A payment to an Israeli business usually needs
a receipt (kabala) under Israeli tax rules; PayPal only sends a payment
confirmation. The owner checks with his accountant before going live.

## Measurement (GA4, consent-gated)

- Existing: `translation_card_pdf_exported` / `translation_card_png_exported`
  (once per session) and `card_download` (every download, format + language).
- New, both once per session:
  - `support_offer_view`: at least half the box was on screen
    (IntersectionObserver), not a render.
  - `support_offer_click`: clicked an amount button; carries `amount_tier`
    (`5`, `10` or `20`) and nothing else. Register it as a custom dimension.
- Like every gtag call, they reach Google only after the visitor accepts
  analytics (since 2026-12-31), so the pilot counts consenting visitors only.
  Payment details, email, the card's allergies and its language are never
  sent.
- Completed payments and revenue come from the provider's own report
  (PayPal activity / export), never from a click or a thank-you page.

## Decision rule (owner's)

Run until 100 measured `support_offer_view` events. With three amounts, also
report the amount of each completed payment (from PayPal) and clicks by
`amount_tier`.
- 0 payments: stop and rethink the offer or its wording.
- 1 or more: first evidence of willingness to pay; keep checking before
  widening.
- Also compare sessions with a card download before and during the pilot
  (`translation_card_*_exported`, sessions) and the guide-link clicks from the
  thank-you block (`translation_card_guide_click`), so the offer doesn't cost
  downloads or guide clicks. Don't confuse `support_offer_view` with visits
  to the card page.

Report: sessions with a card download, views, clicks, completed payments,
gross and net revenue (after fees), and continue / change / stop.
