-- The quality gate (2026-12-09) saves a failed article as status 'rejected',
-- and older code paths use 'pending_review', but the status CHECK constraint
-- only allowed draft/review/published/archived. Every rejected save failed
-- with 23514, so a rejected article was neither kept nor reported (found
-- 2026-12-17 when the stored-evidence fallback's first two articles hit it).
alter table public.seo_articles drop constraint if exists seo_articles_status_check;
alter table public.seo_articles add constraint seo_articles_status_check
  check (status = any (array['draft', 'review', 'published', 'archived', 'pending_review', 'rejected']::text[]));
