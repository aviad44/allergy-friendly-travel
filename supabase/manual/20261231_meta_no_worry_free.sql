-- 2026-12-31, privacy/legal fix: "worry-free" in the site's own voice in 9
-- published guides' meta descriptions (shown under each guide's hero image and
-- in Google results). NOT APPLIED: run by hand only after Aviad approves.
-- Each row changes only if the description is still exactly the old text.
-- New guides can't get this wording: content-pipeline/quality.ts bars safety promises.
begin;
update seo_articles set meta_description = 'Explore Zurich with food allergies in mind. Hotels in Switzerland''s largest city where guests reported how their dietary needs were handled.'
  where slug = 'zurich-food-allergy-travel-guide' and meta_description = 'Explore Zurich with food allergies in mind. Discover top hotels that cater to dietary needs and enjoy a worry-free stay in Switzerland''s largest city.';
update seo_articles set meta_description = 'Belfast hotels where guests with food allergies reported how staff handled their dietary needs.'
  where slug = 'explore-belfast-food-allergies' and meta_description = 'Discover Belfast''s best hotels for food allergies with various dietary options to ensure a worry-free stay.';
update seo_articles set meta_description = 'Montreal restaurants where guests with food allergies reported gluten-free, dairy-free and vegan options.'
  where slug = 'montreal-food-allergy-restaurants' and meta_description = 'Discover Montreal''s top restaurants catering to food allergies, featuring gluten-free, dairy-free, and vegan options for a worry-free dining experience.';
update seo_articles set meta_description = 'Allergy-friendly hotels in Nashville where guests reported gluten-free dining options and accommodating staff.'
  where slug = 'nashville-allergy-friendly-hotels' and meta_description = 'Discover allergy-friendly hotels in Nashville with gluten-free dining options and accommodating staff for a worry-free stay.';
update seo_articles set meta_description = 'Discover Chiang Mai with food allergies. Hotels where guests reported gluten-free and vegetarian options.'
  where slug = 'chiang-mai-allergy-friendly-food-options' and meta_description = 'Discover Chiang Mai with food allergies. Explore hotels offering gluten-free and vegetarian options for a worry-free stay.';
update seo_articles set meta_description = 'Zermatt restaurants where guests with food allergies reported gluten-free and dairy-free options.'
  where slug = 'food-allergies-restaurants-zermatt' and meta_description = 'Explore Zermatt''s best restaurants catering to food allergies with gluten and dairy-free options for a worry-free dining experience.';
update seo_articles set meta_description = 'Bucharest restaurants where guests with food allergies reported gluten-free and vegan options.'
  where slug = 'bucharest-best-restaurants-food-allergies' and meta_description = 'Discover Bucharest''s top eateries catering to food allergies, featuring gluten-free and vegan options for a worry-free dining experience.';
update seo_articles set meta_description = 'Bergen hotels where guests with food allergies reported gluten-free options and how staff handled their needs.'
  where slug = 'bergen-food-allergy-travel-guide' and meta_description = 'Explore Bergen with confidence! Discover hotels that cater to food allergies and provide gluten-free options for a worry-free dining experience.';
update seo_articles set meta_description = 'Lyon restaurants where guests with food allergies reported gluten-free, dairy-free and vegan options.'
  where slug = 'food-allergy-friendly-dining-lyon' and meta_description = 'Discover the best restaurants in Lyon that cater to food allergies, featuring gluten-free, dairy-free, and vegan options for a worry-free dining experience.';
-- Expect 0 rows:
select slug from seo_articles where status = 'published' and meta_description ~* 'worry-free';
commit;
