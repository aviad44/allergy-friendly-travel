-- Kit unsubscribe confirmation (2026-12-19). Set when Kit has confirmed an
-- unsubscribe for the row. A row with status = 'unsubscribed' and this column
-- null still has to be unsubscribed in Kit: the Kit send path retries those
-- and refuses to send while any of them fails.
-- newsletter_subscribers already has RLS enabled with no policies (service role only).
alter table public.newsletter_subscribers
  add column if not exists kit_unsubscribed_at timestamptz;
