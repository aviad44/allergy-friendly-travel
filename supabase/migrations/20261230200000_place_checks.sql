-- Checked-place registry for Google Places calls (2026-12-30).
--
-- Every place whose Google reviews we paid to read is recorded here once, by
-- its Google place ID, with the date and our own verdict. Discovery skips a
-- place that is already here and not yet due for a re-check, so the same
-- place isn't paid for again on every run (69% of content-pipeline's December
-- calls re-checked cities that had been scanned before).
--
-- Google's terms: the place ID may be stored indefinitely (Places API
-- policies). Nothing else from Google is kept here: no review text, author,
-- rating, address or coordinates. verdict, allergens and row_id are our own
-- data (our classifier's result and our own table's id).
--
-- RLS on with no policies: only the service role (Edge Functions) and the
-- dashboard can read or write it. Additive only.

create table if not exists public.place_checks (
  place_id      text primary key,
  kind          text not null check (kind in ('hotel', 'restaurant')),
  city          text,
  country       text,
  verdict       text not null check (verdict in ('pass', 'fail', 'hold')),
  allergens     text[] not null default '{}',
  row_id        uuid,               -- hotels.id or restaurants.id when verdict = 'pass'
  reviews_seen  integer not null default 0,
  checked_by    text not null,      -- function that paid for the check
  checked_at    timestamptz not null default now(),
  recheck_after timestamptz not null,
  check_count   integer not null default 1
);

alter table public.place_checks enable row level security;

create index if not exists place_checks_city_idx on public.place_checks (lower(city), kind);

revoke all on public.place_checks from anon, authenticated;
