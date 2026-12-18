// Reviews by travelers with food allergies, written on the site about one
// hotel or restaurant (2026-12-17, table `place_reviews`).
//
// One public endpoint, POST JSON {action, ...}:
//   submit   {placeType, placeId, authorName, email, allergens[], visitMonth?,
//             rating, wouldReturn?, body, sourcePage?, website?}
//            -> stores a pending_email row and emails the visitor a confirm link
//   confirm  {token}            -> pending_email -> pending_review, and emails the
//                                  owner (see moderatorEmail below) the review with a
//                                  link to approve or reject it
//   preview  {token}            -> moderation token: the review as the owner sees it
//   moderate {token, decision}  -> moderation token: pending_review -> approved | rejected
//
// Nothing is shown on the site until the visitor confirmed their address AND
// the owner approved the review. The links in both emails open SPA pages
// (/reviews/confirm/, /reviews/moderate/) that POST here only when a button is
// clicked: mail scanners prefetch every link, and must not confirm or approve.
//
// Safety (public, unauthenticated endpoint that sends email):
//   - Fails CLOSED: without RESEND_API_KEY, a sender and the owner's address
//     (REVIEW_MODERATOR_EMAIL secret or Vault `review_moderator_email`) nothing is stored.
//   - Global hourly cap on confirmation emails, per-address and per-IP daily
//     caps, one live review per address per place, honeypot field.
//   - Email addresses and IPs are never logged; the IP is stored only as a
//     salted hash, for the per-IP cap.
//   - Everything a visitor typed is HTML-escaped before it goes in an email.
//   - deployed with verify_jwt=false (like `newsletter`): the anon key is public
//     anyway, and the confirm/moderation tokens are the credentials.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";
import { ALLERGEN_LABELS, EMAIL_RE, UUID_RE, escapeHtml, validateSubmit } from "./validate.ts";

const SITE_URL = "https://www.allergy-free-travel.com";

/** Confirmation emails per rolling hour, site-wide. Our own ceiling; raise only on purpose. */
const MAX_CONFIRMATION_EMAILS_PER_HOUR = 20;
const MAX_REVIEWS_PER_EMAIL_PER_DAY = 3;
const MAX_REVIEWS_PER_IP_PER_DAY = 5;
const CONFIRM_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed =
    origin === SITE_URL ||
    origin === "https://allergy-free-travel.com" ||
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

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for") ?? "";
  return fwd.split(",")[0].trim() || req.headers.get("cf-connecting-ip") || "";
}

function formatMonth(visitMonth: string | null): string {
  if (!visitMonth) return "";
  const d = new Date(`${visitMonth}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

async function placeName(db: SupabaseClient, placeType: string, id: string): Promise<{ name: string; city: string | null } | null> {
  const table = placeType === "hotel" ? "hotels" : "restaurants";
  const { data, error } = await db.from(table).select("name, city, active").eq("id", id).maybeSingle();
  if (error || !data || data.active !== true) return null;
  return { name: data.name as string, city: (data.city as string | null) ?? null };
}

function confirmationEmail(confirmUrl: string, place: string) {
  const safePlace = escapeHtml(place);
  const subject = "Confirm your review on Allergy-Free Travel";
  const text =
    `Thanks for sharing your experience at ${place}.\n\n` +
    `Please confirm your email address by opening this link:\n${confirmUrl}\n\n` +
    `After you confirm, we read every review before it appears on the site. ` +
    `Your email address is never shown and isn't added to any mailing list.\n\n` +
    `The link works for 7 days. If you didn't write this review, just ignore this email.\n\n` +
    `Allergy-Free Travel\n${SITE_URL}/`;
  const html = `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
  <h2 style="color:#115e59;margin:0 0 16px">Confirm your review</h2>
  <p>Thanks for sharing your experience at <strong>${safePlace}</strong>. Reviews from travelers with food allergies help other people plan safer trips.</p>
  <p style="margin:24px 0"><a href="${confirmUrl}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">Confirm my review</a></p>
  <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><a href="${confirmUrl}" style="color:#0d9488;word-break:break-all">${confirmUrl}</a></p>
  <p style="font-size:13px;color:#6b7280">After you confirm, we read every review before it appears on the site. Your email address is never shown and isn't added to any mailing list.</p>
  <p style="font-size:13px;color:#6b7280">The link works for 7 days. If you didn't write this review, just ignore this email.</p>
  <p style="font-size:13px;color:#6b7280">Allergy-Free Travel &middot; <a href="${SITE_URL}/" style="color:#0d9488">allergy-free-travel.com</a></p>
</body></html>`;
  return { subject, text, html };
}

interface ReviewRow {
  author_name: string;
  allergens: string[];
  visit_month: string | null;
  rating: number;
  would_return: boolean | null;
  body: string;
  source_page: string | null;
}

function moderationEmail(moderateUrl: string, place: string, placeType: string, r: ReviewRow) {
  const allergens = r.allergens.map((a) => ALLERGEN_LABELS[a] ?? a).join(", ");
  const ret = r.would_return === null ? "לא ענה" : r.would_return ? "כן" : "לא";
  const subject = `ביקורת חדשה של גולש ממתינה לאישור: ${place}`;
  const pageLine = r.source_page ? `${SITE_URL}${r.source_page}/` : "";
  const text =
    `ביקורת חדשה ממתינה לאישור שלך (הגולש כבר אישר את המייל שלו).\n\n` +
    `${placeType === "hotel" ? "מלון" : "מסעדה"}: ${place}\n` +
    `שם לתצוגה: ${r.author_name}\nאלרגנים: ${allergens}\n` +
    `חודש הביקור: ${formatMonth(r.visit_month) || "לא צוין"}\n` +
    `דירוג הטיפול באלרגיה: ${r.rating}/5\nיחזור: ${ret}\n` +
    (pageLine ? `נכתבה בעמוד: ${pageLine}\n` : "") +
    `\n${r.body}\n\n` +
    `לאישור או דחייה:\n${moderateUrl}\n`;
  const html = `<!doctype html>
<html><body dir="rtl" style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:600px;margin:0 auto;padding:24px">
  <h2 style="color:#115e59;margin:0 0 16px">ביקורת חדשה ממתינה לאישור</h2>
  <p>הגולש כבר אישר את כתובת המייל שלו. הביקורת לא מופיעה באתר עד שתאשר אותה.</p>
  <table style="border-collapse:collapse;font-size:14px;margin:12px 0">
    <tr><td style="padding:4px 0 4px 12px;color:#6b7280">${placeType === "hotel" ? "מלון" : "מסעדה"}</td><td><strong>${escapeHtml(place)}</strong></td></tr>
    <tr><td style="padding:4px 0 4px 12px;color:#6b7280">שם לתצוגה</td><td>${escapeHtml(r.author_name)}</td></tr>
    <tr><td style="padding:4px 0 4px 12px;color:#6b7280">אלרגנים</td><td>${escapeHtml(allergens)}</td></tr>
    <tr><td style="padding:4px 0 4px 12px;color:#6b7280">חודש הביקור</td><td>${escapeHtml(formatMonth(r.visit_month) || "לא צוין")}</td></tr>
    <tr><td style="padding:4px 0 4px 12px;color:#6b7280">טיפול באלרגיה</td><td>${r.rating}/5</td></tr>
    <tr><td style="padding:4px 0 4px 12px;color:#6b7280">יחזור</td><td>${ret}</td></tr>
  </table>
  <div dir="auto" style="background:#f8fafc;border-radius:8px;padding:14px;white-space:pre-wrap;line-height:1.6">${escapeHtml(r.body)}</div>
  <p style="margin:24px 0"><a href="${moderateUrl}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">לאישור או דחייה</a></p>
  <p style="font-size:13px;color:#6b7280">הקישור פותח עמוד באתר עם שני כפתורים. שום דבר לא קורה עד שלוחצים על אחד מהם.</p>
</body></html>`;
  return { subject, text, html };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeadersFor(req) });
  if (req.method !== "POST") return json(req, { ok: false, code: "method_not_allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object") throw new Error("not an object");
  } catch {
    return json(req, { ok: false, code: "invalid_request" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("REVIEWS_FROM") || Deno.env.get("NEWSLETTER_FROM");
  if (!supabaseUrl || !serviceKey || !resendApiKey || !from) {
    console.error("place-review: not configured (Supabase env, RESEND_API_KEY or sender missing)");
    return json(req, { ok: false, code: "not_configured" }, 503);
  }
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  // The owner's address is not in this public repo: the REVIEW_MODERATOR_EMAIL
  // secret if set, else the Vault secret `review_moderator_email` read through
  // the service-role-only RPC review_moderator_email(). No address = fail closed.
  let moderatorEmail = Deno.env.get("REVIEW_MODERATOR_EMAIL") ?? "";
  if (!moderatorEmail) {
    const { data: vaultEmail, error: vaultErr } = await db.rpc("review_moderator_email");
    if (!vaultErr && typeof vaultEmail === "string") moderatorEmail = vaultEmail.trim();
  }
  if (!EMAIL_RE.test(moderatorEmail)) {
    console.error("place-review: not configured (no moderator email)");
    return json(req, { ok: false, code: "not_configured" }, 503);
  }
  const resend = new Resend(resendApiKey);
  const action = body.action;

  // ----------------------------------------------------------------- submit
  if (action === "submit") {
    // Honeypot: pretend success, store nothing, send nothing.
    if (typeof body.website === "string" && body.website.trim() !== "") return json(req, { ok: true });

    const v = validateSubmit(body);
    if ("error" in v) return json(req, { ok: false, code: v.error }, 400);

    const place = await placeName(db, v.placeType, v.placeId);
    if (!place) return json(req, { ok: false, code: "invalid_place" }, 400);

    const nowMs = Date.now();
    const hourAgo = new Date(nowMs - 60 * 60 * 1000).toISOString();
    const dayAgo = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
    const ipHash = (await sha256Hex(`${clientIp(req)}|${serviceKey.slice(-16)}`)).slice(0, 32);

    // Fail closed on every cap: if a count can't be read, refuse.
    const [globalCap, emailCap, ipCap, samePlace] = await Promise.all([
      db.from("place_reviews").select("id", { count: "exact", head: true }).gt("confirmation_sent_at", hourAgo),
      db.from("place_reviews").select("id", { count: "exact", head: true }).eq("email", v.email).gt("created_at", dayAgo),
      db.from("place_reviews").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gt("created_at", dayAgo),
      db.from("place_reviews").select("id", { count: "exact", head: true })
        .eq("email", v.email)
        .eq(v.placeType === "hotel" ? "hotel_id" : "restaurant_id", v.placeId)
        .neq("status", "rejected"),
    ]);
    for (const c of [globalCap, emailCap, ipCap, samePlace]) {
      if (c.error || c.count === null) {
        console.error("place-review cap check failed:", c.error?.message);
        return json(req, { ok: false, code: "try_later" }, 503);
      }
    }
    if ((globalCap.count ?? 0) >= MAX_CONFIRMATION_EMAILS_PER_HOUR) {
      console.warn("place-review: hourly confirmation cap reached");
      return json(req, { ok: false, code: "try_later" }, 429);
    }
    if ((emailCap.count ?? 0) >= MAX_REVIEWS_PER_EMAIL_PER_DAY || (ipCap.count ?? 0) >= MAX_REVIEWS_PER_IP_PER_DAY) {
      return json(req, { ok: false, code: "try_later" }, 429);
    }
    if ((samePlace.count ?? 0) > 0) return json(req, { ok: false, code: "already_reviewed" }, 409);

    const { data: inserted, error: insErr } = await db
      .from("place_reviews")
      .insert({
        place_type: v.placeType,
        hotel_id: v.placeType === "hotel" ? v.placeId : null,
        restaurant_id: v.placeType === "restaurant" ? v.placeId : null,
        author_name: v.authorName,
        email: v.email,
        allergens: v.allergens,
        visit_month: v.visitMonth,
        rating: v.rating,
        would_return: v.wouldReturn,
        body: v.body,
        source_page: v.sourcePage,
        ip_hash: ipHash,
        status: "pending_email",
        confirmation_sent_at: new Date(nowMs).toISOString(),
      })
      .select("id, confirm_token")
      .single();
    if (insErr || !inserted) {
      console.error("place-review insert failed:", insErr?.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }

    const confirmUrl = `${SITE_URL}/reviews/confirm/?token=${inserted.confirm_token}`;
    const mail = confirmationEmail(confirmUrl, place.name);
    try {
      const { error: sendErr } = await resend.emails.send({
        from, to: [v.email], subject: mail.subject, html: mail.html, text: mail.text,
      });
      if (sendErr) throw new Error(sendErr.message);
    } catch (e) {
      console.error("place-review confirmation email failed:", e instanceof Error ? e.message : String(e));
      // Don't keep a row the visitor can never confirm.
      await db.from("place_reviews").delete().eq("id", inserted.id);
      return json(req, { ok: false, code: "email_failed" }, 502);
    }
    return json(req, { ok: true });
  }

  // ---------------------------------------------------------------- confirm
  if (action === "confirm") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!UUID_RE.test(token)) return json(req, { ok: false, code: "invalid_token" }, 400);
    const { data: row, error } = await db
      .from("place_reviews")
      .select("id, status, place_type, hotel_id, restaurant_id, confirmation_sent_at, moderation_token, author_name, allergens, visit_month, rating, would_return, body, source_page")
      .eq("confirm_token", token)
      .maybeSingle();
    if (error) {
      console.error("place-review confirm lookup failed:", error.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    if (!row) return json(req, { ok: false, code: "invalid_token" }, 404);
    if (row.status !== "pending_email") return json(req, { ok: true, already: true });
    const sentAt = row.confirmation_sent_at ? new Date(row.confirmation_sent_at).getTime() : 0;
    if (!sentAt || Date.now() - sentAt > CONFIRM_LINK_TTL_MS) return json(req, { ok: false, code: "expired" }, 410);

    const { data: updated, error: updErr } = await db
      .from("place_reviews")
      .update({ status: "pending_review", email_confirmed_at: new Date().toISOString() })
      .eq("id", row.id)
      .eq("status", "pending_email")
      .select("id");
    if (updErr) {
      console.error("place-review confirm update failed:", updErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    // A concurrent click already moved it on; that one sent the owner email.
    if (!updated || updated.length === 0) return json(req, { ok: true, already: true });

    const placeId = row.place_type === "hotel" ? row.hotel_id : row.restaurant_id;
    const place = await placeName(db, row.place_type, placeId);
    const moderateUrl = `${SITE_URL}/reviews/moderate/?token=${row.moderation_token}`;
    const mail = moderationEmail(moderateUrl, place?.name ?? "(place no longer listed)", row.place_type, row as ReviewRow);
    try {
      const { error: sendErr } = await resend.emails.send({
        from, to: [moderatorEmail], subject: mail.subject, html: mail.html, text: mail.text,
      });
      if (sendErr) throw new Error(sendErr.message);
    } catch (e) {
      // The visitor's part is done; the review simply waits. Log for the owner.
      console.error("place-review moderation email failed:", e instanceof Error ? e.message : String(e));
    }
    return json(req, { ok: true });
  }

  // ------------------------------------------------------- preview / moderate
  if (action === "preview" || action === "moderate") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!UUID_RE.test(token)) return json(req, { ok: false, code: "invalid_token" }, 400);
    const { data: row, error } = await db
      .from("place_reviews")
      .select("id, status, place_type, hotel_id, restaurant_id, author_name, allergens, visit_month, rating, would_return, body, source_page")
      .eq("moderation_token", token)
      .maybeSingle();
    if (error) {
      console.error("place-review moderation lookup failed:", error.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    if (!row) return json(req, { ok: false, code: "invalid_token" }, 404);

    if (action === "preview") {
      const placeId = row.place_type === "hotel" ? row.hotel_id : row.restaurant_id;
      const place = await placeName(db, row.place_type, placeId);
      return json(req, {
        ok: true,
        review: {
          status: row.status,
          placeType: row.place_type,
          placeName: place?.name ?? null,
          authorName: row.author_name,
          allergens: row.allergens,
          visitMonth: row.visit_month,
          rating: row.rating,
          wouldReturn: row.would_return,
          body: row.body,
          sourcePage: row.source_page,
        },
      });
    }

    const decision = body.decision;
    if (decision !== "approve" && decision !== "reject") return json(req, { ok: false, code: "invalid_request" }, 400);
    if (row.status === "pending_email") return json(req, { ok: false, code: "not_confirmed" }, 409);
    const newStatus = decision === "approve" ? "approved" : "rejected";
    // Lets the owner change their mind (approved <-> rejected) from the same link.
    const { error: updErr } = await db
      .from("place_reviews")
      .update({ status: newStatus, moderated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (updErr) {
      console.error("place-review moderate update failed:", updErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }
    return json(req, { ok: true, status: newStatus });
  }

  return json(req, { ok: false, code: "invalid_request" }, 400);
});
