// Paid personal trip-planning service (/trip-planning/).
//
// Public endpoint, deployed verify_jwt=false like hotel-badge/newsletter.
//
// Public actions (POST JSON {action, ...}):
//   submit {...}   -> validates, computes evidence coverage from our own data,
//                     stores a `new` row, emails the traveler a copy and the
//                     owner a notification. NO payment is taken here.
//   view {token}   -> the plan behind a private link, only once it is drafted
//                     (owner preview) or delivered.
//
// Owner actions (header x-cron-secret = CRON_SHARED_SECRET, which MUST be set:
// these fail closed). Run from Actions -> "Trip plan", see
// docs/trip-planning-service.md:
//   list                       open requests: ids, status, coverage verdict only
//                              (responses land in PUBLIC Actions job summaries,
//                              so no owner action returns personal details)
//   quote {id, payment_url?}   new -> quoted, emails the payment link
//   decline {id, reason}       new|quoted -> declined, polite email, nothing charged
//   mark_paid {id, payment_ref} quoted -> paid
//   draft {id}                 paid -> drafted: shortlist from our data, real
//                              quotes only, "[DRAFT]" markers where a person
//                              must write; emails the owner a preview link
//   deliver {id}               drafted -> delivered: refuses while any
//                              "[DRAFT]" marker is left; emails the private link
//   followup                   one "how did it go?" email per delivered plan
//                              whose followup_due has passed; never twice
//
// Safety:
//   - Fails CLOSED: no sender / owner address configured => 503, nothing stored.
//   - Hourly cap on submissions and one request per email per 24h.
//   - Honeypot field. Email addresses and allergy details are never logged.
//   - Only emails the address typed into the form (traveler) and the owner.
//   - Never invents a quote: plans only contain stored Google review snippets
//     with their source link; every "why" sentence is written by a person.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";
import {
  bookingSearchUrl,
  cityFromDestination,
  cleanAllergenList,
  computeCoverage,
  matchPlace,
  rankPlaces,
  type MatchedPlace,
  type PlaceRow,
} from "./evidence.ts";

const SITE_URL = "https://www.allergy-free-travel.com";
/** Our own ceiling on public submissions. Raising it is a deliberate decision. */
const MAX_SUBMISSIONS_PER_HOUR = 10;
const EMAIL_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const PRICES_USD: Record<string, number> = { essentials: 49, complete: 129 };
const DRAFT = "[DRAFT]";

const EMAIL_RE = /^[^\s@<>"',;:()\[\]\\]+@[^\s@<>"',;:()\[\]\\]+\.[^\s@<>"',;:()\[\]\\]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SEVERITIES = new Set(["anaphylaxis", "celiac", "severe", "intolerance"]);
const BUDGETS = new Set(["under_150", "150_300", "over_300"]);

const DISCLAIMER =
  "This plan is research, not medical advice and not a guarantee. It is based on what real guests wrote in public " +
  "reviews and, where noted, on what venues told us. Always tell every hotel and restaurant about your allergy, " +
  "confirm with them before you book and again when you order, and carry your medication.";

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
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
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
  return t ? t.slice(0, max) : null;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

function mailer() {
  const key = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("TRIP_PLAN_FROM") || Deno.env.get("NEWSLETTER_FROM");
  const owner = Deno.env.get("TRIP_PLAN_OWNER_EMAIL");
  const replyTo = Deno.env.get("TRIP_PLAN_REPLY_TO") || owner;
  if (!key || !from || !owner) return null;
  const resend = new Resend(key);
  return {
    owner,
    async send(to: string, subject: string, text: string, html: string) {
      const res = await resend.emails.send({ from, to: [to], subject, text, html, reply_to: replyTo ?? undefined });
      if ("error" in res && res.error) throw new Error(JSON.stringify(res.error));
    },
  };
}

function paragraphsHtml(paras: string[]): string {
  return paras
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</p>`)
    .join("");
}

function emailBody(paras: string[]) {
  return {
    text: paras.join("\n\n") + "\n\nAllergy Free Travel\n" + SITE_URL,
    html:
      `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;max-width:560px">` +
      paragraphsHtml(paras) +
      `<p style="margin:0;color:#6b7280">Allergy Free Travel<br><a href="${SITE_URL}">${SITE_URL.replace("https://", "")}</a></p></div>`,
  };
}

type Db = SupabaseClient;

interface CityData {
  city: string | null;
  hotelsInCity: number;
  restaurantsInCity: number;
  hotels: MatchedPlace[];
  restaurants: MatchedPlace[];
}

async function loadCity(db: Db, destination: string, allergens: string[]): Promise<CityData> {
  const city = cityFromDestination(destination);
  if (city.length < 2) return { city: null, hotelsInCity: 0, restaurantsInCity: 0, hotels: [], restaurants: [] };
  const [h, r] = await Promise.all([
    db
      .from("hotels")
      .select("id, name, address, city, booking_url, allergy_score, sources:hotel_sources(snippet, source_url, source_type)")
      .ilike("city", city)
      .eq("active", true)
      .limit(300),
    db
      .from("restaurants")
      .select("id, name, address, city, allergy_score, sources:restaurant_sources(snippet, source_url, source_type)")
      .ilike("city", city)
      .eq("active", true)
      .limit(400),
  ]);
  if (h.error || r.error) throw new Error(`load city: ${h.error?.message ?? r.error?.message}`);
  const hotelRows = (h.data ?? []) as unknown as PlaceRow[];
  const restRows = (r.data ?? []) as unknown as PlaceRow[];
  const matchedCity = hotelRows[0]?.city ?? restRows[0]?.city ?? null;
  return {
    city: matchedCity,
    hotelsInCity: hotelRows.length,
    restaurantsInCity: restRows.length,
    hotels: rankPlaces(hotelRows.map((p) => matchPlace(p, allergens)).filter((p): p is MatchedPlace => p !== null)),
    restaurants: rankPlaces(restRows.map((p) => matchPlace(p, allergens)).filter((p): p is MatchedPlace => p !== null)),
  };
}

function coverageLine(c: ReturnType<typeof computeCoverage>): string {
  if (!c.city) return "No hotels or restaurants for this destination in our data.";
  const parts = Object.entries(c.per_allergen).map(([a, v]) => `${a}: ${v.hotels} hotels, ${v.restaurants} restaurants`);
  return (
    `Verdict: ${c.verdict.toUpperCase()} (${c.city}: ${c.hotels_in_city} hotels, ${c.restaurants_in_city} restaurants in our data). ` +
    `With reviews naming the allergy: ${parts.join("; ") || "n/a"}. ` +
    `Only a general "allergy" mention: ${c.generic_hotels} hotels, ${c.generic_restaurants} restaurants.`
  );
}

const ALLERGEN_LABEL: Record<string, string> = {
  gluten: "gluten / celiac",
  peanuts: "peanuts",
  "tree nuts": "tree nuts",
  dairy: "dairy",
  eggs: "eggs",
  fish: "fish",
  shellfish: "shellfish",
  sesame: "sesame",
  soy: "soy",
  other: "other (see notes)",
};

function draftPlan(row: Record<string, any>, data: CityData) {
  const nHotels = row.package === "complete" ? 5 : 3;
  const nRest = row.package === "complete" ? 12 : 8;
  const place = (p: MatchedPlace, hotel: boolean) => ({
    name: p.name,
    address: p.address,
    area: `${DRAFT} neighborhood`,
    why: `${DRAFT} write one sentence from the quotes only. Reviews here name: ${p.allergensCovered.join(", ") || "a general allergy"}.`,
    quotes: p.quotes.map((q) => ({ text: q.text, sourceUrl: q.sourceUrl, source: "Google review" })),
    ...(hotel ? { bookingUrl: bookingSearchUrl(p.name, data.city, p.bookingUrl) } : {}),
    mapsUrl: p.mapsUrl ?? undefined,
    ...(hotel ? { askBeforeBooking: [`${DRAFT} questions to ask this hotel`] } : {}),
  });
  const ages: number[] = row.children_ages ?? [];
  const travelers =
    `${row.adults} adult${row.adults > 1 ? "s" : ""}` +
    (ages.length ? ` and ${ages.length} child${ages.length > 1 ? "ren" : ""} (${ages.join(", ")})` : "");
  const dates = row.start_date ? `${row.start_date} to ${row.end_date ?? "?"}` : "Dates to be decided";
  return {
    title: `${DRAFT} title, e.g. "5 days in ${data.city ?? row.destination} with a ... allergy"`,
    destination: data.city ?? row.destination,
    country: `${DRAFT} country`,
    travelers,
    dates,
    allergens: (row.allergens as string[]).map((a) => ALLERGEN_LABEL[a] ?? a),
    summary: `${DRAFT} 2-3 sentences: what our evidence says about this city for these allergies, and where to stay.`,
    hotels: data.hotels.slice(0, nHotels).map((p) => place(p, true)),
    restaurants: data.restaurants.slice(0, nRest).map((p) => place(p, false)),
    days: row.package === "complete" ? [{ day: 1, title: `${DRAFT} day plan`, items: [] }] : [],
    beforeYouGo: [
      "Email each hotel before you book, ask the questions listed under it, and keep their written answer.",
      "Mention the allergy when you book a restaurant, then again to the waiter.",
      "Print the allergy card in the local language (free on our site).",
    ],
    phrases: [{ english: `${DRAFT} allergy phrase`, local: `${DRAFT} translation, check against the allergy card` }],
    emergency: [{ label: `${DRAFT} emergency number for the country`, value: DRAFT }],
    venueReplies: row.package === "complete" ? [] : undefined,
    preparedOn: new Date().toISOString().slice(0, 10),
    _sources_note: "Quotes are word-for-word Google review snippets from our database. Do not edit or add quotes.",
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeadersFor(req) });
  if (req.method !== "POST") return json(req, { ok: false, code: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json(req, { ok: false, code: "not_configured" }, 503);
  const db = createClient(supabaseUrl, serviceKey);

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return json(req, { ok: false, code: "invalid_json" }, 400);
  }
  const action = body.action;

  // ---------------- public: view ----------------
  if (action === "view") {
    const token = typeof body.token === "string" && UUID_RE.test(body.token) ? body.token : null;
    if (!token) return json(req, { ok: false, code: "not_found" }, 404);
    const { data } = await db
      .from("trip_plan_requests")
      .select("status, plan")
      .eq("view_token", token)
      .in("status", ["drafted", "delivered", "followed_up"])
      .maybeSingle();
    if (!data?.plan) return json(req, { ok: false, code: "not_found" }, 404);
    return json(req, { ok: true, plan: data.plan, draft: data.status === "drafted" });
  }

  // ---------------- public: submit ----------------
  if (action === "submit") {
    // Honeypot: pretend success, store nothing.
    if (typeof body.company === "string" && body.company.trim()) return json(req, { ok: true });

    const pkg = body.package === "essentials" || body.package === "complete" ? body.package : null;
    const name = str(body.contact_name, 120);
    const email = (str(body.contact_email, 254) ?? "").toLowerCase();
    const destination = str(body.destination, 120);
    if (!pkg) return json(req, { ok: false, code: "invalid_package" }, 400);
    if (!name) return json(req, { ok: false, code: "invalid_name" }, 400);
    if (!EMAIL_RE.test(email)) return json(req, { ok: false, code: "invalid_email" }, 400);
    if (!destination || destination.length < 2) return json(req, { ok: false, code: "invalid_destination" }, 400);
    const start = typeof body.start_date === "string" && DATE_RE.test(body.start_date) ? body.start_date : null;
    const end = typeof body.end_date === "string" && DATE_RE.test(body.end_date) ? body.end_date : null;
    if (start && end && end < start) return json(req, { ok: false, code: "invalid_dates" }, 400);
    const adults = Number(body.adults);
    if (!Number.isInteger(adults) || adults < 1 || adults > 10) return json(req, { ok: false, code: "invalid_travelers" }, 400);
    const ages = Array.isArray(body.children_ages)
      ? body.children_ages.map(Number).filter((n: number) => Number.isInteger(n) && n >= 0 && n <= 17).slice(0, 8)
      : [];
    const allergens = cleanAllergenList(Array.isArray(body.allergens) ? body.allergens.filter((a: unknown) => typeof a === "string") : []);
    if (allergens.length === 0) return json(req, { ok: false, code: "invalid_allergens" }, 400);
    if (body.consent !== true) return json(req, { ok: false, code: "consent_required" }, 400);
    const severity = typeof body.severity === "string" && SEVERITIES.has(body.severity) ? body.severity : null;
    const budget = typeof body.budget === "string" && BUDGETS.has(body.budget) ? body.budget : null;

    const mail = mailer();
    if (!mail) {
      console.error("trip-plan: RESEND_API_KEY / sender / TRIP_PLAN_OWNER_EMAIL not configured");
      return json(req, { ok: false, code: "not_configured" }, 503);
    }

    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: capErr } = await db
      .from("trip_plan_requests")
      .select("id", { count: "exact", head: true })
      .gt("created_at", hourAgo);
    if (capErr || count === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (count >= MAX_SUBMISSIONS_PER_HOUR) return json(req, { ok: false, code: "try_later" }, 429);
    const { count: mine, error: mineErr } = await db
      .from("trip_plan_requests")
      .select("id", { count: "exact", head: true })
      .eq("contact_email", email)
      .gt("created_at", new Date(Date.now() - EMAIL_COOLDOWN_MS).toISOString());
    if (mineErr || mine === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (mine > 0) return json(req, { ok: false, code: "recently_submitted" }, 429);

    let coverage = null;
    let matchedCity: string | null = null;
    try {
      const data = await loadCity(db, destination, allergens);
      coverage = computeCoverage(data.city, data.hotelsInCity, data.restaurantsInCity, data.hotels, data.restaurants, allergens);
      matchedCity = data.city;
    } catch (e) {
      console.error("trip-plan coverage failed:", e instanceof Error ? e.message : e);
    }

    const { data: inserted, error: insErr } = await db
      .from("trip_plan_requests")
      .insert({
        package: pkg,
        contact_name: name,
        contact_email: email,
        destination,
        matched_city: matchedCity,
        start_date: start,
        end_date: end,
        dates_flexible: body.dates_flexible === true,
        adults,
        children_ages: ages,
        allergens,
        severity,
        budget,
        notes: str(body.notes, 2000),
        consent: true,
        source: str(body.source, 200),
        coverage,
      })
      .select("id")
      .single();
    if (insErr || !inserted) {
      console.error("trip-plan insert failed:", insErr?.message);
      return json(req, { ok: false, code: "server_error" }, 500);
    }

    const pkgName = pkg === "complete" ? "Full trip plan" : "Allergy check";
    const traveler = emailBody([
      `Hi ${name},`,
      `Thanks for your request for a ${pkgName} for ${destination}. Nothing has been charged.`,
      "Within 2 working days we'll check how much real guest-review evidence we have for your destination and " +
        "allergies. If it's enough to plan a good trip, we'll email you a secure payment link. If it isn't, we'll tell " +
        "you honestly and you won't pay anything.",
      "You can reply to this email with anything you forgot to mention.",
    ]);
    try {
      await mail.send(email, "We got your trip-planning request", traveler.text, traveler.html);
    } catch (e) {
      console.error("trip-plan traveler email failed:", e instanceof Error ? e.message : e);
      await db.from("trip_plan_requests").delete().eq("id", inserted.id);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }

    const owner = emailBody([
      `New trip-planning request (${pkgName}, $${PRICES_USD[pkg]}).`,
      `Request id: ${inserted.id}`,
      `From: ${name} <${email}>`,
      `Destination: ${destination}. Dates: ${start ?? "?"} to ${end ?? "?"}${body.dates_flexible === true ? " (flexible)" : ""}.`,
      `Travelers: ${adults} adults, children: ${ages.length ? ages.join(", ") : "none"}. Budget: ${budget ?? "no preference"}.`,
      `Allergies: ${allergens.join(", ")}. Severity: ${severity ?? "not given"}.`,
      `Notes: ${str(body.notes, 2000) ?? "none"}`,
      coverage ? coverageLine(coverage) : "Coverage check failed, check by hand.",
      "Next: Actions -> Trip plan -> quote (sends the payment link) or decline (polite no, nothing charged).",
    ]);
    try {
      await mail.send(mail.owner, `Trip request: ${destination} (${coverage?.verdict ?? "check"})`, owner.text, owner.html);
    } catch (e) {
      // The request is stored and the traveler has their copy; `list` shows it.
      console.error("trip-plan owner email failed:", e instanceof Error ? e.message : e);
    }
    return json(req, { ok: true });
  }

  // ---------------- owner actions ----------------
  const cronSecret = Deno.env.get("CRON_SHARED_SECRET");
  if (!cronSecret || req.headers.get("x-cron-secret") !== cronSecret) {
    return json(req, { ok: false, code: "unauthorized" }, 401);
  }

  if (action === "list") {
    const { data, error } = await db
      .from("trip_plan_requests")
      // The repo is public and Actions job summaries are public: return no
      // personal or health details here (no destination, allergies, names or
      // emails). The details are in the owner's notification email.
      .select("id, status, package, created_at, followup_due, coverage->>verdict")
      .not("status", "in", "(declined,followed_up,refunded)")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return json(req, { ok: false, code: "server_error", error: error.message }, 500);
    return json(req, { ok: true, requests: data });
  }

  if (action === "followup") {
    const mail = mailer();
    if (!mail) return json(req, { ok: false, code: "not_configured" }, 503);
    const today = new Date().toISOString().slice(0, 10);
    const { data, error } = await db
      .from("trip_plan_requests")
      .select("id, contact_name, contact_email, destination")
      .eq("status", "delivered")
      .is("followed_up_at", null)
      .lte("followup_due", today)
      .limit(20);
    if (error) return json(req, { ok: false, code: "server_error" }, 500);
    let sent = 0;
    for (const r of data ?? []) {
      // Mark first, so a failure never leads to a second email.
      const { error: upErr } = await db
        .from("trip_plan_requests")
        .update({ status: "followed_up", followed_up_at: new Date().toISOString() })
        .eq("id", r.id)
        .eq("status", "delivered");
      if (upErr) continue;
      const m = emailBody([
        `Hi ${r.contact_name},`,
        `We hope your trip to ${r.destination} went well.`,
        "Could you reply with how the hotels and restaurants handled the allergy? A line or two is plenty. It helps us " +
          "keep recommendations accurate, and if a place got it wrong, we want to know.",
        "This is the only follow-up we'll send about this trip.",
      ]);
      try {
        await mail.send(r.contact_email, `How was ${r.destination}?`, m.text, m.html);
        sent++;
      } catch (e) {
        console.error("trip-plan followup send failed:", e instanceof Error ? e.message : e);
      }
    }
    return json(req, { ok: true, sent });
  }

  const id = typeof body.id === "string" && UUID_RE.test(body.id) ? body.id : null;
  if (!id) return json(req, { ok: false, code: "invalid_id" }, 400);
  const { data: row, error: rowErr } = await db.from("trip_plan_requests").select("*").eq("id", id).maybeSingle();
  if (rowErr || !row) return json(req, { ok: false, code: "not_found" }, 404);
  const mail = mailer();
  if (!mail) return json(req, { ok: false, code: "not_configured" }, 503);
  const pkgName = row.package === "complete" ? "Full trip plan" : "Allergy check";

  if (action === "quote") {
    if (row.status !== "new") return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    const envKey = row.package === "complete" ? "TRIP_PLAN_PAYMENT_URL_COMPLETE" : "TRIP_PLAN_PAYMENT_URL_ESSENTIALS";
    const paymentUrl = str(body.payment_url, 500) ?? Deno.env.get(envKey) ?? null;
    if (!paymentUrl || !/^https:\/\//.test(paymentUrl)) return json(req, { ok: false, code: "no_payment_url", hint: envKey }, 400);
    const price = PRICES_USD[row.package];
    const m = emailBody([
      `Hi ${row.contact_name},`,
      `Good news: we have real guest-review evidence for ${row.matched_city ?? row.destination} and your allergies, so we can prepare your ${pkgName}.`,
      `The price is $${price}. You can pay securely here: ${paymentUrl}`,
      `Your plan will arrive by email ${row.package === "complete" ? "within 5 working days" : "within 3 working days"} after payment, as a private page you can save as a PDF.`,
      "Questions first? Just reply to this email.",
    ]);
    try {
      await mail.send(row.contact_email, `Your ${pkgName} for ${row.destination}: next step`, m.text, m.html);
    } catch (e) {
      console.error("trip-plan send failed:", e instanceof Error ? e.message : e);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    await db
      .from("trip_plan_requests")
      .update({ status: "quoted", quoted_at: new Date().toISOString(), price_amount: price, price_currency: "USD" })
      .eq("id", id);
    return json(req, { ok: true, status: "quoted" });
  }

  if (action === "decline") {
    if (!["new", "quoted"].includes(row.status)) return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    const reason = str(body.reason, 500);
    const m = emailBody([
      `Hi ${row.contact_name},`,
      `Thank you for asking us to plan your trip to ${row.destination}.`,
      reason ??
        "We checked, and we don't have enough real guest reviews about your allergies in that destination to give " +
          "you a plan we'd stand behind, so we'd rather not charge you for it.",
      "Nothing has been charged. Our free allergy translation cards may still help: " + `${SITE_URL}/allergy-translation-card/`,
    ]);
    try {
      await mail.send(row.contact_email, `Your trip-planning request for ${row.destination}`, m.text, m.html);
    } catch (e) {
      console.error("trip-plan send failed:", e instanceof Error ? e.message : e);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    await db.from("trip_plan_requests").update({ status: "declined", declined_reason: reason }).eq("id", id);
    return json(req, { ok: true, status: "declined" });
  }

  if (action === "mark_paid") {
    if (row.status !== "quoted") return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    await db
      .from("trip_plan_requests")
      .update({ status: "paid", paid_at: new Date().toISOString(), payment_ref: str(body.payment_ref, 200) })
      .eq("id", id);
    return json(req, { ok: true, status: "paid" });
  }

  if (action === "draft") {
    if (!["paid", "drafted"].includes(row.status)) return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    if (row.status === "drafted" && body.overwrite !== true) {
      return json(req, { ok: false, code: "already_drafted", hint: "pass overwrite=true to rebuild the shortlist" }, 409);
    }
    let data: CityData;
    try {
      data = await loadCity(db, row.destination, row.allergens);
    } catch (e) {
      return json(req, { ok: false, code: "server_error", error: e instanceof Error ? e.message : String(e) }, 500);
    }
    const plan = draftPlan(row, data);
    await db.from("trip_plan_requests").update({ status: "drafted", plan, drafted_at: new Date().toISOString() }).eq("id", id);
    const preview = `${SITE_URL}/trip-planning/plan/?token=${row.view_token}`;
    const m = emailBody([
      `Draft ready for ${row.destination} (${pkgName}): ${plan.hotels.length} hotels and ${plan.restaurants.length} restaurants with real review quotes.`,
      `Preview (private): ${preview}`,
      `Every "${DRAFT}" marker must be replaced before it can be delivered. Quotes must stay word for word.`,
      `Request id: ${id}`,
    ]);
    try {
      await mail.send(mail.owner, `Draft ready: ${row.destination}`, m.text, m.html);
    } catch (e) {
      console.error("trip-plan draft owner email failed:", e instanceof Error ? e.message : e);
      return json(req, { ok: true, status: "drafted", warning: "owner_email_failed" });
    }
    // No preview link in the response: it is the traveler's private link
    // (same token), and responses end up in public Actions job summaries.
    return json(req, { ok: true, status: "drafted", hotels: plan.hotels.length, restaurants: plan.restaurants.length });
  }

  if (action === "deliver") {
    if (row.status !== "drafted" || !row.plan) return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    const raw = JSON.stringify(row.plan);
    if (raw.includes(DRAFT)) return json(req, { ok: false, code: "draft_markers_left", count: raw.split(DRAFT).length - 1 }, 409);
    if (row.package === "complete" && !(Array.isArray(row.plan.days) && row.plan.days.length > 0)) {
      return json(req, { ok: false, code: "days_missing" }, 409);
    }
    const link = `${SITE_URL}/trip-planning/plan/?token=${row.view_token}`;
    const m = emailBody([
      `Hi ${row.contact_name},`,
      `Your ${pkgName} for ${row.destination} is ready: ${link}`,
      "It's a private page: only people with this link can open it. Use the \"Save as PDF\" button to keep a copy offline.",
      DISCLAIMER,
      "Questions before you travel? Just reply to this email.",
    ]);
    try {
      await mail.send(row.contact_email, `Your ${pkgName} for ${row.destination}`, m.text, m.html);
    } catch (e) {
      console.error("trip-plan send failed:", e instanceof Error ? e.message : e);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    const base = row.end_date ? new Date(`${row.end_date}T00:00:00Z`) : new Date();
    base.setUTCDate(base.getUTCDate() + (row.end_date ? 3 : 30));
    await db
      .from("trip_plan_requests")
      .update({ status: "delivered", delivered_at: new Date().toISOString(), followup_due: base.toISOString().slice(0, 10) })
      .eq("id", id);
    return json(req, { ok: true, status: "delivered" });
  }

  return json(req, { ok: false, code: "invalid_action" }, 400);
});
