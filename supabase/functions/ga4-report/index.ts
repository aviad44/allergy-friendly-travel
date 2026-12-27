import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { JWT } from "npm:google-auth-library@9";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Reporting-only integration, same shape as gsc-report — pulls real GA4
// data into pipeline_log instead of relying on the user pasting
// screenshots. Motivated by a real gap found 2026-09-29: the site fires a
// `hotel_booking_click` GA4 event (hotel_name + link_url params, see
// src/utils/googleAnalytics.ts) on every "Book Now" click, but with no way
// to see *which* hotels/pages those clicks were on without opening GA4
// Explore manually. This surfaces that breakdown automatically. Never
// writes to seo_articles or anything else live — GA4 has no equivalent of
// GSC's Indexing API concern, but the same "report-only, don't act on our
// own" posture applies.
//
// Requires two things only the user can set up (needs their own Google
// login — no tool here can do it): a Google Cloud service account with the
// Google Analytics Data API enabled, added as a Viewer on the GA4
// property (Admin > Property Access Management), with its JSON key saved
// as the GOOGLE_ANALYTICS_CREDENTIALS Supabase secret; and that GA4
// property's numeric Property ID (Admin > Property Settings) saved as the
// GA4_PROPERTY_ID secret. The same service account used for
// GOOGLE_SEARCH_CONSOLE_CREDENTIALS can be reused here — just enable the
// Analytics Data API on it too and add it as a GA4 user — no need for a
// second service account.
const HOTEL_BOOKING_CLICK_EVENT = 'hotel_booking_click';

interface GA4Row {
  dimensionValues: { value: string }[];
  metricValues: { value: string }[];
}

// GA4's standard processing delay is shorter than GSC's, but same idea:
// look at a stable trailing window rather than including today's
// still-arriving data. 30 days gives a rolling view of affiliate-relevant
// interest rather than just the last week, since booking-click volume per
// hotel is low (see the ~94-click, ~2-month sample that prompted this).
function reportingWindow(): { startDate: string; endDate: string } {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 29);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { startDate: fmt(start), endDate: fmt(end) };
}

async function getAccessToken(credentialsJson: string): Promise<string> {
  let credentials: { client_email?: string; private_key?: string };
  try {
    credentials = JSON.parse(credentialsJson);
  } catch {
    throw new Error('GOOGLE_ANALYTICS_CREDENTIALS is not valid JSON — expected the full service-account key file content');
  }
  if (!credentials.client_email || !credentials.private_key) {
    throw new Error('GOOGLE_ANALYTICS_CREDENTIALS is missing client_email/private_key');
  }
  const client = new JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    // Read-only: this integration only ever reads GA4 report data.
    scopes: ['https://www.googleapis.com/auth/analytics.readonly'],
  });
  const token = await client.authorize();
  if (!token.access_token) throw new Error('Google did not return an access token — check the service account has been added as a user on the GA4 property');
  return token.access_token;
}

// GEO measurement (2026-12-04): sessions that arrived from AI answer
// engines, by referring source. This is the only direct signal we have that
// ChatGPT/Perplexity/Copilot/Gemini/Claude are citing and linking our pages;
// no API reports AI citations themselves. Google AI Overviews clicks are
// counted by GA4 as ordinary google/organic and cannot be separated here.
const AI_SOURCE_REGEX = '.*(chatgpt|openai|perplexity|copilot|gemini\\.google|bard\\.google|claude\\.ai|you\\.com|phind|deepseek|meta\\.ai).*';

async function fetchAiReferrals(accessToken: string, propertyId: string, startDate: string, endDate: string): Promise<{ source: string; sessions: number }[]> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'sessionSource' }],
        metrics: [{ name: 'sessions' }],
        dimensionFilter: {
          filter: { fieldName: 'sessionSource', stringFilter: { matchType: 'FULL_REGEXP', value: AI_SOURCE_REGEX, caseSensitive: false } },
        },
        orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
        limit: '15',
      }),
    }
  );
  if (!res.ok) throw new Error(`Analytics Data API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return (data.rows || []).map((r: GA4Row) => ({ source: r.dimensionValues[0].value, sessions: parseInt(r.metricValues[0].value, 10) }));
}

// Social attribution (2026-12-09): social-poster tags every Facebook/
// Instagram link with utm_source=facebook|instagram, utm_medium=social,
// utm_campaign=social_post|social_boost, utm_content=<post date>. Source +
// campaign + content + landing page = one post. Reports sessions per post and
// how many hotel_booking_click events (our CJ Booking.com link) those
// sessions produced. Visits from before the tagging started show up under
// GA4's own facebook/instagram referral rows instead, not here.
interface SocialPostRow {
  source: string; campaign: string; date: string; page: string;
  sessions: number; bookingClicks: number;
}

async function fetchSocialPosts(accessToken: string, propertyId: string, startDate: string, endDate: string): Promise<SocialPostRow[]> {
  const dims = ['sessionSource', 'sessionCampaignName', 'sessionManualAdContent', 'landingPage'];
  const socialFilter = { filter: { fieldName: 'sessionMedium', stringFilter: { value: 'social' } } };
  const call = async (metric: string, eventFilter: boolean) => {
    const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: dims.map((name) => ({ name })),
        metrics: [{ name: metric }],
        dimensionFilter: eventFilter
          ? { andGroup: { expressions: [socialFilter, { filter: { fieldName: 'eventName', stringFilter: { value: HOTEL_BOOKING_CLICK_EVENT } } }] } }
          : socialFilter,
        limit: '500',
      }),
    });
    if (!res.ok) throw new Error(`Analytics Data API ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return ((await res.json()).rows || []) as GA4Row[];
  };
  const [sessionRows, clickRows] = await Promise.all([call('sessions', false), call('eventCount', true)]);
  const byKey = new Map<string, SocialPostRow>();
  const keyOf = (r: GA4Row) => r.dimensionValues.map((d) => d.value).join('|');
  const rowFor = (r: GA4Row) => {
    const k = keyOf(r);
    let row = byKey.get(k);
    if (!row) {
      const [source, campaign, date, page] = r.dimensionValues.map((d) => d.value);
      row = { source, campaign, date, page, sessions: 0, bookingClicks: 0 };
      byKey.set(k, row);
    }
    return row;
  };
  for (const r of sessionRows) rowFor(r).sessions += parseInt(r.metricValues[0].value, 10) || 0;
  for (const r of clickRows) rowFor(r).bookingClicks += parseInt(r.metricValues[0].value, 10) || 0;
  return [...byKey.values()].sort((a, b) => b.bookingClicks - a.bookingClicks || b.sessions - a.sessions);
}

async function runReport(
  accessToken: string,
  propertyId: string,
  dimensionName: string,
  startDate: string,
  endDate: string,
): Promise<GA4Row[]> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: dimensionName }],
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: {
          filter: {
            fieldName: 'eventName',
            stringFilter: { value: HOTEL_BOOKING_CLICK_EVENT },
          },
        },
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
        limit: '15',
      }),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Analytics Data API ${res.status}: ${text.slice(0, 500)}`);
  }
  const data = await res.json();
  return data.rows || [];
}

async function fetchTotalEventCount(accessToken: string, propertyId: string, startDate: string, endDate: string): Promise<number> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: {
          filter: {
            fieldName: 'eventName',
            stringFilter: { value: HOTEL_BOOKING_CLICK_EVENT },
          },
        },
      }),
    }
  );
  if (!res.ok) return 0;
  const data = await res.json();
  const value = data.rows?.[0]?.metricValues?.[0]?.value;
  return value ? parseInt(value, 10) : 0;
}

// The `pagePath` breakdown above (standard GA4 dimension, excludes query
// string) groups every live-search booking click under a single
// `/search-results` row — so if it's genuinely missing from the top-5 list,
// it's low volume there, not an artifact of query-string fragmentation.
// Added as its own query (not just inferred from byPage) so the real count
// is explicit in every report regardless of whether it makes the top 5 —
// user asked specifically whether SearchResults.tsx's "Check Availability"
// clicks (same trackHotelBookingClick() call as the article pages, see
// src/pages/SearchResults.tsx) show up at all. BEGINS_WITH rather than an
// exact match since pagePath is still the bare path with no query string,
// but matching by prefix keeps this correct even if that ever changes.
async function fetchSearchResultsClickCount(accessToken: string, propertyId: string, startDate: string, endDate: string): Promise<number> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: {
          andGroup: {
            expressions: [
              { filter: { fieldName: 'eventName', stringFilter: { value: HOTEL_BOOKING_CLICK_EVENT } } },
              { filter: { fieldName: 'pagePath', stringFilter: { matchType: 'BEGINS_WITH', value: '/search-results' } } },
            ],
          },
        },
      }),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Analytics Data API ${res.status}: ${text.slice(0, 500)}`);
  }
  const data = await res.json();
  const value = data.rows?.[0]?.metricValues?.[0]?.value;
  return value ? parseInt(value, 10) : 0;
}

// Restaurant website clicks (owner, 2026-12-26): which restaurants send the
// most visitors to their own site, so the $99 owner-profile test can go to
// the restaurants that already get real clicks from our guides.
// `restaurant_click` is fired by trackRestaurantClick() (src/utils/
// googleAnalytics.ts) on a restaurant card or "At a glance" row. 90 days,
// not 30: per-restaurant volume is low. By name needs "restaurant_name"
// registered as an event-scoped GA4 Custom Dimension (Admin > Custom
// definitions, a one-time step only the owner can do); the per-page query
// needs nothing, so it still answers which guides the clicks come from.
// By link (2026-12-27): trackRestaurantClick() also sends `link_url`, which
// GA4 maps to its built-in `linkUrl` dimension with no registration, so the
// restaurant's own site identifies it for past clicks too. If GA4 leaves
// linkUrl empty for this custom event, the rows read "(not set)" and the
// report says so.
const RESTAURANT_CLICK_EVENT = 'restaurant_click';
const RESTAURANT_WINDOW_DAYS = 90;

function restaurantWindow(): { startDate: string; endDate: string } {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (RESTAURANT_WINDOW_DAYS - 1));
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  return { startDate: fmt(start), endDate: fmt(end) };
}

async function fetchRestaurantClicks(
  accessToken: string,
  propertyId: string,
  dimensions: string[],
  startDate: string,
  endDate: string,
  limit = 25,
): Promise<{ keys: string[]; clicks: number }[]> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: dimensions.map((name) => ({ name })),
        metrics: [{ name: 'eventCount' }],
        dimensionFilter: { filter: { fieldName: 'eventName', stringFilter: { value: RESTAURANT_CLICK_EVENT } } },
        orderBys: [{ metric: { metricName: 'eventCount' }, desc: true }],
        limit: String(limit),
      }),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Analytics Data API ${res.status}: ${text.slice(0, 500)}`);
  }
  const data = await res.json();
  return ((data.rows || []) as GA4Row[]).map((r) => ({
    keys: r.dimensionValues.map((d) => d.value),
    clicks: parseInt(r.metricValues[0].value, 10) || 0,
  }));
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
  const gaCredentials = Deno.env.get('GOOGLE_ANALYTICS_CREDENTIALS');
  const propertyId = Deno.env.get('GA4_PROPERTY_ID');

  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
  if (!gaCredentials || !propertyId) {
    return new Response(JSON.stringify({
      error: 'GOOGLE_ANALYTICS_CREDENTIALS or GA4_PROPERTY_ID not configured',
      hint: 'Add a Google service-account JSON key as GOOGLE_ANALYTICS_CREDENTIALS (the same service account used for Search Console works — just also enable the Analytics Data API on it and add it as a Viewer on the GA4 property), and the GA4 property\'s numeric ID as GA4_PROPERTY_ID. See CLAUDE.md.',
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);
  const { data: logRow } = await supabase
    .from('pipeline_log')
    .insert({ run_type: 'ga4_report', status: 'running' })
    .select('id')
    .single();

  try {
    const accessToken = await getAccessToken(gaCredentials);
    const { startDate, endDate } = reportingWindow();

    // Promise.allSettled rather than Promise.all: the three queries below
    // are independent, and one failing shouldn't void the other two. This
    // was a real bug, not hypothetical — the hotel_name breakdown has
    // failed on every run since this function was created because
    // "hotel_name" was never registered as a GA4 Custom Dimension (Admin >
    // Custom definitions; required before the API will recognize
    // customEvent:hotel_name as a valid dimension — a one-time dashboard
    // step, not something any tool here can do). Under Promise.all that
    // one failure silently discarded the page-breakdown and total-click
    // count too, even though both of those queries were succeeding fine on
    // their own — so every single run logged a total failure with zero
    // data captured, despite 2/3 of the report being fully available.
    const rWin = restaurantWindow();
    const [byHotelResult, byPageResult, totalClicksResult, searchResultsClicksResult, aiReferralsResult, socialResult, restaurantByNameResult, restaurantByPageResult, restaurantByLinkResult] = await Promise.allSettled([
      runReport(accessToken, propertyId, 'customEvent:hotel_name', startDate, endDate),
      runReport(accessToken, propertyId, 'pagePath', startDate, endDate),
      fetchTotalEventCount(accessToken, propertyId, startDate, endDate),
      fetchSearchResultsClickCount(accessToken, propertyId, startDate, endDate),
      fetchAiReferrals(accessToken, propertyId, startDate, endDate),
      fetchSocialPosts(accessToken, propertyId, startDate, endDate),
      fetchRestaurantClicks(accessToken, propertyId, ['customEvent:restaurant_name', 'pagePath'], rWin.startDate, rWin.endDate),
      fetchRestaurantClicks(accessToken, propertyId, ['pagePath'], rWin.startDate, rWin.endDate),
      fetchRestaurantClicks(accessToken, propertyId, ['linkUrl', 'pagePath'], rWin.startDate, rWin.endDate, 50),
    ]);

    const partialFailures: string[] = [];

    const byHotel: GA4Row[] = byHotelResult.status === 'fulfilled' ? byHotelResult.value : [];
    if (byHotelResult.status === 'rejected') {
      const reason = byHotelResult.reason instanceof Error ? byHotelResult.reason.message : String(byHotelResult.reason);
      partialFailures.push(`hotel breakdown unavailable (${reason}) — register "hotel_name" as a GA4 Custom Dimension (Admin > Custom definitions, event scope) to enable this`);
    }

    const byPage: GA4Row[] = byPageResult.status === 'fulfilled' ? byPageResult.value : [];
    if (byPageResult.status === 'rejected') {
      const reason = byPageResult.reason instanceof Error ? byPageResult.reason.message : String(byPageResult.reason);
      partialFailures.push(`page breakdown unavailable (${reason})`);
    }

    const totalClicks: number = totalClicksResult.status === 'fulfilled' ? totalClicksResult.value : 0;
    if (totalClicksResult.status === 'rejected') {
      const reason = totalClicksResult.reason instanceof Error ? totalClicksResult.reason.message : String(totalClicksResult.reason);
      partialFailures.push(`total click count unavailable (${reason})`);
    }

    const searchResultsClicks: number = searchResultsClicksResult.status === 'fulfilled' ? searchResultsClicksResult.value : 0;
    if (searchResultsClicksResult.status === 'rejected') {
      const reason = searchResultsClicksResult.reason instanceof Error ? searchResultsClicksResult.reason.message : String(searchResultsClicksResult.reason);
      partialFailures.push(`/search-results click count unavailable (${reason})`);
    }

    const aiReferrals = aiReferralsResult.status === 'fulfilled' ? aiReferralsResult.value : [];
    if (aiReferralsResult.status === 'rejected') {
      const reason = aiReferralsResult.reason instanceof Error ? aiReferralsResult.reason.message : String(aiReferralsResult.reason);
      partialFailures.push(`AI-referral sessions unavailable (${reason})`);
    }
    const aiSessions = aiReferrals.reduce((n, r) => n + r.sessions, 0);

    const socialPosts = socialResult.status === 'fulfilled' ? socialResult.value : [];
    if (socialResult.status === 'rejected') {
      const reason = socialResult.reason instanceof Error ? socialResult.reason.message : String(socialResult.reason);
      partialFailures.push(`social-post (UTM) breakdown unavailable (${reason})`);
    }
    const socialSessions = socialPosts.reduce((n, r) => n + r.sessions, 0);
    const socialBookingClicks = socialPosts.reduce((n, r) => n + r.bookingClicks, 0);

    const topRestaurants = restaurantByNameResult.status === 'fulfilled'
      ? restaurantByNameResult.value.map((r) => ({ restaurant: r.keys[0], page: r.keys[1], clicks: r.clicks }))
      : [];
    if (restaurantByNameResult.status === 'rejected') {
      const reason = restaurantByNameResult.reason instanceof Error ? restaurantByNameResult.reason.message : String(restaurantByNameResult.reason);
      partialFailures.push(`restaurant breakdown unavailable (${reason}) — register "restaurant_name" as a GA4 Custom Dimension (Admin > Custom definitions, event scope) to enable this`);
    }
    const restaurantPages = restaurantByPageResult.status === 'fulfilled'
      ? restaurantByPageResult.value.map((r) => ({ page: r.keys[0], clicks: r.clicks }))
      : [];
    if (restaurantByPageResult.status === 'rejected') {
      const reason = restaurantByPageResult.reason instanceof Error ? restaurantByPageResult.reason.message : String(restaurantByPageResult.reason);
      partialFailures.push(`restaurant clicks by page unavailable (${reason})`);
    }
    const restaurantClicksTotal = restaurantPages.reduce((n, r) => n + r.clicks, 0);
    const restaurantLinks = restaurantByLinkResult.status === 'fulfilled'
      ? restaurantByLinkResult.value.map((r) => ({ link: r.keys[0], page: r.keys[1], clicks: r.clicks }))
      : [];
    if (restaurantByLinkResult.status === 'rejected') {
      const reason = restaurantByLinkResult.reason instanceof Error ? restaurantByLinkResult.reason.message : String(restaurantByLinkResult.reason);
      partialFailures.push(`restaurant clicks by link unavailable (${reason})`);
    }
    const knownLinks = restaurantLinks.filter((r) => r.link && r.link !== '(not set)');
    if (restaurantByLinkResult.status === 'fulfilled' && restaurantLinks.length > 0 && knownLinks.length === 0) {
      partialFailures.push('restaurant clicks by link: GA4 left linkUrl empty ("(not set)") for restaurant_click');
    }
    const linkLabel = (url: string) => {
      try { const u = new URL(url); return (u.hostname.replace(/^www\./, '') + u.pathname).replace(/\/$/, ''); } catch { return url; }
    };

    const topHotels = byHotel.map((r) => ({ hotel: r.dimensionValues[0].value, clicks: parseInt(r.metricValues[0].value, 10) }));
    const topPages = byPage.map((r) => ({ page: r.dimensionValues[0].value, clicks: parseInt(r.metricValues[0].value, 10) }));

    const summary = `${totalClicks} hotel_booking_click events in ${startDate}..${endDate}. `
      + `Top hotels: ${topHotels.slice(0, 5).map((h) => `${h.hotel} (${h.clicks})`).join(', ') || 'none'}. `
      + `Top pages: ${topPages.slice(0, 5).map((p) => `${p.page} (${p.clicks})`).join(', ') || 'none'}. `
      + `/search-results clicks: ${searchResultsClicks}. `
      + `AI-engine referral sessions: ${aiSessions}${aiReferrals.length ? ` (${aiReferrals.slice(0, 5).map((r) => `${r.source} ${r.sessions}`).join(', ')})` : ''}.`
      + ` Facebook/Instagram posts (UTM): ${socialSessions} sessions, ${socialBookingClicks} booking clicks${socialPosts.length ? ` (top: ${socialPosts.slice(0, 3).map((r) => `${r.source} ${r.campaign} ${r.date} ${r.page} ${r.sessions}s/${r.bookingClicks}c`).join(', ')})` : ''}.`
      + ` Restaurant website clicks (${rWin.startDate}..${rWin.endDate}): ${restaurantClicksTotal}${topRestaurants.length ? `. Top restaurants: ${topRestaurants.slice(0, 10).map((r) => `${r.restaurant} on ${r.page} (${r.clicks})`).join(', ')}` : knownLinks.length ? `. Top restaurant links: ${knownLinks.slice(0, 10).map((r) => `${linkLabel(r.link)} on ${r.page} (${r.clicks})`).join(', ')}` : ''}${restaurantPages.length ? `. Top pages: ${restaurantPages.slice(0, 5).map((r) => `${r.page} (${r.clicks})`).join(', ')}` : ''}.`
      + (partialFailures.length > 0 ? ` PARTIAL: ${partialFailures.join(' | ')}` : '');

    // Real data was captured for at least page breakdown or total count —
    // log success (with the partial-failure note in the summary) rather
    // than discarding it as a hard error just because the hotel breakdown
    // specifically isn't configured yet.
    const hasUsableData = byPageResult.status === 'fulfilled' || totalClicksResult.status === 'fulfilled' || searchResultsClicksResult.status === 'fulfilled';
    const status = hasUsableData ? 'success' : 'error';

    await supabase.from('pipeline_log').update({
      status, error_message: summary, finished_at: new Date().toISOString(),
    }).eq('id', logRow.id);

    return new Response(JSON.stringify({
      period: { startDate, endDate },
      totalClicks,
      topHotels,
      topPages,
      searchResultsClicks,
      aiReferrals,
      social: { sessions: socialSessions, bookingClicks: socialBookingClicks, posts: socialPosts.slice(0, 25) },
      restaurants: { period: rWin, total: restaurantClicksTotal, top: topRestaurants, byLink: restaurantLinks, byPage: restaurantPages },
      partialFailures: partialFailures.length > 0 ? partialFailures : undefined,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (err) {
    const message = err instanceof Error ? err.message : JSON.stringify(err);
    await supabase.from('pipeline_log').update({
      status: 'error', error_message: message, finished_at: new Date().toISOString(),
    }).eq('id', logRow.id);
    console.error('ga4-report error:', err);
    return new Response(JSON.stringify({ error: 'ga4-report failed', message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
