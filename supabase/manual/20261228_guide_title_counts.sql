-- Guide counts that match the page (2026-12-28). NOT a migration, not applied.
-- Aviad asked for this fix on 2026-12-28 (shared operating doc: counts must
-- match the data everywhere). Run by hand only after he approves the PR.
-- The numbers are the places each live page listed on 2026-12-28 (venue
-- entries in the page's JSON-LD): Bologna 27, Budapest 7, Cancun 6.
-- Each UPDATE only changes the row if its text is still the one we read, so
-- a later hand edit is never overwritten. The page changes on the next build.

begin;

-- Bologna restaurants: title and description said 24, the page lists 27.
update public.seo_articles
set title = 'Gluten-Free Restaurants in Bologna: 27 Spots Reviewed',
    meta_description = '27 Bologna restaurants reviewed for real gluten-free dining — genuine guest reviews on celiac-friendly menus and allergy-aware kitchens across the city.',
    updated_at = now()
where slug = 'bologna-best-restaurants-food-allergies' and status = 'published'
  and title = 'Gluten-Free Restaurants in Bologna: 24 Spots Reviewed';

-- Budapest restaurants: title, description and intro said 5 (five), the page
-- lists 7. The description no longer says every guest "praises" the place,
-- since a listed review can also report a problem.
update public.seo_articles
set title = 'Gluten-Free Restaurants in Budapest: 7 Reviewed by Guests',
    meta_description = '7 Budapest restaurants where guests wrote about gluten-free or celiac dining in their own Google reviews. Real reviews, nothing invented.',
    content_markdown = replace(content_markdown,
      'This guide lists five Budapest restaurants where real guests',
      'This guide lists seven Budapest restaurants where real guests'),
    updated_at = now()
where slug = 'budapest-allergy-friendly-restaurants' and status = 'published'
  and title = 'Gluten-Free Restaurants in Budapest: 5 Reviewed by Guests';

-- Cancun hotels: title, description and intro said 3 (three), the page lists
-- 6 since three hotels with gluten-free reviews were added (Hyatt Zilara,
-- Grand Palladium Select Costa Mujeres, Royalton Splash: their stored Google
-- excerpts mention gluten, checked 2026-12-28). The summary paragraph also
-- said "None of the reviews names a specific allergen", which those three
-- make untrue, so it is rewritten.
update public.seo_articles
set title = 'Cancun Hotels for Food Allergies: 6 Resorts With Guest Reviews',
    meta_description = 'Six Cancun resorts compared on real guest reviews of food allergy, gluten and intolerance handling, from chef teams to staff who recommend dishes.',
    content_markdown = replace(replace(content_markdown,
      'This guide compares three Cancun resorts where real guest reviews specifically mention food allergies or a food intolerance.',
      'This guide compares six Cancun resorts where real guest reviews specifically mention food allergies, a food intolerance or gluten-free food.'),
      'Across these three resorts, the Iberostar and AVA reviews describe staff actively helping guests with allergies or intolerances, and Moon Palace has a short, direct positive statement. None of the reviews names a specific allergen, so confirm your own allergen with the resort before booking and again on arrival.',
      'The Iberostar and AVA reviews describe staff actively helping guests with allergies or intolerances, and Moon Palace has a short, direct positive statement. The Hyatt Zilara, Grand Palladium and Royalton Splash reviews mention gluten-free food. Confirm your own allergen with the resort before booking and again on arrival.'),
    updated_at = now()
where slug = 'cancun-food-allergy-hotel-guide' and status = 'published'
  and title = 'Cancun Hotels for Food Allergies: 3 Real Guest Reviews Compared';

-- Expect 3 rows; anything else means a text changed since 2026-12-28.
select slug, title from public.seo_articles
where slug in ('bologna-best-restaurants-food-allergies', 'budapest-allergy-friendly-restaurants', 'cancun-food-allergy-hotel-guide');

commit;
