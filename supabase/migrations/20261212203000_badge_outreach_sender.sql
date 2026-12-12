-- Hotel badge outreach sender (owner approved batch 1 on 2026-12-12).
-- Key for the badge-outreach Edge Function lives in Vault; only the service
-- role can check it, and only pg_cron's own function can read it.
select vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'badge_outreach_key', 'badge-outreach Edge Function key')
where not exists (select 1 from vault.secrets where name = 'badge_outreach_key');

create or replace function public.badge_outreach_key_ok(k text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'badge_outreach_key' and decrypted_secret = k and length(k) >= 32
  );
$$;
revoke all on function public.badge_outreach_key_ok(text) from public, anon, authenticated;
grant execute on function public.badge_outreach_key_ok(text) to service_role;

-- Once a day: up to 5 new approved invitations, then up to 5 seven-day
-- follow-ups (only hotels that haven't answered or opted out).
create or replace function public.trigger_badge_outreach()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
begin
  select decrypted_secret into k from vault.decrypted_secrets where name = 'badge_outreach_key';
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '120');
  perform extensions.http_post(
    'https://embuxlxugjkjgsusrmlx.supabase.co/functions/v1/badge-outreach',
    jsonb_build_object('action', 'send_batch', 'key', k)::text,
    'application/json'
  );
  perform extensions.http_post(
    'https://embuxlxugjkjgsusrmlx.supabase.co/functions/v1/badge-outreach',
    jsonb_build_object('action', 'follow_up', 'key', k)::text,
    'application/json'
  );
end;
$$;
revoke all on function public.trigger_badge_outreach() from public, anon, authenticated;

select cron.schedule('badge-outreach-daily', '0 8 * * *', 'select public.trigger_badge_outreach()');
