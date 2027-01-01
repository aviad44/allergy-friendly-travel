# Privacy and legal audit, 2026-12-31

Owner's request (Aviad, 2026-12-31): audit consent, quotes, the privacy policy
and safety claims; fix them in one draft PR; no merge without his approval.
This is an engineer's audit, not legal advice. Every item marked **Lawyer**
needs a lawyer's review before the text is relied on.

## 1. GA4 and Meta Pixel without prior consent

Found (before this PR):
- `index.html` defined the gtag and fbq stubs, queued `config`/`page_view`
  and `init`/`PageView`, then loaded `gtag.js` and `fbevents.js` on the first
  scroll/tap/keypress or 5 seconds after `load`. No banner, no choice.
- A `<noscript>` Meta Pixel image in `<body>` fired for visitors without JS.
- `preconnect` / `dns-prefetch` to `www.googletagmanager.com` contacted Google
  on every page load.
- The site is about food allergies: page URLs such as `/gluten-free/` or a
  peanut-allergy card page, sent to Meta and Google, can suggest a health
  condition. That raises the bar (GDPR Art. 9, Washington's My Health My Data
  Act, Meta's own rules on health-related data).

Changed:
- `index.html`: nothing optional loads until the visitor chooses. GA4 loads
  only with "analytics", the Pixel only with "advertising". Google Consent
  Mode defaults are `denied` and are updated to match the choice. Withdrawing
  clears the `_ga*` / `_fbp` / `_fbc` cookies and reloads once.
  `navigator.globalPrivacyControl` always keeps advertising off. The noscript
  pixel and the Google preconnects are gone.
- `src/components/consent/ConsentBanner.tsx`: Accept all / Reject all, same
  size and style; Choose opens per-category switches, both off. Hidden from
  the prerender bot so it never lands in the static HTML.
- Footer: "Cookie settings" and "Do Not Sell or Share My Personal Information"
  reopen the panel on every page.

Trade-off for the owner: GA4 visits, `hotel_booking_click` counts, the weekly
GA4/content-plan reports and Meta ad optimisation will drop to visitors who
accept. Expect a visible fall in numbers from the merge date: it is a change in
measurement, not in traffic.

## 2. Google review quotes

Found:
- `HotelCard.tsx` showed each excerpt in quotes with no source, author, date
  or link.
- `hotel_sources` (Google): 1,215 rows, all with the place's Google Maps URL
  (`source_url`) and our fetch time (`scraped_at`); 1,047 are older than 30
  days. `restaurant_sources` (Google): 1,357 rows, 1,117 older than 30 days
  (`created_at`). Neither table stores the reviewer's name or the review's
  own date.
- 25 hand-written quotes in 13 legacy `src/data/destination-*.ts` files have
  no recorded source at all.

Changed (no stored quote deleted or rewritten, per the owner's 2026-12-30
decision): every card quote from the database now says "Excerpt from a guest
review on Google, retrieved <month year>" with a link to the place's reviews
on Google Maps (`src/utils/quoteSource.ts`). The Quick answer box says the same
in one line. The plan to close the remaining gap (author names, storage age)
is `docs/google-review-attribution-plan.md`.

## 3. Privacy policy

Found (`src/pages/Privacy.tsx`): no controller name, address or contact for
privacy requests; no legal bases; no retention periods; processors listed
only for email (Resend, Kit), missing Supabase, Netlify, OpenAI (translation
card, chat), Google Places and Fonts, Unsplash, CJ; nothing on international
transfers, minors, complaints to an authority, US state rights, GPC or health
data; "Last Updated" printed today's date on every visit; an empty heading at
the end.

Changed: full rewrite with all of the above. Facts only the owner can give
are placeholders in `src/constants/legal.ts` (see section 7).

## 4. Terms, Accessibility, Affiliate Disclosure

- Terms existed: added a fixed date, operator details (placeholders), an
  allergy warning at the top, a link to the Affiliate Disclosure, and a
  consumer-law carve-out under the Israeli law/Tel Aviv courts clause.
  **Lawyer**: the exclusive Israeli jurisdiction clause against EU/UK/US
  consumers.
- New `/accessibility/`: claims no conformance level that hasn't been
  audited; coordinator and phone are placeholders. **Lawyer / accessibility
  consultant**: what Israeli regulation 35 requires of this site.
- New `/affiliate-disclosure/`, and `AffiliateNotice` shown before the first
  Booking.com link on guide pages (hotel guides and legacy destination pages),
  search results, the hotel chains page and the gluten-free hotels page.
  Not changed: `/verified/` (badge program, hands-off without the owner's
  go-ahead): one line to add there if he wants.

## 5. "Safe", "verified", "worry-free" in the site's own voice

PR #174 (open) already changes Madrid, the search no-results line, the home
FAQ, the card thank-you line, the badge page and mock subtitles. This PR
leaves those lines alone and changes the rest that are live: the home
description, the booking box on legacy pages, legacy destination data (Swiss
Alps, Italy, Athens, Cyprus, Tokyo, Crete, Rome, Toronto, Koh Samui, gluten-free
Europe, Amsterdam, Barcelona, warm winter, Abu Dhabi, Tuscany) and 17 legacy
page titles/descriptions, plus "verified" on the Google Maps note.
`supabase/manual/20261231_meta_no_worry_free.sql` (not applied) rewrites
"worry-free" in 9 published guides' meta descriptions.

Kept: guest quotes as written, travelers' questions to staff ("Is this safe
for me?"), Aviad's own story on `/about/`, dead code (`translations.ts`,
`FeaturedHotels.tsx`, the disabled menu scanner).

## 6. Risks that remain

1. Placeholders: the pages show [brackets] until the owner fills in
   `src/constants/legal.ts`. Don't merge with them unfilled.
2. Google terms: no reviewer name is shown (not stored), and most excerpts are
   kept longer than Google's caching rules allow. See the attribution plan.
3. Google Fonts and Unsplash images load from third-party servers before any
   consent (IP address). Self-hosting fonts would remove the Google one
   (a Munich court awarded damages over Google Fonts in 2022).
4. The Meta Pixel `Search` event sends the destination typed, and PageView
   sends page URLs that can relate to an allergy. With consent this may still
   fall under Meta's restrictions on health-related data. **Lawyer**.
5. The translation card sends allergy text to OpenAI; the review form makes
   ticked allergies public. Explicit consent is described in the policy but
   neither form has its own consent line or age check yet.
6. Older published guides: about 79 still contain "safe" somewhere in the
   body (many inside guest quotes or questions, not checked one by one).
7. The 25 legacy hand-written quotes have no recorded source.
8. GA4 retention setting, Netlify log retention and each processor's transfer
   mechanism are unknown from here.

## 7. Owner's details (filled 2026-12-31)

From Aviad's answer: controller and accessibility coordinator are Aviad Beit
Halachmi (individual); retention: newsletter until unsubscribe, contact
messages 1 year, visitor reviews 3 years. No business number, postal address,
EU/UK representative or accessibility phone given: those lines are left out
of the pages. Contact email on the pages is still support@allergy-free-travel.com
(the repository is public, so a personal address in the code would be public
at once; waiting for the owner's choice).

Owner chose support@allergy-free-travel.com as the contact address and
approved the merge (2026-12-31). Before merging, every [bracket] was taken off
the public pages: never-confirmed signups and hotel questionnaire answers say
"until you ask us to delete them" (true today: no code deletes them), GA4 says
"the retention period set in our Google Analytics account", and the lawyer
notes moved here only (section 8). These should get real periods after the
lawyer review.

Retention needs doing, not only writing: nothing deletes reviews after 3
years or contact emails after 1 year yet. A yearly manual clean-up (or a
scheduled job) is needed for the policy to be true.

## 8. For a lawyer

- Controller identity and whether an EU/UK representative is needed.
- Legal bases per purpose, especially explicit consent for allergy data.
- Retention periods.
- International transfers per provider.
- US state wording (CCPA/CPRA "sharing", Washington MHMDA, other states).
- Children's minimum age per country.
- Terms: choice of law and courts, liability disclaimer.
- Accessibility obligations in Israel.
- Meta Pixel on a health-related site.
