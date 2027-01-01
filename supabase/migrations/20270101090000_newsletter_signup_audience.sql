-- Audience data plan (owner, 2027-01-01; docs/audience-data-plan.md).
--
-- Where an email signup happened, for Kit tags and the weekly audience
-- dashboard. Written by the newsletter Edge Function (audience.ts) on a new or
-- pending row; nothing here is copied from anywhere else.
--   signup_page         path of the page with the form
--   signup_destination  the guide's city/country as a slug part ('prague')
--   signup_topic        what the page is about ('gluten'). Health-adjacent:
--                       written ONLY while the secret KIT_TOPIC_TAGS=true
--   signup_campaign     utm_campaign of the landing address
--
-- newsletter_subscribers already has RLS enabled with no policies (service
-- role only), so these columns are not readable by anon/authenticated.
-- Additive only: no existing column or row is changed. The export view is
-- left as it is (it gets no topic).

alter table public.newsletter_subscribers
  add column if not exists signup_page text check (signup_page is null or char_length(signup_page) <= 120),
  add column if not exists signup_destination text check (signup_destination is null or signup_destination ~ '^[a-z0-9_-]{1,40}$'),
  add column if not exists signup_topic text check (signup_topic is null or signup_topic in ('gluten','nuts','dairy','egg','shellfish','fish','soy','sesame','multiple')),
  add column if not exists signup_campaign text check (signup_campaign is null or signup_campaign ~ '^[a-z0-9_-]{1,40}$');

comment on column public.newsletter_subscribers.signup_topic is
  'Allergen topic of the signup page (not the visitor''s own allergy). Only written while KIT_TOPIC_TAGS=true. Health-adjacent: never export, never send to ad platforms.';
