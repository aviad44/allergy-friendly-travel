# Growth test, 2026-12-26: card email opt-in + Google titles

Owner approved preparing both on 2026-12-26 (goal: more visitors and
subscribers before revenue). Nothing goes live before he approves the merge.

## 1. "Email me my card" opt-in

**Cause found:** the 9 card-source rows left pending (2026-12-20..25) are all
"Email me my card" requests (`card_sent_at` set). They asked for the card,
not the newsletter; the only subscribe ask was one small optional line at the
bottom of the card email. Nothing is broken: the confirm link works.
Footer signups, which ask directly, were 7 of 7 confirmed.

**Change:** an unticked box under the email field, "Also send me new
allergy-friendly travel guides by email (about once a week)". Ticked, the
card email opens with a "Confirm my subscription" button. Still double
opt-in; no reminder emails; nobody is added without the click.

**Baseline:** 0 of 9 card emails led to a confirmed subscriber.
**Measure** 4 weeks after the `newsletter` function and site are live:
GA4 `translation_card_email_submitted` split by `newsletter_opt_in`, and
`newsletter_subscribers` rows with source `allergy-card-*`, status confirmed.

## 2. Titles and descriptions (pages at average position 4-15)

Search Console, 2026-11-21..12-18 (4 weeks, `seo_search_console_snapshots`):

| Page | Impressions | Clicks | CTR | Position | Change |
|---|---|---|---|---|---|
| /destinations/hotel-chains/ | 544 | 6 | 1.1% | 5.9 | title (code) |
| /destinations/ | 631 | 10 | 1.6% | 12.9 | title + description (code) |
| /restaurants/athens/ | 331 | 1 | 0.3% | 10.9 | "Athens, Greece" (manual SQL) |
| /restaurants/san-francisco-food-allergies/ | 385 | 0 | 0.0% | 10.4 | title (manual SQL) |
| /restaurants/gluten-free-dining-bilbao-food-allergy-guide/ | 229 | 2 | 0.9% | 9.1 | title (manual SQL; description already changed in PR 162) |

Site-wide in the same 4 weeks: 13,846 impressions, 381 clicks (2.75%).

**Caveat:** many of the queries are long, machine-written questions (for
example "i am in the uk i am traveling ... how does hilton accommodate ...").
They add impressions that never click, so part of the falling CTR isn't a
title problem. Expect a modest effect.

**Measure** 4 and 8 weeks after the change is live: clicks and CTR per page
against this table and against the site-wide CTR. The EpiPen page title
changed on 2026-12-10 is the earlier test (1,102 impressions, 15 clicks,
1.4% in this window); check it at the same time.

Not changed on purpose: the 11 hand-checked batch-1 guides
(`src/data/evidenceGuides.ts`), the translation card page (already 9.4% CTR).
