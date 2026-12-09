-- Daily report: add one line with Facebook/Instagram traffic by UTM tag
-- (sessions + Booking clicks, 28 days) from the latest content_plan_weekly
-- snapshot. Everything else is unchanged from 20261209210000.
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

  -- 2c. Facebook/Instagram traffic by UTM tag (2026-12-09), from the latest
  -- weekly plan's GA4 snapshot (28 days). Shown only once a plan has data.
  select '📊 תנועה מפוסטים בפייסבוק/אינסטגרם (28 יום, GA4): '
         || (s->>'sessions') || ' ביקורים, ' || (s->>'booking_clicks') || ' קליקים לבוקינג'
         || coalesce(' · פוסט מוביל: ' || (s->'top_posts'->0->>'page') || ' ('
              || (s->'top_posts'->0->>'source') || ', ' || (s->'top_posts'->0->>'date') || ', '
              || (s->'top_posts'->0->>'sessions') || ' ביקורים, '
              || (s->'top_posts'->0->>'bookingClicks') || ' קליקים)', '')
    into lines
    from (select inputs->'social' as s from content_plan_weekly
           where inputs ? 'social' order by week_start desc limit 1) x
   where coalesce((s->>'sessions')::int, 0) > 0;
  if lines is not null then
    out := out || E'\n' || lines || E'\n';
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
