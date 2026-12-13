-- Rome Celiac Shortlist pilot (2026-12-13, owner's spec). Adds what the pilot
-- needs to trip_plan_requests (RLS already on, no policies, no grants) and a
-- small log view instead of a dashboard.
--
-- NOT APPLIED YET: apply together with the trip-plan redeploy, only on the
-- owner's go-ahead. The function deployed on 2026-12-13 (v1) doesn't use these
-- columns, so applying this first breaks nothing.
--
-- The pilot no longer asks for children's ages, severity or free-text medical
-- notes; those columns stay (empty) so nothing already stored is lost.

alter table public.trip_plan_requests
  add column if not exists pilot text,
  add column if not exists in_scope boolean,
  add column if not exists lodging_area text
    check (lodging_area is null or lodging_area in ('centro', 'termini_monti', 'vatican_prati', 'trastevere')),
  add column if not exists children_count smallint not null default 0 check (children_count between 0 and 8),
  -- Owner's time per order, in minutes (Actions -> Trip plan -> log_time).
  add column if not exists minutes_review integer not null default 0 check (minutes_review >= 0),
  add column if not exists minutes_prep integer not null default 0 check (minutes_prep >= 0),
  add column if not exists minutes_correspondence integer not null default 0 check (minutes_correspondence >= 0);

create index if not exists trip_plan_requests_pilot_status_idx
  on public.trip_plan_requests (pilot, status);

-- One row per pilot request: the funnel and the owner's time, no personal or
-- health details. Read it in the Supabase SQL editor:
--   select * from public.trip_plan_pilot_log order by created_at;
create or replace view public.trip_plan_pilot_log
with (security_invoker = true) as
select
  id,
  created_at,
  source,
  in_scope,
  (coverage ->> 'eligible')::boolean as eligible_at_submit,
  status,
  quoted_at as payment_link_sent_at,
  paid_at,
  delivered_at,
  minutes_review,
  minutes_prep,
  minutes_correspondence,
  minutes_review + minutes_prep + minutes_correspondence as minutes_total
from public.trip_plan_requests
where pilot = 'rome-celiac-2026';

revoke all on public.trip_plan_pilot_log from anon, authenticated;
