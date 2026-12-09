-- Pre-publish quality gate (2026-12-09).
--
-- content-pipeline scores every new article before it goes live (see
-- supabase/functions/content-pipeline/quality.ts). One row per check, plus
-- one row per owner decision (approve/reject) on a held article, so the
-- history of every article's gate is kept here instead of only in job logs.
--
-- A held article itself lives in seo_articles with status = 'pending_review'
-- (rejected ones: 'rejected'). seo_articles.status has no CHECK constraint
-- and the only public policy is "status = 'published'", so neither value is
-- visible to the anon key; every poster/prerender/newsletter query already
-- filters on status = 'published'.
--
-- Written only by the content-pipeline Edge Function with the service role.
-- RLS enabled at creation with no policies (CLAUDE.md: every new table gets
-- RLS at creation time).

create table if not exists public.article_quality_checks (
  id          bigint generated always as identity primary key,
  article_id  uuid references public.seo_articles(id) on delete cascade,
  slug        text not null,
  score       integer,        -- null on decision rows
  threshold   integer,
  passed      boolean,
  decision    text not null check (decision in ('published', 'held', 'approved', 'rejected')),
  report      jsonb,          -- full QualityReport (judge claims, link statuses, findings)
  created_at  timestamptz not null default now()
);
alter table public.article_quality_checks enable row level security;
create index if not exists article_quality_checks_slug_created_idx on public.article_quality_checks (slug, created_at desc);
create index if not exists article_quality_checks_article_idx on public.article_quality_checks (article_id);

revoke all on public.article_quality_checks from anon, authenticated;
