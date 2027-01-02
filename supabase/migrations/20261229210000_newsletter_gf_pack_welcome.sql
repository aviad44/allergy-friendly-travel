-- Gluten-free hotels pack (owner approved, 2026-12-29): a free PDF for email
-- signups, with the weekly newsletter as a separate, unticked box, and 4
-- welcome emails over 9 days.
--
-- 1. pack_only: true = the address asked for the gluten-free hotels pack and did
--    NOT tick the weekly newsletter box. It gets the PDF and the 4 welcome
--    emails, and is never pushed to Kit (so never gets the weekly issue) until
--    it signs up for the newsletter itself, which sets it back to false.
-- 2. welcome_step: how many of the 4 welcome emails were sent (0-4).
--    welcome_sent_at: when the latest one was sent (counted in the hourly cap).
-- 3. newsletter_subscribers_export: new columns weekly_ok, pack_only,
--    welcome_step (appended), and the gluten-free pack sources in
--    signup_type / interest.
--
-- newsletter_subscribers already has RLS enabled with no policies (service role only).
-- Additive only: existing rows keep pack_only = false and welcome_step = 0,
-- and only gluten-free pack signups (a new source) ever get welcome emails.

alter table public.newsletter_subscribers
  add column if not exists pack_only boolean not null default false,
  add column if not exists welcome_step smallint not null default 0
    check (welcome_step between 0 and 4),
  add column if not exists welcome_sent_at timestamptz;

-- Supports the daily welcome query (confirmed gluten-free pack signups not done yet).
create index if not exists newsletter_subscribers_welcome_idx
  on public.newsletter_subscribers (confirmed_at)
  where status = 'confirmed' and welcome_step < 4
    and trip_pack_source in ('gf-hotels-pack', 'gf-hotels-pack-hub');

create or replace view public.newsletter_subscribers_export
with (security_invoker = true) as
select
  s.email,
  s.status,
  -- Only confirmed addresses may get any marketing email.
  (s.status = 'confirmed') as can_email,
  case
    when s.source like 'allergy-card%' then 'allergy_card'
    when s.source like 'london-trip-pack%' or s.source like 'gf-hotels-pack%' then 'trip_pack'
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
    when s.trip_pack_source like 'gf-hotels-pack%' then 'gluten-free-hotels'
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
  (s.kit_synced_at is not null and s.kit_unsubscribed_at is null and s.status = 'confirmed') as in_kit,
  -- May get the weekly newsletter: confirmed and not a pack-only signup.
  (s.status = 'confirmed' and not s.pack_only) as weekly_ok,
  s.pack_only,
  s.welcome_step
from public.newsletter_subscribers s;

comment on view public.newsletter_subscribers_export is
  'Newsletter subscribers for export/targeting (no tokens). Email only rows where can_email is true; the weekly newsletter only where weekly_ok is true.';

revoke all on public.newsletter_subscribers_export from anon, authenticated;
