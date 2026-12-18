-- Where the place-review function sends "new review waiting for approval".
-- The owner's address lives only in Vault as `review_moderator_email` (set
-- once, outside this repo), like `badge_owner_email`. This RPC lets the
-- function read it with the service role; nobody else can call it.
create or replace function public.review_moderator_email()
returns text
language sql
security definer
set search_path to ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'review_moderator_email' limit 1;
$$;

revoke all on function public.review_moderator_email() from public, anon, authenticated;
grant execute on function public.review_moderator_email() to service_role;
