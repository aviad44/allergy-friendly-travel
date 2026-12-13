# Paid personal trip-planning service

Started 2026-12-13 at the owner's request ("prepare an example and the whole flow").
Goal: high-value, low-volume income. At ~30 visitors a day, one or two paid plans
a month earn more than the affiliate links do today.

## What the traveler sees

| Page | What it is |
|---|---|
| `/trip-planning/` | Service page: how it works, two packages, the request form. In the sitemap, footer link "Personal trip planning". |
| `/trip-planning/sample-rome/` | Sample plan (5 days in Rome, celiac child). The family is an example; every place and quote is real. |
| `/trip-planning/plan/?token=...` | A delivered plan, private link, noindex. Same component as the sample, with a "Save as PDF" button. |

Packages (launch prices, lowered at the owner's request on 2026-12-13; change in `src/lib/tripPlan.ts` and in `PRICES_USD` in the function):

- **Allergy check, $19**: 3 hotels + 6 or more restaurants with real review evidence, allergy card, emergency numbers, what to ask each place. 3 working days.
- **Full trip plan, $49**: all of the above + day-by-day plan + we email up to 3 venues about the allergy and quote their answers + one round of changes + email questions until the trip. 5 working days.

## The flow

```
traveler submits form (no payment)
  -> trip-plan `submit`: stores row (status new), computes coverage from OUR data,
     emails traveler a copy, emails owner the request + coverage verdict
owner decides (within 2 working days)
  -> Actions -> Trip plan -> quote    : emails the payment link        (status quoted)
  -> Actions -> Trip plan -> decline  : polite no, nothing charged     (status declined)
traveler pays at the payment provider
  -> Actions -> Trip plan -> mark_paid (payment_ref = order id)        (status paid)
  -> Actions -> Trip plan -> draft    : shortlist from our DB, real quotes only,
     [DRAFT] markers where a person must write; owner gets a private preview link (status drafted)
owner (or a Claude session on the owner's request) fills in the [DRAFT] parts
  -> preview link shows the plan exactly as the traveler will see it
  -> Actions -> Trip plan -> deliver  : refuses while any [DRAFT] is left; emails
     the private link                                                   (status delivered)
3 days after the trip ends (30 days after delivery if no dates)
  -> Actions -> Trip plan -> followup : one "how did it go?" email, never twice (status followed_up)
```

Why the owner reviews before payment: our evidence is uneven. On 2026-12-13, Rome had
strong gluten/celiac evidence (12 hotels and 40 restaurants with Google reviews naming it) but no
review at all naming peanuts or tree nuts. Taking money for a nut plan in Rome would mean
selling a plan we can't back with evidence. The coverage verdict in the owner's email
(`good` / `thin` / `none`, per allergen) makes this a 10-second decision.

### Coverage verdict

`supabase/functions/trip-plan/evidence.ts`. Only Google review snippets count. A place
counts for an allergen when one of its snippets names that allergen
(`ALLERGEN_PATTERNS`); a snippet that only says "allergy" is listed separately as weak.
`good` = for every chosen allergen, at least 2 hotels and 4 restaurants. City match is
the first part of the destination ("Rome, Italy" -> `Rome`) against `hotels.city` /
`restaurants.city`. A few hotels are filed under the wrong city (e.g. a Milano Marittima
hotel under Rome): check addresses when filling in the draft.

### Writing the plan (the [DRAFT] parts)

The draft is `trip_plan_requests.plan` (JSON, shape `TripPlan` in `src/lib/tripPlan.ts`).
Easiest: ask Claude in this project, "fill in the draft for trip request <id>". Rules:

- **Quotes stay word for word** with their source link. Never add a quote that isn't in `hotel_sources` / `restaurant_sources`.
- Each `why` sentence says only what the quotes say. No "safe", no "allergy-free" promises.
- Drop any place whose quote is negative or only a wish, and any place filed under the wrong city.
- Days: sights + the nearest listed restaurant for lunch/dinner. Phrases: check against the allergy card.
- Full plan: email up to 3 venues (no traveler name or email; same rules as hotel-facing text in CLAUDE.md: never mention Booking.com, no claims about the site's size). Put their written answers in `venueReplies`, quoted as written, with the date.

## What the owner needs to set up

1. **Payment provider.** Stripe isn't available to businesses based in Israel (Israel isn't on stripe.com/global, checked 2026-12-13), and Lemon Squeezy stopped taking new sellers and shuts down on 2027-03-31. Options:
   - **PayPal** (simplest; works with an Israeli account): two PayPal payment links ($19, $49). Most travelers abroad have PayPal or can pay by card through it.
   - **An Israeli payment page that also issues the receipt** (e.g. Morning / Green Invoice or Grow payment pages): card payments plus an automatic kabala/heshbonit for your osek, in USD. Check the fees and USD support with the provider.
   Either way, the site never handles cards. Put the links in Supabase Edge Function secrets:
   `TRIP_PLAN_PAYMENT_URL_ESSENTIALS`, `TRIP_PLAN_PAYMENT_URL_COMPLETE` (or paste a link in the workflow's `payment_url` input each time).
   Tax: income from the service needs an osek patur/murshe receipt; check with your accountant.
2. **Owner email**: secret `TRIP_PLAN_OWNER_EMAIL` (where new requests go; also the reply-to address unless `TRIP_PLAN_REPLY_TO` is set). Sender: `TRIP_PLAN_FROM`, falling back to `NEWSLETTER_FROM` (already verified in Resend). The function stays off (503, nothing stored) until the owner email is set.
3. **Deploy** after merge: apply migration `20261213110000_trip_plan_requests.sql`, deploy `trip-plan` with `verify_jwt = false`.

## Privacy and safety

- `trip_plan_requests`: RLS on at creation, no policies, no grants to anon/authenticated. Health data (allergies) lives only there.
- The repo is public, so **Actions job summaries are public**: no owner action returns names, emails, destinations, allergies or plan links. Those go only to the owner's inbox.
- No email address is logged. Hourly cap of 10 submissions site-wide, one per email per 24h, honeypot field.
- Privacy policy has a "Trip planning requests" paragraph.
- Every plan shows the disclaimer: research, not medical advice, always confirm with the venue.

## Ideas for later (not built)

- Payment webhook (PayPal or the chosen provider) to set `paid` automatically instead of `mark_paid`.
- A `followup` step in the Site Agent daily run instead of running it by hand.
- Ask past travelers (with consent) to share their experience as new evidence.
