// Read-only GA4 check for a handful of our own events (2026-12-26): did they
// arrive, and with which parameters? Made to verify new tracking without
// opening GA4 by hand. Same service account and secrets as ga4-report.
// Writes nothing. Run by hand: Actions -> "GA4 Hotel Booking Click Report"
// -> Run workflow -> check_events.
//
// `realtime` covers the last 30 minutes. The realtime API cannot read
// event-scoped custom dimensions, so page_source/form only appear in `today`,
// which GA4 fills in with a delay of some hours.
//
// `kit` lists the newest confirmed trip pack signups with the tags Kit really
// has on them, next to the ones we expect. `mail` is what Resend recorded for
// our latest trip pack emails (delivered, bounced...). Neither returns an
// email address.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { JWT } from "npm:google-auth-library@9";

const EVENTS = ["trip_pack_view", "trip_pack_signup", "trip_pack_download", "email_signup"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function kitTags() {
  const key = Deno.env.get("KIT_API_KEY");
  if (!key) return { error: "KIT_API_KEY not configured" };
  const get = async (path: string) => {
    const res = await fetch(`https://api.kit.com/v4${path}`, { headers: { "X-Kit-Api-Key": key, Accept: "application/json" } });
    // Status only: a Kit error body or URL could carry the address.
    if (!res.ok) throw new Error(`Kit HTTP ${res.status}`);
    return await res.json();
  };
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data, error } = await db
      .from("newsletter_subscribers")
      .select("email, trip_pack_source, trip_pack_sent_at")
      .eq("status", "confirmed")
      .not("trip_pack_source", "is", null)
      .order("trip_pack_sent_at", { ascending: false, nullsFirst: false })
      .limit(5);
    if (error) return { error: "database read failed" };
    const out = [];
    for (const row of data ?? []) {
      const found = await get(`/subscribers?email_address=${encodeURIComponent(row.email)}&status=all`);
      const sub = found.subscribers?.[0];
      const tags = sub ? (await get(`/subscribers/${sub.id}/tags`)).tags ?? [] : [];
      out.push({
        packSentAt: row.trip_pack_sent_at,
        // Gluten-free pack signups without the weekly box are never in Kit (2026-12-29).
        expected: [
          String(row.trip_pack_source).startsWith("gf-hotels-pack") ? "gluten-free-hotels-pack" : "london-trip-pack",
          row.trip_pack_source,
        ],
        inKit: !!sub,
        state: sub?.state ?? null,
        tags: tags.map((t: { name: string; tagged_at?: string }) => ({ name: t.name, taggedAt: t.tagged_at ?? null })),
      });
    }
    return out;
  } catch (e) {
    // A network error's message can contain the URL, and with it the address.
    return { error: e instanceof Error && e.message.startsWith("Kit HTTP") ? e.message : "Kit check failed" };
  }
}

async function packMail() {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return { error: "RESEND_API_KEY not configured" };
  try {
    const res = await fetch("https://api.resend.com/emails?limit=100", { headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return { error: `Resend HTTP ${res.status} ${body?.name ?? ""}`.trim() };
    }
    const { data } = await res.json();
    return (data ?? [])
      .filter((m: { subject?: string }) => m.subject?.includes("London trip pack"))
      .slice(0, 10)
      .map((m: { subject: string; created_at: string; last_event: string }) => ({
        subject: m.subject, sentAt: m.created_at, lastEvent: m.last_event,
      }));
  } catch {
    return { error: "Resend check failed" };
  }
}

serve(async (req) => {
  const secret = Deno.env.get("CRON_SHARED_SECRET");
  if (!secret || req.headers.get("x-cron-secret") !== secret) return json({ error: "Unauthorized" }, 401);

  const credentials = Deno.env.get("GOOGLE_ANALYTICS_CREDENTIALS");
  const propertyId = Deno.env.get("GA4_PROPERTY_ID");
  if (!credentials || !propertyId) return json({ error: "GA4 secrets not configured" }, 500);

  try {
    const { client_email, private_key } = JSON.parse(credentials);
    const client = new JWT({
      email: client_email,
      key: private_key,
      scopes: ["https://www.googleapis.com/auth/analytics.readonly"],
    });
    const { access_token } = await client.authorize();

    const query = async (method: string, dimensions: string[], extra: Record<string, unknown> = {}) => {
      const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:${method}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          dimensions: dimensions.map((name) => ({ name })),
          metrics: [{ name: "eventCount" }],
          dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: EVENTS } } },
          ...extra,
        }),
      });
      const body = await res.json();
      if (!res.ok) return { error: `HTTP ${res.status}: ${String(body?.error?.message ?? "").slice(0, 300)}` };
      return (body.rows ?? []).map((r: { dimensionValues: { value: string }[]; metricValues: { value: string }[] }) => ({
        ...Object.fromEntries(dimensions.map((d, i) => [d, r.dimensionValues[i].value])),
        count: Number(r.metricValues[0].value),
      }));
    };

    const today = { dateRanges: [{ startDate: "today", endDate: "today" }] };
    const [realtime, allRealtime, pages, byPageSource, byForm, kit, mail] = await Promise.all([
      query("runRealtimeReport", ["eventName", "minutesAgo"]),
      // Every event on the site in the last 30 minutes, and the pages seen.
      query("runRealtimeReport", ["eventName", "minutesAgo", "deviceCategory"], { dimensionFilter: undefined }),
      query("runRealtimeReport", ["unifiedScreenName", "minutesAgo"], { dimensionFilter: undefined, metrics: [{ name: "screenPageViews" }] }),
      query("runReport", ["eventName", "customEvent:page_source"], today),
      query("runReport", ["eventName", "customEvent:form"], today),
      kitTags(),
      packMail(),
    ]);
    return json({ checkedAt: new Date().toISOString(), realtime, allRealtime, pages, today: { byPageSource, byForm }, kit, mail });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "failed" }, 500);
  }
});
