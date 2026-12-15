// Hotel badge questionnaire ("Get the badge", /get-the-badge/).
//
// Public endpoint, deployed verify_jwt=false (the badge SVG is loaded by
// hotels' own websites, without our anon key).
//
// POST JSON {action, ...}:
//   prefill {invite}   -> name/city/website of the hotel an outreach email
//                         was sent to (never its contact address)
//   submit  {...}      -> scores the answers, stores a pending row and emails
//                         a confirmation link to the contact address
//   confirm {token}    -> pending -> issued / awaiting_review / no_badge
//   list               -> issued, still-valid badges for /verified/
// GET ?svg=<badge_slug>[.svg] -> the badge image hotels embed.
//
// Safety properties (same shape as `newsletter`, which also makes us send
// email to addresses typed into a public form):
//   - Fails CLOSED: no sender configured => 503, nothing stored.
//   - Global hourly cap on confirmation emails, and one submission per hotel
//     website per hour, so the form can't be used to flood an inbox.
//   - Honeypot field for naive bots.
//   - Contact addresses are never logged and never returned by any action.
//   - A badge is issued automatically only when the contact address is on the
//     hotel website's own domain, the hotel clicked the confirmation link, and
//     the level is 1 or 2. Level 3, or any other address, waits for review.
//   - This function never emails anyone except the address typed into the
//     form, and only the one confirmation email per submission, plus a short
//     alert to the site owner (below). Outreach to hotels is a separate step
//     that only runs on the owner's approval.
//
// Owner alerts (2026-12-15, at the owner's request): when a hotel submits,
// and again when it confirms, one plain-text email goes to the owner's
// address. The address is never in this repo: it is the Vault secret
// `badge_owner_email`, read through the service-role-only RPC
// `badge_owner_email()`. If it is missing or the send fails, the alert is
// skipped and logged; the hotel's own flow is never affected.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";
import { cleanAllergens, cleanAnswers, LEVEL_NAMES, scoreAnswers } from "./scoring.ts";

const SITE_URL = "https://www.allergy-free-travel.com";
const CONFIRM_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DOMAIN_COOLDOWN_MS = 60 * 60 * 1000;
/** Our own ceiling, like the newsletter's. Raising it is a deliberate decision. */
const MAX_CONFIRMATION_EMAILS_PER_HOUR = 20;
const BADGE_VALID_DAYS = 365;
const SELF_REPORTED_NOTE = "Self-reported by the hotel in the Allergy Free Travel badge questionnaire";

const EMAIL_RE = /^[^\s@<>"',;:()\[\]\\]+@[^\s@<>"',;:()\[\]\\]+\.[^\s@<>"',;:()\[\]\\]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_RE = /^[a-z0-9-]{3,90}$/;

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
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  };
}

function json(req: Request, body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeadersFor(req), "Content-Type": "application/json" },
  });
}

function str(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (!t) return null;
  return t.slice(0, max);
}

/** https URL -> lowercased host without "www.", or null. */
function hostOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function normalizeWebsite(raw: string): string | null {
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return hostOf(withScheme) ? withScheme : null;
}

/** hotel.com matches hotel.com, rome.hotel.com and the other way round. */
function emailOnDomain(email: string, domain: string): boolean {
  const ed = email.split("@")[1]?.toLowerCase().replace(/^www\./, "") ?? "";
  if (!ed || !domain) return false;
  return ed === domain || ed.endsWith(`.${domain}`) || domain.endsWith(`.${ed}`);
}

function slugify(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "hotel";
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 5);
  return `${base}-${suffix}`;
}

function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] as string
  );
}

function badgeSvg(level: number | null, validUntil: Date | null): string {
  const active = level !== null && level >= 1 && validUntil !== null && validUntil.getTime() > Date.now();
  const title = active ? LEVEL_NAMES[level as number] : "Badge expired";
  const color = !active ? "#9ca3af" : level === 3 ? "#0f766e" : level === 2 ? "#0d9488" : "#14b8a6";
  const sub = active
    ? `Valid until ${validUntil!.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}`
    : "Not currently valid";
  // Long level names get a smaller font so they fit the 160px circle.
  const size = title.length > 18 ? 10 : 13;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="${escapeXml(title)} - Allergy Free Travel">
  <circle cx="80" cy="80" r="76" fill="#ffffff" stroke="${color}" stroke-width="6"/>
  <circle cx="80" cy="80" r="64" fill="${color}"/>
  <text x="80" y="58" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11" fill="#ffffff" letter-spacing="1">ALLERGY FREE TRAVEL</text>
  <text x="80" y="86" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="bold" fill="#ffffff">${escapeXml(title)}</text>
  <text x="80" y="108" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="9" fill="#ecfeff">${escapeXml(sub)}</text>
</svg>`;
}

function confirmationEmail(hotelName: string, confirmUrl: string) {
  const safeName = hotelName.replace(/[<>&"]/g, "");
  const subject = `Confirm the Allergy Free Travel badge application for ${safeName}`;
  const text =
    `Hi,\n\nSomeone submitted the Allergy Free Travel badge questionnaire for ${safeName} using this address.\n\n` +
    `To confirm the answers and see your result, open this link:\n${confirmUrl}\n\n` +
    `The link works for 7 days. If this wasn't you, ignore this email and nothing will be published.\n\n` +
    `Allergy Free Travel\n${SITE_URL}/`;
  const html = `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;max-width:560px;margin:0 auto;padding:24px">
  <h2 style="color:#115e59;margin:0 0 16px">Confirm your badge application</h2>
  <p>Someone submitted the Allergy Free Travel badge questionnaire for <strong>${safeName}</strong> using this address.</p>
  <p style="margin:24px 0"><a href="${confirmUrl}" style="background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:6px;display:inline-block">Confirm and see the result</a></p>
  <p style="font-size:13px;color:#6b7280">Or paste this link into your browser:<br><a href="${confirmUrl}" style="color:#0d9488;word-break:break-all">${confirmUrl}</a></p>
  <p style="font-size:13px;color:#6b7280">The link works for 7 days. If this wasn't you, ignore this email and nothing will be published.</p>
  <p style="font-size:13px;color:#6b7280">Allergy Free Travel &middot; <a href="${SITE_URL}/" style="color:#0d9488">allergy-free-travel.com</a></p>
</body></html>`;
  return { subject, text, html };
}

type Db = ReturnType<typeof createClient>;

/** Best effort. Never throws, never blocks the hotel's submission or confirmation. */
async function notifyOwner(db: Db, subject: string, text: string): Promise<boolean> {
  try {
    const apiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("BADGE_EMAIL_FROM") || Deno.env.get("NEWSLETTER_FROM");
    const { data: to, error } = await db.rpc("badge_owner_email");
    if (!apiKey || !from || error || typeof to !== "string" || !EMAIL_RE.test(to)) {
      console.error("hotel-badge owner alert skipped: not configured", error?.message ?? "");
      return false;
    }
    const res = await new Resend(apiKey).emails.send({ from, to: [to], subject, text });
    if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
    return true;
  } catch (e) {
    console.error("hotel-badge owner alert failed:", e instanceof Error ? e.message : e);
    return false;
  }
}

function levelLabel(level: number | null): string {
  return level ? `${level} (${LEVEL_NAMES[level]})` : "0 (no badge)";
}

function place(city: string | null, country: string | null): string {
  return [city, country].filter(Boolean).join(", ") || "not given";
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeadersFor(req) });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json(req, { ok: false, code: "not_configured" }, 503);
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  // ------------------------------------------------------------- badge image
  if (req.method === "GET") {
    const raw = (new URL(req.url).searchParams.get("svg") ?? "").replace(/\.svg$/i, "").toLowerCase();
    let level: number | null = null;
    let validUntil: Date | null = null;
    if (SLUG_RE.test(raw)) {
      const { data } = await db
        .from("badge_responses")
        .select("level, valid_until, status")
        .eq("badge_slug", raw)
        .maybeSingle();
      if (data && data.status === "issued" && data.valid_until) {
        level = data.level;
        validUntil = new Date(data.valid_until);
      }
    }
    return new Response(badgeSvg(level, validUntil), {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }

  if (req.method !== "POST") return json(req, { ok: false, code: "method_not_allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object") throw new Error("not an object");
  } catch {
    return json(req, { ok: false, code: "invalid_request" }, 400);
  }
  const action = body.action;

  // ---------------------------------------------------------------- prefill
  if (action === "prefill") {
    const invite = typeof body.invite === "string" ? body.invite : "";
    if (!UUID_RE.test(invite)) return json(req, { ok: false, code: "invalid_invite" }, 400);
    const { data, error } = await db
      .from("badge_outreach")
      .select("status, hotels(name, city, country, website_url)")
      .eq("invite_token", invite)
      .maybeSingle();
    if (error) return json(req, { ok: false, code: "server_error" }, 500);
    const hotel = (data as { hotels?: Record<string, string | null> } | null)?.hotels;
    if (!data || !hotel || data.status === "opted_out") return json(req, { ok: false, code: "invalid_invite" }, 404);
    return json(req, {
      ok: true,
      hotel: { name: hotel.name, city: hotel.city, country: hotel.country, website_url: hotel.website_url },
    });
  }

  // ------------------------------------------------------------------- list
  if (action === "list") {
    const { data, error } = await db
      .from("badge_responses")
      .select("badge_slug, hotel_name, city, country, level, allergens, valid_until, website_url, hotels(booking_url)")
      .eq("status", "issued")
      .gt("valid_until", new Date().toISOString())
      .order("level", { ascending: false })
      .order("issued_at", { ascending: true })
      .limit(500);
    if (error) return json(req, { ok: false, code: "server_error" }, 500);
    const badges = (data ?? []).map((r: Record<string, unknown>) => ({
      slug: r.badge_slug,
      name: r.hotel_name,
      city: r.city,
      country: r.country,
      level: r.level,
      allergens: Object.entries((r.allergens ?? {}) as Record<string, string>)
        .filter(([, v]) => v === "full")
        .map(([k]) => k),
      valid_until: r.valid_until,
      website_url: r.website_url,
      booking_url: (r.hotels as { booking_url?: string | null } | null)?.booking_url ?? null,
    }));
    return json(req, { ok: true, badges });
  }

  // ---------------------------------------------------------------- confirm
  if (action === "confirm") {
    const token = typeof body.token === "string" ? body.token : "";
    if (!UUID_RE.test(token)) return json(req, { ok: false, code: "invalid_token" }, 400);
    const { data: row, error } = await db
      .from("badge_responses")
      .select("id, hotel_id, outreach_id, status, level, score, email_domain_match, allergens, confirmation_sent_at, badge_slug, hotel_name, city, country, website_url, contact_name, contact_role, contact_email, evidence_url")
      .eq("confirm_token", token)
      .maybeSingle();
    if (error) return json(req, { ok: false, code: "server_error" }, 500);
    if (!row) return json(req, { ok: false, code: "invalid_token" }, 404);
    if (row.status !== "pending_email") {
      return json(req, { ok: true, already: true, status: row.status, level: row.level, score: row.score, badge_slug: row.badge_slug });
    }
    const sentAt = row.confirmation_sent_at ? new Date(row.confirmation_sent_at).getTime() : 0;
    if (!sentAt || Date.now() - sentAt > CONFIRM_LINK_TTL_MS) return json(req, { ok: false, code: "expired" }, 410);

    const now = new Date();
    let status: string;
    const update: Record<string, unknown> = { confirmed_at: now.toISOString() };
    if (row.level === 0) {
      status = "no_badge";
    } else if (row.level === 3 || !row.email_domain_match) {
      status = "awaiting_review";
    } else {
      status = "issued";
      update.badge_slug = slugify(row.hotel_name);
      update.issued_at = now.toISOString();
      update.valid_until = new Date(now.getTime() + BADGE_VALID_DAYS * 86400000).toISOString();
    }
    update.status = status;

    const { error: updErr } = await db
      .from("badge_responses")
      .update(update)
      .eq("id", row.id)
      .eq("status", "pending_email");
    if (updErr) {
      console.error("hotel-badge confirm update failed:", updErr.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }

    if (row.outreach_id) {
      await db
        .from("badge_outreach")
        .update({ status: "responded", responded_at: now.toISOString(), updated_at: now.toISOString() })
        .eq("id", row.outreach_id);
    }

    // Issued badges feed the hotel's allergen tags. Replaces earlier
    // questionnaire rows for the same hotel; review-based rows are untouched.
    if (status === "issued" && row.hotel_id) {
      const rows = Object.entries((row.allergens ?? {}) as Record<string, string>)
        .filter(([, v]) => v === "full" || v === "on_request")
        .map(([allergen, v]) => ({
          hotel_id: row.hotel_id,
          allergen_type: allergen,
          support_level: v,
          notes: SELF_REPORTED_NOTE,
          source_url: `${SITE_URL}/verified/`,
        }));
      await db.from("hotel_allergy_info").delete().eq("hotel_id", row.hotel_id).eq("notes", SELF_REPORTED_NOTE);
      if (rows.length) {
        const { error: infoErr } = await db.from("hotel_allergy_info").insert(rows);
        if (infoErr) console.error("hotel-badge allergy info insert failed:", infoErr.message);
      }
    }

    const statusLine: Record<string, string> = {
      issued: "Badge issued automatically and live on /verified/.",
      awaiting_review: row.level === 3
        ? "Waiting for your review: level 3 always needs a human check of the evidence."
        : "Waiting for your review: the contact email is not on the hotel's own domain.",
      no_badge: "No badge: the answers scored below level 1. Nothing is published.",
    };
    const contact = [row.contact_name, row.contact_role].filter(Boolean).join(", ");
    await notifyOwner(
      db,
      `Hotel badge: ${row.hotel_name} confirmed (${status === "awaiting_review" ? "needs your review" : status.replace("_", " ")})`,
      `${row.hotel_name} confirmed the Allergy Free Travel badge questionnaire.\n\n` +
        `Hotel: ${row.hotel_name}\n` +
        `Place: ${place(row.city, row.country)}\n` +
        `Website: ${row.website_url ?? "not given"}\n` +
        `Score: ${row.score}/100\n` +
        `Level: ${levelLabel(row.level)}\n` +
        `Status: ${status}\n` +
        `Contact email on the hotel's domain: ${row.email_domain_match ? "yes" : "no"}\n` +
        `Contact: ${contact || "no name given"}, ${row.contact_email}\n` +
        (row.evidence_url ? `Evidence link: ${row.evidence_url}\n` : "") +
        `Came from our outreach email: ${row.outreach_id ? "yes" : "no"}\n\n` +
        `${statusLine[status]}\n` +
        (status === "issued" && update.badge_slug ? `Badge: ${SITE_URL}/badges/${update.badge_slug}.svg\n` : ""),
    );

    return json(req, {
      ok: true,
      status,
      level: row.level,
      score: row.score,
      badge_slug: (update.badge_slug as string | undefined) ?? null,
    });
  }

  // ----------------------------------------------------------------- submit
  if (action === "submit") {
    if (typeof body.company === "string" && body.company.trim() !== "") return json(req, { ok: true });

    const hotelName = str(body.hotel_name, 200);
    const websiteRaw = str(body.website_url, 500);
    const email = (str(body.contact_email, 254) ?? "").toLowerCase();
    if (!hotelName || hotelName.length < 2) return json(req, { ok: false, code: "invalid_hotel_name" }, 400);
    const website = websiteRaw ? normalizeWebsite(websiteRaw) : null;
    const domain = website ? hostOf(website) : null;
    if (!website || !domain) return json(req, { ok: false, code: "invalid_website" }, 400);
    if (!EMAIL_RE.test(email)) return json(req, { ok: false, code: "invalid_email" }, 400);
    if (body.accuracy_confirmed !== true) return json(req, { ok: false, code: "accuracy_not_confirmed" }, 400);

    const answers = cleanAnswers(body.answers);
    if (!answers) return json(req, { ok: false, code: "incomplete_answers" }, 400);
    const allergens = cleanAllergens(body.allergens);
    let evidenceUrl = str(body.evidence_url, 500);
    if (evidenceUrl && !hostOf(/^https?:\/\//i.test(evidenceUrl) ? evidenceUrl : `https://${evidenceUrl}`)) {
      return json(req, { ok: false, code: "invalid_evidence_url" }, 400);
    }
    if (evidenceUrl && !/^https?:\/\//i.test(evidenceUrl)) evidenceUrl = `https://${evidenceUrl}`;
    const result = scoreAnswers(answers, Boolean(evidenceUrl));

    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("BADGE_EMAIL_FROM") || Deno.env.get("NEWSLETTER_FROM");
    if (!resendApiKey || !from) {
      console.error("hotel-badge: RESEND_API_KEY / sender not configured");
      return json(req, { ok: false, code: "not_configured" }, 503);
    }

    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: capErr } = await db
      .from("badge_responses")
      .select("id", { count: "exact", head: true })
      .gt("confirmation_sent_at", hourAgo);
    if (capErr || count === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (count >= MAX_CONFIRMATION_EMAILS_PER_HOUR) return json(req, { ok: false, code: "try_later" }, 429);

    const cooldownFrom = new Date(Date.now() - DOMAIN_COOLDOWN_MS).toISOString();
    const { count: domainCount, error: domErr } = await db
      .from("badge_responses")
      .select("id", { count: "exact", head: true })
      .eq("website_domain", domain)
      .gt("created_at", cooldownFrom);
    if (domErr || domainCount === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (domainCount > 0) return json(req, { ok: false, code: "recently_submitted" }, 429);

    // Which hotel is this? The invite link says so directly; otherwise match
    // the website's domain against hotels we already list.
    let hotelId: string | null = null;
    let outreachId: string | null = null;
    const invite = typeof body.invite === "string" && UUID_RE.test(body.invite) ? body.invite : null;
    if (invite) {
      const { data: o } = await db
        .from("badge_outreach")
        .select("id, hotel_id, status")
        .eq("invite_token", invite)
        .maybeSingle();
      if (o && o.status !== "opted_out") {
        hotelId = o.hotel_id;
        outreachId = o.id;
      }
    }
    if (!hotelId) {
      const likeSafe = domain.replace(/[%_\\]/g, "");
      const { data: candidates } = await db
        .from("hotels")
        .select("id, website_url")
        .ilike("website_url", `%${likeSafe}%`)
        .limit(20);
      const match = (candidates ?? []).find((h: { website_url: string | null }) =>
        h.website_url ? hostOf(h.website_url) === domain : false
      );
      if (match) hotelId = match.id;
    }

    const nowIso = new Date().toISOString();
    const { data: inserted, error: insErr } = await db
      .from("badge_responses")
      .insert({
        hotel_id: hotelId,
        outreach_id: outreachId,
        hotel_name: hotelName,
        city: str(body.city, 120),
        country: str(body.country, 120),
        website_url: website,
        website_domain: domain,
        contact_name: str(body.contact_name, 120),
        contact_role: str(body.contact_role, 120),
        contact_email: email,
        answers,
        allergens,
        evidence_url: evidenceUrl,
        score: result.score,
        level: result.level,
        email_domain_match: emailOnDomain(email, domain),
        status: "pending_email",
        confirmation_sent_at: nowIso,
      })
      .select("id, confirm_token")
      .single();
    if (insErr || !inserted) {
      console.error("hotel-badge insert failed:", insErr?.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }

    const confirmUrl = `${SITE_URL}/get-the-badge/confirm/?token=${inserted.confirm_token}`;
    const msg = confirmationEmail(hotelName, confirmUrl);
    try {
      const resend = new Resend(resendApiKey);
      const res = await resend.emails.send({ from, to: [email], subject: msg.subject, html: msg.html, text: msg.text });
      if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
    } catch (e) {
      console.error("hotel-badge confirmation send failed:", e instanceof Error ? e.message : e);
      // Remove the row so the hotel can submit again right away.
      await db.from("badge_responses").delete().eq("id", inserted.id);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }

    await notifyOwner(
      db,
      `Hotel badge: ${hotelName} submitted the questionnaire`,
      `${hotelName} submitted the Allergy Free Travel badge questionnaire. It is not confirmed yet: ` +
        `the hotel still has to click the link we emailed them (valid 7 days). You'll get a second email if they do.\n\n` +
        `Hotel: ${hotelName}\n` +
        `Place: ${place(str(body.city, 120), str(body.country, 120))}\n` +
        `Website: ${website}\n` +
        `Score: ${result.score}/100\n` +
        `Level: ${levelLabel(result.level)}\n` +
        `Contact email on the hotel's domain: ${emailOnDomain(email, domain) ? "yes" : "no"}\n` +
        `Came from our outreach email: ${outreachId ? "yes" : "no"}\n`,
    );

    return json(req, { ok: true, email_domain_match: emailOnDomain(email, domain) });
  }

  // ------------------------------------------------------ owner alert test
  // Sends one [TEST] alert to the owner. Needs the same Vault key as
  // badge-outreach (checked by badge_outreach_key_ok), so it isn't public.
  if (action === "test_owner_alert") {
    const { data: keyOk, error: keyErr } = await db.rpc("badge_outreach_key_ok", { k: String(body.key ?? "") });
    if (keyErr || keyOk !== true) return json(req, { ok: false, code: "unauthorized" }, 401);
    const sent = await notifyOwner(
      db,
      "[TEST] Hotel badge: alert check",
      "[TEST] This is a test of the hotel badge alerts. From now on you get an email here when a hotel " +
        "submits the badge questionnaire, and another when it confirms (with score, level, status and " +
        "whether your review is needed). No hotel received this email.\n",
    );
    return json(req, { ok: sent });
  }

  return json(req, { ok: false, code: "invalid_action" }, 400);
});
