import { supabase } from "@/integrations/supabase/client";

// Trip-planning pilot: the "Rome Celiac Shortlist" (/trip-planning/). The page
// collects a request; nothing is charged on the site. The match check runs on
// our own data, and the owner decides by hand whether to email a payment link.
// See docs/trip-planning-service.md for the whole flow.
//
// TripPlan is the shape of a finished plan. The sample on
// /trip-planning/sample-rome/ and every delivered plan (trip_plan_requests.plan,
// shown at /trip-planning/plan/?token=...) render through the same component,
// so the sample is exactly what a paying traveler receives.

/** The one pilot offer. Mirrors PILOT in supabase/functions/trip-plan/pilot.ts. */
export const TRIP_PILOT = {
  name: "Rome Celiac Shortlist",
  priceUsd: 19,
  maxPaidOrders: 3,
  hotels: 3,
  restaurants: 6,
} as const;

export const LODGING_AREA_OPTIONS: { id: string; label: string }[] = [
  { id: "", label: "Not decided yet" },
  { id: "centro", label: "Historic center (Pantheon, Navona, Trevi)" },
  { id: "termini_monti", label: "Termini / Monti" },
  { id: "vatican_prati", label: "Vatican / Prati" },
  { id: "trastevere", label: "Trastevere" },
];

export const BUDGET_OPTIONS: { id: string; label: string }[] = [
  { id: "", label: "No preference" },
  { id: "under_150", label: "Under $150 a night" },
  { id: "150_300", label: "$150 to $300 a night" },
  { id: "over_300", label: "Over $300 a night" },
];

export const TRIP_PLAN_DISCLAIMER =
  "This is research, not medical advice and not a guarantee. It is based on what real guests wrote in public " +
  "reviews. A positive review does not mean a place is safe or free of cross-contact, and kitchens, staff and " +
  "menus change. Always tell every hotel and restaurant about celiac disease, confirm with them before you book " +
  "and again when you order.";

export interface EvidenceQuote {
  text: string;
  /** Link to the public review source (e.g. the place on Google Maps). */
  sourceUrl: string;
  source: string;
}

export interface PlanPlace {
  name: string;
  address: string;
  area?: string;
  /** Why it's on the list: only what the quotes and our data support. */
  why: string;
  quotes: EvidenceQuote[];
  /** Sentences from other reviews of the same place that warn or contradict (shown in full). */
  warnings?: EvidenceQuote[];
  /** What the report does NOT confirm. */
  notConfirmed?: string;
  /** Hotels: Booking.com URL (rendered through withBookingAffiliate). */
  bookingUrl?: string;
  mapsUrl?: string;
  askBeforeBooking?: string[];
}

export interface PlanDay {
  day: number;
  title: string;
  items: { time: string; text: string; place?: string }[];
}

export interface TripPlan {
  title: string;
  destination: string;
  country: string;
  travelers: string;
  dates: string;
  allergens: string[];
  summary: string;
  hotels: PlanPlace[];
  restaurants: PlanPlace[];
  days: PlanDay[];
  /** false = the days are shown only as an example of a fuller plan (not part of the $19 shortlist). */
  daysIncluded?: boolean;
  beforeYouGo: string[];
  phrases: { english: string; local: string }[];
  emergency: { label: string; value: string }[];
  /** Venue replies collected for the Full trip plan, quoted as written. */
  venueReplies?: { place: string; date: string; reply: string }[];
  preparedOn: string;
}

export interface TripPlanResult {
  ok: boolean;
  code?: string;
  [key: string]: unknown;
}

/** Calls the `trip-plan` Edge Function and unwraps non-2xx bodies (see utils/newsletter.ts). */
export async function callTripPlan(body: Record<string, unknown>): Promise<TripPlanResult> {
  try {
    const { data, error } = await supabase.functions.invoke("trip-plan", { body });
    if (!error && data && typeof data === "object") return data as TripPlanResult;
    const ctx = (error as { context?: unknown } | null)?.context;
    if (ctx instanceof Response) {
      try {
        const parsed = await ctx.json();
        if (parsed && typeof parsed === "object" && "ok" in parsed) return parsed as TripPlanResult;
      } catch {
        /* fall through */
      }
    }
    return { ok: false, code: "network_error" };
  } catch {
    return { ok: false, code: "network_error" };
  }
}
