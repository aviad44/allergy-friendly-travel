# Pinterest 30-day test (prepared 2026-12-30, not started)

Owner's fixed list of 20 pages, 5 fresh pins a week for 4 weeks. Everything
below is prepared; **nothing is posted, renamed, hidden or changed on Pinterest
or the live site until Aviad approves it.**

- Data: `src/data/pinterestTest.json` (titles from the owner's list,
  descriptions, keywords, alt text, board, image settings).
- Builder: `scripts/pinterest-test.mjs` (run by `prerender.mjs`, best effort).
  Writes `dist/pinterest-test/`: 20 images (`<utm_content>.jpg`, 1000x1500),
  `week-1.csv` ... `week-4.csv` (Pinterest's bulk-upload format), `all.csv`,
  `pins.json`, `contact-sheet.html`. All under `X-Robots-Tag: noindex`.
- Checks: `node scripts/test-pinterest-test.mjs` (20 pins, 5 a week, exact
  UTMs, boards, Pinterest length limits, confirm-directly and guest wording, no
  "safe/100%/guarantee" in title, description or image text, no unchecked
  numbers, card text taken from the site's own data).
- Measurement sheet: `docs/pinterest-test-measurement.csv`.

## Baseline (audit, 2026-12-30)

Profile pinterest.com/aviad44, display name "Aviad", 20 followers, 61 monthly
views. Last 90 days: 90 impressions, 9 engagements, 2 outbound clicks, 0 saves,
audience 23. Site claimed. Guides board: 313 pins; UTM only on pins released
from 2026-12-27.

## Publishing method: bulk CSV upload, one file per week

Recommended over a test RSS feed:

| | Bulk CSV (recommended) | Second RSS feed |
|---|---|---|
| Boards | any board per row (test uses 4) | one board per feed |
| Dates | exact date and time per pin | Pinterest picks, oldest first, once a day |
| API tier | not needed | not needed |
| Duplicates | each row once; re-uploading a week is the only risk | depends on guid handling |

Steps (desktop only): Pinterest > Settings > Import content > Upload .csv,
choose `https://www.allergy-free-travel.com/pinterest-test/week-N.csv`
(download it first). Pinterest schedules the 5 pins on Mon-Fri 15:00 UTC of
that week. The images must be live first, so the PR has to be merged before
week 1. Upload week by week (not all 20 at once) so a creative can still change
after week 1 and so a mistake costs 5 pins, not 20.

**Duplicate guard**
- One row per pin, unique `utm_content`, unique image file name.
- Fill `actual_publish_date` and `pin_url` in the measurement sheet right after
  each upload; never upload a week whose rows already have a pin URL.
- The automatic guide feed (`/pinterest-feed.xml`, `utm_medium=social`,
  `utm_campaign=rss_pins`) releases no pin for the 20 test pages from
  2027-01-04 for 60 days (`inPinterestTest()` in `scripts/pinterest-feed.mjs`),
  so a test page never also gets an automatic pin in the same weeks. New
  guides keep flowing to the old board as before.
- Test pins use `utm_medium=pin` and `utm_campaign=pinterest_test_w1..w4`, so
  GA4 separates them from the automatic feed and from the old untagged pins.

Weeks: W1 2027-01-04, W2 2027-01-11, W3 2027-01-18, W4 2027-01-25 (change
`weekStarts` in the JSON if the start moves). Day 30 = 2027-02-03.

## Metadata findings (live pages, 2026-12-30)

| Check | Result |
|---|---|
| Canonical | All 20 match their own URL with trailing slash. (Every page also has a `<link rel="canonical">` inside an HTML comment in `index.html`; it's a comment, not a tag.) |
| noindex | None of the 20. |
| og:type | Of the 20 test pages: `article` on the 12 guides, the airline page and the Thai peanut card; `website` on the card generator, the Japanese, Spanish, Italian and French cards, and `/gluten-free/`. |
| og:image | **404 on all 12 allergy card pages**: they point at `/assets/og/allergy-translation-card.png`, which never existed. Fixed in this PR (new 1200x630 image). Their `og:image:secure_url` also pointed at an unrelated Unsplash photo; fixed. |
| og:image size | Every page declares 1200x630. Guides send Unsplash `w=1080` or a business-website photo, so the real size differs. Pinterest uses the pin's own image, so this doesn't block the test. |
| og:description | Tokyo ("Savor delicious meals without worry!") and Las Vegas ("allergen-aware staff" in our voice) promised more than the reviews show; Rich Pins may show a page's description on the pin. New texts (owner asked, 2026-12-30) are in `supabase/manual/20261230_pinterest_test_meta_and_rome_count.sql`, applied 2026-12-30 (backup: `backup.seo_articles_20261230`). |
| Rome restaurants | Listed 75, described as "40 of 44". Verified: 47 Rome restaurants, 41 with a review naming gluten-free or celiac. Fix in the same SQL file, see below. |
| Article dates/author | JSON-LD Article has datePublished, dateModified and author (Organization) on guides and the airline page. No `article:published_time` meta tags anywhere; not required by Pinterest. |
| Twitter tags | `summary_large_image` with title, description, image on all 20. |
| Pinterest tags | `p:domain_verify` on every page. No `pinterest-rich-pin` opt-out. |
| Rich Pins | Pinterest has no validator any more: pages with og:type article + og:title + og:description get Rich Pins after a pin links to them (up to 24 h). On the Gran Canaria pin I opened the site name wasn't shown above the title, so they're unconfirmed. Check the first test pins on 2027-01-05. |

### Allergy card og:type (the safe option)

- Generator hub `/allergy-translation-card/`: **keep `website`**. It's a tool
  (WebApplication schema), not an article; Product Rich Pins need price and
  availability, which a free tool doesn't have. Its pin works without a Rich
  Pin.
- The 10 language pages (`/allergy-translation-card/<language>/`): **changed to `article` in this PR**. They are reference
  pages (answer, allergen table, phrases, FAQ), which is what Pinterest's
  article Rich Pins are for. Nothing else reads og:type for these pages
  (JSON-LD stays WebPage, canonical/title unchanged). Staging test: the PR
  preview must show `og:type=article` with the new image; real Rich Pin
  validation is only possible once a live pin links to the live page (the
  netlify.app preview domain isn't claimed, so it can't be tested there). If you'd rather
  not change it, drop that one commit; the card pins still work as plain pins.

## Count check

Used only where the page agrees with itself: 56 airlines (56 rows in
`src/data/airlinePolicies.ts`, title and page agree), 28 languages (28 in the
generator's language list), five Vienna restaurants (page lists 5).
Rome restaurants, checked against the data on 2026-12-30: the guide's list
had 75 entries, but 26 places were in it twice (same name and address under
two ids, from two discovery runs) and 2 are in Florence (Sgrano and Ciro and
Sons). That leaves **47 Rome restaurants, 41 of them with a guest review
naming gluten-free food or celiac disease** (the other 6 name a dairy
allergy, allergies in general or dietary needs). "40 of 44" was an earlier
count, before more places were added. The SQL file keeps each place's first
entry (no restaurant row changed or deleted, the problem report stays), so
the page, its ItemList JSON-LD and the `/gluten-free/` hub all say 47, and the
description says "41 of 47". The same kind of duplicates exist on Chicago (2),
Seoul (2) and Los Angeles (1); not touched.

No number on the pins for: Rome restaurants (until the SQL is applied), Madrid (page now lists 37,
your note had 36), New York (page now lists 20, your note had 19), Athens (18
listed, 12 mention gluten-free), Tokyo, London, Rome hotels, Amsterdam,
Bangkok, Las Vegas, Barcelona, the gluten-free hub. Problem reports named on
the page are named in the pin text: Rome, Tokyo, Madrid (two), Amsterdam,
Barcelona.

## Images

New layout (photo with a cream title card, or a full-colour card mockup),
different from the automatic guide pins. Photos are Unsplash only, taken from
guides of the same city. Tokyo, New York and Rome hotels use photos from other
guides of that city; Amsterdam and Las Vegas have no licensed photo yet, so
they're type-only. Business-website and Google Places photos are never used.
The list asked for food visuals (pasta, tapas, schnitzel); the photos we have
are mostly city scenes. To swap one, change `creative.photo` and `credit` in
the JSON to another Unsplash photo.

Allergy card images show the card text from `src/data/allergyCardLanguages.ts`
and `ThaiPeanutAllergyCard.tsx` (the same text the pages show), plus the
emergency number from the same data. No new translation was written; the lines
marked `review: true` there still need a native-speaker check.

## Profile and board changes (owner approved, done 2026-12-30)

Done in the owner's Chrome on 2026-12-30 after his yes: display name, About,
profile picture (the site logo, `public/icons/icon-512.png`, his ask), the two new
boards, the four board descriptions and the 15 boards made secret. Not done:
the website field is locked to the claimed domain, so it has no profile UTM;
board covers wait for the first test pins.

1. Display name: `Aviad` -> `Allergy-Free Travel`. Username `aviad44` stays
   (changing it changes every profile link).
2. About: "Hotels and restaurants where real guests reported how their food
   allergy, celiac disease or gluten-free needs were handled, quoted from their
   own reviews. Plus a free allergy translation card in 28 languages. Guest
   reports only: always confirm with the hotel or restaurant."
3. Website: `https://www.allergy-free-travel.com/?utm_source=pinterest&utm_medium=profile&utm_campaign=pinterest_test_profile`.
   The profile page says the website is locked to the claimed site; if
   Pinterest won't take the UTM, leave it as is.
4. Boards (descriptions; cover = that board's first test pin):
   - Allergy friendly travel guides (existing): "City guides to hotels and
     restaurants where guests wrote about food allergies, celiac disease and
     gluten-free food, quoted from their reviews. Guest reports only: confirm
     directly." Cover: Rome restaurants.
   - Allergy-Friendly Hotels (existing, empty): "Hotels where guests reported
     gluten-free breakfasts, separate toasters and food-allergy care, quoted
     from their own reviews. Confirm your needs with the hotel before you
     book." Cover: London hotels.
   - Allergy Cards by Language (new): "Free printable allergy translation
     cards for eating out abroad: Japanese, Spanish, Italian, French, Thai and
     more. No signup. Have a local speaker read the card back." Cover: card hub.
   - Airline Allergy Policies (new): "How airlines handle nut and food
     allergies: peanuts served, announcements, buffer zones and early boarding,
     from each airline's own policy pages. Policies change, so confirm with the
     airline." Cover: airlines.
   The two new boards must exist before the week-1 CSV, because the CSV names
   them.
5. Make secret (not delete, reversible): the 13 old unrelated boards (Birds
   must have shirts, Blue summer, Boho boots, Contemporary art, Cute summer
   blouses, Fall style, inspirational print, Jungle party, My Polyvore Finds,
   Pop art, Things to Wear, Wall art ideas, Yellow summer) and the two test
   boards (Allergy Free Travel - Demo Board 2, Allergy Free Travel - Sandbox
   Test Board). The "Sandbox connectivity test" pin is currently the
   account's top pin by impressions.

## Measurement and decision rule

Sheet: `docs/pinterest-test-measurement.csv` (one row per pin: planned date,
actual date, pin URL, board, landing page, utm_content, title, impressions,
saves, outbound clicks, GA4 sessions, email signups, Booking clicks, notes).

Sources: Pinterest Analytics > top Pins (impressions, saves, outbound clicks
per pin); GA4 sessions, `email_signup` and `hotel_booking_click` filtered by
session campaign `pinterest_test_w1..w4` and manual ad content = utm_content.

Weekly (Mondays, with the existing reports): totals per week, top pin by
outbound clicks and by saves, any pin with 0 impressions after 7 days.

Day 30 (2027-02-03):
- Continue / scale: 50+ outbound clicks, or 5+ email signups, or clear save
  growth week over week.
- Change creative: saves but no clicks.
- Pause: near-zero impressions.
- Final stop: 0 visits after 60 pins and 60 days.

## Owner steps, in order

1. Approve the profile/board changes above (or edit them), and make them.
2. Done 2026-12-30: `supabase/manual/20261230_pinterest_test_meta_and_rome_count.sql` (applied; check the three live pages after the next build)
   (Tokyo, Las Vegas and Rome descriptions, Rome list 75 -> 47); it is run by
   hand, then a rebuild puts it live. Rollback lines are in the file.
3. Merge the PR (puts the images and CSVs live at `/pinterest-test/`).
4. Each Monday: upload that week's CSV, then fill the sheet's pin URLs.

## Duplicates in other restaurant guides (audit 2026-12-30, nothing changed)

- Chicago (`chicago-food-allergies-restaurants`): 18 list entries, 16 places. Beatrix (671 N St Clair St) is listed 3 times (positions 3, 5, 6).
- Seoul (`navigating-food-allergies-seoul`): 22 entries, 20 places. 한끼만두 암사점 (Godeok-ro 10-gil 46, Gangdong-gu) is listed 3 times (positions 13, 21, 22).
- Los Angeles (`los-angeles-food-allergies-guide`): 26 entries, 26 different places, no repeats. Two of them share one address (F#ck Gluten and moonbowls, 11419 Santa Monica Blvd), likely two brands of one kitchen. 5 are in nearby cities (Culver City, Long Beach, West Hollywood, Redondo Beach, Pasadena), all in the LA area.
