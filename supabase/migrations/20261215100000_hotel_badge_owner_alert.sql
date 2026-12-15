-- Owner alerts for the hotel badge questionnaire (hotel-badge Edge Function).
-- The owner's address lives only in Vault as `badge_owner_email` (set once,
-- outside this repo). This RPC lets the function read it with the service
-- role; nobody else can call it.
create or replace function public.badge_owner_email()
returns text
language sql
security definer
set search_path to ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'badge_owner_email' limit 1;
$$;

revoke all on function public.badge_owner_email() from public, anon, authenticated;
grant execute on function public.badge_owner_email() to service_role;
