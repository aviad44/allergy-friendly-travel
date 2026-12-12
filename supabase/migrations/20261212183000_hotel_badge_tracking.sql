-- Owner's tracking view: every hotel in the badge outreach list, whether it
-- was sent the questionnaire, and whether it filled it in. Applied 2026-12-12.
create or replace view public.badge_tracking
with (security_invoker = true) as
select
  h.name as hotel,
  trim(h.city) as city,
  h.country,
  h.website_url,
  (select a.slug from public.seo_articles a
    where a.status = 'published' and h.id = any(a.hotel_ids)
    order by a.published_at desc limit 1) as guide_slug,
  o.status as outreach_status,
  o.contact_email,
  o.sent_at,
  o.followed_up_at,
  (r.id is not null) as filled_in,
  r.created_at as filled_in_at,
  r.score,
  r.level,
  r.status as badge_status,
  r.valid_until,
  o.batch_week,
  o.hotel_id,
  o.created_at as added_at
from public.badge_outreach o
join public.hotels h on h.id = o.hotel_id
left join lateral (
  select br.* from public.badge_responses br
  where br.hotel_id = o.hotel_id
  order by br.created_at desc limit 1
) r on true;

revoke all on public.badge_tracking from anon, authenticated;

-- Pilot list: the 83 active hotels with allergy_score >= 4, not contacted yet.
insert into public.badge_outreach (hotel_id, status)
select h.id, 'new' from public.hotels h
where h.active and h.allergy_score >= 4
on conflict (hotel_id) do nothing;
