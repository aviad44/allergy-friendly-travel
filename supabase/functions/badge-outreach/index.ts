// Hotel badge outreach sender (owner approved batch 1 on 2026-12-12).
//
// Sends ONLY badge_outreach rows the owner approved (status 'approved'),
// using the stored draft_subject/draft_body, at most DAILY_CAP a day, and one
// follow-up 7+ days later only to hotels that haven't answered or opted out.
// Deployed verify_jwt=false because mail clients call the one-click
// unsubscribe (List-Unsubscribe) without our anon key; the per-hotel invite
// token is the credential there. Every other action needs the key kept in
// Supabase Vault (`badge_outreach_key`, checked by the SQL function
// public.badge_outreach_key_ok, service role only). pg_cron job
// `badge-outreach-daily` calls send_batch + follow_up once a day.
//
// Never logs contact addresses.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_SEND_URL = "https://api.resend.com/emails";
const FROM = "The Allergy Free Travel team <hotels@news.allergy-free-travel.com>";
/** Replies (including "no thanks") go to the site's own inbox, forwarded by ImprovMX. */
const REPLY_TO = "contact@allergy-free-travel.com";
const SIGN_OFF = "The Allergy Free Travel team";
/** Owner-approved pacing: 5 new invitations a day. Raising it is a deliberate decision. */
const DAILY_CAP = 5;
const FOLLOW_UP_AFTER_DAYS = 7;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FUNCTION_URL = "https://embuxlxugjkjgsusrmlx.supabase.co/functions/v1/badge-outreach";
const SITE_URL = "https://www.allergy-free-travel.com";

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function startOfUtcDay(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

function hotelNameFromBody(body: string): string | null {
  const m = body.match(/^Hi (.+) team,/);
  return m ? m[1] : null;
}

function followUpBody(name: string, inviteToken: string): string {
  return `Hi ${name} team,

The free badge questionnaire for ${name} is still open. It takes about 3 minutes, and anyone on your kitchen or F&B team can fill it in.

${SITE_URL}/get-the-badge/?invite=${inviteToken}

${SIGN_OFF}

If you'd rather not hear from us, reply "no thanks" and we won't write again.`;
}

async function send(apiKey: string, to: string, subject: string, text: string, inviteToken: string) {
  const res = await fetch(RESEND_SEND_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      reply_to: REPLY_TO,
      subject,
      text,
      headers: {
        "List-Unsubscribe": `<${FUNCTION_URL}?optout=${inviteToken}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body?.id) throw new Error(`Resend ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  return body.id as string;
}

serve(async (req) => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !serviceKey) return json({ ok: false, code: "not_configured" }, 503);
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const url = new URL(req.url);

  // ------------------------------------------------ one-click unsubscribe
  const optout = url.searchParams.get("optout");
  if (optout !== null) {
    // Mail security scanners open every link in an email within seconds of
    // delivery (seen on the first batch: 4 of 5 "opt-outs" 20s after sending,
    // same TLS fingerprint, datacenter IPs). So a GET only shows a button;
    // the opt-out itself needs a POST, which is what RFC 8058 one-click
    // unsubscribe (List-Unsubscribe-Post) sends.
    if (req.method === "GET") {
      const token = UUID_RE.test(optout) ? optout : "";
      return new Response(
        `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Stop emails</title><body style="font-family:Arial,sans-serif;max-width:480px;margin:40px auto;padding:0 16px"><p>Stop emails from Allergy Free Travel about the hotel badge?</p><form method="post" action="${FUNCTION_URL}?optout=${token}"><button type="submit" style="padding:10px 18px">Yes, stop emails</button></form></body>`,
        { headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    }
    if (req.method === "POST" && UUID_RE.test(optout)) {
      const now = new Date().toISOString();
      await db
        .from("badge_outreach")
        .update({ status: "opted_out", opted_out_at: now, updated_at: now })
        .eq("invite_token", optout);
    }
    return new Response(
      "<!doctype html><meta charset=utf-8><title>Unsubscribed</title><p style=\"font-family:Arial,sans-serif\">Done. We won't email you again about the Allergy Free Travel badge.</p>",
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  if (req.method !== "POST") return json({ ok: false, code: "method_not_allowed" }, 405);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, code: "invalid_request" }, 400);
  }
  const { data: keyOk, error: keyErr } = await db.rpc("badge_outreach_key_ok", { k: String(body.key ?? "") });
  if (keyErr || keyOk !== true) return json({ ok: false, code: "unauthorized" }, 401);
  if (!apiKey) return json({ ok: false, code: "not_configured" }, 503);
  const action = body.action;

  // Checks that the reply address accepts mail before any hotel is emailed.
  if (action === "test_reply") {
    const id = await send(
      apiKey,
      REPLY_TO,
      "[TEST] Allergy Free Travel: hotel badge reply address check",
      "This is a test from the hotel badge outreach. It checks that replies from hotels reach this inbox. No hotel received this email.",
      "00000000-0000-0000-0000-000000000000",
    );
    return json({ ok: true, id });
  }

  if (action === "email_status") {
    const id = String(body.id ?? "");
    if (!UUID_RE.test(id)) return json({ ok: false, code: "invalid_id" }, 400);
    const r = await fetch(`${RESEND_SEND_URL}/${id}`, { headers: { Authorization: `Bearer ${apiKey}` } });
    const b = await r.json().catch(() => ({}));
    return json({ ok: r.ok, last_event: b?.last_event ?? null });
  }

  if (action === "send_batch") {
    const { count, error } = await db
      .from("badge_outreach")
      .select("id", { count: "exact", head: true })
      .gte("sent_at", startOfUtcDay());
    if (error || count === null) return json({ ok: false, code: "count_failed" }, 500);
    const room = DAILY_CAP - count;
    if (room <= 0) return json({ ok: true, sent: 0, reason: "daily_cap" });
    const { data: rows } = await db
      .from("badge_outreach")
      .select("id, contact_email, draft_subject, draft_body, invite_token")
      .eq("status", "approved")
      .is("sent_at", null)
      .is("opted_out_at", null)
      .not("contact_email", "is", null)
      .not("draft_body", "is", null)
      .order("approved_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(room);
    const results: Record<string, unknown>[] = [];
    for (const r of rows ?? []) {
      try {
        const id = await send(apiKey, r.contact_email, r.draft_subject, r.draft_body, r.invite_token);
        const now = new Date().toISOString();
        await db.from("badge_outreach").update({
          status: "sent", sent_at: now, provider_message_id: id, updated_at: now,
        }).eq("id", r.id).eq("status", "approved");
        results.push({ outreach_id: r.id, ok: true });
      } catch (e) {
        console.error("badge-outreach send failed:", r.id, e instanceof Error ? e.message : e);
        results.push({ outreach_id: r.id, ok: false });
      }
    }
    return json({ ok: true, sent: results.filter((x) => x.ok).length, results });
  }

  if (action === "follow_up") {
    const cutoff = new Date(Date.now() - FOLLOW_UP_AFTER_DAYS * 86400000).toISOString();
    const { count } = await db
      .from("badge_outreach")
      .select("id", { count: "exact", head: true })
      .gte("followed_up_at", startOfUtcDay());
    const room = DAILY_CAP - (count ?? DAILY_CAP);
    if (room <= 0) return json({ ok: true, sent: 0, reason: "daily_cap" });
    const { data: rows } = await db
      .from("badge_outreach")
      .select("id, contact_email, draft_subject, draft_body, invite_token")
      .eq("status", "sent")
      .lte("sent_at", cutoff)
      .is("followed_up_at", null)
      .is("opted_out_at", null)
      .order("sent_at", { ascending: true })
      .limit(room);
    const results: Record<string, unknown>[] = [];
    for (const r of rows ?? []) {
      // Anyone who started the questionnaire from this invite gets no reminder.
      const { count: answered } = await db
        .from("badge_responses")
        .select("id", { count: "exact", head: true })
        .eq("outreach_id", r.id);
      if (answered === null || answered > 0) continue;
      const name = hotelNameFromBody(r.draft_body ?? "");
      if (!name) continue;
      try {
        const id = await send(apiKey, r.contact_email, `Re: ${r.draft_subject}`, followUpBody(name, r.invite_token), r.invite_token);
        const now = new Date().toISOString();
        await db.from("badge_outreach").update({
          status: "followed_up", followed_up_at: now, provider_message_id: id, updated_at: now,
        }).eq("id", r.id).eq("status", "sent");
        results.push({ outreach_id: r.id, ok: true });
      } catch (e) {
        console.error("badge-outreach follow-up failed:", r.id, e instanceof Error ? e.message : e);
        results.push({ outreach_id: r.id, ok: false });
      }
    }
    return json({ ok: true, sent: results.filter((x) => x.ok).length, results });
  }

  return json({ ok: false, code: "invalid_action" }, 400);
});
