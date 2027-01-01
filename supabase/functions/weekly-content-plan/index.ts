import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { JWT } from "npm:google-auth-library@9";
import { instagramResearch, type InstagramResearch } from "./instagram.ts";
import { audienceMarkdown, buildAudienceDashboard, type Ga4Runner, type SubscriberRow } from "./audience.ts";

// Weekly feedback loop (2026-12-09, owner asked for the agent to pick next
// week's articles and Facebook/Instagram promotions from real performance
// data instead of a fixed rotation).
//
// Runs on the Site Agent's Monday 06:00 UTC reports run, after gsc-report and
// ga4-report. Reads (all read-only):
//   - Google Search Console: 28 days of clicks/impressions/position per page
//     and per search query (GOOGLE_SEARCH_CONSOLE_CREDENTIALS)
//   - GA4: 28 days of page views, hotel_booking_click (every one of these is
//     a click on our CJ Booking.com link) and affiliate_click per page
//     (GOOGLE_ANALYTICS_CREDENTIALS + GA4_PROPERTY_ID)
//   - CJ Affiliate commissions, optional: only when CJ_PERSONAL_ACCESS_TOKEN
//     and CJ_PUBLISHER_CID are set. CJ reports by placement sub-ID (sid), not
//     by page, so it is reported as context and never drives a page choice.
// and writes ONE row to content_plan_weekly:
//   - hotel_cities / restaurant_cities: cities content-pipeline tries FIRST
//     this week, before its normal rotation. Same number of attempts and the
//     same Google/Tripadvisor budget guards as before; only the ORDER changes.
//   - promote: up to 3 proven articles social-poster re-promotes on the
//     plan's boost_days (one extra post per boost day, default Wed + Sat).
//   - suggestions: title/description rewrites for low-CTR pages. Never
//     applied automatically.
// Nothing here writes article content, spends API budget or posts anything.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GSC_PROPERTY_ID = 'sc-domain:allergy-free-travel.com';
const WINDOW_DAYS = 28;
const MAX_CITIES_PER_TYPE = 6;
const MAX_GROW_PER_TYPE = 2;
const MAX_PROMOTE = 3;
const BOOST_COOLDOWN_DAYS = 28;

type ContentType = 'hotel' | 'restaurant';

interface PageStats {
  views: number;
  socialSessions: number;
  socialBookingClicks: number;
  bookingClicks: number;
  affiliateClicks: number;
  gscClicks: number;
  gscImpressions: number;
  gscPosition: number | null;
}

interface CityPick { city: string; country: string; score: number; reasons: string[] }

const fmt = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => { const d = new Date(); d.setUTCDate(d.getUTCDate() - n); return d; };

function normPath(p: string): string {
  let path = p;
  try { if (/^https?:\/\//.test(p)) path = new URL(p).pathname; } catch { /* keep as is */ }
  path = path.split('?')[0].toLowerCase();
  if (!path.endsWith('/')) path += '/';
  return path;
}

function articlePath(contentType: string, slug: string): string {
  return `/${contentType === 'restaurant' ? 'restaurants' : 'destinations'}/${slug}/`.toLowerCase();
}

function mondayOf(d: Date): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = x.getUTCDay() || 7; // 1..7, Monday = 1
  x.setUTCDate(x.getUTCDate() - (dow - 1));
  return fmt(x);
}

async function googleToken(credentialsJson: string, scope: string, label: string): Promise<string> {
  let creds: { client_email?: string; private_key?: string };
  try { creds = JSON.parse(credentialsJson); } catch { throw new Error(`${label} is not valid JSON`); }
  if (!creds.client_email || !creds.private_key) throw new Error(`${label} is missing client_email/private_key`);
  const client = new JWT({ email: creds.client_email, key: creds.private_key, scopes: [scope] });
  const token = await client.authorize();
  if (!token.access_token) throw new Error(`Google returned no access token for ${label}`);
  return token.access_token;
}

async function gscQuery(token: string, dimension: 'page' | 'query', startDate: string, endDate: string) {
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_PROPERTY_ID)}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate, endDate, dimensions: [dimension], rowLimit: 1000 }),
    },
  );
  if (!res.ok) throw new Error(`Search Console ${dimension} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.rows || []) as { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[];
}

// Striking distance (2026-12-10): page x query rows, to see which searches a
// page already ranks 4-20 for. Those are the cheapest wins: a title, intro or
// FAQ that answers the exact query can move it onto the top of page 1.
async function gscPageQueries(token: string, startDate: string, endDate: string) {
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_PROPERTY_ID)}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ startDate, endDate, dimensions: ['page', 'query'], rowLimit: 5000 }),
    },
  );
  if (!res.ok) throw new Error(`Search Console page/query ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.rows || []) as { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[];
}

async function ga4ByPage(token: string, propertyId: string, startDate: string, endDate: string) {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dateRanges: [{ startDate, endDate }],
      dimensions: [{ name: 'pagePath' }, { name: 'eventName' }],
      metrics: [{ name: 'eventCount' }],
      dimensionFilter: {
        filter: { fieldName: 'eventName', inListFilter: { values: ['page_view', 'hotel_booking_click', 'affiliate_click'] } },
      },
      limit: '5000',
    }),
  });
  if (!res.ok) throw new Error(`Analytics Data API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.rows || []).map((r: any) => ({
    path: r.dimensionValues[0].value as string,
    event: r.dimensionValues[1].value as string,
    count: parseInt(r.metricValues[0].value, 10) || 0,
  }));
}

// Facebook/Instagram posts, per post (2026-12-09). social-poster tags its
// links utm_source=facebook|instagram, utm_medium=social,
// utm_campaign=social_post|social_boost, utm_content=<post date>; this reads
// back sessions and hotel_booking_click (CJ Booking.com) per post. Same query
// as ga4-report's fetchSocialPosts.
interface SocialPost { source: string; campaign: string; date: string; page: string; sessions: number; bookingClicks: number }
async function ga4SocialPosts(token: string, propertyId: string, startDate: string, endDate: string): Promise<SocialPost[]> {
  const dims = ['sessionSource', 'sessionCampaignName', 'sessionManualAdContent', 'landingPage'];
  const social = { filter: { fieldName: 'sessionMedium', stringFilter: { value: 'social' } } };
  const call = async (metric: string, clicksOnly: boolean) => {
    const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: dims.map((name) => ({ name })),
        metrics: [{ name: metric }],
        dimensionFilter: clicksOnly
          ? { andGroup: { expressions: [social, { filter: { fieldName: 'eventName', stringFilter: { value: 'hotel_booking_click' } } }] } }
          : social,
        limit: '500',
      }),
    });
    if (!res.ok) throw new Error(`Analytics Data API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return ((await res.json()).rows || []) as any[];
  };
  const [sessionRows, clickRows] = await Promise.all([call('sessions', false), call('eventCount', true)]);
  const byKey = new Map<string, SocialPost>();
  const rowFor = (r: any) => {
    const vals = r.dimensionValues.map((d: any) => d.value as string);
    const k = vals.join('|');
    let row = byKey.get(k);
    if (!row) { row = { source: vals[0], campaign: vals[1], date: vals[2], page: vals[3], sessions: 0, bookingClicks: 0 }; byKey.set(k, row); }
    return row;
  };
  for (const r of sessionRows) rowFor(r).sessions += parseInt(r.metricValues[0].value, 10) || 0;
  for (const r of clickRows) rowFor(r).bookingClicks += parseInt(r.metricValues[0].value, 10) || 0;
  return [...byKey.values()].sort((a, b) => b.bookingClicks - a.bookingClicks || b.sessions - a.sessions);
}

// --- Conversion report (2026-12-09) ---
// Which traffic sources and which articles bring hotel_booking_click events
// (every one is a click on our CJ Booking.com link; CJ's own API isn't
// connected, so clicks stand in for revenue). GA4 sessions and booking
// clicks per session source/medium/channel group, and per landing page.
// Stored in inputs.conversions; reports.site_daily() shows it on Tuesdays
// from 2026-12-22 (two weeks after the Facebook/Instagram UTM tags went live
// on 2026-12-09, so posts have data).
const CONVERSIONS_REPORT_FROM = '2026-12-21';
// Same list as ga4-report's AI_SOURCE_REGEX. Google AI Overviews clicks are
// counted by GA4 as google/organic and can't be split out.
const AI_SOURCE_RE = /(chatgpt|openai|perplexity|copilot|gemini\.google|bard\.google|claude\.ai|you\.com|phind|deepseek|meta\.ai)/i;

type Channel = 'google_organic' | 'ai_search' | 'other_search' | 'facebook' | 'instagram' | 'pinterest' | 'other_social' | 'email' | 'direct' | 'referral' | 'other';
const CHANNEL_HE: Record<Channel, string> = {
  google_organic: 'גוגל אורגני',
  ai_search: 'מנועי AI (ChatGPT וכו׳)',
  other_search: 'מנועי חיפוש אחרים',
  facebook: 'פייסבוק',
  instagram: 'אינסטגרם',
  pinterest: 'פינטרסט',
  other_social: 'רשתות אחרות',
  email: 'ניוזלטר/מייל',
  direct: 'ישיר',
  referral: 'אתרים מפנים',
  other: 'אחר',
};

function channelOf(source: string, medium: string, group: string): Channel {
  const s = source.toLowerCase(); const m = medium.toLowerCase(); const g = group.toLowerCase();
  if (AI_SOURCE_RE.test(s)) return 'ai_search';
  if (/facebook|^fb$|^m\.facebook|^l\.facebook/.test(s)) return 'facebook';
  if (/instagram|^ig$/.test(s)) return 'instagram';
  if (/pinterest/.test(s)) return 'pinterest';
  if (s === 'google' && m === 'organic') return 'google_organic';
  if (g.includes('organic search') || m === 'organic') return 'other_search';
  if (g.includes('social')) return 'other_social';
  if (g === 'email' || m === 'email' || /newsletter/.test(s)) return 'email';
  if (g === 'direct') return 'direct';
  if (g === 'referral' || m === 'referral') return 'referral';
  return 'other';
}

interface ChannelRow { channel: Channel; label: string; sessions: number; booking_clicks: number; rate: number; share: number; top_sources: string[] }
interface ArticleConv { page: string; booking_clicks: number; sessions: number; by_channel: Partial<Record<Channel, number>>; main_channel: Channel | null }

async function ga4Conversions(token: string, propertyId: string, startDate: string, endDate: string) {
  const run = async (dims: string[], metric: string, clicksOnly: boolean, limit: string) => {
    const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: dims.map((name) => ({ name })),
        metrics: [{ name: metric }],
        ...(clicksOnly ? { dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: 'hotel_booking_click' } } } } : {}),
        limit,
      }),
    });
    if (!res.ok) throw new Error(`Analytics Data API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return (((await res.json()).rows || []) as any[]).map((r) => ({
      d: r.dimensionValues.map((x: any) => x.value as string),
      n: parseInt(r.metricValues[0].value, 10) || 0,
    }));
  };
  const srcDims = ['sessionSource', 'sessionMedium', 'sessionDefaultChannelGroup'];
  const pageDims = ['landingPage', 'sessionSource', 'sessionMedium', 'sessionDefaultChannelGroup'];
  const [srcSessions, srcClicks, pageSessions, pageClicks] = await Promise.all([
    run(srcDims, 'sessions', false, '1000'),
    run(srcDims, 'eventCount', true, '1000'),
    run(pageDims, 'sessions', false, '5000'),
    run(pageDims, 'eventCount', true, '2000'),
  ]);

  const ch = new Map<Channel, { sessions: number; clicks: number; sources: Map<string, number> }>();
  const chFor = (c: Channel) => { let x = ch.get(c); if (!x) { x = { sessions: 0, clicks: 0, sources: new Map() }; ch.set(c, x); } return x; };
  for (const r of srcSessions) {
    const x = chFor(channelOf(r.d[0], r.d[1], r.d[2]));
    x.sessions += r.n;
  }
  for (const r of srcClicks) {
    const x = chFor(channelOf(r.d[0], r.d[1], r.d[2]));
    x.clicks += r.n;
    const key = `${r.d[0]} / ${r.d[1]}`;
    x.sources.set(key, (x.sources.get(key) || 0) + r.n);
  }
  const totalSessions = [...ch.values()].reduce((n, x) => n + x.sessions, 0);
  const totalClicks = [...ch.values()].reduce((n, x) => n + x.clicks, 0);
  const channels: ChannelRow[] = [...ch.entries()]
    .map(([c, x]) => ({
      channel: c, label: CHANNEL_HE[c], sessions: x.sessions, booking_clicks: x.clicks,
      rate: x.sessions ? Math.round((x.clicks / x.sessions) * 1000) / 10 : 0,
      share: totalClicks ? Math.round((x.clicks / totalClicks) * 1000) / 10 : 0,
      top_sources: [...x.sources.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} (${n})`),
    }))
    .sort((a, b) => b.booking_clicks - a.booking_clicks || b.sessions - a.sessions);

  const pages = new Map<string, ArticleConv>();
  const pageFor = (p: string) => {
    const k = normPath(p || '/');
    let x = pages.get(k);
    if (!x) { x = { page: k, booking_clicks: 0, sessions: 0, by_channel: {}, main_channel: null }; pages.set(k, x); }
    return x;
  };
  for (const r of pageSessions) pageFor(r.d[0]).sessions += r.n;
  for (const r of pageClicks) {
    const x = pageFor(r.d[0]);
    const c = channelOf(r.d[1], r.d[2], r.d[3]);
    x.booking_clicks += r.n;
    x.by_channel[c] = (x.by_channel[c] || 0) + r.n;
  }
  for (const x of pages.values()) {
    const best = Object.entries(x.by_channel).sort((a, b) => (b[1] as number) - (a[1] as number))[0];
    x.main_channel = best ? best[0] as Channel : null;
  }
  const articles = [...pages.values()].sort((a, b) => b.booking_clicks - a.booking_clicks || b.sessions - a.sessions);
  return { totalSessions, totalClicks, channels, articles };
}

// Plain rules, no LLM. Each recommendation is one Hebrew sentence the daily
// report prints as is. Nothing here changes the site; the plan's own picks
// (promote, grow cities) already weigh booking clicks.
function conversionRecommendations(
  c: Awaited<ReturnType<typeof ga4Conversions>>,
  titleOf: (path: string) => string | null,
): string[] {
  const recs: string[] = [];
  if (c.totalClicks < 5) {
    recs.push(`עדיין מעט מדי קליקים לבוקינג (${c.totalClicks}) כדי להסיק מאיזה מקור ההכנסות מגיעות. ממשיכים לאסוף נתונים.`);
    return recs;
  }
  const avg = c.totalSessions ? c.totalClicks / c.totalSessions : 0;
  const byCh = new Map(c.channels.map((x) => [x.channel, x]));
  const top = c.channels[0];
  if (top && top.booking_clicks > 0) {
    recs.push(`המקור המוביל: ${top.label}, ${top.share}% מהקליקים לבוקינג (${top.booking_clicks}). זה הערוץ שהכי כדאי להמשיך להשקיע בו.`);
  }
  // Small channels that convert well: worth more volume.
  for (const x of c.channels) {
    if (x === top || x.sessions < 20 || x.booking_clicks < 2 || !avg) continue;
    if (x.booking_clicks / x.sessions >= avg * 1.5 && x.share < 25) {
      const how = x.channel === 'facebook' || x.channel === 'instagram'
        ? 'כדאי להגדיל קידום חוזר של הכתבות שהצליחו שם'
        : x.channel === 'ai_search'
          ? 'כדאי לחזק את מבנה התשובות (שאלות ותשובות, עובדות עם מקור) בכתבות שמצוטטות'
          : x.channel === 'email'
            ? 'כדאי לקדם הרשמה לניוזלטר'
            : 'כדאי להביא ממנו יותר תנועה';
      recs.push(`${x.label} ממיר טוב (${x.rate}% מהביקורים מסתיימים בקליק לבוקינג, ממוצע האתר ${Math.round(avg * 1000) / 10}%) אבל הוא רק ${x.share}% מהקליקים: ${how}.`);
    }
  }
  // Big channels that don't convert.
  for (const x of c.channels) {
    if (x.sessions >= 100 && avg && x.booking_clicks / x.sessions < avg * 0.4) {
      recs.push(`${x.label} מביא ${x.sessions} ביקורים אבל רק ${x.booking_clicks} קליקים לבוקינג: הכתבות שנכנסים אליהן משם כנראה לא מובילות למלון. לבדוק את דפי הנחיתה.`);
    }
  }
  const ai = byCh.get('ai_search');
  if (!ai || ai.sessions === 0) {
    recs.push('אין עדיין ביקורים ממנועי AI (ChatGPT, Perplexity וכו׳). סוכן ה-SEO ממשיך לעבוד על llms.txt ומבנה הכתבות.');
  } else if (ai.booking_clicks === 0) {
    recs.push(`מנועי AI הביאו ${ai.sessions} ביקורים ועדיין אף קליק לבוקינג.`);
  }
  // Articles: earners and leaks.
  const earners = c.articles.filter((a) => a.booking_clicks >= 2).slice(0, 3);
  if (earners.length) {
    recs.push('הכתבות שמביאות הכי הרבה קליקים לבוקינג: ' + earners.map((a) =>
      `${titleOf(a.page) || a.page} (${a.booking_clicks}${a.main_channel ? `, בעיקר מ${CHANNEL_HE[a.main_channel]}` : ''})`).join('; ')
      + '. כדאי להרחיב אותן ולקדם אותן שוב.');
  }
  const leaks = c.articles
    .filter((a) => a.sessions >= 100 && a.booking_clicks === 0 && /^\/(destinations|restaurants)\//.test(a.page))
    .slice(0, 3);
  if (leaks.length) {
    recs.push('כתבות עם הרבה ביקורים ובלי אף קליק לבוקינג: ' + leaks.map((a) => `${titleOf(a.page) || a.page} (${a.sessions} ביקורים)`).join('; ')
      + '. כדאי לבדוק שיש בהן מלונות עם קישור הזמנה בולט.');
  }
  return recs;
}

// CJ Commission Detail API (GraphQL). Optional and best-effort: any error is
// reported in the plan's inputs and never fails the plan.
async function cjCommissions(token: string, cid: string, since: string, before: string) {
  const query = `{ publisherCommissions(forPublishers: ["${cid.replace(/[^0-9]/g, '')}"], sincePostingDate: "${since}T00:00:00Z", beforePostingDate: "${before}T00:00:00Z") { count payloadComplete records { postingDate shopperId actionStatus pubCommissionAmountUsd saleAmountUsd advertiserName } } }`;
  const res = await fetch('https://commissions.api.cj.com/query', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`CJ ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text);
  if (data.errors?.length) throw new Error(`CJ: ${JSON.stringify(data.errors).slice(0, 300)}`);
  const records = data.data?.publisherCommissions?.records || [];
  const bySid: Record<string, { commissions: number; usd: number }> = {};
  for (const r of records) {
    const sid = r.shopperId || '(none)';
    bySid[sid] ??= { commissions: 0, usd: 0 };
    bySid[sid].commissions += 1;
    bySid[sid].usd += parseFloat(r.pubCommissionAmountUsd || '0') || 0;
  }
  const totalUsd = records.reduce((n: number, r: any) => n + (parseFloat(r.pubCommissionAmountUsd || '0') || 0), 0);
  return { count: records.length, totalUsd: Math.round(totalUsd * 100) / 100, bySid };
}

function addCity(map: Map<string, CityPick>, city: string, country: string, score: number, reason: string) {
  const key = city.toLowerCase();
  const cur = map.get(key);
  if (cur) { cur.score += score; cur.reasons.push(reason); }
  else map.set(key, { city, country, score, reasons: [reason] });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
  const supabase = createClient(supabaseUrl, supabaseKey);

  let dryRun = false;
  try { const body = await req.json(); dryRun = body?.dry_run === true; } catch { /* no body */ }

  const { data: logRow } = dryRun ? { data: null } : await supabase
    .from('pipeline_log').insert({ run_type: 'content_plan', status: 'running' }).select('id').single();

  try {
    const sources: Record<string, string> = {};
    const stats = new Map<string, PageStats>();
    const statFor = (path: string) => {
      const p = normPath(path);
      let s = stats.get(p);
      if (!s) { s = { views: 0, socialSessions: 0, socialBookingClicks: 0, bookingClicks: 0, affiliateClicks: 0, gscClicks: 0, gscImpressions: 0, gscPosition: null }; stats.set(p, s); }
      return s;
    };

    // --- Search Console (data lags ~3 days) ---
    const gscEnd = fmt(daysAgo(3));
    const gscStart = fmt(daysAgo(3 + WINDOW_DAYS - 1));
    let queries: { keys: string[]; clicks: number; impressions: number }[] = [];
    let pageQueries: { keys: string[]; clicks: number; impressions: number; position: number }[] = [];
    const gscCreds = Deno.env.get('GOOGLE_SEARCH_CONSOLE_CREDENTIALS');
    if (gscCreds) {
      try {
        const token = await googleToken(gscCreds, 'https://www.googleapis.com/auth/webmasters.readonly', 'GOOGLE_SEARCH_CONSOLE_CREDENTIALS');
        const [pages, qs] = await Promise.all([
          gscQuery(token, 'page', gscStart, gscEnd),
          gscQuery(token, 'query', gscStart, gscEnd),
        ]);
        for (const r of pages) {
          const s = statFor(r.keys[0]);
          s.gscClicks += r.clicks; s.gscImpressions += r.impressions; s.gscPosition = r.position;
        }
        queries = qs;
        try { pageQueries = await gscPageQueries(token, gscStart, gscEnd); }
        catch (e) { sources.search_console_page_queries = `error: ${e instanceof Error ? e.message : String(e)}`; }
        sources.search_console = `ok: ${pages.length} pages, ${qs.length} queries (${gscStart}..${gscEnd})`;
      } catch (e) { sources.search_console = `error: ${e instanceof Error ? e.message : String(e)}`; }
    } else sources.search_console = 'not configured (GOOGLE_SEARCH_CONSOLE_CREDENTIALS)';

    // --- GA4 ---
    const gaEnd = fmt(daysAgo(1));
    const gaStart = fmt(daysAgo(WINDOW_DAYS));
    let socialPosts: SocialPost[] = [];
    let conversions: Awaited<ReturnType<typeof ga4Conversions>> | null = null;
    const gaCreds = Deno.env.get('GOOGLE_ANALYTICS_CREDENTIALS');
    const propertyId = Deno.env.get('GA4_PROPERTY_ID');
    if (gaCreds && propertyId) {
      try {
        const token = await googleToken(gaCreds, 'https://www.googleapis.com/auth/analytics.readonly', 'GOOGLE_ANALYTICS_CREDENTIALS');
        const rows = await ga4ByPage(token, propertyId, gaStart, gaEnd);
        for (const r of rows) {
          const s = statFor(r.path);
          if (r.event === 'page_view') s.views += r.count;
          else if (r.event === 'hotel_booking_click') s.bookingClicks += r.count;
          else if (r.event === 'affiliate_click') s.affiliateClicks += r.count;
        }
        try {
          socialPosts = await ga4SocialPosts(token, propertyId, gaStart, gaEnd);
          for (const p of socialPosts) {
            const st = statFor(p.page);
            st.socialSessions += p.sessions; st.socialBookingClicks += p.bookingClicks;
          }
          sources.social_utm = `ok: ${socialPosts.length} post/landing-page rows`;
        } catch (e) { sources.social_utm = `error: ${e instanceof Error ? e.message : String(e)}`; }
        try {
          conversions = await ga4Conversions(token, propertyId, gaStart, gaEnd);
          sources.conversions = `ok: ${conversions.channels.length} channels, ${conversions.totalClicks} booking clicks`;
        } catch (e) { sources.conversions = `error: ${e instanceof Error ? e.message : String(e)}`; }
        sources.ga4 = `ok: ${rows.length} page/event rows (${gaStart}..${gaEnd})`;
      } catch (e) { sources.ga4 = `error: ${e instanceof Error ? e.message : String(e)}`; }
    } else sources.ga4 = 'not configured (GOOGLE_ANALYTICS_CREDENTIALS / GA4_PROPERTY_ID)';

    // --- CJ (optional) ---
    let cj: unknown = null;
    const cjToken = Deno.env.get('CJ_PERSONAL_ACCESS_TOKEN');
    const cjCid = Deno.env.get('CJ_PUBLISHER_CID');
    if (cjToken && cjCid) {
      try {
        cj = await cjCommissions(cjToken, cjCid, fmt(daysAgo(30)), fmt(daysAgo(-1)));
        sources.cj = 'ok';
      } catch (e) { sources.cj = `error: ${e instanceof Error ? e.message : String(e)}`; }
    } else sources.cj = 'not configured (CJ_PERSONAL_ACCESS_TOKEN / CJ_PUBLISHER_CID); booking clicks come from GA4 hotel_booking_click';

    // --- Weekly audience dashboard (2027-01-01, audience.ts): last 7 days.
    // Never fails the plan: anything it can't read is marked "not measured".
    let audience: Awaited<ReturnType<typeof buildAudienceDashboard>> | null = null;
    let audienceMd = '';
    try {
      const aWindow = { start: fmt(daysAgo(7)), end: fmt(daysAgo(1)) };
      let ga4: Ga4Runner | null = null;
      let ga4Off = 'GA4 not configured (GOOGLE_ANALYTICS_CREDENTIALS / GA4_PROPERTY_ID)';
      if (gaCreds && propertyId) {
        try {
          const aToken = await googleToken(gaCreds, 'https://www.googleapis.com/auth/analytics.readonly', 'GOOGLE_ANALYTICS_CREDENTIALS');
          ga4 = async (q) => {
            const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${aToken}`, 'Content-Type': 'application/json' },
              body: JSON.stringify({
                dateRanges: [{ startDate: aWindow.start, endDate: aWindow.end }],
                dimensions: q.dimensions.map((name) => ({ name })),
                metrics: [{ name: q.metric }],
                ...(q.event ? { dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: q.event } } } } : {}),
                limit: String(q.limit ?? 100),
              }),
            });
            if (!res.ok) throw new Error(`Analytics Data API ${res.status}: ${(await res.text()).slice(0, 300)}`);
            return (((await res.json()).rows || []) as any[]).map((r) => ({
              d: (r.dimensionValues || []).map((x: any) => x.value as string),
              n: parseInt(r.metricValues[0].value, 10) || 0,
            }));
          };
        } catch (e) { ga4Off = `GA4 sign-in failed: ${e instanceof Error ? e.message : String(e)}`; }
      }
      // No email column is read. The signup_* columns come with migration
      // 20270101090000; until it is applied, read without them.
      const since = new Date(Date.now() - 9 * 86_400_000).toISOString();
      let columnsReady = true;
      let subs: SubscriberRow[] | null = null;
      const full = await supabase.from('newsletter_subscribers')
        .select('source, status, created_at, confirmed_at, newsletter_requested_at, signup_page, signup_destination, signup_topic, signup_campaign')
        .or(`created_at.gte.${since},confirmed_at.gte.${since}`).limit(5000);
      if (!full.error) subs = (full.data || []) as SubscriberRow[];
      else {
        columnsReady = false;
        const basic = await supabase.from('newsletter_subscribers')
          .select('source, status, created_at, confirmed_at, newsletter_requested_at')
          .or(`created_at.gte.${since},confirmed_at.gte.${since}`).limit(5000);
        subs = basic.error ? null : (basic.data || []) as SubscriberRow[];
      }
      audience = await buildAudienceDashboard({
        ga4, ga4Off, subscribers: subs, columnsReady,
        topicTagsOn: Deno.env.get('KIT_TOPIC_TAGS') === 'true',
        window: aWindow,
      });
      audienceMd = audienceMarkdown(audience);
      sources.audience = `ok: ${aWindow.start}..${aWindow.end}${columnsReady ? '' : ' (signup columns not applied yet)'}`;
    } catch (e) { sources.audience = `error: ${e instanceof Error ? e.message : String(e)}`; }

    if (!sources.search_console.startsWith('ok') && !sources.ga4.startsWith('ok')) {
      throw new Error(`No performance data available. Search Console: ${sources.search_console}. GA4: ${sources.ga4}`);
    }

    // --- Articles and their cities ---
    const { data: articles, error: artErr } = await supabase
      .from('seo_articles')
      .select('id, slug, title, content_type, hotel_ids, restaurant_ids, published_at, posted_to_facebook_at, posted_to_instagram_at')
      .eq('status', 'published');
    if (artErr) throw new Error(`seo_articles: ${artErr.message}`);

    const firstHotelIds = (articles || []).filter((a) => a.content_type !== 'restaurant' && a.hotel_ids?.length).map((a) => a.hotel_ids[0]);
    const firstRestIds = (articles || []).filter((a) => a.content_type === 'restaurant' && a.restaurant_ids?.length).map((a) => a.restaurant_ids[0]);
    const [{ data: hotelPlaces }, { data: restPlaces }, { data: allHotelCities }, { data: allRestCities }] = await Promise.all([
      supabase.from('hotels').select('id, city, country').in('id', firstHotelIds.length ? firstHotelIds : ['00000000-0000-0000-0000-000000000000']),
      supabase.from('restaurants').select('id, city, country').in('id', firstRestIds.length ? firstRestIds : ['00000000-0000-0000-0000-000000000000']),
      supabase.from('hotels').select('city, country').not('city', 'is', null).limit(5000),
      supabase.from('restaurants').select('city, country').not('city', 'is', null).limit(5000),
    ]);
    const placeById = new Map<string, { city: string; country: string }>();
    for (const p of [...(hotelPlaces || []), ...(restPlaces || [])]) placeById.set(p.id, { city: (p.city || '').trim(), country: (p.country || '').trim() });

    // city -> country, from every place we have on record
    const countryOf = new Map<string, string>();
    for (const p of [...(allHotelCities || []), ...(allRestCities || [])]) {
      const c = (p.city || '').trim();
      if (c && p.country && !countryOf.has(c.toLowerCase())) countryOf.set(c.toLowerCase(), p.country.trim());
    }

    // --- Instagram research (read-only, see instagram.ts) ---
    let instagram: InstagramResearch | null = null;
    const igUserId = Deno.env.get('INSTAGRAM_BUSINESS_ACCOUNT_ID');
    const fbPageToken = Deno.env.get('FACEBOOK_PAGE_ACCESS_TOKEN');
    if (igUserId && fbPageToken && Deno.env.get('INSTAGRAM_RESEARCH_ENABLED') !== 'false') {
      try {
        instagram = await instagramResearch(igUserId, fbPageToken, countryOf);
        sources.instagram = `ok: ${instagram.accounts_ok.length} accounts read, ${instagram.accounts_skipped.length} skipped`
          + (instagram.own && 'error' in instagram.own ? `; own account: ${instagram.own.error}` : '');
      } catch (e) { sources.instagram = `error: ${e instanceof Error ? e.message : String(e)}`; }
    } else sources.instagram = 'not configured (INSTAGRAM_BUSINESS_ACCOUNT_ID / FACEBOOK_PAGE_ACCESS_TOKEN)';

    interface Art { slug: string; title: string; type: ContentType; city: string; country: string; s: PageStats; published_at: string; fb: string | null; ig: string | null }
    const arts: Art[] = [];
    for (const a of articles || []) {
      const type: ContentType = a.content_type === 'restaurant' ? 'restaurant' : 'hotel';
      const firstId = type === 'restaurant' ? a.restaurant_ids?.[0] : a.hotel_ids?.[0];
      const place = firstId ? placeById.get(firstId) : undefined;
      arts.push({
        slug: a.slug, title: a.title, type,
        city: place?.city || '', country: place?.country || '',
        s: stats.get(articlePath(type, a.slug)) || { views: 0, socialSessions: 0, socialBookingClicks: 0, bookingClicks: 0, affiliateClicks: 0, gscClicks: 0, gscImpressions: 0, gscPosition: null },
        published_at: a.published_at, fb: a.posted_to_facebook_at, ig: a.posted_to_instagram_at,
      });
    }
    // A "city" equal to its country (e.g. "Greece", "Italy") is a country
    // round-up, not a city content-pipeline can search.
    const isRealCity = (city: string, country: string) =>
      !!city && !!country && city.toLowerCase() !== country.toLowerCase();

    const hasArticle = { hotel: new Set<string>(), restaurant: new Set<string>() };
    for (const a of arts) if (a.city) hasArticle[a.type].add(a.city.toLowerCase());

    const demandScore = (s: PageStats) => s.gscImpressions / 10 + s.gscClicks * 3 + s.views / 10 + s.bookingClicks * 5;

    const picksFor = (type: ContentType): CityPick[] => {
      const other: ContentType = type === 'hotel' ? 'restaurant' : 'hotel';
      const typeWord = type === 'hotel' ? 'hotel' : 'restaurant';
      const map = new Map<string, CityPick>();

      // 1) Gap: the city's other guide already gets search demand, but there
      //    is no guide of this type for it yet.
      for (const a of arts) {
        if (a.type !== other || !isRealCity(a.city, a.country) || hasArticle[type].has(a.city.toLowerCase())) continue;
        const score = demandScore(a.s);
        if (score < 3) continue;
        addCity(map, a.city, a.country, score,
          `${other} guide /${other === 'restaurant' ? 'restaurants' : 'destinations'}/${a.slug}/ had ${a.s.gscImpressions} Google impressions, ${a.s.gscClicks} clicks, ${a.s.views} views in ${WINDOW_DAYS}d; no ${typeWord} guide yet`);
      }

      // 2) Demand: Google search queries naming a city we have no guide of
      //    this type for.
      const cityNames = [...countryOf.keys()].filter((c) => c.length >= 4);
      const demand = new Map<string, { impressions: number; clicks: number; examples: string[] }>();
      for (const q of queries) {
        const text = ` ${q.keys[0].toLowerCase()} `;
        for (const c of cityNames) {
          if (!text.includes(` ${c} `) || hasArticle[type].has(c)) continue;
          const d = demand.get(c) || { impressions: 0, clicks: 0, examples: [] };
          d.impressions += q.impressions; d.clicks += q.clicks;
          if (d.examples.length < 2) d.examples.push(q.keys[0]);
          demand.set(c, d);
        }
      }
      for (const [c, d] of demand) {
        const country = countryOf.get(c) || '';
        const city = c.replace(/\b\w/g, (ch) => ch.toUpperCase());
        if (!isRealCity(city, country)) continue;
        const score = d.impressions / 5 + d.clicks * 3;
        if (score < 3) continue;
        addCity(map, city, country, score, `Google searches like "${d.examples.join('", "')}" (${d.impressions} impressions) with no ${typeWord} guide for this city`);
      }

      // 2b) Social demand: destinations that leading allergy-travel accounts
      //     on Instagram posted about lately, with no guide of this type yet.
      //     Weighted low: a tie-breaker next to real search demand.
      for (const c of instagram?.cities || []) {
        if (!isRealCity(c.city, c.country) || hasArticle[type].has(c.city.toLowerCase())) continue;
        const score = c.accounts * 2 + c.mentions;
        if (score < 3) continue;
        addCity(map, c.city, c.country, score, `mentioned in ${c.mentions} recent Instagram posts by ${c.accounts} leading allergy/celiac accounts; no ${typeWord} guide for this city`);
      }

      // 3) Grow: a guide of this type that already earns (booking clicks) or
      //    sits close to page 1 — re-check the city for more real places.
      //    content-pipeline merges new finds into the existing article.
      const grow = arts
        .filter((a) => a.type === type && isRealCity(a.city, a.country))
        .map((a) => {
          const nearPage1 = a.s.gscPosition !== null && a.s.gscPosition >= 4 && a.s.gscPosition <= 20 && a.s.gscImpressions >= 50;
          const score = a.s.bookingClicks * 5 + (nearPage1 ? a.s.gscImpressions / 20 : 0);
          return { a, score, nearPage1 };
        })
        .filter((g) => g.score >= 5)
        .sort((x, y) => y.score - x.score)
        .slice(0, MAX_GROW_PER_TYPE);
      for (const g of grow) {
        addCity(map, g.a.city, g.a.country, g.score,
          `grow existing guide /${type === 'restaurant' ? 'restaurants' : 'destinations'}/${g.a.slug}/: ${g.a.s.bookingClicks} booking clicks` +
          (g.nearPage1 ? `, average Google position ${g.a.s.gscPosition?.toFixed(1)} on ${g.a.s.gscImpressions} impressions` : ''));
      }

      return [...map.values()]
        .sort((x, y) => y.score - x.score)
        .slice(0, MAX_CITIES_PER_TYPE)
        .map((p) => ({ ...p, score: Math.round(p.score * 10) / 10 }));
    };

    const hotelCities = picksFor('hotel');
    const restaurantCities = picksFor('restaurant');

    // --- Re-promotion picks ---
    const weekStart = mondayOf(new Date());
    const { data: recentPlans } = await supabase
      .from('content_plan_weekly')
      .select('week_start, boosts, tried_cities')
      .gte('week_start', fmt(daysAgo(BOOST_COOLDOWN_DAYS + 7)));
    const recentlyBoosted = new Set<string>();
    for (const p of recentPlans || []) {
      for (const b of (p.boosts || []) as any[]) {
        if (b?.slug && b?.at && new Date(b.at).getTime() >= daysAgo(BOOST_COOLDOWN_DAYS).getTime()) recentlyBoosted.add(b.slug);
      }
    }
    // socialSessions: visits that earlier tagged Facebook/Instagram posts of
    // this article brought in. Booking clicks from them are already inside
    // bookingClicks, so only the social visits themselves add a small bonus.
    const value = (s: PageStats) => s.bookingClicks * 10 + s.affiliateClicks * 5 + s.gscClicks * 3 + s.views / 20 + s.gscImpressions / 100 + s.socialSessions / 5;
    const promote = arts
      // only articles the daily flow already posted on both platforms and
      // that are at least 14 days old: newer ones are still in its queue
      .filter((a) => a.fb && a.ig && a.published_at && new Date(a.published_at).getTime() < daysAgo(14).getTime())
      .filter((a) => !recentlyBoosted.has(a.slug))
      .filter((a) => a.s.bookingClicks >= 1 || a.s.gscClicks >= 3 || a.s.views >= 50)
      .map((a) => ({ a, score: value(a.s) }))
      .sort((x, y) => y.score - x.score)
      .slice(0, MAX_PROMOTE)
      .map(({ a, score }) => ({
        slug: a.slug, content_type: a.type, title: a.title, score: Math.round(score * 10) / 10,
        reason: `${a.s.bookingClicks} booking clicks, ${a.s.affiliateClicks} other affiliate clicks, ${a.s.views} views, ${a.s.gscClicks} Google clicks in ${WINDOW_DAYS}d`
          + (a.s.socialSessions ? `; ${a.s.socialSessions} visits and ${a.s.socialBookingClicks} booking clicks from its Facebook/Instagram posts` : ''),
      }));

    // --- Suggestions (never applied automatically) ---
    const pathToArt = new Map(arts.map((a) => [articlePath(a.type, a.slug), a]));
    const suggestions: unknown[] = [];
    for (const [path, s] of stats) {
      if (s.gscImpressions >= 100 && s.gscPosition !== null && s.gscPosition <= 15 && s.gscClicks / s.gscImpressions < 0.01) {
        suggestions.push({
          type: 'rewrite_title_meta', path, title: pathToArt.get(path)?.title || null,
          detail: `${s.gscImpressions} impressions at average position ${s.gscPosition.toFixed(1)} but ${s.gscClicks} clicks: try a clearer title/description`,
        });
      }
    }
    suggestions.splice(5);

    // Striking distance: per page, the searches it ranks 4-20 for, most
    // impressions first. Read-only input for the SEO agent and for title /
    // intro / FAQ work; nothing here changes a page.
    const striking = new Map<string, { impressions: number; clicks: number; queries: { query: string; impressions: number; clicks: number; position: number }[] }>();
    for (const r of pageQueries) {
      if (r.position < 4 || r.position > 20 || r.impressions < 5) continue;
      const path = normPath(r.keys[0]);
      const e = striking.get(path) || { impressions: 0, clicks: 0, queries: [] };
      e.impressions += r.impressions; e.clicks += r.clicks;
      e.queries.push({ query: r.keys[1], impressions: r.impressions, clicks: r.clicks, position: Math.round(r.position * 10) / 10 });
      striking.set(path, e);
    }
    const strikingDistance = [...striking.entries()]
      .sort((x, y) => y[1].impressions - x[1].impressions)
      .slice(0, 20)
      .map(([path, e]) => ({
        path, title: pathToArt.get(path)?.title || null, impressions: e.impressions, clicks: e.clicks,
        queries: e.queries.sort((a, b) => b.impressions - a.impressions).slice(0, 8),
      }));

    const topPages = [...stats.entries()]
      .map(([path, s]) => ({ path, ...s, value: Math.round(value(s) * 10) / 10 }))
      .sort((x, y) => y.value - x.value)
      .slice(0, 15);

    // Conversion report: never lets a bug here fail the plan itself.
    let conversionsBlock: unknown = null;
    if (conversions) {
      try {
        conversionsBlock = {
          window: `${gaStart}..${gaEnd}`,
          report_from: CONVERSIONS_REPORT_FROM,
          sessions: conversions.totalSessions,
          booking_clicks: conversions.totalClicks,
          channels: conversions.channels,
          top_articles: conversions.articles.filter((a) => a.booking_clicks > 0).slice(0, 10)
            .map((a) => ({ ...a, title: pathToArt.get(a.page)?.title || null })),
          recommendations: conversionRecommendations(conversions, (p) => pathToArt.get(p)?.title || null),
        };
      } catch (e) { sources.conversions = `error: ${e instanceof Error ? e.message : String(e)}`; }
    }

    // Re-running in the same week keeps what already happened this week.
    const existing = (recentPlans || []).find((p) => p.week_start === weekStart) as any;
    const row = {
      week_start: weekStart,
      hotel_cities: hotelCities,
      restaurant_cities: restaurantCities,
      promote,
      suggestions,
      instagram,
      inputs: {
        sources, window_days: WINDOW_DAYS, top_pages: topPages, cj,
        striking_distance: strikingDistance,
        social: {
          sessions: socialPosts.reduce((n, p) => n + p.sessions, 0),
          booking_clicks: socialPosts.reduce((n, p) => n + p.bookingClicks, 0),
          by_campaign: Object.fromEntries(['social_post', 'social_boost'].map((c) => {
            const rows = socialPosts.filter((p) => p.campaign === c);
            return [c, { posts: rows.length, sessions: rows.reduce((n, p) => n + p.sessions, 0), booking_clicks: rows.reduce((n, p) => n + p.bookingClicks, 0) }];
          })),
          top_posts: socialPosts.slice(0, 15),
        },
        conversions: conversionsBlock,
        audience,
      },
      ...(existing ? {} : { tried_cities: [], boosts: [] }),
    };

    if (!dryRun) {
      const { error: upErr } = await supabase.from('content_plan_weekly').upsert(row, { onConflict: 'week_start' });
      if (upErr) throw new Error(`content_plan_weekly: ${upErr.message}`);
    }

    const summary = `Plan for week of ${weekStart}. Hotel cities: ${hotelCities.map((c) => c.city).join(', ') || 'none'}. `
      + `Restaurant cities: ${restaurantCities.map((c) => c.city).join(', ') || 'none'}. `
      + `Re-promote: ${promote.map((p) => p.slug).join(', ') || 'none'}. `
      + `Facebook/Instagram (UTM): ${socialPosts.reduce((n, p) => n + p.sessions, 0)} visits, ${socialPosts.reduce((n, p) => n + p.bookingClicks, 0)} booking clicks. `
      + (instagram ? `Instagram: trending ${instagram.hashtags.slice(0, 5).map((h) => '#' + h.tag).join(' ') || 'none'}. ` : '')
      + (conversions ? `Booking clicks by source: ${conversions.channels.filter((c) => c.booking_clicks > 0).map((c) => `${c.channel} ${c.booking_clicks}`).join(', ') || 'none'}. ` : '')
      + `Sources: ${Object.entries(sources).map(([k, v]) => `${k} ${v.split(':')[0]}`).join(', ')}.`;

    if (logRow) {
      await supabase.from('pipeline_log').update({ status: 'success', error_message: summary, finished_at: new Date().toISOString() }).eq('id', logRow.id);
    }

    return new Response(JSON.stringify({ dryRun, summary, ...row, audience_markdown: audienceMd }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (err) {
    const message = err instanceof Error ? err.message : JSON.stringify(err);
    if (logRow) {
      await supabase.from('pipeline_log').update({ status: 'error', error_message: message, finished_at: new Date().toISOString() }).eq('id', logRow.id);
    }
    console.error('weekly-content-plan error:', err);
    return new Response(JSON.stringify({ error: 'weekly-content-plan failed', message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
