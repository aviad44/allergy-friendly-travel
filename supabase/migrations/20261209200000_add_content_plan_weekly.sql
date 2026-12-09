-- Weekly feedback loop (2026-12-09). The weekly-content-plan Edge Function
-- reads GA4 + Search Console (and CJ commissions, once a CJ token exists),
-- and writes ONE row per week here: which cities content-pipeline should try
-- first, and which proven articles social-poster should re-promote.
-- content-pipeline and social-poster read the newest row; with no row (or a
-- row older than 14 days) both behave exactly as before.

create table if not exists public.content_plan_weekly (
  id uuid primary key default gen_random_uuid(),
  week_start date not null unique,
  created_at timestamptz not null default now(),
  -- ordered [{city, country, reason, score}] for content-pipeline
  hotel_cities jsonb not null default '[]'::jsonb,
  restaurant_cities jsonb not null default '[]'::jsonb,
  -- cities content-pipeline already tried from this plan (so each is tried once)
  tried_cities jsonb not null default '[]'::jsonb,
  -- ordered [{slug, content_type, title, reason, score}] for social-poster
  promote jsonb not null default '[]'::jsonb,
  -- ISO weekdays (1=Mon..7=Sun) on which social-poster adds one re-promotion
  boost_days int[] not null default '{3,6}',
  -- [{slug, at, facebook, instagram}] re-promotions actually posted
  boosts jsonb not null default '[]'::jsonb,
  -- suggestions only (title/meta rewrites etc.), never applied automatically
  suggestions jsonb not null default '[]'::jsonb,
  -- raw inputs summary (top pages, data-source status) for auditing a plan
  inputs jsonb not null default '{}'::jsonb
);

-- RLS at creation time (CLAUDE.md). No policies: only the service role
-- (Edge Functions) reads or writes this table.
alter table public.content_plan_weekly enable row level security;

alter table public.pipeline_log drop constraint if exists pipeline_log_run_type_check;
alter table public.pipeline_log add constraint pipeline_log_run_type_check check (run_type = any (array[
  'hotel_discovery', 'restaurant_discovery', 'content_generation', 'keyword_update',
  'social_post', 'linkedin_post', 'pinterest_post', 'gsc_report', 'gsc_weekly_fix',
  'ga4_report', 'seo_geo_daily', 'seo_geo_audit', 'content_plan', 'social_boost'
]::text[]));
