-- Celiac hub (/gluten-free/, 2026-12-21): "Most visited guides" needs a
-- popularity order the browser can read. seo_search_console_snapshots stays
-- closed to the browser (RLS "No direct browser access"); this function
-- returns only each guide's path and its rank by Search Console clicks
-- (then impressions) over the last 28 days. No click or impression counts
-- leave the database.
create or replace function public.popular_guide_paths(max_rows integer default 50)
returns table (path text, rank integer)
language sql
stable
security definer
set search_path = public
as $$
  with per_page as (
    select
      regexp_replace(regexp_replace(page_url, '^https?://[^/]+', ''), '/?$', '/') as path,
      sum(clicks) as clicks,
      sum(impressions) as impressions
    from public.seo_search_console_snapshots
    where period_end > current_date - 28
      and page_url ~ '/(restaurants|destinations)/[^/]+/?$'
    group by 1
  )
  select path, (row_number() over (order by clicks desc, impressions desc, path))::integer as rank
  from per_page
  order by rank
  limit least(greatest(coalesce(max_rows, 50), 1), 200);
$$;

revoke all on function public.popular_guide_paths(integer) from public;
grant execute on function public.popular_guide_paths(integer) to anon, authenticated;
