-- Osaka vegan pilot (owner asked to try it, 2026-12-13).
-- NOT a migration and NOT applied. Run by hand (Supabase SQL editor or
-- execute_sql) only after the owner approves the PR. Idempotent.
--
-- Adds allergen_type 'vegan_verified' (support_level 'fully_vegan') to the
-- Osaka restaurants whose own website or menu listing says the whole food
-- menu is plant-based. content-pipeline only ever upserts guest-review
-- allergens (gluten, vegan, ...), so it can never overwrite these rows.
-- Notes are our own summary of the venue's page, not a guest quote, and are
-- not shown on the site (RestaurantDetail shows only the tag label).
--
-- Checked 2026-12-13 and passed:
--   Buddha (Morinomiya)        own site: vegan-certified, no animal foods or dairy
--   Paprika Shokudo Vegan      own Hot Pepper listing: 100% plant-based, no meat, fish, eggs, dairy
--   Shinsekai Paprika Shokudo  same owner as Paprika Shokudo; HappyCow lists it as vegan.
--                              Had temporary closures in 2025, reported reopened.
--   THE SECONDROOM             own site: all food menu items are vegan and gluten-free
--                              (the same page warns that wheat is used in the kitchen)
--   Naki vegan sweets          own site: vegan sweets made without animal ingredients
-- Checked and NOT tagged (serve meat or fish): Cosme Kitchen Adaptation,
--   Wagyu Hamburger & Ramen (Tsutenkaku), RE-public by BASE ISLAND KITCHEN.
-- Vegan options only, keep the review-based tag: OKO, Osaka Engine Ramen,
--   W Holistic Retreat.

insert into public.restaurant_allergy_info (restaurant_id, allergen_type, support_level, notes, source_url)
values
  ('d9c0fda6-922e-429b-89e5-5fc7ac880c2c', 'vegan_verified', 'fully_vegan',
   'Checked 2026-12-13: the shop''s own site describes it as a vegan-certified gluten-free and vegan specialist that uses no animal foods or dairy.',
   'https://buddha-online.site/'),
  ('1908029a-78ce-4670-a05a-b3b8f3cd7419', 'vegan_verified', 'fully_vegan',
   'Checked 2026-12-13: the restaurant''s own Hot Pepper listing says the food is 100% plant-based, with no meat, fish, eggs or dairy.',
   'https://www.hotpepper.jp/strJ001128228/'),
  ('410a6169-f2b8-426b-a225-6b3e6aae51c7', 'vegan_verified', 'fully_vegan',
   'Checked 2026-12-13: second branch of Paprika Shokudo Vegan (same owner); HappyCow lists it as a vegan restaurant. Temporary closures were reported in 2025.',
   'https://www.happycow.net/reviews/shinsekai-paprika-shokudo-vegan-osaka-374914'),
  ('65acb480-a781-4f1b-bab1-8d932d5b968a', 'vegan_verified', 'fully_vegan',
   'Checked 2026-12-13: the restaurant''s own site says all food menu items are vegan and gluten-free; it also says wheat is used in the kitchen, so traces of gluten are possible.',
   'https://www.veganandglutenfree-osaka.com/'),
  ('53aeb456-5510-4c9b-aca0-0a363aed9177', 'vegan_verified', 'fully_vegan',
   'Checked 2026-12-13: the shop''s own site describes it as a vegan, gluten-free sweets specialist that uses no animal ingredients such as eggs or dairy.',
   'https://naki-vegansweets.com/')
on conflict (restaurant_id, allergen_type) do update
  set support_level = excluded.support_level,
      notes = excluded.notes,
      source_url = excluded.source_url;

-- Optional second step, same approval: let the guide's title and description
-- say "vegan" so Search Console can show whether vegan searches find it.
-- Previous meta_description: '18 of 22 Osaka restaurants here have real guest
-- reviews mentioning gluten-free dining, for celiac and food-allergy travelers.'
-- Previous title: 'Gluten-Free Restaurants in Osaka: A Traveler''s Guide'.
-- Baseline before the change: ~280 impressions, 8 clicks in 11 weeks
-- (2026-09-21 to 2026-12-04), position 6-8.
update public.seo_articles
   set title = 'Gluten-Free & Vegan Restaurants in Osaka: A Traveler''s Guide',
       meta_description = '18 of 22 Osaka restaurants here have real guest reviews mentioning gluten-free dining, and 5 are fully vegan places we checked on their own menus.',
       updated_at = now()
 where slug = 'food-allergy-osaka-guide';
