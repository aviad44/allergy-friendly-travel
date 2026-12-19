-- Newsletter-only title/summary per guide (owner review, 2026-12-19). The
-- page title and meta_description are written for Google and read like a
-- promise in an email; these describe what guests reported. Empty = a neutral
-- line built from the city (newsletter-send/render.ts newsletterCopy()).
-- newsletter_skip = leave this guide out of the newsletter.
-- seo_articles already has RLS enabled.
alter table public.seo_articles
  add column if not exists newsletter_title text,
  add column if not exists newsletter_summary text,
  add column if not exists newsletter_skip boolean not null default false;
