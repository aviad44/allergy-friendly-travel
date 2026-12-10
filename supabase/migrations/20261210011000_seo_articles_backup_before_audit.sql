-- Snapshot of every article's text before the first live re-audit run
-- (article-audit, 2026-12-10), so any automatic edit can be reverted.
-- RLS on, no policies, no anon/authenticated access. Safe to drop once the
-- audit results have been reviewed.
create table if not exists public.seo_articles_backup_20261210 as
  select id, slug, status, content_markdown, word_count, updated_at, now() as backed_up_at from public.seo_articles;
alter table public.seo_articles_backup_20261210 enable row level security;
revoke all on public.seo_articles_backup_20261210 from anon, authenticated;
