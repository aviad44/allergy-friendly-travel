# Audience data plan (owner, 2027-01-01)

Goal: know who the site reaches (visits, signups, what they come for, what
they click), lawfully and with consent, without ever selling or sharing
health data. Draft PR only; nothing goes live until the owner approves.

## Principles

1. **Consent first.** GA4 and the Meta Pixel load only after the visitor's
   choice in the consent banner (PR #187). Every event below is a `gtag` call
   that only queues in the tab until "analytics" is accepted; with "Reject"
   nothing leaves the browser.
2. **Minimal data.** No email, free text or a visitor's own allergy selection
   in any analytics event. A guide's `topic` describes the *page* (the
   gluten-free hotels page is about gluten), the same fact its address
   already tells GA4.
3. **No health data to ad platforms.** Meta gets no event from a page whose
   address carries the visitor's allergies, no automatic events, and no
   allergen parameter (details below).
4. **No estimates.** The dashboard shows counts and ratios of counts only.
   What can't be read is marked "not measured" with the reason.
5. **Delete on request** works for Supabase and Kit (with one manual step in
   Kit's app).

## 1. GA4 events

| Plan name | Event in GA4 | Parameters | Status |
|---|---|---|---|
| guide_view | `guide_view` | `guide` (slug), `kind` (hotels/restaurants), `destination`, `topic` | **new**. Once per session per guide, after the guide loads |
| card_download | `card_download` | `format` (pdf/png), `language` | **new**. Every successful download. The old once-per-session `translation_card_pdf_exported` / `_png_exported` stay |
| email_signup | `email_signup` | `form`, **new** `source_page`, **new** `campaign` | existed; parameters added |
| booking_click | `hotel_booking_click` | `hotel_name`, `link_url`, `has_dates`, **new** `city` | existed; name kept (history, Key event, reports) |
| restaurant_click | `restaurant_click` | `restaurant_name`, `link_url`, **new** `city` | existed; `city` added |
| whatsapp_click | `whatsapp_channel_click` | `placement`, **new** `source_page` | existed; name kept |
| search_no_result | `search_no_result` | `destination`, `mode` | **new**. Never the allergies searched for |

Names of existing events were kept on purpose: renaming would split GA4's
history and break `ga4-report`, `weekly-content-plan` and the Key event star.

`city`/`destination` come from the guide on screen (`src/utils/audienceContext.ts`
`setGuideContext`, set by `useGuideAudience` on hotel and restaurant guides,
and by the search results page). Cross-city pages (gluten-free hotels,
verified hotels, hotel chains) send no city.

**Owner step in GA4** (Admin > Custom definitions > Create custom dimension,
scope Event): `destination`, `topic`, `city`, `language`, `source_page`,
`campaign`, `guide`, `kind`, `mode`, `format`. A dimension only applies to
events after it is created (CLAUDE.md), so create them before the merge.

**Owner step in GA4** (Admin > Data streams > the web stream > Redact data >
URL query parameters): add `allergies`. The search results address is
`/search-results?destination=...&allergies=peanuts`, and GA4 stores the full
address (`page_location`) of every page view. Redaction removes the value
before GA4 stores it. Code can't do this for GA4's automatic page views.

### Card allergens: not sent

The plan asked for `allergen` on card_download. The allergies on a card are
the visitor's own health data, typed in by them. They are **not** sent to GA4
in this PR. Sending them would tie a health fact to GA4's client ID (a
pseudonymous identifier, personal data under GDPR, consumer health data under
laws like Washington's My Health My Data Act). Ask a lawyer first; if the
answer is yes, it needs its own explicit consent line on the card, not only
the analytics banner.

## 2. Kit tags

At the double opt-in click (unchanged: nobody reaches Kit unconfirmed), a
subscriber now also gets:

| Tag | From | Example |
|---|---|---|
| `dest-<city>` | the guide the form was on | `dest-prague` |
| `campaign-<utm_campaign>` | the address the visitor landed on (kept in memory for the tab, not stored on the device) | `campaign-pinterest_test_w1` |
| `topic-<allergen>` | what the page is about | `topic-gluten` |
| free pack | already existed | `london-trip-pack`, `gluten-free-hotels-pack` |

plus the existing per-page tag (`prague-guide`, `footer`, `allergy-card-thai`).

**`topic-` tags are off** until the Supabase secret `KIT_TOPIC_TAGS` is
exactly `true`. While off, the topic is not even stored. Reason: a tag like
`topic-gluten` on an identified email address is health-related data
(coeliac disease). Consent to a newsletter is arguably not explicit consent
to processing health data (GDPR art. 9). Note that the existing
`gluten-free-hotels-pack` tag already says the same thing: include it in the
lawyer question.

Translation card signups never get a topic tag: the card's allergies are the
visitor's own.

Storage: new columns `signup_page`, `signup_destination`, `signup_topic`,
`signup_campaign` on `newsletter_subscribers` (migration
`20270101090000_newsletter_signup_audience.sql`, RLS already on, service role
only). Written on a new or pending row; a confirmed subscriber signing up
again elsewhere is left as is (known gap).

## 3. Weekly dashboard

Built on the Monday Site Agent run by `weekly-content-plan`
(`supabase/functions/weekly-content-plan/audience.ts`), stored in
`content_plan_weekly.inputs.audience`, printed in Hebrew in the run summary
(Actions > Site Agent > Weekly content plan). Last 7 days:

- visits: sessions, top landing pages, by channel
- signups: requests and confirmations from our database (every signup), GA4
  `email_signup`, by form, by landing campaign
- conversion: signups per 100 page views by page, per 100 sessions by channel
- top destinations and allergen topics (from `guide_view`, by page)
- Booking clicks: total, by city, by page, per 100 sessions by channel
- restaurant clicks, WhatsApp clicks, card downloads by language, searches
  with no result by destination

"not measured" = can't be read (GA4 not configured, a custom dimension not
registered, the migration not applied, the topic switch off). "no events" =
GA4 returned nothing (the event isn't live yet or didn't happen); never shown
as 0. GA4 numbers count only visitors who accepted analytics, so they are
lower than real traffic since 2026-12-31; database numbers are complete. The
two are never added together.

## 4. Privacy

- Consent gate: unchanged from PR #187, still first.
- Meta (Pixel, "advertising" consent only):
  - `fbq.disablePushState = true`: the Pixel no longer reports in-app
    navigation by itself; `MetaRoutePageViews` (App.tsx) does, skipping any
    address with `allergies=`.
  - `autoConfig` off: no automatic button-click or page-data events.
  - The landing PageView is sent when the Pixel loads, not queued, and not
    for an address with `allergies=`.
  - `trackMetaPixelEvent` sends only when the real Pixel is running and the
    address has no visitor allergies. The `Search` event fired on every
    search results page, whose address always has the allergies, so **Meta no
    longer gets `Search`**. That is the trade-off for not sharing the
    allergy values with Meta.
  - Remaining for the lawyer: the domain name and page paths themselves say
    "allergy". Meta may classify the site as health-related and restrict it
    (Events Manager may show this).
- Minimal data: see above. Privacy Policy rows for the newsletter, Kit and
  the Meta Pixel updated to match (bump `LEGAL.privacyUpdated` on merge).
- Retention: unchanged (Privacy Policy: subscribers until unsubscribe). GA4's
  own retention is a GA4 setting (Admin > Data retention); check it is 2 or
  14 months, not longer than the policy says.
- Delete on request: Actions > "Privacy: erase a subscriber" (manual, dry run
  by default). Kit: every tag removed and unsubscribed (Kit's API can't delete
  a record), then delete the subscriber in Kit's app. Supabase: the row is
  deleted. Reviews (`place_reviews`) are counted, not deleted. Resend keeps
  its own sending logs for its retention period. GA4 data can be deleted per
  client ID only in GA4 (Admin > Data deletion requests), and we don't know a
  person's client ID, so a GA4 request is answered by the consent choice and
  GA4 retention.

## Rollout order (after the owner's approval)

1. Create the GA4 custom dimensions and the `allergies` redaction.
2. Apply the migration `20270101090000_newsletter_signup_audience.sql`.
3. Deploy `newsletter` and `weekly-content-plan` (the function reads the new
   columns, so the migration comes first).
4. Merge: the site deploys with the events.
5. Only after a lawyer's yes: set `KIT_TOPIC_TAGS=true`.

Test: `node --experimental-strip-types scripts/test-audience.mjs`.
