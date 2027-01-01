-- Gran Canaria pilot, step 2 of 2: publish the restaurant guide (10) and the hotel guide (3).
-- Run only after the owner approves and step 1 has run, then run "Backfill Hero Images"
-- with each slug (hero photo) and deploy.
begin;

update public.restaurants set active = true, updated_at = now()
where id in ('19e4b747-9f4a-5cb4-b183-0153f7c7c97d', '4ef41b9c-116b-55bc-9a70-4d2bb01b2b4c', '65a29025-1152-535f-ba56-c99dc0220b47', '2dd27167-bf96-5034-ad07-84e6d924ce2c', '6fc1dd5c-aee5-5a1e-931b-bcbfe40db9dc', '2b08e0a8-704c-581e-a2a2-44aeaef1bc14', '24c0754a-e736-5fd2-baba-3502da5d871a', '49d0cb31-7f8d-5faf-b910-1b1d615e3158', 'dcf545ce-2289-52b6-9217-8ca6c98e2961', 'd670ac41-6684-55c4-b1ad-a1a5f6281a75');

update public.hotels set active = true, updated_at = now()
where id in ('525c436f-3558-53a7-a979-62a3f51a280d', '36ac1607-df91-5e9f-ad0c-a6cf7de66b48', '57505d51-06db-5101-bd85-943c81ddc496');

update public.seo_articles
set status = 'published', published_at = now(), updated_at = now()
where slug in ('gran-canaria-gluten-free-food-allergy-restaurants', 'gran-canaria-hotels-gluten-free-food-allergies') and status = 'pending_review';

commit;

-- Expect: gran-canaria-gluten-free-food-allergy-restaurants | 10 | 10 | published
--         gran-canaria-hotels-gluten-free-food-allergies    |  3 |  3 | published
select a.slug, coalesce(cardinality(a.restaurant_ids), cardinality(a.hotel_ids)),
  (select count(*) from public.restaurants r where r.id = any(a.restaurant_ids) and r.active)
  + (select count(*) from public.hotels h where h.id = any(a.hotel_ids) and h.active), a.status
from public.seo_articles a where a.slug in ('gran-canaria-gluten-free-food-allergy-restaurants', 'gran-canaria-hotels-gluten-free-food-allergies');
