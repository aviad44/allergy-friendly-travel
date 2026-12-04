-- SEO + GEO agent state (2026-12-04).
--
-- seo_index_status: one row per public URL, the last Google indexing verdict
-- seen via the read-only Search Console URL Inspection API. Lets the daily
-- run follow each new article from "published" to "indexed" without
-- re-inspecting pages that are already indexed every day.
--
-- seo_audit_runs: the full JSON result of each seo-geo-agent run (daily or
-- weekly), so reports compare runs without scraping GitHub job logs.
-- pipeline_log keeps only the one-line summary.
--
-- Both are written only by the seo-geo-agent Edge Function with the service
-- role. RLS is enabled at creation with no policies, so the public anon key
-- can neither read nor write them (CLAUDE.md: every new table gets RLS at
-- creation time).

create table if not exists public.seo_index_status (
  url               text primary key,
  verdict           text,          -- PASS / NEUTRAL / FAIL / ERROR...
  coverage_state    text,          -- e.g. "Submitted and indexed", "Discovered - currently not indexed"
  published_at      timestamptz,   -- from seo_articles, when the URL is an article
  first_indexed_at  timestamptz,   -- first time verdict = PASS was seen
  last_checked_at   timestamptz not null default now()
);
alter table public.seo_index_status enable row level security;

create table if not exists public.seo_audit_runs (
  id          bigint generated always as identity primary key,
  mode        text not null check (mode in ('daily', 'weekly')),
  created_at  timestamptz not null default now(),
  summary     text,
  result      jsonb
);
alter table public.seo_audit_runs enable row level security;
create index if not exists seo_audit_runs_mode_created_idx on public.seo_audit_runs (mode, created_at desc);

-- Belt and braces, same as newsletter_subscribers: no table grants for the
-- public roles either.
revoke all on public.seo_index_status from anon, authenticated;
revoke all on public.seo_audit_runs from anon, authenticated;
