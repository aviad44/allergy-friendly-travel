// Rome Celiac Shortlist pilot (2026-12-13, owner's spec). Pure functions, no
// I/O, so the whole decision path can be tested with fictitious data
// (scripts/test-trip-pilot.mjs) and the Edge Function only wires them up.
//
// The pilot measures two things: will families pay $19, and how long does a
// shortlist take to prepare. So it is deliberately narrow:
//   - one offer, Rome + celiac only, at most PILOT.maxPaidOrders paid orders;
//   - a request is only ELIGIBLE for a payment link when our own Google
//     review data has at least 3 hotels and 6 restaurants in Rome with a
//     SUPPORTING report (classifyGlutenEvidence() verdict "positive"). A
//     review that only warns, or only mentions gluten, never counts;
//   - even an eligible request gets a payment link only when the owner runs
//     `quote` by hand. Nothing here sends a link by itself.

import { classifyGlutenEvidence } from "../content-pipeline/evidence.ts";

export const PILOT = {
  id: "rome-celiac-2026",
  name: "Rome Celiac Shortlist",
  priceUsd: 19,
  maxPaidOrders: 3,
  hotelsNeeded: 3,
  restaurantsNeeded: 6,
} as const;

/** Statuses that mean "the traveler paid". */
export const PAID_STATUSES = ["paid", "drafted", "delivered", "followed_up"] as const;

/** Where the traveler will stay. Centers are approximate, used only to sort places by distance. */
export const LODGING_AREAS: Record<string, { label: string; lat: number; lng: number }> = {
  centro: { label: "Historic center (Pantheon, Navona, Trevi)", lat: 41.8986, lng: 12.4769 },
  termini_monti: { label: "Termini / Monti", lat: 41.8975, lng: 12.495 },
  vatican_prati: { label: "Vatican / Prati", lat: 41.9065, lng: 12.458 },
  trastevere: { label: "Trastevere", lat: 41.8893, lng: 12.47 },
};

export const BUDGETS: Record<string, string> = {
  under_150: "Under $150 a night",
  "150_300": "$150 to $300 a night",
  over_300: "Over $300 a night",
};

export function isRome(destination: string | null | undefined): boolean {
  return /^\s*(rome|roma)\b/i.test(destination ?? "");
}

/** Rome addresses only: drops rows filed under Rome that are elsewhere (e.g. a Milano Marittima hotel). */
export function isRomeAddress(address: string | null | undefined): boolean {
  return /\bRoma RM\b|\bRome\b|\b001[0-9]{2}\b/.test(address ?? "");
}

export interface SourceRow {
  snippet: string | null;
  source_url: string | null;
  source_type: string | null;
}

export interface PlaceRow {
  id: string;
  name: string;
  address: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
  booking_url?: string | null;
  sources: SourceRow[];
}

export interface Quote {
  text: string;
  sourceUrl: string;
  source: string;
}

export interface AssessedPlace {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  bookingUrl: string | null;
  mapsUrl: string | null;
  /** Reviews whose verdict is "positive": the supporting reports. */
  supporting: Quote[];
  /** Sentences from "mixed"/"negative" reviews of the same place, shown in full. */
  warnings: Quote[];
}

/** Classifies every stored Google snippet of a place. Returns null when nothing supports it. */
export function assessPlace(row: PlaceRow): AssessedPlace | null {
  if (!isRomeAddress(row.address)) return null;
  const seen = new Set<string>();
  const supporting: Quote[] = [];
  const warnings: Quote[] = [];
  let mapsUrl: string | null = null;
  for (const s of row.sources ?? []) {
    if (s.source_type !== "google" || !s.snippet || !s.source_url) continue;
    mapsUrl = mapsUrl ?? s.source_url;
    const text = s.snippet.trim();
    if (seen.has(text)) continue;
    seen.add(text);
    const c = classifyGlutenEvidence(text);
    if (c.verdict === "positive") supporting.push({ text, sourceUrl: s.source_url, source: "Google review" });
    else if (c.verdict === "mixed" || c.verdict === "negative") {
      for (const w of c.warnings) warnings.push({ text: w, sourceUrl: s.source_url, source: "Google review" });
    }
  }
  if (supporting.length === 0) return null;
  const lat = row.latitude == null ? null : Number(row.latitude);
  const lng = row.longitude == null ? null : Number(row.longitude);
  return {
    id: row.id,
    name: row.name,
    address: row.address ?? "",
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    bookingUrl: row.booking_url ?? null,
    mapsUrl,
    supporting: supporting.slice(0, 2),
    warnings,
  };
}

export interface Coverage {
  in_scope: boolean;
  supporting_hotels: number;
  supporting_restaurants: number;
  /** Places whose only gluten reviews are warnings (never counted). */
  warning_only_hotels: number;
  warning_only_restaurants: number;
  eligible: boolean;
  checked_at: string;
}

function warningOnly(rows: PlaceRow[]): number {
  return rows.filter((r) => {
    if (!isRomeAddress(r.address)) return false;
    const verdicts = (r.sources ?? [])
      .filter((s) => s.source_type === "google" && s.snippet)
      .map((s) => classifyGlutenEvidence(s.snippet).verdict);
    return !verdicts.includes("positive") && verdicts.some((v) => v === "mixed" || v === "negative");
  }).length;
}

export function assessCoverage(destination: string, hotelRows: PlaceRow[], restaurantRows: PlaceRow[], now = new Date()): Coverage {
  const inScope = isRome(destination);
  const hotels = inScope ? hotelRows.map(assessPlace).filter((p): p is AssessedPlace => p !== null) : [];
  const restaurants = inScope ? restaurantRows.map(assessPlace).filter((p): p is AssessedPlace => p !== null) : [];
  return {
    in_scope: inScope,
    supporting_hotels: hotels.length,
    supporting_restaurants: restaurants.length,
    warning_only_hotels: inScope ? warningOnly(hotelRows) : 0,
    warning_only_restaurants: inScope ? warningOnly(restaurantRows) : 0,
    eligible: inScope && hotels.length >= PILOT.hotelsNeeded && restaurants.length >= PILOT.restaurantsNeeded,
    checked_at: now.toISOString(),
  };
}

function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Nearest to the lodging area first (when one was given), otherwise by number of supporting reports. */
export function rankForArea(places: AssessedPlace[], area: string | null): AssessedPlace[] {
  const center = area ? LODGING_AREAS[area] : undefined;
  return [...places].sort((a, b) => {
    if (center) {
      const da = a.lat != null && a.lng != null ? distanceKm(center.lat, center.lng, a.lat, a.lng) : 99;
      const db = b.lat != null && b.lng != null ? distanceKm(center.lat, center.lng, b.lat, b.lng) : 99;
      if (da !== db) return da - db;
    }
    return b.supporting.length - a.supporting.length;
  });
}

/** Can the owner send a payment link for this request? Checked again at quote time, never cached. */
export function quoteDecision(
  row: { status: string; in_scope: boolean | null; pilot: string | null },
  coverage: Coverage,
  paidCount: number,
): { ok: true } | { ok: false; code: string } {
  if (row.status !== "new") return { ok: false, code: `status_is_${row.status}` };
  if (row.pilot !== PILOT.id || row.in_scope !== true || !coverage.in_scope) return { ok: false, code: "out_of_scope" };
  if (!coverage.eligible) return { ok: false, code: "not_enough_matches" };
  if (paidCount >= PILOT.maxPaidOrders) return { ok: false, code: "pilot_full" };
  return { ok: true };
}

export const NOT_CONFIRMED_DEFAULT =
  "This is one guest's report from one visit. It doesn't confirm a separate kitchen or dedicated equipment, " +
  "that there is no cross-contact, or that the same staff and menu are still there.";

export const HOTEL_QUESTIONS = [
  "Is gluten-free food at breakfast packaged, or prepared and stored apart from regular bread and pastries?",
  "Is there a separate toaster, or can gluten-free bread be toasted separately?",
  "Do you need notice before arrival for a guest with celiac disease?",
];

export const RESTAURANT_QUESTIONS = [
  "Are gluten-free dishes prepared in a separate area, with separate pans and fresh water for pasta?",
  "Is the fryer used only for gluten-free food?",
  "Has the kitchen had celiac training, for example from AIC (the Italian Celiac Association)?",
];

export const DRAFT = "[DRAFT]";

/** Owner notification: the request id and where to look. No name, email, destination, dates or health details. */
export function ownerNotification(requestId: string, dashboardUrl: string) {
  const paras = [
    "New trip-planning pilot request.",
    `Request id: ${requestId}`,
    `Review it in the protected Supabase table (sign-in required): ${dashboardUrl}`,
    "Then: Actions -> Trip plan -> quote (only if the match check passes) or decline.",
  ];
  return { subject: "New trip-planning pilot request", paras };
}

/** Traveler receipt: no details from the form are repeated back. */
export function travelerReceipt(firstName: string, inScope: boolean) {
  const paras = inScope
    ? [
        `Hi ${firstName},`,
        `Thanks for your request for the ${PILOT.name}. Nothing has been charged.`,
        "Within 2 working days we'll tell you whether we have enough guest reports to build your shortlist. " +
          "If we do, we'll send a payment link. If we don't, we'll tell you, and there's nothing to pay.",
        "You can reply to this email with questions.",
      ]
    : [
        `Hi ${firstName},`,
        `Thanks for your request. This pilot only covers Rome for now, so we can't offer a paid shortlist for your destination, and nothing has been charged.`,
        "We keep a note of which cities people ask for, to decide where to go next.",
      ];
  return { subject: "We got your trip-planning request", paras };
}
