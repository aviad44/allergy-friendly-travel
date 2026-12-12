-- "Allergy Free Travel" hotel badge program (2026-12-12).
--
-- Two tables, both written only by the `hotel-badge` Edge Function (service
-- role). RLS is enabled AT CREATION with deliberately NO policies and the
-- PostgREST grants revoked, same as newsletter_subscribers: both tables hold
-- hotel staff contact details and must never be readable through the public
-- API (see the tripadvisor_cache incident in CLAUDE.md).
--
-- badge_outreach  one row per hotel we may invite: the official contact
--                 address found on the hotel's own website, the draft, and
--                 where it is in the weekly approve -> send -> follow-up flow.
--                 Nothing in this table sends anything by itself; sending is
--                 a later step that only runs on the owner's weekly approval.
-- badge_responses one row per questionnaire submitted on /get-the-badge/:
--                 answers, score, level and the badge's lifecycle.

create table if not exists public.badge_outreach (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels (id) on delete cascade,
  -- Official address taken ONLY from the hotel's own website, never guessed
  -- and never from a directory. contact_source_url is the page it was on.
  contact_email text
    check (contact_email is null or (contact_email = lower(btrim(contact_email))
           and char_length(contact_email) between 3 and 254)),
  contact_source_url text,
  status text not null default 'new'
    check (status in (
      'new',            -- not looked at yet
      'address_found',  -- official address found, no draft yet
      'form_only',      -- the site only has a contact form: never emailed
      'no_contact',     -- nothing usable found
      'drafted',        -- draft ready, waiting for the owner's weekly approval
      'approved',       -- owner approved this batch, not sent yet
      'sent',
      'followed_up',    -- the one follow-up went out; never contacted again
      'responded',      -- questionnaire submitted
      'opted_out',      -- replied "no thanks" / asked to stop: never contact again
      'bounced'
    )),
  -- Personal link in the email: /get-the-badge/?invite=<invite_token>
  invite_token uuid not null default gen_random_uuid(),
  batch_week date,
  draft_subject text,
  draft_body text,
  approved_at timestamptz,
  sent_at timestamptz,
  followed_up_at timestamptz,
  responded_at timestamptz,
  opted_out_at timestamptz,
  provider_message_id text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists badge_outreach_hotel_id_key
  on public.badge_outreach (hotel_id);
create unique index if not exists badge_outreach_invite_token_key
  on public.badge_outreach (invite_token);
create index if not exists badge_outreach_status_idx
  on public.badge_outreach (status);

create table if not exists public.badge_responses (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid references public.hotels (id) on delete set null,
  outreach_id uuid references public.badge_outreach (id) on delete set null,
  hotel_name text not null check (char_length(hotel_name) between 2 and 200),
  city text check (city is null or char_length(city) <= 120),
  country text check (country is null or char_length(country) <= 120),
  website_url text not null check (char_length(website_url) <= 500),
  -- Lowercased host without "www.", used for the contact-email domain check
  -- and the per-hotel submission cooldown.
  website_domain text not null check (char_length(website_domain) <= 253),
  contact_name text check (contact_name is null or char_length(contact_name) <= 120),
  contact_role text check (contact_role is null or char_length(contact_role) <= 120),
  contact_email text not null
    check (contact_email = lower(btrim(contact_email)) and char_length(contact_email) between 3 and 254),
  -- {question_id: "yes" | "partial" | "no"} for the 16 scored questions.
  answers jsonb not null,
  -- {allergen: "full" | "on_request" | "not_supported"}.
  allergens jsonb not null default '{}'::jsonb,
  evidence_url text check (evidence_url is null or char_length(evidence_url) <= 500),
  score smallint not null check (score between 0 and 100),
  -- 0 = no badge, 1 = Allergy Aware, 2 = Allergy Friendly, 3 = Verified.
  level smallint not null check (level between 0 and 3),
  -- true when the contact email is on the hotel website's own domain.
  email_domain_match boolean not null default false,
  status text not null default 'pending_email'
    check (status in (
      'pending_email',   -- waiting for the hotel to click the confirmation link
      'issued',          -- badge live (levels 1-2 automatically, 3 after review)
      'awaiting_review', -- level 3, or contact email not on the hotel's domain
      'rejected',
      'no_badge',        -- confirmed, but scored under 50
      'paused',          -- credible guest reports: hidden until re-checked
      'expired'
    )),
  confirm_token uuid not null default gen_random_uuid(),
  confirmation_sent_at timestamptz,
  confirmed_at timestamptz,
  reviewed_at timestamptz,
  review_note text,
  badge_slug text,
  issued_at timestamptz,
  valid_until timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists badge_responses_confirm_token_key
  on public.badge_responses (confirm_token);
create unique index if not exists badge_responses_badge_slug_key
  on public.badge_responses (badge_slug) where badge_slug is not null;
create index if not exists badge_responses_website_domain_idx
  on public.badge_responses (website_domain, created_at desc);
create index if not exists badge_responses_confirmation_sent_at_idx
  on public.badge_responses (confirmation_sent_at);
create index if not exists badge_responses_status_idx
  on public.badge_responses (status);

alter table public.badge_outreach enable row level security;
alter table public.badge_responses enable row level security;

revoke all on public.badge_outreach from anon, authenticated;
revoke all on public.badge_responses from anon, authenticated;
