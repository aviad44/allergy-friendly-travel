# Google Places cost (2026-12-30)

What we pay Google for, what this change cuts, and how to check it.

## What drives the bill

All our code calls the legacy endpoints (`maps.googleapis.com/maps/api/place/...`).
Price list, December 2026 ([pricing](https://developers.google.com/maps/billing/pricing),
[legacy SKU fields](https://developers.google.com/maps/billing-and-pricing/sku-details/legacy)):

| SKU | What triggers it | Per 1,000 | Free a month |
|---|---|---|---|
| Text Search Pro | every Text Search page (legacy can't take a field list) | $32 | 5,000 |
| Place Details Pro | every Details call | $17 | 5,000 |
| Basic Data | `url`, `name`, `formatted_address`, `business_status` ... | free | unlimited |
| Contact Data | `website`, phone, opening hours; **every legacy Text Search page** | $3 | 1,000 |
| Atmosphere Data | `reviews`, `rating` ...; **every legacy Text Search page** | $5 | 1,000 |

Under about 5,000 requests a month the two base SKUs are free, so the bill is
Atmosphere (reviews) and Contact (website). October 2026 passed 5,000 (9,404
logged calls) and cost ₪466; December had about 5,040 and reached Google's
₪100 budget alert on Dec 28.

## Minimum fields for a guest quote

`REVIEW_FIELDS = 'reviews,url'` (`supabase/functions/_shared/placeChecks.ts`):

- `reviews`: the quote, and with it `author_name`, `author_url`,
  `profile_photo_url` and the date, which Google requires next to a shown
  review (author name and avatar, plus the Google logo when there's no Google
  map: [Places API policies](https://developers.google.com/maps/documentation/places/web-service/policies)).
- `url`: the Google Maps link (Basic Data, no extra charge).

`website` is no longer read during the scan. Discovery (content-pipeline,
discover-city) reads it in one extra call only for a place that passes. Live
hotel search doesn't read it at all; an existing `website_url` is never
cleared.

## The checked-place registry

Table `place_checks` (migration `20261230200000_place_checks.sql`, RLS on, no
policies). One row per place whose reviews we paid to read: place ID, kind,
city, country, our verdict (`pass`, `fail`, `hold`), the allergens our
classifier saw, our own `hotels`/`restaurants` id, `checked_at`,
`recheck_after`, `check_count`.

- **No Google content is stored there.** Google lets us keep the place ID
  indefinitely; the rest of the row is our own data.
- **Discovery** (content-pipeline, discover-city) skips any place in the
  registry that isn't due again. A skipped PASS place still counts as found,
  from our own row, so articles are built as before; a row hidden by hand
  (`active = false`) is left out and not re-activated.
- **Live search** (hotel-search, restaurants-search) skips places whose last
  check found no allergy mention. A place that passed is still read fresh,
  because the visitor is shown its quote.
- **Re-check after**: 180 days for PASS and FAIL (new reviews appear), 30 days
  for HOLD.
- **Explicit refresh**: `{ "refreshPlaces": true }` in the content-pipeline or
  discover-city request body pays for the places again.
- **Fails open**: if the registry can't be read, the call is paid as before
  (the monthly budget guard still applies).

The registry starts empty, so each city pays once more the first time it comes
round after deploy; the saving starts from its second run.

## Calls before and after (estimate, December 2026 volume)

| | Before | After (estimate) |
|---|---|---|
| content-pipeline, first run of a city | 22 runs, 940 calls | about the same, plus about 1 website call per passing place |
| content-pipeline, repeat runs of a city | 48 runs, 2,046 calls | about 430 (3 searches + about 6 unchecked places each) |
| Live search (hotels + restaurants) | 1,882 calls | about 1,600 (known no-evidence places skipped) |
| Quote checks and pilots | 172 calls | unchanged |
| **All logged calls** | **5,040** | **about 3,500** |
| Contact Data events (website) | about 4,700 | about 800 (search pages + passing places), inside the 1,000 free |
| Atmosphere Data events (reviews) | about 5,200 | about 3,300 |
| **Estimated bill** | **₪100+ (Google's alert)** | **about ₪40** |

Assumptions: Google's top 40 results for a city change little between runs;
about 300 places pass a month (305 new places in December). The real numbers
come from the first full month (see the report query below).

## How to export the SKU breakdown (CSV)

1. Open [Google Cloud Console](https://console.cloud.google.com/) → **Billing**
   → pick the billing account → **Reports**.
2. Time range: **Custom**, 2026-08-01 to 2026-12-31.
3. **Group by: SKU**. Filters → **Services**: tick every Places API service
   shown (Places API, Places API (New) if present).
4. Untick "Promotions and others" only if you want gross cost; leave it ticked
   for what you actually paid.
5. In the table under the chart, press **Download CSV**.

The CSV has one row per SKU with its usage and cost. Send it over and the
blended rate in the code can be replaced by per-SKU rates.

## Monthly report (read-only SQL)

```sql
-- Paid calls and cache use per month, from search_log and place_checks.
select to_char(l.created_at, 'YYYY-MM') as month,
       sum(l.google_calls_count) filter (where not l.cache_hit) as paid_calls,
       count(*) filter (where l.cache_hit and l.mode in ('hotels_fast','fast')) as live_cache_hits,
       count(*) filter (where l.mode in ('hotels_fast','fast')) as live_searches,
       count(distinct lower(l.destination)) filter (where not l.cache_hit) as destinations
from search_log l
where l.created_at >= date_trunc('month', now()) - interval '5 months'
group by 1 order by 1;

-- Places checked, passed and re-checked this month.
select verdict, count(*) as places, sum(check_count - 1) as repeat_checks
from place_checks
where checked_at >= date_trunc('month', now())
group by 1;
```

Cost per destination = the month's bill ÷ destinations; cost per PASS place =
the bill ÷ PASS rows checked that month. Skipped (free) checks are printed in
the function logs (`skippedChecked`).

## Not changed here (needs the owner's decision)

- **Stored review text.** The Places API policies allow storing only the place
  ID (and latitude/longitude for 30 days). `hotel_sources` and
  `restaurant_sources` keep Google review excerpts for months (2,164 were
  older than 30 days on 2026-12-30). This PR stores no review text in the new
  table and leaves the existing excerpts as they are.
- **Logging `get-restaurant-contact`** in `search_log`.
- **hotel-search and restaurants-search** still use the legacy Text Search
  (one page per search); they move to the ID-only search after a week of
  numbers from discovery.
- **Quotas and the cap** (owner's to set in Google Cloud): budget ₪120 a month
  (alerts at 50/90/100%), and a daily quota of 150 requests on the legacy
  Places API in APIs & Services → Quotas. A budget only sends alerts; only a
  quota stops calls. 150 a day is at most 4,500 a month: Details Pro stays
  inside its 5,000 free, so the worst case is about 3,500 Atmosphere requests,
  about $18 (about ₪65) at list price.

## Text Search (New), place IDs only (2026-12-30)

`supabase/functions/_shared/textSearch.ts`, used by content-pipeline and
discover-city. Each query asks `places.googleapis.com/v1/places:searchText`
with the field mask `places.id,nextPageToken` (SKU "Text Search Essentials
(IDs Only)": no charge, no monthly cap), up to 3 pages of 20 as before. The
known places are then skipped with `place_checks`, so a known place costs
nothing at all. A new place gets one legacy Details call with
`reviews,url,name,formatted_address,geometry` (`DISCOVERY_DETAILS_FIELDS`;
the last three are Basic Data, no extra charge), and the other-country check
(`isInAnotherCountry`) runs on that address.

Place Details stays on the legacy API on purpose: with reviews, Place Details
(New) is "Enterprise + Atmosphere", $25 per 1,000 after 1,000 free, while the
legacy call costs about $5 per 1,000 at our volume (its Pro part stays inside
5,000 free).

If the New API refuses (not enabled for the project, or the key restricted to
the legacy API), each query falls back to the legacy Text Search, and every
page it fetches is counted in `search_log` (the old code counted up to 3
pages as 1 call). The run log says which API was used: `search API: new`.

Owner setup for the New API: APIs & Services → Library → Places API (New) →
Enable; then Credentials → the key in `GOOGLE_MAPS_API_KEY` → if API
restrictions are on, add Places API (New).
