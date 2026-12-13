-- Paid personal trip-planning service (/trip-planning/, 2026-12-13).
--
-- One row per request submitted on /trip-planning/. Written and read ONLY by
-- the `trip-plan` Edge Function (service role). RLS is enabled AT CREATION
-- with deliberately NO policies and the PostgREST grants revoked, like
-- newsletter_subscribers and badge_responses: the table holds travelers'
-- names, email addresses and health details (allergies) and must never be
-- readable through the public API.
--
-- Lifecycle (status), every step after `new` is an owner action run from
-- Actions -> "Trip plan" (see docs/trip-planning-service.md):
--   new        request received, coverage computed, owner notified
--   quoted     owner accepted it; payment link emailed to the traveler
--   declined   owner declined (e.g. no real evidence for that city + allergen);
--              nothing was charged
--   paid       owner confirmed the payment arrived
--   drafted    shortlist built from our database; owner/Claude writes the days
--   delivered  plan approved by the owner and emailed as a private link
--   followed_up one "how did it go?" email after the trip; never emailed again
--   refunded   money returned

create table if not exists public.trip_plan_requests (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'new'
    check (status in ('new', 'quoted', 'declined', 'paid', 'drafted', 'delivered', 'followed_up', 'refunded')),
  package text not null check (package in ('essentials', 'complete')),

  contact_name text not null check (char_length(contact_name) between 1 and 120),
  contact_email text not null
    check (contact_email = lower(btrim(contact_email)) and char_length(contact_email) between 3 and 254),

  destination text not null check (char_length(destination) between 2 and 120),
  -- City we matched in our own data (hotels.city / restaurants.city), if any.
  matched_city text check (matched_city is null or char_length(matched_city) <= 120),
  start_date date,
  end_date date,
  dates_flexible boolean not null default false,
  adults smallint not null check (adults between 1 and 10),
  children_ages smallint[] not null default '{}',
  allergens text[] not null check (cardinality(allergens) between 1 and 12),
  -- 'anaphylaxis' | 'severe' | 'intolerance' | 'celiac' (free text kept short)
  severity text check (severity is null or char_length(severity) <= 40),
  budget text check (budget is null or char_length(budget) <= 40),
  notes text check (notes is null or char_length(notes) <= 2000),
  consent boolean not null check (consent),
  source text check (source is null or char_length(source) <= 200),

  -- Evidence our database has for this city + these allergens, computed at
  -- submit time so the owner can decide before any money changes hands.
  coverage jsonb,

  quoted_at timestamptz,
  price_amount numeric(8, 2),
  price_currency text check (price_currency is null or price_currency ~ '^[A-Z]{3}$'),
  paid_at timestamptz,
  payment_ref text check (payment_ref is null or char_length(payment_ref) <= 200),

  -- The plan itself (same shape as src/lib/tripPlan.ts TripPlan). Built by the
  -- `draft` action from our own data, then completed and checked by the owner.
  plan jsonb,
  drafted_at timestamptz,
  -- Private link: /trip-planning/plan/?token=<view_token>, only after delivery.
  view_token uuid not null default gen_random_uuid(),
  delivered_at timestamptz,
  followup_due date,
  followed_up_at timestamptz,
  declined_reason text check (declined_reason is null or char_length(declined_reason) <= 500),
  owner_notes text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create unique index if not exists trip_plan_requests_view_token_key
  on public.trip_plan_requests (view_token);
create index if not exists trip_plan_requests_status_idx
  on public.trip_plan_requests (status, created_at desc);
create index if not exists trip_plan_requests_email_created_idx
  on public.trip_plan_requests (contact_email, created_at desc);

alter table public.trip_plan_requests enable row level security;
revoke all on public.trip_plan_requests from anon, authenticated;

create or replace function public.trip_plan_requests_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trip_plan_requests_touch on public.trip_plan_requests;
create trigger trip_plan_requests_touch
  before update on public.trip_plan_requests
  for each row execute function public.trip_plan_requests_touch();
