-- London trip pack (2026-12-26): which guide an address asked for the pack on
-- (kept apart from `source`, which a later signup elsewhere overwrites), and
-- when the pack link was last emailed to someone already on the list (used for
-- the per-address cooldown and counted in the global hourly email cap).
-- newsletter_subscribers already has RLS enabled with no policies (service role only).
alter table public.newsletter_subscribers
  add column if not exists trip_pack_source text
    check (trip_pack_source is null or char_length(trip_pack_source) <= 64),
  add column if not exists trip_pack_sent_at timestamptz;
