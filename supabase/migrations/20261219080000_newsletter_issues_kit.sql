-- Weekly newsletter through Kit (2026-12-19). Table already has RLS on, no policies.
alter table public.newsletter_issues
  add column if not exists provider text not null default 'resend',
  add column if not exists kit_broadcast_id bigint;
alter table public.newsletter_issues drop constraint if exists newsletter_issues_status_check;
alter table public.newsletter_issues add constraint newsletter_issues_status_check
  check (status = any (array['sending','sent','scheduled','draft']));
