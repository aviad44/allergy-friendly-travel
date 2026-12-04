-- pipeline_log.run_type is a CHECK-constrained list. seo-geo-agent's run
-- types were never added (PR #64 would have hit this too), so the first live
-- run on 2026-12-04 failed its log insert and crashed. Same list + the two
-- SEO/GEO run types.
alter table public.pipeline_log drop constraint if exists pipeline_log_run_type_check;
alter table public.pipeline_log add constraint pipeline_log_run_type_check check (run_type = any (array[
  'hotel_discovery', 'restaurant_discovery', 'content_generation', 'keyword_update',
  'social_post', 'linkedin_post', 'pinterest_post', 'gsc_report', 'gsc_weekly_fix',
  'ga4_report', 'seo_geo_daily', 'seo_geo_audit'
]::text[]));
