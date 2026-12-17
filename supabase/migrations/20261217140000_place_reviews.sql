-- Reviews written by travelers with food allergies, on this site, about a
-- specific hotel or restaurant (2026-12-17).
--
-- Flow (all writes go through the `place-review` Edge Function, service role):
--   pending_email   -> visitor submitted; a confirmation link was emailed to them
--   pending_review  -> visitor clicked the link; the owner got an approve/reject email
--   approved        -> owner approved; shown on the site
--   rejected        -> owner rejected; never shown
--
-- RLS is on from creation (see CLAUDE.md). The public can read approved rows
-- only, and only the columns granted below: the email address, tokens, IP hash
-- and moderation fields are never readable with the anon key.

create table public.place_reviews (
  id uuid primary key default gen_random_uuid(),
  place_type text not null check (place_type in ('hotel', 'restaurant')),
  hotel_id uuid references public.hotels(id) on delete cascade,
  restaurant_id uuid references public.restaurants(id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 1 and 40),
  email text not null check (char_length(email) between 3 and 254),
  allergens text[] not null check (
    cardinality(allergens) between 1 and 14
    and allergens <@ array[
      'peanuts', 'tree_nuts', 'milk', 'eggs', 'gluten', 'soy', 'fish',
      'shellfish', 'sesame', 'mustard', 'celery', 'lupin', 'sulphites', 'other'
    ]::text[]
  ),
  -- First day of the month of the visit (the form asks for month + year only).
  visit_month date check (visit_month is null or extract(day from visit_month) = 1),
  -- How well the place handled the allergy, 1-5.
  rating smallint not null check (rating between 1 and 5),
  would_return boolean,
  body text not null check (char_length(btrim(body)) between 30 and 2000),
  status text not null default 'pending_email'
    check (status in ('pending_email', 'pending_review', 'approved', 'rejected')),
  confirm_token uuid not null default gen_random_uuid() unique,
  moderation_token uuid not null default gen_random_uuid() unique,
  source_page text check (source_page is null or source_page ~ '^/[a-z0-9/_-]{0,200}$'),
  ip_hash text,
  created_at timestamptz not null default now(),
  confirmation_sent_at timestamptz,
  email_confirmed_at timestamptz,
  moderated_at timestamptz,
  constraint place_reviews_one_place check (
    (place_type = 'hotel' and hotel_id is not null and restaurant_id is null)
    or (place_type = 'restaurant' and restaurant_id is not null and hotel_id is null)
  )
);

comment on table public.place_reviews is
  'Reviews by travelers with food allergies, submitted on the site. Email-confirmed, then approved by the owner before they show. Written only by the place-review Edge Function.';

create index place_reviews_hotel_approved_idx
  on public.place_reviews (hotel_id) where status = 'approved';
create index place_reviews_restaurant_approved_idx
  on public.place_reviews (restaurant_id) where status = 'approved';
create index place_reviews_email_created_idx on public.place_reviews (email, created_at desc);
create index place_reviews_ip_created_idx on public.place_reviews (ip_hash, created_at desc);
create index place_reviews_confirmation_sent_idx on public.place_reviews (confirmation_sent_at);

alter table public.place_reviews enable row level security;

-- Supabase's default privileges give anon/authenticated every column; take
-- them all back and hand out only the public ones.
revoke all on public.place_reviews from anon, authenticated;
grant select (
  id, place_type, hotel_id, restaurant_id, author_name, allergens,
  visit_month, rating, would_return, body, created_at, moderated_at
) on public.place_reviews to anon, authenticated;

create policy "Public can read approved place reviews"
  on public.place_reviews
  for select
  to anon, authenticated
  using (status = 'approved');
