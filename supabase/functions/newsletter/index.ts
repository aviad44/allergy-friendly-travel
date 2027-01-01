// Newsletter signup with double opt-in.
//
// One public endpoint, three actions (POST JSON body {action, ...}):
//   subscribe   {email, source?, website?, newsletter_opt_in?}
//                                           -> stores a *pending* row and emails
//                                              a confirmation link. A London trip pack
//                                              source (trip-pack.ts) gets the pack's own
//                                              email; someone already confirmed is
//                                              emailed the pack link instead
//   confirm     {token}                     -> pending -> confirmed (the consent record)
//   unsubscribe {token}                     -> any -> unsubscribed
//   confirm_reminders {dry_run?}            -> admin only (x-cron-secret): the one
//                                              reminder to pending signups that
//                                              asked for the newsletter, 3+ days
//                                              after their confirmation email
//                                              (2026-12-28, see below)
//   welcome_sequence {dry_run?}             -> admin only (x-cron-secret): the 4
//                                              welcome emails of the gluten-free
//                                              hotels pack (2026-12-29, see below)
//   email_card  {email, source, language, allergies, translated_text, guide_path, website?}
//                                           -> emails the visitor their allergy
//                                              translation card (2026-12-20). A new
//                                              address is stored *pending* and the
//                                              same email carries the double opt-in
//                                              link; nobody joins the list or Kit
//                                              without clicking it.
//   erase       {email, dry_run?}           -> admin only (x-cron-secret): delete on
//                                              request (2027-01-01). Removes every Kit
//                                              tag and unsubscribes in Kit, then deletes
//                                              the row. Dry run unless dry_run is false.
//
// Audience fields (2027-01-01, audience.ts): subscribe and email_card may send
// signup_page / signup_destination / signup_topic / signup_campaign. They are
// validated, stored on a new or pending row, and become Kit tags (dest-,
// campaign-, and topic- only while KIT_TOPIC_TAGS=true) at the confirm click.
//
// The confirm/unsubscribe links in emails point at SPA pages
// (/newsletter/confirm/, /newsletter/unsubscribe/) that POST here when the
// visitor clicks a button. They are deliberately NOT one-click GET endpoints:
// corporate mail scanners prefetch every link in an email, which would
// auto-confirm (or auto-unsubscribe) people who never clicked anything.
//
// Kit (added 2026-12-19): after the double opt-in click, the address is also
// pushed to Kit with a tag for the guide it signed up from (see kit.ts).
// newsletter_subscribers stays the source of truth.
//
// Safety properties (this is a public, unauthenticated endpoint that makes us
// send email to arbitrary addresses, so it is a mail-bombing / spam-relay
// target unless constrained):
//   - Fails CLOSED: no NEWSLETTER_FROM sender configured => 503, nothing stored.
//   - Never reveals whether an address is already subscribed (identical
//     {ok:true} for new / pending / confirmed / unsubscribed).
//   - Per-address resend cooldown + a GLOBAL cap on confirmation emails per
//     hour, so the endpoint can't be used to flood a victim or burn the
//     Resend quota. If the cap can't be checked, the signup is refused.
//   - Honeypot field for naive bots.
//   - Email addresses are never written to logs.
//   - Table has RLS enabled with no policies; only this function (service
//     role) can touch it.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";
import { kitConfigured, kitEraseSubscriber, kitSubscribe, kitTagsFor, kitUnsubscribe } from "./kit.ts";
import { cardEmail, parseCardInput } from "./card-email.ts";
import {
  isGfPackSource, packOf, packParam, tripPackConfirmEmail, tripPackLinkEmail, tripPackPage, tripPackTags,
} from "./trip-pack.ts";
import { dueWelcomeStep, welcomeEmail, WELCOME_STEPS } from "./welcome-email.ts";
import { confirmReminderEmail, REMINDER_NOTICE } from "./reminder-email.ts";
import { audienceColumns, audienceKitTags, parseSignupAudience, topicTagsEnabled } from "./audience.ts";

const SITE_URL = "https://www.allergy-free-travel.com";

/** A visitor who already got a confirmation email can't trigger another one for this long. */
const RESEND_COOLDOWN_MS = 60 * 60 * 1000;
/** A confirmation link stops working this long after it was emailed. */
const CONFIRM_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/**
 * Global ceiling on confirmation emails per rolling hour. Our own guard, in
 * the same spirit as the Google/Tripadvisor cost ceilings: a bot hammering the
 * form hits this long before it can hurt the sender reputation or the Resend
 * quota. Raising it is a deliberate decision, not a tweak.
 */
const MAX_CONFIRMATION_EMAILS_PER_HOUR = 30;
/** The same address can't be sent another translation card for this long. */
const CARD_COOLDOWN_MS = 10 * 60 * 1000;
/** The confirmation reminder goes out this long after the latest confirmation email... */
const REMINDER_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
/** ...and only while that email's link still works (no reminder for a stale signup). */
const REMINDER_WINDOW_MS = CONFIRM_LINK_TTL_MS;
/** At most this many reminders per run, inside the shared hourly email cap. */
const MAX_REMINDERS_PER_RUN = 20;
/** At most this many welcome emails per run, inside the shared hourly email cap. */
const MAX_WELCOME_PER_RUN = 20;

const EMAIL_RE = /^[^\s@<>"',;:()\[\]\\]+@[^\s@<>"',;:()\[\]\\]+\.[^\s@<>"',;:()\[\]\\]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SOURCE_RE = /^[a-z0-9_-]{1,64}$/;

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed =
    origin === SITE_URL ||
    origin === "https://allergy-free-travel.com" ||
    // Netlify deploy previews: deploy-preview-N--<site>.netlify.app
    /^https:\/\/[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(origin) ||
    /^http:\/\/localhost:\d+$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : SITE_URL,
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function json(req: Request, body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(req), "Content-Type": "application/json" },
  });
}

function confirmationEmail(confirmUrl: string) {
  const subject = "Confirm your subscription to Allergy-Free Travel";
  const text =
    `Thanks for signing up for the Allergy-Free Travel newsletter.\n\n` +
    `Please confirm your email address by opening this link:\n${confirmUrl}\n\n` +
    `The link works for 7 days. If you didn't sign up, just ignore this email: ` +
    `you won't be subscribed. ${REMINDER_NOTICE}\n\n` +
    `Allergy-Free Travel\n${SITE_URL}/`;
  const html = `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
  <h2 style="color:#115e59;margin:0 0 16px">Confirm your subscription</h2>
  <p>Thanks for signing up for the Allergy-Free Travel newsletter &mdash; evidence-based hotel and restaurant guides for travelers with food allergies.</p>
  <p>Please confirm your email address:</p>
  <p style="margin:24px 0"><a href="${confirmUrl}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">Confirm my subscription</a></p>
  <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><a href="${confirmUrl}" style="color:#0d9488;word-break:break-all">${confirmUrl}</a></p>
  <p style="font-size:13px;color:#6b7280">The link works for 7 days. If you didn't sign up, just ignore this email: you won't be subscribed. ${REMINDER_NOTICE}</p>
  <p style="font-size:13px;color:#6b7280">Allergy-Free Travel &middot; <a href="${SITE_URL}/" style="color:#0d9488">allergy-free-travel.com</a></p>
</body></html>`;
  return { subject, text, html };
}

type Db = ReturnType<typeof createClient>;

/**
 * Addresses this function emailed in the last hour (confirmation,
 * translation-card, trip pack and welcome emails share one budget, MAX_CONFIRMATION_EMAILS_PER_HOUR).
 * null = couldn't check, and callers then refuse (fail closed).
 */
async function emailsSentLastHour(db: Db): Promise<number | null> {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await db
    .from("newsletter_subscribers")
    .select("id", { count: "exact", head: true })
    .or(
      `confirmation_sent_at.gt.${hourAgo},card_sent_at.gt.${hourAgo},trip_pack_sent_at.gt.${hourAgo},welcome_sent_at.gt.${hourAgo}`,
    );
  if (error || count === null) {
    console.error("newsletter cap check failed:", error?.message);
    return null;
  }
  return count;
}

/**
 * Pushes one confirmed subscriber to Kit (see kit.ts) and records the outcome
 * on the row. Never throws: a Kit problem must not fail the visitor's confirm.
 */
async function syncToKit(
  db: Db,
  row: {
    id: string; email: string; source: string | null; trip_pack_source: string | null; pack_only?: boolean | null;
    signup_destination?: string | null; signup_topic?: string | null; signup_campaign?: string | null;
  },
): Promise<boolean> {
  // A gluten-free pack signup that didn't tick the weekly box never reaches Kit
  // (Kit sends the weekly issue to everyone active there).
  if (!kitConfigured() || row.pack_only) return false;
  try {
    // The pack tags are added even when a later signup elsewhere replaced `source`.
    const tags = new Set([
      ...kitTagsFor(row.source),
      ...tripPackTags(row.trip_pack_source),
      // Audience plan (2027-01-01): destination, campaign and (switch on) topic.
      ...audienceKitTags(row, topicTagsEnabled(Deno.env.get("KIT_TOPIC_TAGS"))),
    ]);
    await kitSubscribe(row.email, [...tags]);
    await db
      .from("newsletter_subscribers")
      .update({ kit_synced_at: new Date().toISOString(), kit_unsubscribed_at: null, kit_error: null })
      .eq("id", row.id);
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("newsletter: Kit sync failed:", msg);
    await db.from("newsletter_subscribers").update({ kit_error: msg.slice(0, 500) }).eq("id", row.id);
    return false;
  }
}

/**
 * Mirrors an unsubscribe into Kit. Never throws. On success the row gets
 * `kit_unsubscribed_at`; on failure it stays null and `newsletter-send`
 * retries it before the next Kit issue (and won't send while it fails).
 */
async function unsubscribeInKit(db: Db, row: { id: string; email: string }): Promise<boolean> {
  if (!kitConfigured()) return false;
  try {
    await kitUnsubscribe(row.email);
    await db
      .from("newsletter_subscribers")
      .update({ kit_unsubscribed_at: new Date().toISOString(), kit_error: null })
      .eq("id", row.id);
    return true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("newsletter: Kit unsubscribe failed:", msg);
    await db.from("newsletter_subscribers").update({ kit_error: msg.slice(0, 500) }).eq("id", row.id);
    return false;
  }
}

/**
 * Emails the trip pack link to someone already on the list who asked for it,
 * and adds the pack tags in Kit. Returns an error code, or null when done (or
 * when the address got the link within the cooldown).
 */
async function sendPackToSubscriber(
  db: Db,
  resendApiKey: string,
  from: string,
  sub: {
    id: string;
    email: string;
    source: string;
    page: string;
    lastSentAt: string | null;
    packOnly: boolean;
    welcomeStep: number;
  },
): Promise<string | null> {
  if (sub.lastSentAt && Date.now() - new Date(sub.lastSentAt).getTime() < RESEND_COOLDOWN_MS) return null;
  const nowIso = new Date().toISOString();
  // Gluten-free pack: this link email stands in for welcome email 1, so the
  // daily run continues with email 2 two days later.
  const welcome = isGfPackSource(sub.source) && sub.welcomeStep === 0 ? { welcome_step: 1, welcome_sent_at: nowIso } : {};
  const { error } = await db
    .from("newsletter_subscribers")
    .update({ trip_pack_source: sub.source, trip_pack_sent_at: nowIso, ...welcome })
    .eq("id", sub.id);
  if (error) {
    console.error("newsletter trip pack update failed:", error.message);
    return "server_error";
  }
  const msg = tripPackLinkEmail(sub.page);
  try {
    const resend = new Resend(resendApiKey);
    const res = await resend.emails.send({ from, to: [sub.email], subject: msg.subject, html: msg.html, text: msg.text });
    if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
  } catch (e) {
    console.error("newsletter trip pack send failed:", e instanceof Error ? e.message : e);
    // Release the cooldown/cap reservation so the visitor can retry.
    await db
      .from("newsletter_subscribers")
      .update({
        trip_pack_sent_at: sub.lastSentAt,
        ...(Object.keys(welcome).length ? { welcome_step: 0, welcome_sent_at: null } : {}),
      })
      .eq("id", sub.id);
    return "send_failed";
  }
  if (kitConfigured() && !sub.packOnly) {
    try {
      await kitSubscribe(sub.email, tripPackTags(sub.source));
    } catch (e) {
      console.error("newsletter: Kit trip pack tag failed:", e instanceof Error ? e.message : e);
    }
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeadersFor(req) });
  }
  // One-click unsubscribe (RFC 8058). The newsletter emails carry
  //   List-Unsubscribe: <.../functions/v1/newsletter?action=unsubscribe&token=...>
  //   List-Unsubscribe-Post: List-Unsubscribe=One-Click
  // so Gmail/Apple Mail can show their own "Unsubscribe" button, which POSTs
  // here. Because mail clients call it without our anon key, this function
  // is deployed with verify_jwt=false; the unguessable per-subscriber token
  // is the credential, exactly as on the unsubscribe page.
  const reqUrl = new URL(req.url);
  if (reqUrl.searchParams.get("action") === "unsubscribe" && reqUrl.searchParams.has("token")) {
    const token = reqUrl.searchParams.get("token") ?? "";
    if (!UUID_RE.test(token)) return new Response("Invalid link", { status: 400 });
    if (req.method === "GET") {
      // A plain GET (mail scanners prefetch links) must never unsubscribe
      // anyone: send the visitor to the page that has the confirm button.
      return new Response(null, {
        status: 302,
        headers: { Location: `${SITE_URL}/newsletter/unsubscribe/?token=${token}` },
      });
    }
    if (req.method === "POST") {
      const url = Deno.env.get("SUPABASE_URL");
      const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (!url || !key) return new Response("Not configured", { status: 503 });
      const db = createClient(url, key, { auth: { persistSession: false } });
      const { data, error } = await db
        .from("newsletter_subscribers")
        .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
        .eq("unsubscribe_token", token)
        .select("id, email");
      if (error) {
        console.error("newsletter one-click unsubscribe failed:", error.message);
        return new Response("Server error", { status: 500 });
      }
      if (!data || data.length === 0) return new Response("Unknown link", { status: 404 });
      await unsubscribeInKit(db, data[0]);
      return new Response("Unsubscribed", { status: 200 });
    }
  }

  if (req.method !== "POST") {
    return json(req, { ok: false, code: "method_not_allowed" }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object") throw new Error("not an object");
  } catch {
    return json(req, { ok: false, code: "invalid_request" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    console.error("newsletter: Supabase env missing");
    return json(req, { ok: false, code: "not_configured" }, 503);
  }
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false },
  });

  const action = body.action;

  // ---------------------------------------------------------------- confirm
  if (action === "confirm") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!UUID_RE.test(token)) return json(req, { ok: false, code: "invalid_token" }, 400);

    const { data: row, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, source, trip_pack_source, pack_only, status, confirmation_sent_at, kit_synced_at, signup_destination, signup_topic, signup_campaign")
      .eq("confirm_token", token)
      .maybeSingle();
    if (error) {
      console.error("newsletter confirm lookup failed:", error.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    if (!row) return json(req, { ok: false, code: "invalid_token" }, 404);
    // Tells the confirm page to continue to the trip pack download.
    const packPage = tripPackPage(row.trip_pack_source);
    const pack = packPage ? { trip_pack_page: packPage } : {};
    if (row.status === "confirmed") {
      // Confirmed before Kit was connected, or the first Kit push failed
      // (syncToKit leaves pack-only rows out).
      if (!row.kit_synced_at) await syncToKit(supabase, row);
      return json(req, { ok: true, already: true, ...pack });
    }
    // An old confirmation link must not resurrect someone who unsubscribed.
    if (row.status !== "pending") return json(req, { ok: false, code: "invalid_token" }, 404);

    const sentAt = row.confirmation_sent_at ? new Date(row.confirmation_sent_at).getTime() : 0;
    if (!sentAt || Date.now() - sentAt > CONFIRM_LINK_TTL_MS) {
      return json(req, { ok: false, code: "expired" }, 410);
    }

    const { error: updErr } = await supabase
      .from("newsletter_subscribers")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "pending");
    if (updErr) {
      console.error("newsletter confirm update failed:", updErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    // Only now, after the double opt-in click, does the address reach Kit
    // (not a pack-only signup: see syncToKit). The gluten-free pack's welcome
    // emails start from confirmed_at (action welcome_sequence).
    await syncToKit(supabase, row);
    return json(req, { ok: true, ...pack });
  }

  // ------------------------------------------------------------ unsubscribe
  if (action === "unsubscribe") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!UUID_RE.test(token)) return json(req, { ok: false, code: "invalid_token" }, 400);

    const { data: row, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, status")
      .eq("unsubscribe_token", token)
      .maybeSingle();
    if (error) {
      console.error("newsletter unsubscribe lookup failed:", error.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    if (!row) return json(req, { ok: false, code: "invalid_token" }, 404);
    if (row.status === "unsubscribed") return json(req, { ok: true, already: true });

    const { error: updErr } = await supabase
      .from("newsletter_subscribers")
      .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
      .eq("id", row.id);
    if (updErr) {
      console.error("newsletter unsubscribe update failed:", updErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    await unsubscribeInKit(supabase, row);
    return json(req, { ok: true });
  }

  // -------------------------------------------------------------- subscribe
  if (action === "subscribe") {
    // Honeypot: real visitors never see or fill this field. Pretend success
    // so a bot gets no signal, store nothing, send nothing.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return json(req, { ok: true });
    }

    const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (rawEmail.length < 3 || rawEmail.length > 254 || !EMAIL_RE.test(rawEmail)) {
      return json(req, { ok: false, code: "invalid_email" }, 400);
    }
    const email = rawEmail;
    const source =
      typeof body.source === "string" && SOURCE_RE.test(body.source) ? body.source : null;
    const packPage = tripPackPage(source);
    // Gluten-free hotels pack (2026-12-29): the weekly newsletter is its own
    // unticked box. Unticked = pack only: PDF + 4 welcome emails, never Kit.
    const weeklyOptIn = body.newsletter_opt_in === true;
    const gfPack = isGfPackSource(source);
    // Where the signup happened (audience plan). Stored only on a new or pending row.
    const audience = audienceColumns(parseSignupAudience(body, topicTagsEnabled(Deno.env.get("KIT_TOPIC_TAGS"))));
    const packOnly = gfPack && !weeklyOptIn;

    // Fail closed: without a configured sender we could not deliver the
    // confirmation, so don't collect addresses we can't confirm.
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("NEWSLETTER_FROM");
    if (!resendApiKey || !from) {
      console.error("newsletter: RESEND_API_KEY / NEWSLETTER_FROM not configured");
      return json(req, { ok: false, code: "not_configured" }, 503);
    }

    // Global hourly cap on confirmation emails. If we can't verify the count,
    // refuse (fail closed).
    const count = await emailsSentLastHour(supabase);
    if (count === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (count >= MAX_CONFIRMATION_EMAILS_PER_HOUR) {
      console.warn(`newsletter: hourly confirmation cap reached (${count})`);
      return json(req, { ok: false, code: "try_later" }, 429);
    }

    const { data: existing, error: selErr } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, source, trip_pack_source, status, confirmation_sent_at, trip_pack_sent_at, pack_only, welcome_step, signup_destination, signup_topic, signup_campaign")
      .eq("email", email)
      .maybeSingle();
    if (selErr) {
      console.error("newsletter lookup failed:", selErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }

    let rowId: string;
    let confirmToken: string;
    const nowIso = new Date().toISOString();

    if (!existing) {
      const { data: inserted, error: insErr } = await supabase
        .from("newsletter_subscribers")
        .insert({
          email,
          source,
          status: "pending",
          confirmation_sent_at: nowIso,
          // Asked for the newsletter itself, and this email mentions the reminder.
          newsletter_requested_at: nowIso,
          ...(packPage ? { trip_pack_source: source } : {}),
          pack_only: packOnly,
          ...audience,
        })
        .select("id, confirm_token")
        .single();
      if (insErr || !inserted) {
        // 23505 = unique violation: a concurrent request created it first.
        if (insErr?.code === "23505") return json(req, { ok: true });
        console.error("newsletter insert failed:", insErr?.message);
        return json(req, { ok: false, code: "server_error" }, 500);
      }
      rowId = inserted.id;
      confirmToken = inserted.confirm_token;
    } else {
      // Already confirmed: say nothing, send nothing (no mail-bombing a
      // subscriber, and no hint to a third party that they're on the list).
      // The one exception is the trip pack, which they asked for: they get its
      // link by email. The answer to the browser is the same either way.
      if (existing.status === "confirmed") {
        // A pack-only address now asks for the weekly newsletter (any newsletter
        // form, or the gluten-free pack form with the box ticked): it joins Kit.
        const joinsWeekly = existing.pack_only === true && !packOnly;
        if (joinsWeekly) {
          await supabase.from("newsletter_subscribers").update({ pack_only: false }).eq("id", existing.id);
          await syncToKit(supabase, { ...existing, pack_only: false });
        }
        if (packPage) {
          const code = await sendPackToSubscriber(supabase, resendApiKey, from, {
            id: existing.id,
            email,
            source: source as string,
            page: packPage,
            lastSentAt: existing.trip_pack_sent_at,
            packOnly: existing.pack_only === true && !joinsWeekly,
            welcomeStep: existing.welcome_step ?? 0,
          });
          if (code) return json(req, { ok: false, code }, 502);
        }
        return json(req, { ok: true });
      }

      const lastSent = existing.confirmation_sent_at
        ? new Date(existing.confirmation_sent_at).getTime()
        : 0;
      if (lastSent && Date.now() - lastSent < RESEND_COOLDOWN_MS) {
        // No second email, but the link they already have still leads to the pack.
        if (packPage && existing.status === "pending") {
          await supabase
            .from("newsletter_subscribers")
            .update({ trip_pack_source: source, pack_only: packOnly })
            .eq("id", existing.id);
        }
        return json(req, { ok: true });
      }

      // pending (link expired / lost) or unsubscribed (explicitly re-signing
      // up): back to pending with a fresh confirm token. A fresh double
      // opt-in click is required either way.
      const { data: updated, error: updErr } = await supabase
        .from("newsletter_subscribers")
        .update({
          status: "pending",
          confirm_token: crypto.randomUUID(),
          confirmation_sent_at: nowIso,
          newsletter_requested_at: nowIso,
          unsubscribed_at: null,
          ...(source ? { source } : {}),
          ...(packPage ? { trip_pack_source: source } : {}),
          pack_only: packOnly,
          ...audience,
        })
        .eq("id", existing.id)
        .select("id, confirm_token")
        .single();
      if (updErr || !updated) {
        console.error("newsletter re-pending failed:", updErr?.message);
        return json(req, { ok: false, code: "server_error" }, 500);
      }
      rowId = updated.id;
      confirmToken = updated.confirm_token;
    }

    const confirmUrl = `${SITE_URL}/newsletter/confirm/?token=${confirmToken}${packPage ? `&pack=${packParam(packPage)}` : ""}`;
    const msg = packPage ? tripPackConfirmEmail(confirmUrl, packPage, weeklyOptIn) : confirmationEmail(confirmUrl);
    try {
      const resend = new Resend(resendApiKey);
      const res = await resend.emails.send({
        from,
        to: [email],
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
      });
      if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
    } catch (e) {
      console.error("newsletter confirmation send failed:", e instanceof Error ? e.message : e);
      // Release the cooldown/cap reservation so the visitor can retry.
      await supabase
        .from("newsletter_subscribers")
        .update({ confirmation_sent_at: null })
        .eq("id", rowId);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }

    return json(req, { ok: true });
  }

  // ------------------------------------------------------------ email_card
  if (action === "email_card") {
    // Honeypot, exactly as in subscribe.
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return json(req, { ok: true });
    }

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length < 3 || email.length > 254 || !EMAIL_RE.test(email)) {
      return json(req, { ok: false, code: "invalid_email" }, 400);
    }
    const source =
      typeof body.source === "string" && SOURCE_RE.test(body.source) && body.source.startsWith("allergy-card")
        ? body.source
        : "allergy-card";
    const card = parseCardInput(body);
    if (!card) return json(req, { ok: false, code: "invalid_card" }, 400);
    // Ticked "Also send me travel guides" (2026-12-26). Only changes how the
    // email asks: the confirm button moves to the top. Still double opt-in.
    const optIn = body.newsletter_opt_in === true;
    // Page and campaign only (audience plan): never a topic, because the
    // card's allergies are the visitor's own and never become a Kit tag.
    const { signup_topic: _noTopic, ...cardAudience } = audienceColumns(parseSignupAudience(body, false));

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("NEWSLETTER_FROM");
    if (!resendApiKey || !from) {
      console.error("newsletter: RESEND_API_KEY / NEWSLETTER_FROM not configured");
      return json(req, { ok: false, code: "not_configured" }, 503);
    }

    const count = await emailsSentLastHour(supabase);
    if (count === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (count >= MAX_CONFIRMATION_EMAILS_PER_HOUR) {
      console.warn(`newsletter: hourly email cap reached (${count}) on email_card`);
      return json(req, { ok: false, code: "try_later" }, 429);
    }

    const { data: existing, error: selErr } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, source, trip_pack_source, status, confirm_token, confirmation_sent_at, card_sent_at, pack_only, signup_destination, signup_topic, signup_campaign")
      .eq("email", email)
      .maybeSingle();
    if (selErr) {
      console.error("newsletter email_card lookup failed:", selErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    const lastCard = existing?.card_sent_at ? new Date(existing.card_sent_at).getTime() : 0;
    if (lastCard && Date.now() - lastCard < CARD_COOLDOWN_MS) {
      return json(req, { ok: false, code: "try_later" }, 429);
    }

    const nowIso = new Date().toISOString();
    let rowId: string;
    // Only a not-yet-confirmed address gets the opt-in link. A confirmed
    // subscriber is already on the list; someone who unsubscribed asked for a
    // card, not to rejoin, so their status is left alone.
    let confirmToken: string | null = null;
    let newRow = false;

    if (!existing) {
      const { data: inserted, error: insErr } = await supabase
        .from("newsletter_subscribers")
        .insert({
          email,
          source,
          status: "pending",
          confirmation_sent_at: nowIso,
          card_sent_at: nowIso,
          // Only a ticked box counts as asking for the newsletter (and allows the reminder).
          ...(optIn ? { newsletter_requested_at: nowIso } : {}),
          ...cardAudience,
        })
        .select("id, confirm_token")
        .single();
      if (insErr || !inserted) {
        if (insErr?.code === "23505") return json(req, { ok: false, code: "try_later" }, 429);
        console.error("newsletter email_card insert failed:", insErr?.message);
        return json(req, { ok: false, code: "server_error" }, 500);
      }
      rowId = inserted.id;
      confirmToken = inserted.confirm_token;
      newRow = true;
    } else {
      rowId = existing.id;
      const update: Record<string, unknown> = { card_sent_at: nowIso };
      if (existing.status === "pending") {
        // Keep the token, so a confirmation link already emailed still works.
        confirmToken = existing.confirm_token;
        update.confirmation_sent_at = nowIso;
        update.source = source;
        Object.assign(update, cardAudience);
        // Ticked the box: this email leads with the confirm button and mentions the reminder.
        if (optIn) update.newsletter_requested_at = nowIso;
      }
      const { error: updErr } = await supabase.from("newsletter_subscribers").update(update).eq("id", rowId);
      if (updErr) {
        console.error("newsletter email_card update failed:", updErr.message);
        return json(req, { ok: false, code: "server_error" }, 500);
      }
    }

    const confirmUrl = confirmToken ? `${SITE_URL}/newsletter/confirm/?token=${confirmToken}` : null;
    const msg = cardEmail(card, confirmUrl, optIn);
    try {
      const resend = new Resend(resendApiKey);
      const res = await resend.emails.send({ from, to: [email], subject: msg.subject, html: msg.html, text: msg.text });
      if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
    } catch (e) {
      console.error("newsletter card send failed:", e instanceof Error ? e.message : e);
      // Release the cooldown/cap reservation so the visitor can retry.
      if (newRow) {
        await supabase.from("newsletter_subscribers").delete().eq("id", rowId).eq("status", "pending");
      } else {
        await supabase
          .from("newsletter_subscribers")
          .update({ card_sent_at: existing?.card_sent_at ?? null })
          .eq("id", rowId);
      }
      return json(req, { ok: false, code: "send_failed" }, 502);
    }

    // An already-confirmed subscriber who makes a card gets the card tags in
    // Kit too (they're on the list already; no new consent is involved).
    // A pack-only address joins Kit only when it ticked "Also send me travel guides".
    if (existing?.status === "confirmed" && existing.pack_only && optIn) {
      await supabase.from("newsletter_subscribers").update({ pack_only: false }).eq("id", existing.id);
      await syncToKit(supabase, { ...existing, pack_only: false });
    }
    if (existing?.status === "confirmed" && kitConfigured() && (!existing.pack_only || optIn)) {
      try {
        await kitSubscribe(email, kitTagsFor(source));
      } catch (e) {
        console.error("newsletter: Kit card tag failed:", e instanceof Error ? e.message : e);
      }
    }

    return json(req, { ok: true });
  }

  // ------------------------------------------------------------------ erase
  // Delete on request (audience plan, 2027-01-01). Admin only (x-cron-secret),
  // run by hand from Actions -> "Privacy: erase a subscriber" when someone asks
  // to be deleted. Kit first (tags removed + unsubscribed; Kit's API can't
  // delete a record, the owner does that in Kit's app), then our row. If Kit
  // fails, our row is kept so the request can be retried. The answer holds
  // counts only, never the address. Dry run unless dry_run is false.
  if (action === "erase") {
    const cronSecret = Deno.env.get("CRON_SHARED_SECRET");
    if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
      return json(req, { ok: false, code: "forbidden" }, 403);
    }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length < 3 || email.length > 254 || !EMAIL_RE.test(email)) {
      return json(req, { ok: false, code: "invalid_email" }, 400);
    }
    const dryRun = body.dry_run !== false;
    const { data: rows, error } = await supabase.from("newsletter_subscribers").select("id").eq("email", email);
    if (error) return json(req, { ok: false, code: "server_error" }, 500);
    // Reviews are published content with their own confirm/approve flow: counted
    // here so the owner can decide, never deleted by this action.
    const { count: reviewCount } = await supabase
      .from("place_reviews")
      .select("id", { count: "exact", head: true })
      .eq("email", email);
    const found = rows?.length ?? 0;
    if (dryRun) {
      return json(req, { ok: true, dry_run: true, subscriber_rows: found, kit_configured: kitConfigured(), place_reviews: reviewCount ?? null });
    }
    let kit: { found: number; tagsRemoved: number } | null = null;
    if (kitConfigured()) {
      try {
        kit = await kitEraseSubscriber(email);
      } catch (e) {
        console.error("newsletter erase: Kit failed:", e instanceof Error ? e.message : e);
        return json(req, { ok: false, code: "kit_failed", subscriber_rows: found }, 502);
      }
    }
    const { error: delErr } = await supabase.from("newsletter_subscribers").delete().eq("email", email);
    if (delErr) return json(req, { ok: false, code: "server_error" }, 500);
    return json(req, {
      ok: true,
      deleted_rows: found,
      kit_records: kit?.found ?? 0,
      kit_tags_removed: kit?.tagsRemoved ?? 0,
      kit_next_step: kit && kit.found > 0 ? "delete the subscriber in Kit's app (the API can only unsubscribe)" : null,
      place_reviews: reviewCount ?? null,
    });
  }

  // --------------------------------------------------------------- kit_sync
  // Admin only (x-cron-secret = CRON_SHARED_SECRET): pushes confirmed
  // subscribers that never reached Kit (signed up before Kit was connected,
  // or a failed push). Never touches pending or unsubscribed rows. Returns
  // counts only, never addresses.
  if (action === "kit_sync") {
    const cronSecret = Deno.env.get("CRON_SHARED_SECRET");
    if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
      return json(req, { ok: false, code: "forbidden" }, 403);
    }
    if (!kitConfigured()) return json(req, { ok: false, code: "kit_not_configured" }, 503);
    const dryRun = body.dry_run !== false;
    const { data: rows, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, source, trip_pack_source, signup_destination, signup_topic, signup_campaign")
      .eq("status", "confirmed")
      .eq("pack_only", false)
      .is("kit_synced_at", null)
      .limit(200);
    if (error) return json(req, { ok: false, code: "server_error" }, 500);
    const { data: unsubRows, error: unsubErr } = await supabase
      .from("newsletter_subscribers")
      .select("id, email")
      .eq("status", "unsubscribed")
      .is("kit_unsubscribed_at", null)
      .limit(1000);
    if (unsubErr) return json(req, { ok: false, code: "server_error" }, 500);
    if (dryRun) {
      return json(req, {
        ok: true,
        dry_run: true,
        would_sync: rows?.length ?? 0,
        would_unsubscribe: unsubRows?.length ?? 0,
      });
    }
    let synced = 0;
    for (const r of rows ?? []) if (await syncToKit(supabase, r)) synced++;
    let unsubscribed = 0;
    for (const r of unsubRows ?? []) if (await unsubscribeInKit(supabase, r)) unsubscribed++;
    return json(req, {
      ok: true,
      synced,
      failed: (rows?.length ?? 0) - synced,
      unsubscribed,
      unsubscribe_failed: (unsubRows?.length ?? 0) - unsubscribed,
    });
  }

  // ------------------------------------------------------- confirm_reminders
  // Admin only (x-cron-secret = CRON_SHARED_SECRET), called once a day by the
  // Site Agent (.github/workflows/newsletter-reminders.yml). Owner, 2026-12-28:
  // one reminder, 3-4 days after the confirmation email, to addresses that
  // asked for the newsletter and haven't confirmed. Rules:
  //   - only status 'pending' (never confirmed or unsubscribed rows);
  //   - only rows with newsletter_requested_at: they asked for the newsletter
  //     (asking only for a card doesn't count) and their first email said a
  //     reminder may follow. Older first emails promised no more mail, so
  //     rows from before this change are never reminded;
  //   - once per address, ever (confirm_reminder_sent_at);
  //   - only while the first link still works (within 7 days of it);
  //   - inside the shared hourly email cap, at most MAX_REMINDERS_PER_RUN.
  // Fails closed: unless the Supabase secret NEWSLETTER_REMINDERS_LIVE is
  // exactly "true", or when dry_run isn't false, it only reports counts.
  // Returns counts only, never addresses.
  if (action === "confirm_reminders") {
    const cronSecret = Deno.env.get("CRON_SHARED_SECRET");
    if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
      return json(req, { ok: false, code: "forbidden" }, 403);
    }
    const now = Date.now();
    const dueBefore = new Date(now - REMINDER_AFTER_MS).toISOString();
    const notBefore = new Date(now - REMINDER_WINDOW_MS).toISOString();
    const { data: due, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, confirm_token, trip_pack_source, confirmation_sent_at, pack_only")
      .eq("status", "pending")
      .not("newsletter_requested_at", "is", null)
      .is("confirm_reminder_sent_at", null)
      .lte("confirmation_sent_at", dueBefore)
      .gt("confirmation_sent_at", notBefore)
      .order("confirmation_sent_at", { ascending: true })
      .limit(MAX_REMINDERS_PER_RUN);
    if (error) {
      console.error("newsletter reminders lookup failed:", error.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    const dueCount = due?.length ?? 0;
    const live = Deno.env.get("NEWSLETTER_REMINDERS_LIVE") === "true";
    if (body.dry_run !== false || !live) {
      return json(req, {
        ok: true,
        dry_run: true,
        ...(live ? {} : { skipped: "reminders_live_disabled" }),
        due: dueCount,
      });
    }
    if (dueCount === 0) return json(req, { ok: true, due: 0, sent: 0, failed: 0 });

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("NEWSLETTER_FROM");
    if (!resendApiKey || !from) return json(req, { ok: false, code: "not_configured" }, 503);
    const sentLastHour = await emailsSentLastHour(supabase);
    if (sentLastHour === null) return json(req, { ok: false, code: "try_later" }, 503);
    const budget = Math.max(0, MAX_CONFIRMATION_EMAILS_PER_HOUR - sentLastHour);

    const resend = new Resend(resendApiKey);
    let sent = 0;
    let failed = 0;
    for (const row of (due ?? []).slice(0, budget)) {
      const nowIso = new Date().toISOString();
      // Claim the row first (still pending, still not reminded), so two runs
      // can never both email it. Renewing confirmation_sent_at keeps the link
      // working 7 more days and counts this email in the hourly cap.
      const { data: claimed, error: claimErr } = await supabase
        .from("newsletter_subscribers")
        .update({ confirm_reminder_sent_at: nowIso, confirmation_sent_at: nowIso })
        .eq("id", row.id)
        .eq("status", "pending")
        .is("confirm_reminder_sent_at", null)
        .select("id");
      if (claimErr || !claimed || claimed.length === 0) continue;

      const packPage = tripPackPage(row.trip_pack_source);
      const confirmUrl = `${SITE_URL}/newsletter/confirm/?token=${row.confirm_token}${packPage ? `&pack=${packParam(packPage)}` : ""}`;
      const msg = confirmReminderEmail(
        confirmUrl,
        packOf(packPage) === "gluten-free-hotels" ? "gluten-free-hotels" : packPage !== null,
        !row.pack_only,
      );
      try {
        const res = await resend.emails.send({ from, to: [row.email], subject: msg.subject, html: msg.html, text: msg.text });
        if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
        sent++;
      } catch (e) {
        console.error("newsletter reminder send failed:", e instanceof Error ? e.message : e);
        failed++;
        // Release the claim so tomorrow's run can try again (still once only).
        await supabase
          .from("newsletter_subscribers")
          .update({ confirm_reminder_sent_at: null, confirmation_sent_at: row.confirmation_sent_at })
          .eq("id", row.id);
      }
    }
    return json(req, { ok: true, due: dueCount, sent, failed, held_by_hourly_cap: Math.max(0, dueCount - budget) });
  }

  // -------------------------------------------------------- welcome_sequence
  // Admin only (x-cron-secret = CRON_SHARED_SECRET), called once a day by the
  // Site Agent (.github/workflows/newsletter-reminders.yml). Owner, 2026-12-29:
  // the 4 welcome emails of the gluten-free hotels pack (welcome-email.ts),
  // days 0, 2, 5 and 9 after the confirmation click. Rules:
  //   - only status 'confirmed' rows whose trip_pack_source is a gluten-free
  //     pack source (they asked for it; the form and the confirmation email
  //     said these emails come);
  //   - at most one email per address per run, each step once (welcome_step,
  //     claimed before sending so two runs can't both send it);
  //   - inside the shared hourly email cap, at most MAX_WELCOME_PER_RUN;
  //   - every email has the unsubscribe link, the one-click header and the
  //     postal address, and replies go to NEWSLETTER_REPLY_TO (email 4 asks for one).
  // Fails closed: unless the Supabase secret WELCOME_EMAILS_LIVE is exactly
  // "true", or when dry_run isn't false, it only reports counts. Without
  // NEWSLETTER_POSTAL_ADDRESS or NEWSLETTER_REPLY_TO it sends nothing.
  // Returns counts only, never addresses.
  if (action === "welcome_sequence") {
    const cronSecret = Deno.env.get("CRON_SHARED_SECRET");
    if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
      return json(req, { ok: false, code: "forbidden" }, 403);
    }
    const { data: rows, error } = await supabase
      .from("newsletter_subscribers")
      .select("id, email, unsubscribe_token, pack_only, confirmed_at, welcome_step, welcome_sent_at")
      .eq("status", "confirmed")
      .in("trip_pack_source", ["gf-hotels-pack", "gf-hotels-pack-hub"])
      .lt("welcome_step", WELCOME_STEPS)
      .order("confirmed_at", { ascending: true })
      .limit(500);
    if (error) {
      console.error("newsletter welcome lookup failed:", error.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    const now = Date.now();
    const due = (rows ?? [])
      .map((r) => ({ ...r, step: dueWelcomeStep(r.welcome_step ?? 0, r.confirmed_at, r.welcome_sent_at, now) }))
      .filter((r): r is typeof r & { step: number } => r.step !== null);
    const dueByStep: Record<string, number> = {};
    for (const r of due) dueByStep[`email_${r.step}`] = (dueByStep[`email_${r.step}`] ?? 0) + 1;

    const live = Deno.env.get("WELCOME_EMAILS_LIVE") === "true";
    if (body.dry_run !== false || !live) {
      return json(req, {
        ok: true,
        dry_run: true,
        ...(live ? {} : { skipped: "welcome_live_disabled" }),
        due: due.length,
        due_by_step: dueByStep,
      });
    }
    if (due.length === 0) return json(req, { ok: true, due: 0, sent: 0, failed: 0 });

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("NEWSLETTER_FROM");
    const postalAddress = (Deno.env.get("NEWSLETTER_POSTAL_ADDRESS") ?? "").trim();
    const replyTo = (Deno.env.get("NEWSLETTER_REPLY_TO") ?? "").trim();
    if (!resendApiKey || !from || !postalAddress || !replyTo) {
      console.error("newsletter welcome: RESEND_API_KEY / NEWSLETTER_FROM / NEWSLETTER_POSTAL_ADDRESS / NEWSLETTER_REPLY_TO missing");
      return json(req, { ok: false, code: "not_configured" }, 503);
    }
    const sentLastHour = await emailsSentLastHour(supabase);
    if (sentLastHour === null) return json(req, { ok: false, code: "try_later" }, 503);
    const budget = Math.min(MAX_WELCOME_PER_RUN, Math.max(0, MAX_CONFIRMATION_EMAILS_PER_HOUR - sentLastHour));

    let sent = 0;
    let failed = 0;
    for (const row of due.slice(0, budget)) {
      const nowIso = new Date().toISOString();
      // Claim this step first (still confirmed, still at the previous step).
      const { data: claimed, error: claimErr } = await supabase
        .from("newsletter_subscribers")
        .update({ welcome_step: row.step, welcome_sent_at: nowIso })
        .eq("id", row.id)
        .eq("status", "confirmed")
        .eq("welcome_step", row.step - 1)
        .select("id");
      if (claimErr || !claimed || claimed.length === 0) continue;

      const msg = welcomeEmail(row.step, {
        unsubscribeUrl: `${SITE_URL}/newsletter/unsubscribe/?token=${row.unsubscribe_token}`,
        postalAddress,
        weeklyOptIn: !row.pack_only,
      });
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: [row.email],
            subject: msg.subject,
            html: msg.html,
            text: msg.text,
            reply_to: replyTo,
            headers: {
              "List-Unsubscribe": `<${supabaseUrl}/functions/v1/newsletter?action=unsubscribe&token=${row.unsubscribe_token}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            },
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
        sent++;
      } catch (e) {
        console.error("newsletter welcome send failed:", e instanceof Error ? e.message : e);
        failed++;
        // Release the claim so tomorrow's run tries this step again.
        await supabase
          .from("newsletter_subscribers")
          .update({ welcome_step: row.step - 1, welcome_sent_at: row.welcome_sent_at })
          .eq("id", row.id)
          .eq("welcome_step", row.step);
      }
    }
    return json(req, {
      ok: true,
      due: due.length,
      due_by_step: dueByStep,
      sent,
      failed,
      held_by_hourly_cap: Math.max(0, due.length - budget),
    });
  }

  return json(req, { ok: false, code: "invalid_action" }, 400);
});
