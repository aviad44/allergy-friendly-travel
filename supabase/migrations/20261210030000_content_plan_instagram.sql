-- Instagram research section of the weekly content plan (2026-12-10).
-- Written by weekly-content-plan (read-only Graph API research), read by
-- social-poster for hashtags. content_plan_weekly already has RLS enabled.
alter table public.content_plan_weekly add column if not exists instagram jsonb;
