// Read-only GA4 check for a handful of our own events (2026-12-26): did they
// arrive, and with which parameters? Made to verify new tracking without
// opening GA4 by hand. Same service account and secrets as ga4-report.
// Writes nothing. Run by hand: Actions -> "GA4 Hotel Booking Click Report"
// -> Run workflow -> check_events.
//
// `realtime` covers the last 30 minutes. The realtime API cannot read
// event-scoped custom dimensions, so page_source/form only appear in `today`,
// which GA4 fills in with a delay of some hours.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { JWT } from "npm:google-auth-library@9";

const EVENTS = ["trip_pack_view", "trip_pack_signup", "trip_pack_download", "email_signup"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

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
    const [realtime, byPageSource, byForm] = await Promise.all([
      query("runRealtimeReport", ["eventName", "minutesAgo"]),
      query("runReport", ["eventName", "customEvent:page_source"], today),
      query("runReport", ["eventName", "customEvent:form"], today),
    ]);
    return json({ checkedAt: new Date().toISOString(), realtime, today: { byPageSource, byForm } });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "failed" }, 500);
  }
});
