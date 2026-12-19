-- Kit (kit.com) sync state for newsletter subscribers (2026-12-19).
-- newsletter_subscribers already has RLS enabled with no policies (service role only).
alter table public.newsletter_subscribers
  add column if not exists kit_synced_at timestamptz,
  add column if not exists kit_error text;
