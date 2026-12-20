-- "Email me my card" on /allergy-translation-card/ (2026-12-20). When the
-- newsletter function last emailed a translation card to this address. Used
-- for the per-address cooldown and counted in the global hourly email cap,
-- so the card email can't be used to flood an inbox.
-- newsletter_subscribers already has RLS enabled with no policies (service role only).
alter table public.newsletter_subscribers
  add column if not exists card_sent_at timestamptz;
