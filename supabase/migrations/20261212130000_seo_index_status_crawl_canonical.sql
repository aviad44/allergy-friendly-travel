-- seo-geo-agent: keep Google's last crawl time and chosen canonical per
-- article (from the read-only URL Inspection API), so the weekly "request
-- indexing" list can tell a stale Search Console verdict from a fresh one and
-- show which page Google picked when it calls a guide a duplicate.
alter table public.seo_index_status
  add column if not exists last_crawl_time timestamptz,
  add column if not exists google_canonical text;
