// Trip-planning pilot ("Rome Celiac Shortlist", /trip-planning/). Deployed
// verify_jwt=false like hotel-badge/newsletter. The logic lives in
// handler.ts (actions) and pilot.ts (match check, pilot limits, email text);
// this file only wires the real Supabase client and Resend into it.
// See docs/trip-planning-service.md.
//
// Safety:
//   - Fails CLOSED: no sender / owner address => submit returns 503, nothing stored;
//     no CRON_SHARED_SECRET => every owner action is refused.
//   - No payment link is ever sent automatically: only the owner's `quote`,
//     and only when the match check passes and fewer than 3 orders are paid.
//   - The owner's notification carries only the request id and a link to the
//     protected Supabase table. Email addresses and health details are never logged.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";
import { handle, SITE_URL, type Mailer, type Repo, type Row } from "./handler.ts";
import { PAID_STATUSES, PILOT, type PlaceRow } from "./pilot.ts";

const PROJECT_REF = "embuxlxugjkjgsusrmlx";
const DASHBOARD_URL = `https://supabase.com/dashboard/project/${PROJECT_REF}/editor`;
const TABLE = "trip_plan_requests";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function makeMailer(): Mailer | null {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("TRIP_PLAN_FROM") || Deno.env.get("NEWSLETTER_FROM");
  const owner = Deno.env.get("TRIP_PLAN_OWNER_EMAIL");
  const replyTo = Deno.env.get("TRIP_PLAN_REPLY_TO") || owner;
  if (!key || !from || !owner) return null;
  const resend = new Resend(key);
  return {
    owner,
    async send(to, subject, paras) {
      const text = paras.join("\n\n") + "\n\nAllergy Free Travel\n" + SITE_URL;
      const html =
        `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px">` +
        paras.map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</p>`).join("") +
        `<p style="margin:0;color:#6b7280">Allergy Free Travel</p></div>`;
      const res = await resend.emails.send({ from, to: [to], subject, text, html, reply_to: replyTo ?? undefined });
      if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
    },
  };
}

function makeRepo(): Repo {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const count = async (q: any): Promise<number | null> => {
    const { count, error } = await q;
    return error || count === null ? null : count;
  };
  return {
    countSince: (iso) => count(db.from(TABLE).select("id", { count: "exact", head: true }).gt("created_at", iso)),
    countByEmailSince: (email, iso) =>
      count(db.from(TABLE).select("id", { count: "exact", head: true }).eq("contact_email", email).gt("created_at", iso)),
    paidCount: () =>
      count(db.from(TABLE).select("id", { count: "exact", head: true }).eq("pilot", PILOT.id).in("status", [...PAID_STATUSES])),
    async insert(row) {
      const { data, error } = await db.from(TABLE).insert(row).select("id").single();
      if (error) console.error("trip-plan insert failed:", error.message);
      return data ?? null;
    },
    async remove(id) {
      await db.from(TABLE).delete().eq("id", id);
    },
    async get(id) {
      const { data } = await db.from(TABLE).select("*").eq("id", id).maybeSingle();
      return (data as Row) ?? null;
    },
    async getByToken(token) {
      const { data } = await db.from(TABLE).select("status, plan").eq("view_token", token).maybeSingle();
      return (data as Row) ?? null;
    },
    async update(id, patch, fromStatuses) {
      let q = db.from(TABLE).update(patch).eq("id", id);
      if (fromStatuses) q = q.in("status", fromStatuses);
      const { data, error } = await q.select("id");
      return !error && (data?.length ?? 0) > 0;
    },
    async loadRome() {
      const [h, r] = await Promise.all([
        db
          .from("hotels")
          .select("id, name, address, latitude, longitude, booking_url, sources:hotel_sources(snippet, source_url, source_type)")
          .ilike("city", "rome")
          .eq("active", true)
          .limit(300),
        db
          .from("restaurants")
          .select("id, name, address, latitude, longitude, sources:restaurant_sources(snippet, source_url, source_type)")
          .ilike("city", "rome")
          .eq("active", true)
          .limit(400),
      ]);
      if (h.error || r.error) throw new Error(h.error?.message ?? r.error?.message);
      return { hotels: (h.data ?? []) as unknown as PlaceRow[], restaurants: (r.data ?? []) as unknown as PlaceRow[] };
    },
    async pilotRows() {
      const { data } = await db
        .from(TABLE)
        .select("id, status, source, in_scope, coverage, quoted_at, paid_at, delivered_at, minutes_review, minutes_prep, minutes_correspondence")
        .eq("pilot", PILOT.id);
      return (data as Row[]) ?? [];
    },
    async dueFollowups(today) {
      const { data } = await db
        .from(TABLE)
        .select("id, contact_name, contact_email")
        .eq("status", "delivered")
        .is("followed_up_at", null)
        .lte("followup_due", today)
        .limit(20);
      return (data as Row[]) ?? [];
    },
  };
}

serve((req) =>
  handle(req, {
    repo: makeRepo(),
    mailer: makeMailer(),
    cronSecret: Deno.env.get("CRON_SHARED_SECRET") ?? null,
    dashboardUrl: DASHBOARD_URL,
    paymentUrl: Deno.env.get("TRIP_PLAN_PAYMENT_URL") ?? null,
    pilotOpen: Deno.env.get("TRIP_PLAN_PILOT_OPEN") !== "false",
    now: () => new Date(),
    log: (m) => console.error(m),
  })
);
