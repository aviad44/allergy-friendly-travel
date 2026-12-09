import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { assess, median } from "./assess.ts";

// Netlify bandwidth watch (2026-12-09). Someone in the owner's WhatsApp group
// paid inflated Netlify bills for months because a scraper bot kept copying
// their site. Netlify itself only emails at 50/75/90/100% of the allowance,
// which catches a slow leak late and says nothing about WHICH day jumped.
//
// Called once a day by the Site Agent (site-agent.yml job netlify_usage).
// Read-only against Netlify: GET /api/v1/accounts and
// GET /api/v1/accounts/{slug}/bandwidth with a personal access token, then
// one row into netlify_usage_snapshots with:
//   - used / included / projected-by-period-end
//   - delta: bandwidth used since the previous snapshot, scaled to 24h
//   - baseline: median daily delta of the previous 14 snapshots
//   - alert_level + one Hebrew report_line the daily report quotes as-is
//
// Secrets: NETLIFY_AUTH_TOKEN (required; Netlify -> User settings ->
// Applications -> Personal access tokens), NETLIFY_ACCOUNT_SLUG (optional,
// defaults to the token's first team). Without the token this logs a
// 'not_configured' row and returns 200, so the Site Agent run stays green.
// Errors also return 200 with status 'error' (the report shows them): a
// monitoring hiccup must never turn the whole daily run red.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

const BASELINE_SNAPSHOTS = 14;

async function netlifyGet(path: string, token: string) {
  const res = await fetch(`https://api.netlify.com/api/v1${path}`, {
    headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'site-agent-netlify-usage' },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Netlify ${path} -> HTTP ${res.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const reply = (row: Record<string, unknown>) =>
    new Response(JSON.stringify(row), { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  const save = async (row: Record<string, unknown>) => {
    const { error } = await supabase.from('netlify_usage_snapshots').insert(row);
    if (error) console.error('netlify_usage_snapshots insert failed:', error.message);
    return reply(row);
  };

  const token = Deno.env.get('NETLIFY_AUTH_TOKEN');
  if (!token) {
    return save({
      status: 'not_configured',
      report_line: 'Netlify: מעקב רוחב הפס עדיין לא פעיל (חסר NETLIFY_AUTH_TOKEN ב-Supabase)',
    });
  }

  let slug = Deno.env.get('NETLIFY_ACCOUNT_SLUG') || null;
  try {
    if (!slug) {
      const accounts = await netlifyGet('/accounts', token);
      slug = Array.isArray(accounts) && accounts[0]?.slug ? accounts[0].slug : null;
      if (!slug) throw new Error('token sees no Netlify team');
    }
    const bw = await netlifyGet(`/accounts/${encodeURIComponent(slug)}/bandwidth`, token);
    const used = Number(bw.used);
    const included = Number(bw.included);
    if (!Number.isFinite(used) || !Number.isFinite(included) || !bw.period_start_date || !bw.period_end_date) {
      throw new Error(`unexpected bandwidth response: ${JSON.stringify(bw).slice(0, 200)}`);
    }
    const periodStart = new Date(bw.period_start_date);
    const periodEnd = new Date(bw.period_end_date);
    const now = new Date();

    const { data: prevRows } = await supabase
      .from('netlify_usage_snapshots')
      .select('taken_at, used_bytes, period_start, delta_bytes')
      .eq('status', 'ok')
      .order('taken_at', { ascending: false })
      .limit(BASELINE_SNAPSHOTS);
    const prev = prevRows?.[0];

    let delta: number | null = null;
    if (prev && prev.used_bytes != null && prev.period_start &&
        new Date(prev.period_start).getTime() === periodStart.getTime()) {
      const hours = (now.getTime() - new Date(prev.taken_at).getTime()) / 3.6e6;
      // Ignore back-to-back manual runs: too short a gap to scale to a day.
      if (hours >= 6) delta = Math.max(0, Math.round((used - Number(prev.used_bytes)) * 24 / hours));
    }
    const baseline = median((prevRows ?? []).map((r) => r.delta_bytes).filter((d): d is number => d != null).map(Number));

    const a = assess(used, included, periodStart, periodEnd, now, delta, baseline);
    return save({
      status: 'ok',
      account_slug: slug,
      used_bytes: used,
      included_bytes: included,
      period_start: periodStart.toISOString(),
      period_end: periodEnd.toISOString(),
      netlify_updated_at: bw.last_updated_at ?? null,
      delta_bytes: delta,
      baseline_bytes: baseline != null ? Math.round(baseline) : null,
      projected_bytes: a.projected_bytes,
      alert_level: a.alert_level,
      alert_reason: a.alert_reason,
      report_line: a.report_line,
      raw: bw,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('netlify-usage failed:', msg);
    return save({
      status: 'error',
      account_slug: slug,
      report_line: `Netlify: בדיקת רוחב הפס נכשלה (${msg.slice(0, 120)})`,
      raw: { error: msg },
    });
  }
});
