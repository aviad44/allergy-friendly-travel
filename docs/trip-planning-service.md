# Rome Celiac Shortlist pilot (`/trip-planning/`)

Since 2026-12-13 (owner's request) the paid trip-planning service is a small
pilot that measures two things: will families pay, and how long it takes the
owner to deliver something worth the price. It reuses the service built in
PR #111; no new system.

## The offer

- One product: **Rome Celiac Shortlist, $19**, for families planning Rome with
  celiac disease. Up to **3 paid orders**, then the pilot stops taking requests
  and waits for the owner's decision.
- A personal list of **3 hotels and at least 6 restaurants**, nearest to the
  lodging area and within the budget when the traveler gives them. For every
  place: the source and the celiac-relevant guest report (word for word, with
  its link), what the report doesn't confirm, warnings from other guests that
  contradict it, and questions to ask before booking. A positive review is
  never presented as "safe" or "no cross-contact".
- Hidden for the pilot: the $49 plan, contacting businesses on the traveler's
  behalf, and support until the flight.
- Request is free. First reply within 2 working days; delivery within 3 working
  days of payment.
- The sample (`/trip-planning/sample-rome/`) keeps the full Rome plan, but the
  page and the day-by-day section say clearly that the day plan is not part of
  the $19 shortlist (`daysIncluded: false`).
- One entry point: a box on the Rome guide only (`RomePilotPromo`, link
  `/trip-planning/?ref=rome-guide`). No footer link, no paid campaign.

## The form

Name, email, Rome or another city, dates (or flexible), lodging area (Centro /
Termini-Monti / Vatican-Prati / Trastevere / not decided), hotel budget,
number of adults and children, consent. No children's ages, no severity, no
free-text medical notes. No form field is sent to analytics; the only GA4
event is `trip_pilot_click` on the Rome guide box (no form data).

## The match check (before any payment)

`supabase/functions/trip-plan/pilot.ts`:

- A place counts only if at least one stored Google review is **positive**
  under `classifyGlutenEvidence()` (the same rule as the rest of the site). A
  place whose gluten reviews are only warnings is never counted (reported as
  `warning_only_*`).
- Eligible = Rome **and** >= 3 supporting hotels **and** >= 6 supporting
  restaurants. 2 hotels + 4 restaurants is not enough.
- Places filed under Rome but outside it (address check) are ignored.
- Checked at submit (stored in `coverage`) and **again at quote time** on
  today's data.
- Even when eligible, **only the owner** sends a payment link (`quote`, behind
  `CRON_SHARED_SECRET`). Not eligible -> `decline`, a reply without a link.
  Another city -> declined automatically on submit, the receipt says no paid
  shortlist, `quote` refuses.

## Emails

- Owner notification: subject + request id + link to the protected Supabase
  table (sign-in required). No name, email, destination, dates or health
  details. Comes from `TRIP_PLAN_OWNER_EMAIL`.
- Traveler receipt: doesn't repeat form details.

## Owner steps (Actions -> "Trip plan")

`list` (counts only: the repo is public, so job summaries are public) ->
`quote` or `decline` -> `mark_paid` (payment_ref) -> `draft` (owner gets a
preview link by email; edit every `[DRAFT]` in the table's `plan` JSON) ->
`deliver` (refuses while a marker is left) -> `followup` after the trip.
`log_time` adds minutes for review / prep / correspondence to a request.

## Measurement (no dashboard)

- Entries from the Rome guide: GA4 event `trip_pilot_click`, and `source =
  'rome-guide'` on requests.
- Requests, links sent, payments, deliveries, minutes: `list`, or the view
  `public.trip_plan_pilot_log` (one row per request, no personal data; owner
  only, via the dashboard).
- Stop rule: once 3 orders are paid, `submit` returns `pilot_full`, the page
  shows "the pilot is full", `quote`/`mark_paid` refuse. Manual stop switch:
  Supabase secret `TRIP_PLAN_PILOT_OPEN=false`.

## Tests

`node --experimental-strip-types scripts/test-trip-pilot.mjs` runs the real
handler against fictitious places, reviews and travelers with an in-memory
store and a fake mailer (nothing is sent): 3+6 waits for manual approval,
2+4 / warnings-only / another city never get a link, the owner email and
`list` leak nothing, the pilot stops after 3 paid.

## Before launch (owner)

1. Approve applying migration `20261213220000_trip_plan_pilot.sql` and
   redeploying `trip-plan` (production still runs v1 from earlier on
   2026-12-13, which emailed details to the owner).
2. Only after that redeploy: add Supabase secrets `TRIP_PLAN_OWNER_EMAIL` and
   `TRIP_PLAN_PAYMENT_URL` (a $19 payment link; Stripe isn't available to an
   Israeli seller, so PayPal or an Israeli payment page). Submissions stay
   off (503) until the owner email is set.
3. Merge the PR so the page and the Rome guide box go live.
