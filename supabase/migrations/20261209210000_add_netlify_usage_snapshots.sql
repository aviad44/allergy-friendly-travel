-- Netlify bandwidth watch (2026-12-09). A scraper bot copying a site over and
-- over can run up Netlify bandwidth for months before anyone notices (legacy
-- Starter plans auto-bill $55 per extra 100 GB; credit-based plans pause every
-- site on the team when credits run out). The netlify-usage Edge Function,
-- called daily by the Site Agent, stores one snapshot of the team's bandwidth
-- here and flags an abnormal day; the daily report reads the newest row.

create table if not exists public.netlify_usage_snapshots (
  id uuid primary key default gen_random_uuid(),
  taken_at timestamptz not null default now(),
  account_slug text,
  -- 'ok' | 'not_configured' | 'error'
  status text not null,
  used_bytes bigint,
  included_bytes bigint,
  period_start timestamptz,
  period_end timestamptz,
  netlify_updated_at timestamptz,
  -- bandwidth used since the previous snapshot in the same billing period
  delta_bytes bigint,
  -- median daily delta over the previous 14 snapshots (the "normal" day)
  baseline_bytes bigint,
  -- used / elapsed share of the period
  projected_bytes bigint,
  -- 'ok' | 'warn' | 'critical' | null when status <> 'ok'
  alert_level text,
  alert_reason text,
  -- one Hebrew line for the daily report
  report_line text,
  raw jsonb
);

create index if not exists netlify_usage_snapshots_taken_at_idx
  on public.netlify_usage_snapshots (taken_at desc);

-- RLS at creation time (CLAUDE.md). No policies: only the service role
-- (Edge Functions, SQL from the reports) reads or writes this table.
alter table public.netlify_usage_snapshots enable row level security;
