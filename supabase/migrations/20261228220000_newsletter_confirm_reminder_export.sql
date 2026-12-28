-- Newsletter: one confirmation reminder + a subscriber list to export (2026-12-28).
--
-- 1. newsletter_requested_at: when this address last asked for the newsletter
--    itself (a newsletter form, a trip pack form, or the translation card with
--    "Also send me travel guides" ticked). Asking only for a card leaves it null.
--    Only rows with this set can get a reminder, and only signups made after
--    this change have it: their first email says one reminder may follow.
--    Earlier first emails promised "we won't email you again", so older rows
--    are deliberately NOT backfilled.
-- 2. confirm_reminder_sent_at: the one reminder (action confirm_reminders in
--    the newsletter function). Never sent twice to the same address.
-- 3. newsletter_subscribers_export: a read-only view for exporting the list
--    (Supabase dashboard -> Table Editor -> export CSV, or SQL editor ->
--    download). No tokens. Only the dashboard (postgres role) and the service
--    role can read it: anon/authenticated get nothing, as on the table.
--
-- newsletter_subscribers already has RLS enabled with no policies (service role only).
-- Additive only: no existing column or row is changed.

alter table public.newsletter_subscribers
  add column if not exists newsletter_requested_at timestamptz,
  add column if not exists confirm_reminder_sent_at timestamptz;

-- Supports the daily reminder query (pending rows that asked for the newsletter).
create index if not exists newsletter_subscribers_reminder_idx
  on public.newsletter_subscribers (confirmation_sent_at)
  where status = 'pending' and newsletter_requested_at is not null and confirm_reminder_sent_at is null;

create or replace view public.newsletter_subscribers_export
with (security_invoker = true) as
select
  s.email,
  s.status,
  -- Only confirmed addresses may get the newsletter or any marketing email.
  (s.status = 'confirmed') as can_email,
  case
    when s.source like 'allergy-card%' then 'allergy_card'
    when s.source like 'london-trip-pack%' then 'trip_pack'
    when s.source = 'footer' then 'footer'
    when s.source = 'home' then 'home'
    when s.source like '%-mid' then 'guide_mid'
    when s.source like '%-guide' or s.source in ('article', 'guide') then 'guide'
    when s.source is null then 'unknown'
    else 'page'
  end as signup_type,
  s.source,
  -- The guide or city the address signed up on, e.g. 'prague' from 'prague-guide'.
  case
    when s.source like '%-guide' then left(s.source, length(s.source) - length('-guide'))
    when s.source like '%-guide-mid' then left(s.source, length(s.source) - length('-guide-mid'))
    when s.trip_pack_source is not null then 'london'
  end as interest,
  -- Language of the translation card they made, e.g. 'japanese'.
  case when s.source like 'allergy-card-%' then substr(s.source, length('allergy-card-') + 1) end as card_language,
  s.trip_pack_source,
  (s.newsletter_requested_at is not null) as asked_for_newsletter,
  s.created_at as signed_up_at,
  s.confirmed_at,
  s.unsubscribed_at,
  s.confirmation_sent_at as last_confirmation_email_at,
  s.confirm_reminder_sent_at,
  (s.kit_synced_at is not null and s.kit_unsubscribed_at is null and s.status = 'confirmed') as in_kit
from public.newsletter_subscribers s;

comment on view public.newsletter_subscribers_export is
  'Newsletter subscribers for export/targeting (no tokens). Email only rows where can_email is true.';

revoke all on public.newsletter_subscribers_export from anon, authenticated;
