-- Deterministic report builders for the scheduled Claude report tasks.
--
-- Why: the "Site Agent daily report" and "Weekly search insights" scheduled
-- tasks used to have Claude run 4-6 queries and format the answer itself,
-- every run, inside a long-lived session. The whole report is mechanical
-- (fixed queries, fixed Hebrew template), so it now lives here: the task runs
-- ONE query and posts the text verbatim. Fewer tool calls and tokens per run,
-- and nothing to paraphrase or invent (every line comes from a row).
--
-- Security: schema `reports` is not exposed through PostgREST, and EXECUTE is
-- revoked from anon/authenticated, so only the service role / postgres (the
-- MCP execute_sql the tasks use) can call these. pipeline_log error text is
-- not public data.

create schema if not exists reports;
revoke all on schema reports from public, anon, authenticated;

create or replace function reports.article_url(p_slug text, p_type text)
returns text language sql immutable
set search_path = ''
as $$
  select 'https://www.allergy-free-travel.com/'
    || case when p_type = 'restaurant' then 'restaurants' else 'destinations' end
    || '/' || p_slug || '/';
$$;

-- A boost platform value counts as posted only when it is a real post id or
-- true (social-poster stores the post id, or null when that platform failed).
create or replace function reports.boost_posted(v jsonb)
returns boolean language sql immutable
set search_path = ''
as $$
  select case jsonb_typeof(v)
           when 'boolean' then v = 'true'::jsonb
           when 'string'  then lower(v #>> '{}') not in ('', 'false', 'null')
           when 'number'  then true
           when 'object'  then true
           else false
         end;
$$;

-- Daily report (rolling 24h: the Site Agent often starts hours late).
create or replace function reports.site_daily()
returns text language plpgsql stable
set search_path = public, reports
as $$
declare
  out text := '';
  lines text;
  backlog int;
  no_social boolean;
  nl record;
  nl_alert text := '';
  nl_line text := '';
begin
  -- 0. Netlify bandwidth (filled by netlify-usage, see PR 88). Alerts go on top.
  select status, alert_level, report_line into nl
    from netlify_usage_snapshots order by taken_at desc limit 1;
  if found and coalesce(nl.status, '') <> 'not_configured' and nl.report_line is not null then
    if nl.alert_level in ('warn', 'critical') then
      nl_alert := '🚨 ' || nl.report_line || E'\n\n';
    else
      nl_line := E'\n' || '🌐 ' || nl.report_line;
    end if;
  end if;
  out := nl_alert;

  -- 1. Published in the last 24h
  select string_agg('• ' || title || ' — ' || reports.article_url(slug, content_type), E'\n' order by published_at)
    into lines
    from seo_articles
   where status = 'published' and published_at >= now() - interval '24 hours';
  out := out || '📰 עלו לאתר:' || E'\n' || coalesce(lines, 'לא עלתה כתבה חדשה') || E'\n\n';

  -- 2. Promoted on FB/IG in the last 24h
  select string_agg('• ' || title || ' — ' || reports.article_url(slug, content_type) || ' (' ||
           case
             when fb and ig then 'פייסבוק + אינסטגרם'
             when fb then 'פייסבוק'
             else 'אינסטגרם'
           end || ')', E'\n' order by t)
    into lines
    from (
      select title, slug, content_type,
             coalesce(posted_to_facebook_at >= now() - interval '24 hours', false) as fb,
             coalesce(posted_to_instagram_at >= now() - interval '24 hours', false) as ig,
             least(posted_to_facebook_at, posted_to_instagram_at) as t
        from seo_articles
       where posted_to_facebook_at >= now() - interval '24 hours'
          or posted_to_instagram_at >= now() - interval '24 hours'
    ) p;
  out := out || '📣 קודמו בפייסבוק/אינסטגרם:' || E'\n' || coalesce(lines, 'לא פורסם פוסט') || E'\n';

  -- 2b. Re-promotions from the weekly plan (only shown when there are any)
  select string_agg('• ' || coalesce(a.title, b->>'slug') || ' — ' ||
           reports.article_url(b->>'slug', coalesce(a.content_type, 'hotel')) || ' (' ||
           concat_ws(' + ',
             case when reports.boost_posted(b->'facebook') then 'פייסבוק' end,
             case when reports.boost_posted(b->'instagram') then 'אינסטגרם' end) || ')',
           E'\n' order by (b->>'at')::timestamptz)
    into lines
    from content_plan_weekly c
    cross join lateral jsonb_array_elements(coalesce(c.boosts, '[]'::jsonb)) b
    left join seo_articles a on a.slug = b->>'slug'
   where (b->>'at')::timestamptz >= now() - interval '24 hours';
  if lines is not null then
    out := out || E'\n' || '🔁 קידום חוזר לפי התוכנית השבועית:' || E'\n' || lines || E'\n';
  end if;

  -- 3. Health: failures in the last 24h, or no social run at all
  select string_agg('• ' || run_type || ': ' || left(coalesce(error_message, 'error'), 200), E'\n' order by started_at)
    into lines
    from pipeline_log
   where status = 'error' and started_at >= now() - interval '24 hours';
  select not exists (
    select 1 from pipeline_log where run_type = 'social_post' and started_at >= now() - interval '24 hours'
  ) into no_social;
  if lines is not null or no_social then
    out := out || E'\n' || '⚠️ תקלות:' || E'\n' || coalesce(lines || E'\n', '');
    if no_social then
      out := out || '• לא נמצאה ריצת פרסום ב-24 השעות האחרונות: נראה שסוכן האתר לא רץ אתמול (או שהוא עדיין מתעכב).' || E'\n';
    end if;
  end if;

  -- 4. Backlog
  select count(*) into backlog
    from seo_articles
   where status = 'published' and published_at >= now() - interval '30 days'
     and (posted_to_facebook_at is null or posted_to_instagram_at is null);
  out := out || E'\n' || 'בתור לקידום (30 יום אחרונים): ' || backlog || ' כתבות' || nl_line;

  return out;
end;
$$;

-- Weekly search insights (homepage live search box, trailing 30 days).
create or replace function reports.search_insights_weekly()
returns text language plpgsql stable
set search_path = public, reports
as $$
declare
  out text;
  top_lines text;
  gap_lines text;
  total int;
begin
  select count(*) into total
    from search_log
   where mode in ('hotels_fast', 'fast') and created_at >= now() - interval '30 days';
  if total = 0 then
    return '⚠️ אין אף חיפוש בתיבת החיפוש ב-30 הימים האחרונים. ייתכן שהתיעוד (search_log) נשבר, שווה לבדוק.';
  end if;

  select string_agg(format('%s. %s — %s חיפושים%s', rn, destination, searches,
           case when zero_rate > 0.25 then format(' (%s%% בלי תוצאות)', round(zero_rate * 100)) else '' end),
           E'\n' order by rn)
    into top_lines
    from (
      select row_number() over (order by count(*) desc, initcap(trim(destination))) as rn,
             initcap(trim(destination)) as destination,
             count(*) as searches,
             avg(case when results_returned = 0 then 1.0 else 0 end) as zero_rate
        from search_log
       where mode in ('hotels_fast', 'fast') and created_at >= now() - interval '30 days'
         and coalesce(trim(destination), '') <> ''
       group by trim(lower(destination)), initcap(trim(destination))
       order by searches desc
       limit 8
    ) t;

  select string_agg(format('• %s — %s חיפושים, 0 תוצאות', destination, searches), E'\n' order by searches desc)
    into gap_lines
    from (
      select initcap(trim(destination)) as destination, count(*) as searches
        from search_log
       where mode in ('hotels_fast', 'fast') and created_at >= now() - interval '30 days'
         and coalesce(trim(destination), '') <> ''
       group by trim(lower(destination)), initcap(trim(destination))
      having sum(results_returned) = 0 and count(*) >= 2
       order by searches desc
       limit 10
    ) g;

  out := format('🔎 חיפושים באתר, 30 הימים האחרונים (%s סה״כ):', total) || E'\n' || coalesce(top_lines, '');
  if gap_lines is not null then
    out := out || E'\n\n' || '📌 ביקוש חוזר בלי כיסוי (מועמדים לסבב הכתבות הבא):' || E'\n' || gap_lines;
  end if;
  return out;
end;
$$;

revoke all on all functions in schema reports from public, anon, authenticated;
