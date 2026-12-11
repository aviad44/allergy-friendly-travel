-- Reliable daily trigger for the Site Agent (2026-12-11).
--
-- GitHub's scheduled workflows are best-effort: in December 2026 the
-- 14:47 UTC Site Agent cron started 7-15 hours late every day, and the
-- 2026-12-10 run never started at all (no article, no Facebook/Instagram
-- post that day). From here, Supabase pg_cron starts the run on time by
-- calling GitHub's workflow_dispatch API with scheduled_run=true. The GitHub
-- cron stays in site-agent.yml as a backup; the workflow's plan step skips
-- whichever run arrives second for the same day, so nothing publishes twice.
--
-- Needs one secret, added by the owner in Supabase Dashboard -> Project
-- Settings -> Vault, named github_site_agent_token: a GitHub fine-grained
-- personal access token for aviad44/allergy-friendly-travel only, with
-- "Actions: Read and write" permission. Until it exists the job only logs an
-- error row in pipeline_log (run_type = 'site_agent_trigger').

create extension if not exists pg_cron;

alter table public.pipeline_log drop constraint pipeline_log_run_type_check;
alter table public.pipeline_log add constraint pipeline_log_run_type_check
  check (run_type = any (array[
    'hotel_discovery', 'restaurant_discovery', 'content_generation',
    'keyword_update', 'social_post', 'linkedin_post', 'pinterest_post',
    'gsc_report', 'gsc_weekly_fix', 'ga4_report', 'seo_geo_daily',
    'seo_geo_audit', 'content_plan', 'social_boost', 'site_agent_trigger'
  ]::text[]));

create or replace function public.trigger_site_agent()
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_token text;
  v_resp extensions.http_response;
  v_started timestamptz := now();
begin
  select decrypted_secret into v_token
  from vault.decrypted_secrets
  where name = 'github_site_agent_token'
  limit 1;

  if v_token is null or v_token = '' then
    insert into public.pipeline_log (run_type, status, started_at, finished_at, error_message)
    values ('site_agent_trigger', 'error', v_started, now(),
            'Vault secret github_site_agent_token is missing; daily run not started (GitHub backup cron may still run late)');
    return;
  end if;

  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '30');

  select * into v_resp from extensions.http((
    'POST',
    'https://api.github.com/repos/aviad44/allergy-friendly-travel/actions/workflows/site-agent.yml/dispatches',
    array[
      extensions.http_header('Authorization', 'Bearer ' || v_token),
      extensions.http_header('Accept', 'application/vnd.github+json'),
      extensions.http_header('X-GitHub-Api-Version', '2022-11-28'),
      extensions.http_header('User-Agent', 'site-agent-trigger')
    ],
    'application/json',
    '{"ref":"main","inputs":{"scheduled_run":"true"}}'
  )::extensions.http_request);

  -- GitHub answers 204 No Content (or 200) when the run was queued.
  insert into public.pipeline_log (run_type, status, started_at, finished_at, error_message)
  values ('site_agent_trigger',
          case when v_resp.status in (200, 204) then 'success' else 'error' end,
          v_started, now(),
          case when v_resp.status in (200, 204) then null
               else 'GitHub dispatch HTTP ' || v_resp.status || ': ' || left(coalesce(v_resp.content, ''), 300) end);
exception when others then
  insert into public.pipeline_log (run_type, status, started_at, finished_at, error_message)
  values ('site_agent_trigger', 'error', v_started, now(), 'trigger_site_agent: ' || sqlerrm);
end;
$$;

-- Not callable through the API: only pg_cron (as postgres) runs it.
revoke all on function public.trigger_site_agent() from public, anon, authenticated;

select cron.schedule('site-agent-daily', '47 14 * * *', $$select public.trigger_site_agent()$$);
