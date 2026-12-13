// Request handling for the trip-planning pilot. Everything that touches the
// database or email goes through `Deps`, so scripts/test-trip-pilot.mjs can run
// the real handler against fictitious data with an in-memory store and a fake
// mailer. index.ts wires the real Supabase client and Resend.
//
// Public actions (POST JSON {action, ...}):
//   pilot_status  -> {open}: is the pilot taking requests
//   submit {...}  -> stores the request, runs the match check, emails the
//                    traveler a receipt and the owner ONLY the request id.
//                    Never sends a payment link.
//   view {token}  -> the plan behind a private link (drafted or delivered only)
//
// Owner actions (header x-cron-secret = CRON_SHARED_SECRET; fail closed), run
// from Actions -> "Trip plan". The repo is public, so responses (which land
// in public job summaries) carry no names, emails, dates or health details:
//   list                 pilot funnel counts and minutes, no personal data
//   quote {id}           only when quoteDecision() allows it: emails the link
//   decline {id}         reply without a link (not enough matches / out of scope)
//   mark_paid {id}       quoted -> paid
//   draft {id}           paid -> drafted: shortlist from our data
//   deliver {id}         drafted -> delivered: refuses while [DRAFT] is left
//   log_time {id, ...}   add minutes spent on review / prep / correspondence
//   followup             one "how did it go?" email after the trip, never twice

import {
  BUDGETS,
  DRAFT,
  HOTEL_QUESTIONS,
  LODGING_AREAS,
  NOT_CONFIRMED_DEFAULT,
  PILOT,
  RESTAURANT_QUESTIONS,
  assessCoverage,
  assessPlace,
  isRome,
  ownerNotification,
  quoteDecision,
  rankForArea,
  travelerReceipt,
  type AssessedPlace,
  type Coverage,
  type PlaceRow,
} from "./pilot.ts";

export const SITE_URL = "https://www.allergy-free-travel.com";
/** Our own ceiling on public submissions. Raising it is a deliberate decision. */
export const MAX_SUBMISSIONS_PER_HOUR = 10;
const EMAIL_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const EMAIL_RE = /^[^\s@<>"',;:()\[\]\\]+@[^\s@<>"',;:()\[\]\\]+\.[^\s@<>"',;:()\[\]\\]{2,}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const DISCLAIMER =
  "This shortlist is research, not medical advice and not a guarantee. A positive guest review does not mean a " +
  "place is safe or free of cross-contact. Always tell every hotel and restaurant about celiac disease, confirm with " +
  "them before you book and again when you order.";

export type Row = Record<string, any>;

export interface Repo {
  countSince(iso: string): Promise<number | null>;
  countByEmailSince(email: string, iso: string): Promise<number | null>;
  /** Paid pilot orders (status paid, drafted, delivered or followed_up). */
  paidCount(): Promise<number | null>;
  insert(row: Row): Promise<{ id: string } | null>;
  remove(id: string): Promise<void>;
  get(id: string): Promise<Row | null>;
  getByToken(token: string): Promise<Row | null>;
  /** Updates only when the row is still in one of `fromStatuses`. Returns whether a row changed. */
  update(id: string, patch: Row, fromStatuses?: string[]): Promise<boolean>;
  loadRome(): Promise<{ hotels: PlaceRow[]; restaurants: PlaceRow[] }>;
  pilotRows(): Promise<Row[]>;
  dueFollowups(today: string): Promise<Row[]>;
}

export interface Mailer {
  owner: string;
  send(to: string, subject: string, paras: string[]): Promise<void>;
}

export interface Deps {
  repo: Repo;
  mailer: Mailer | null;
  cronSecret: string | null;
  /** Link to the protected table view, for the owner's notification. */
  dashboardUrl: string;
  paymentUrl: string | null;
  /** TRIP_PLAN_PILOT_OPEN=false closes the pilot by hand. */
  pilotOpen: boolean;
  now: () => Date;
  log: (msg: string) => void;
}

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed =
    origin === SITE_URL ||
    origin === "https://allergy-free-travel.com" ||
    /^https:\/\/[a-z0-9-]+--[a-z0-9-]+\.netlify\.app$/.test(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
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

function int(v: unknown, min: number, max: number): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

async function pilotIsOpen(deps: Deps): Promise<boolean | null> {
  if (!deps.pilotOpen) return false;
  const paid = await deps.repo.paidCount();
  if (paid === null) return null;
  return paid < PILOT.maxPaidOrders;
}

function placeForPlan(p: AssessedPlace, hotel: boolean) {
  return {
    name: p.name,
    address: p.address,
    area: `${DRAFT} neighborhood`,
    why: `${DRAFT} one sentence that says only what the quote says.`,
    quotes: p.supporting,
    warnings: p.warnings,
    notConfirmed: NOT_CONFIRMED_DEFAULT,
    askBeforeBooking: hotel ? HOTEL_QUESTIONS : RESTAURANT_QUESTIONS,
    ...(hotel ? { bookingUrl: bookingSearchUrl(p.name, p.bookingUrl) } : {}),
    mapsUrl: p.mapsUrl ?? undefined,
  };
}

/** Same shape as src/utils/bookingAffiliate.ts bookingUrlForHotel (the page wraps it in the CJ link). */
export function bookingSearchUrl(name: string, existing: string | null): string {
  if (existing) {
    try {
      const host = new URL(existing).hostname.toLowerCase();
      if (host === "booking.com" || host.endsWith(".booking.com")) return existing;
    } catch {
      /* fall through */
    }
  }
  return `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${name} Rome`)}`;
}

export function draftPlan(row: Row, hotels: AssessedPlace[], restaurants: AssessedPlace[], now: Date) {
  const area = row.lodging_area && LODGING_AREAS[row.lodging_area] ? row.lodging_area : null;
  const kids = Number(row.children_count ?? 0);
  return {
    title: "Your Rome celiac shortlist",
    destination: "Rome",
    country: "Italy",
    travelers: `${row.adults} adult${row.adults > 1 ? "s" : ""}${kids ? ` and ${kids} child${kids > 1 ? "ren" : ""}` : ""}`,
    dates: row.start_date ? `${row.start_date} to ${row.end_date ?? "?"}` : "Dates to be decided",
    allergens: ["Gluten (celiac disease)"],
    summary:
      `${DRAFT} 2 sentences: where these places are` +
      (area ? ` relative to ${LODGING_AREAS[area].label}` : "") +
      (row.budget && BUDGETS[row.budget] ? `, and which hotels fit ${BUDGETS[row.budget]} (check prices by hand)` : "") +
      ". No safety claims.",
    hotels: rankForArea(hotels, area).slice(0, PILOT.hotelsNeeded).map((p) => placeForPlan(p, true)),
    restaurants: rankForArea(restaurants, area).slice(0, PILOT.restaurantsNeeded).map((p) => placeForPlan(p, false)),
    days: [],
    beforeYouGo: [
      "Email each hotel before you book, ask the questions listed under it, and keep their written answer.",
      "Mention celiac disease when you book a restaurant, then again to the waiter.",
      "Print the Italian allergy card (free on our site) and keep it with you.",
    ],
    phrases: [
      { english: "I have celiac disease.", local: "Sono celiaco / celiaca." },
      { english: "Gluten free, please.", local: "Senza glutine, per favore." },
      { english: "Is there gluten in this dish?", local: "C'è glutine in questo piatto?" },
      { english: "Is it prepared separately?", local: "Viene preparato separatamente?" },
    ],
    emergency: [
      { label: "Emergency number in Italy (and all of the EU)", value: "112" },
      { label: "Allergy card in Italian", value: "allergy-free-travel.com/allergy-translation-card/" },
    ],
    preparedOn: now.toISOString().slice(0, 10),
  };
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeadersFor(req) });
  if (req.method !== "POST") return json(req, { ok: false, code: "method_not_allowed" }, 405);
  const { repo } = deps;

  let body: Row;
  try {
    body = await req.json();
  } catch {
    return json(req, { ok: false, code: "invalid_json" }, 400);
  }
  const action = body.action;

  // ---------------- public ----------------
  if (action === "pilot_status") {
    const open = await pilotIsOpen(deps);
    return json(req, { ok: true, open: open === true });
  }

  if (action === "view") {
    const token = typeof body.token === "string" && UUID_RE.test(body.token) ? body.token : null;
    const row = token ? await repo.getByToken(token) : null;
    if (!row?.plan || !["drafted", "delivered", "followed_up"].includes(row.status)) {
      return json(req, { ok: false, code: "not_found" }, 404);
    }
    return json(req, { ok: true, plan: row.plan, draft: row.status === "drafted" });
  }

  if (action === "submit") {
    // Honeypot: pretend success, store nothing.
    if (typeof body.company === "string" && body.company.trim()) return json(req, { ok: true });

    const open = await pilotIsOpen(deps);
    if (open === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (!open) return json(req, { ok: false, code: "pilot_full" }, 409);

    const name = str(body.contact_name, 120);
    const email = (str(body.contact_email, 254) ?? "").toLowerCase();
    const destination = str(body.destination, 120);
    if (!name) return json(req, { ok: false, code: "invalid_name" }, 400);
    if (!EMAIL_RE.test(email)) return json(req, { ok: false, code: "invalid_email" }, 400);
    if (!destination || destination.length < 2) return json(req, { ok: false, code: "invalid_destination" }, 400);
    const start = typeof body.start_date === "string" && DATE_RE.test(body.start_date) ? body.start_date : null;
    const end = typeof body.end_date === "string" && DATE_RE.test(body.end_date) ? body.end_date : null;
    if (start && end && end < start) return json(req, { ok: false, code: "invalid_dates" }, 400);
    const adults = int(body.adults, 1, 10);
    const children = int(body.children_count ?? 0, 0, 8);
    if (adults === null || children === null) return json(req, { ok: false, code: "invalid_travelers" }, 400);
    if (body.consent !== true) return json(req, { ok: false, code: "consent_required" }, 400);
    const area = typeof body.lodging_area === "string" && LODGING_AREAS[body.lodging_area] ? body.lodging_area : null;
    const budget = typeof body.budget === "string" && BUDGETS[body.budget] ? body.budget : null;

    if (!deps.mailer) {
      deps.log("trip-plan: RESEND_API_KEY / sender / TRIP_PLAN_OWNER_EMAIL not configured");
      return json(req, { ok: false, code: "not_configured" }, 503);
    }

    const now = deps.now();
    const recent = await repo.countSince(new Date(now.getTime() - 60 * 60 * 1000).toISOString());
    if (recent === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (recent >= MAX_SUBMISSIONS_PER_HOUR) return json(req, { ok: false, code: "try_later" }, 429);
    const mine = await repo.countByEmailSince(email, new Date(now.getTime() - EMAIL_COOLDOWN_MS).toISOString());
    if (mine === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (mine > 0) return json(req, { ok: false, code: "recently_submitted" }, 429);

    const inScope = isRome(destination);
    let coverage: Coverage | null = null;
    if (inScope) {
      try {
        const data = await repo.loadRome();
        coverage = assessCoverage(destination, data.hotels, data.restaurants, now);
      } catch (e) {
        deps.log(`trip-plan coverage failed: ${e instanceof Error ? e.message : e}`);
      }
    } else {
      coverage = assessCoverage(destination, [], [], now);
    }

    const inserted = await repo.insert({
      pilot: PILOT.id,
      package: "essentials",
      contact_name: name,
      contact_email: email,
      destination,
      matched_city: inScope ? "Rome" : null,
      in_scope: inScope,
      start_date: start,
      end_date: end,
      dates_flexible: body.dates_flexible === true,
      adults,
      children_count: children,
      allergens: ["gluten"],
      lodging_area: area,
      budget,
      consent: true,
      source: str(body.source, 60),
      coverage,
    });
    if (!inserted) return json(req, { ok: false, code: "server_error" }, 500);

    const receipt = travelerReceipt(name.split(/\s+/)[0], inScope);
    try {
      await deps.mailer.send(email, receipt.subject, receipt.paras);
    } catch (e) {
      deps.log(`trip-plan traveler email failed: ${e instanceof Error ? e.message : e}`);
      await repo.remove(inserted.id);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    if (!inScope) {
      // The receipt already said no paid shortlist for that destination.
      await repo.update(inserted.id, { status: "declined", declined_reason: "out_of_scope" }, ["new"]);
    }
    const note = ownerNotification(inserted.id, deps.dashboardUrl);
    try {
      await deps.mailer.send(deps.mailer.owner, note.subject, note.paras);
    } catch (e) {
      deps.log(`trip-plan owner email failed: ${e instanceof Error ? e.message : e}`);
    }
    return json(req, { ok: true, in_scope: inScope });
  }

  // ---------------- owner actions ----------------
  if (!deps.cronSecret || req.headers.get("x-cron-secret") !== deps.cronSecret) {
    return json(req, { ok: false, code: "unauthorized" }, 401);
  }

  if (action === "list") {
    // Counts only: this response is printed in a PUBLIC Actions job summary.
    const rows = await repo.pilotRows();
    const sum = (k: string) => rows.reduce((a, r) => a + Number(r[k] ?? 0), 0);
    return json(req, {
      ok: true,
      pilot: PILOT.id,
      requests: rows.length,
      from_rome_guide: rows.filter((r) => r.source === "rome-guide").length,
      in_scope: rows.filter((r) => r.in_scope).length,
      eligible_at_submit: rows.filter((r) => r.coverage?.eligible).length,
      waiting_for_decision: rows.filter((r) => r.status === "new").map((r) => r.id),
      payment_links_sent: rows.filter((r) => r.quoted_at).length,
      paid: rows.filter((r) => r.paid_at).length,
      delivered: rows.filter((r) => r.delivered_at).length,
      minutes: { review: sum("minutes_review"), prep: sum("minutes_prep"), correspondence: sum("minutes_correspondence") },
      pilot_open: (await pilotIsOpen(deps)) === true,
    });
  }

  if (action === "followup") {
    if (!deps.mailer) return json(req, { ok: false, code: "not_configured" }, 503);
    const due = await repo.dueFollowups(deps.now().toISOString().slice(0, 10));
    let sent = 0;
    for (const r of due) {
      // Mark first, so a failure never leads to a second email.
      if (!(await repo.update(r.id, { status: "followed_up", followed_up_at: deps.now().toISOString() }, ["delivered"]))) continue;
      try {
        await deps.mailer.send(r.contact_email, "How was Rome?", [
          `Hi ${String(r.contact_name).split(/\s+/)[0]},`,
          "We hope Rome went well. Could you reply with how the hotels and restaurants on your shortlist handled " +
            "celiac disease? A line or two is plenty, and if a place got it wrong, we want to know.",
          "This is the only follow-up we'll send about this trip.",
        ]);
        sent++;
      } catch (e) {
        deps.log(`trip-plan followup send failed: ${e instanceof Error ? e.message : e}`);
      }
    }
    return json(req, { ok: true, sent });
  }

  const id = typeof body.id === "string" && UUID_RE.test(body.id) ? body.id : null;
  if (!id) return json(req, { ok: false, code: "invalid_id" }, 400);
  const row = await repo.get(id);
  if (!row) return json(req, { ok: false, code: "not_found" }, 404);
  const first = String(row.contact_name).split(/\s+/)[0];

  if (action === "log_time") {
    const add = (k: string) => int(body[k] ?? 0, 0, 600) ?? 0;
    await repo.update(id, {
      minutes_review: Number(row.minutes_review ?? 0) + add("minutes_review"),
      minutes_prep: Number(row.minutes_prep ?? 0) + add("minutes_prep"),
      minutes_correspondence: Number(row.minutes_correspondence ?? 0) + add("minutes_correspondence"),
    });
    return json(req, { ok: true });
  }

  if (action === "mark_paid") {
    const paid = await repo.paidCount();
    if (paid === null) return json(req, { ok: false, code: "try_later" }, 503);
    if (paid >= PILOT.maxPaidOrders) return json(req, { ok: false, code: "pilot_full" }, 409);
    const changed = await repo.update(id, { status: "paid", paid_at: deps.now().toISOString(), payment_ref: str(body.payment_ref, 200) }, ["quoted"]);
    return changed ? json(req, { ok: true, status: "paid" }) : json(req, { ok: false, code: `status_is_${row.status}` }, 409);
  }

  if (!deps.mailer) return json(req, { ok: false, code: "not_configured" }, 503);

  if (action === "quote") {
    // Match check again on today's data, then the pilot limit. Never on cached coverage alone.
    let coverage: Coverage;
    try {
      const data = row.in_scope ? await repo.loadRome() : { hotels: [], restaurants: [] };
      coverage = assessCoverage(row.destination, data.hotels, data.restaurants, deps.now());
    } catch (e) {
      deps.log(`trip-plan quote coverage failed: ${e instanceof Error ? e.message : e}`);
      return json(req, { ok: false, code: "try_later" }, 503);
    }
    const paid = await repo.paidCount();
    if (paid === null) return json(req, { ok: false, code: "try_later" }, 503);
    const decision = quoteDecision(row as { status: string; in_scope: boolean | null; pilot: string | null }, coverage, paid);
    if (!decision.ok) return json(req, { ok: false, code: decision.code }, 409);
    const paymentUrl = str(body.payment_url, 500) ?? deps.paymentUrl;
    if (!paymentUrl || !/^https:\/\//.test(paymentUrl)) return json(req, { ok: false, code: "no_payment_url" }, 400);
    try {
      await deps.mailer.send(row.contact_email, `Your ${PILOT.name}: next step`, [
        `Hi ${first},`,
        `We have enough guest reports to build your ${PILOT.name}: at least ${PILOT.hotelsNeeded} hotels and ${PILOT.restaurantsNeeded} restaurants in Rome where guests describe gluten-free options.`,
        `The price is $${PILOT.priceUsd}. You can pay securely here: ${paymentUrl}`,
        "Your shortlist arrives by email within 3 working days after payment, as a private page you can save as a PDF.",
        "Questions first? Just reply to this email.",
      ]);
    } catch (e) {
      deps.log(`trip-plan quote send failed: ${e instanceof Error ? e.message : e}`);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    await repo.update(id, { status: "quoted", quoted_at: deps.now().toISOString(), price_amount: PILOT.priceUsd, price_currency: "USD", coverage }, ["new"]);
    return json(req, { ok: true, status: "quoted" });
  }

  if (action === "decline") {
    if (!["new", "quoted"].includes(row.status)) return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    const paras = row.in_scope
      ? [
          `Hi ${first},`,
          `Thank you for your request for the ${PILOT.name}.`,
          "We checked, and right now we don't have enough guest reports that match your trip to build a shortlist " +
            "we'd stand behind, so we won't charge you for one.",
          `Nothing has been charged. Our free Italian allergy card may still help: ${SITE_URL}/allergy-translation-card/`,
        ]
      : travelerReceipt(first, false).paras;
    try {
      await deps.mailer.send(row.contact_email, "Your trip-planning request", paras);
    } catch (e) {
      deps.log(`trip-plan decline send failed: ${e instanceof Error ? e.message : e}`);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    await repo.update(id, { status: "declined", declined_reason: row.in_scope ? "not_enough_matches" : "out_of_scope" }, ["new", "quoted"]);
    return json(req, { ok: true, status: "declined" });
  }

  if (action === "draft") {
    if (!["paid", "drafted"].includes(row.status)) return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    if (row.status === "drafted" && body.overwrite !== true) return json(req, { ok: false, code: "already_drafted" }, 409);
    const data = await repo.loadRome();
    const hotels = data.hotels.map(assessPlace).filter((p): p is AssessedPlace => p !== null);
    const restaurants = data.restaurants.map(assessPlace).filter((p): p is AssessedPlace => p !== null);
    const plan = draftPlan(row, hotels, restaurants, deps.now());
    await repo.update(id, { status: "drafted", plan, drafted_at: deps.now().toISOString() }, ["paid", "drafted"]);
    try {
      await deps.mailer.send(deps.mailer.owner, "Shortlist draft ready", [
        `Draft ready for request ${id}: ${plan.hotels.length} hotels and ${plan.restaurants.length} restaurants.`,
        `Private preview: ${SITE_URL}/trip-planning/plan/?token=${row.view_token}`,
        `Replace every "${DRAFT}" before delivering. Quotes stay word for word.`,
      ]);
    } catch (e) {
      deps.log(`trip-plan draft owner email failed: ${e instanceof Error ? e.message : e}`);
    }
    // No preview link here: it is the traveler's private link and this response is public.
    return json(req, { ok: true, status: "drafted", hotels: plan.hotels.length, restaurants: plan.restaurants.length });
  }

  if (action === "deliver") {
    if (row.status !== "drafted" || !row.plan) return json(req, { ok: false, code: `status_is_${row.status}` }, 409);
    const raw = JSON.stringify(row.plan);
    if (raw.includes(DRAFT)) return json(req, { ok: false, code: "draft_markers_left", count: raw.split(DRAFT).length - 1 }, 409);
    try {
      await deps.mailer.send(row.contact_email, `Your ${PILOT.name}`, [
        `Hi ${first},`,
        `Your ${PILOT.name} is ready: ${SITE_URL}/trip-planning/plan/?token=${row.view_token}`,
        "It's a private page: only people with this link can open it. Use \"Save as PDF\" to keep a copy offline.",
        DISCLAIMER,
      ]);
    } catch (e) {
      deps.log(`trip-plan deliver send failed: ${e instanceof Error ? e.message : e}`);
      return json(req, { ok: false, code: "send_failed" }, 502);
    }
    const base = row.end_date ? new Date(`${row.end_date}T00:00:00Z`) : deps.now();
    base.setUTCDate(base.getUTCDate() + (row.end_date ? 3 : 30));
    await repo.update(id, { status: "delivered", delivered_at: deps.now().toISOString(), followup_due: base.toISOString().slice(0, 10) }, ["drafted"]);
    return json(req, { ok: true, status: "delivered" });
  }

  return json(req, { ok: false, code: "invalid_action" }, 400);
}
