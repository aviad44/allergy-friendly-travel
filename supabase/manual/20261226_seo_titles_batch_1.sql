-- SEO title test, batch 1 (2026-12-26). NOT a migration, not applied.
-- Owner approved preparing it; run by hand only after the owner says so.
-- Each UPDATE only changes the row if its text is still the one we measured,
-- so a later hand edit is never overwritten. The page changes on the next
-- site build (prerender reads seo_articles). Baseline and measuring plan:
-- docs/seo-title-test-2026-12-26.md. Not touched on purpose: the 11 hand-
-- checked batch-1 guides in src/data/evidenceGuides.ts.

begin;

-- Athens restaurants: its main queries are "gluten free restaurants athens ga"
-- (Athens, Georgia, USA): 331 impressions, 1 click. Say which Athens it is.
-- Counts in the description are unchanged from the current text.
update public.seo_articles
set title = 'Gluten-Free Restaurants in Athens, Greece: A Traveler''s Guide',
    meta_description = '12 of 18 Athens, Greece restaurants here have real guest reviews mentioning gluten-free dining. Here is what diners actually said.',
    updated_at = now()
where slug = 'athens' and status = 'published'
  and title = 'Gluten-Free Restaurants in Athens: A Traveler''s Guide';

-- San Francisco restaurants: 385 impressions, 0 clicks, position ~10.
-- Searchers write "gluten free restaurants sf". Description unchanged.
update public.seo_articles
set title = 'Gluten-Free Restaurants in San Francisco (SF): Real Guest Reviews',
    updated_at = now()
where slug = 'san-francisco-food-allergies' and status = 'published'
  and title = 'Gluten-Free Restaurants in San Francisco: A Traveler''s Guide';

-- Bilbao restaurants: 229 impressions, 2 clicks; queries "gluten free bilbao",
-- "restaurantes sin gluten bilbao". Old description promised "safe dining",
-- which the site never claims.
update public.seo_articles
set title = 'Gluten-Free Restaurants in Bilbao: Guest Reviews for Food Allergies',
    meta_description = 'Gluten-free restaurants in Bilbao, with the guest reviews that mention gluten-free food quoted on each card. Always confirm with staff before you order.',
    updated_at = now()
where slug = 'gluten-free-dining-bilbao-food-allergy-guide' and status = 'published'
  and title = 'Explore Gluten-Free Dining in Bilbao: A Food Allergy Guide';

commit;

-- Roll back (old text, 2026-12-26):
-- update public.seo_articles set title = 'Gluten-Free Restaurants in Athens: A Traveler''s Guide', meta_description = '12 of 18 Athens restaurants here have real guest reviews mentioning gluten-free dining — what diners actually said.' where slug = 'athens';
-- update public.seo_articles set title = 'Gluten-Free Restaurants in San Francisco: A Traveler''s Guide' where slug = 'san-francisco-food-allergies';
-- update public.seo_articles set title = 'Explore Gluten-Free Dining in Bilbao: A Food Allergy Guide', meta_description = 'Discover top gluten-free restaurants in Bilbao, perfect for those with food allergies. Safe dining options await you in this vibrant city!' where slug = 'gluten-free-dining-bilbao-food-allergy-guide';
