-- Panama City pilot, step 2 of 2: publish the restaurant guide.
-- Owner approved 2026-12-26 (all 8, Cake Fit with its warning). Run right after the
-- merge, then run "Backfill Hero Images" with this slug (hero photo) and deploy.
-- The hotel stays hidden (one hotel is not a guide).
begin;

update public.restaurants set active = true, updated_at = now()
where id in ('27dd4aae-f2fa-5db3-bb43-5b241a3eec6d', 'de3bba4e-5f22-5a0b-ac4a-7c46047b70fa', 'f6788d10-c595-5751-92fe-2769b82a3d35', 'a7faa1af-5e42-5283-9171-05d873b684b4', '206e5265-99f2-56f7-a3a0-daf4898fb41a', '7d203a57-8bcf-509a-a350-66465bf3afc6', 'c6d69125-8da2-5b09-876b-83feb611830a', '44c04ed3-3b67-5d4a-a8e1-bd00abd5d018');

update public.seo_articles
set title = 'Panama City Gluten-Free and Food Allergy Guide: 8 Restaurants',
    status = 'published', published_at = now(), updated_at = now()
where slug = 'panama-city-gluten-free-food-allergy-restaurants' and status = 'pending_review';

commit;

-- Expect: 8 | 8 | published
select cardinality(a.restaurant_ids), count(r.id) filter (where r.active), a.status
from public.seo_articles a join public.restaurants r on r.id = any(a.restaurant_ids)
where a.slug = 'panama-city-gluten-free-food-allergy-restaurants' group by 1, 3;
