# Site audit against the shared operating doc (2026-12-28)

Checked: the `main` branch at f830b3f and the live site. Deploys run in
GitHub Actions; the last "Deploy site" run (2026-12-28 08:41 UTC, f830b3f)
succeeded, so live matches `main`. Live pages were read with `http_get`
through Supabase. Nothing below has been changed yet: each fix waits for
Aviad's approval.

## Conflicts with the doc

1. **Paid Rome sponsored box (rule: payment never buys entry or ranking).**
   PR #169/#170, merged 2026-12-28, added `SponsoredPlacementBox`
   (`src/components/SponsoredPlacementBox.tsx`, data in
   `src/data/sponsoredPlacements.ts`) and the offer page
   `/for-restaurants/rome-sponsored/` (live, 200), which sells "$25 a month"
   and says "The box sits above the list, so it is the first restaurant
   readers see". The placement list is empty, so no box shows today. The
   offer page is noindex only after JavaScript runs: it has no
   `X-Robots-Tag` header (the trip pack page does). This is the
   paid-prominence offer that the 2026-12-28 decision rejects. Proposed fix:
   remove the box, the offer page, its route and its `netlify.toml` rules,
   and close TASKS.md's "Rome sponsored-box test".
2. **Made-up ratings on the cruise lines page (rules: claims only from real
   quoted guest reviews; no Allergy score).** `/destinations/cruise-lines/`
   (in the sitemap) shows "Allergy Rating" stars (3 to 5) per cruise line
   (`src/components/cruise/CruiseDetails.tsx`, data in
   `src/pages/destinations/CruiseLines.tsx`), and its title says "Real
   Reviews & Rankings". The same file holds five guest quotes with names
   ("Melissa R., USA", "Jon L., UK"...) and no source. They are not rendered
   today, but they look like the invented testimonials removed from
   `TopHotelsSection.tsx` before. Proposed fix: remove the ratings and the
   unsourced quotes, and change the title.
3. **AI hotel recommender at `/direct-chat/` (rule: claims only from real
   quoted guest reviews).** Indexable and in the sitemap; linked from the
   hotel chains page. It asks GPT for hotel names, star ratings and
   addresses. It is behind a code that is written in the public JavaScript
   (`src/pages/DirectChat.tsx`), so anyone can open it. Proposed fix: take
   it off the site (route, sitemap entry, links).
4. **Counts in guide titles that don't match the page.** Checked every
   published guide with a number in its title against the places the live
   page lists (JSON-LD venues): 15 match, 3 don't:
   - Bologna restaurants: title 24, page lists 27.
   - Budapest restaurants: title 5, page lists 7.
   - Cancun hotels: title "3 Real Guest Reviews Compared", page lists 6
     (may be intended: 3 reviews of gluten, 6 hotels).
   Proposed fix: set each title to the listed count (a manual SQL file, as
   with earlier title batches).
5. **"Safe" in the site's own voice, on live pages.**
   - `/destinations/madrid/` (static page, in the sitemap): intro says these
     hotels "provide safe dining options" (`src/data/destination-madrid.ts`),
     page title in code "Safe Travel Guide" (`src/pages/destinations/Madrid.tsx`).
   - `/search-results/`: "No safe options found for your filters."
     (`src/pages/SearchResults.tsx`).
   - Home page FAQ (`src/components/home/AllergyHotelsGuide.tsx`): "Are
     hypoallergenic hotel rooms really safer?", "travel safely", "safe
     snacks", "celiac-safe preparation". Advice wording, lower priority.
   - `/get-the-badge/`: "show allergy travelers they're safe with you" and
     "look for a safe place to stay" (`src/pages/GetTheBadge.tsx`). This page
     is in the hands-off badge program: suggestion only, needs Aviad's
     go-ahead before any change.
   - Allergy card thank-you: "Safe travels!"
     (`src/components/allergy-card/components/CardThankYou.tsx`). An idiom,
     but it is the site's voice.
   Not counted: "Is this safe for me to eat?" in card phrase tables (it is
   the traveler's question to a waiter), quoted guest reviews, and files with
   no route (the old static destination pages other than Madrid, Hotel
   chains, Cruise lines, Airlines, NYE and Flying with EpiPens).
6. **"Team" bylines.** Every guide, news article, the NYE and Airlines
   pages, the gluten-free page and JSON-LD credit "Allergy-Free Travel Team"
   (`src/constants/author.ts`, `src/components/MetaManager.tsx` meta author,
   `src/utils/structuredData.ts` default). The contact-form email signs "The
   Allergy Free Travel Team" (`supabase/functions/send-contact-email/index.ts`).
   The doc doesn't say what replaces it. Also, `SITE_AUTHOR.url` is
   `/about` without the trailing slash the site requires.

## Checked and in line with the doc

- **Thank-you pages are noindex.** `/trip-pack/london/` sends
  `X-Robots-Tag: noindex` and sets noindex in the page;
  `/newsletter/confirm/` sets noindex in the page (no header). Downloads
  (`/downloads/*`) send `X-Robots-Tag: noindex`.
- **Allergy card is free with no signup.** The email box is marked
  optional and never blocks the card (`CardEmailAndShare.tsx`, since #164).
- **Owner info is labelled.** `OwnerProvidedDetails` shows "From the owner,
  not verified by guests" with the date (one entry: OLYN, Athens).
- **Audience.** No copy found that limits the site to parents. The About
  page tells Aviad's own story as a parent; the home page guide says
  "families managing food allergies, celiac disease...", which could read
  "travelers and families".
- **Negatives stay.** Guide cards show a warning quote next to the positive
  one (`venueEvidence.ts` `pickReviews`).
- **Panama:** no Panama hotel guide is published (only the restaurant
  guide). **Gran Canaria:** no article and no open PR yet.
- **docs/ is not served.** `/docs/hotel-badge-outreach.md` returns 404 live.

## Rome $19 city plan (section 3, item 4)

Built but not live. PR #111 "Rome Celiac Shortlist pilot ($19, up to 3 paid
orders)", open since 2026-12-13, unmerged and 15 days behind `main`. It adds
`/trip-planning/`, a request form, an owner-approved payment link per order,
a stop after 3 paid orders and a manual off switch. On the database, the
`trip_plan_requests` table exists, but the pilot migration
(`20261213220000_trip_plan_pilot.sql`) is not applied, and there is no
`/trip-planning/` route on `main`. Its description says it measures
"whether families pay", which would need to read "travelers" under the
audience rule. Before a launch decision it needs a rebase, a re-check
against this doc, and Aviad's merge.

## Not checked

- Every place card's text against its stored review (only titles, counts and
  own-voice wording were checked).
- Pages that only render after JavaScript (the SPA-shell routes) beyond the
  headers above.
- Kit, GA4 and Booking numbers in section 2 (not part of this audit).
