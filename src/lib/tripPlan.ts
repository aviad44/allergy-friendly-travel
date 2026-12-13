import { supabase } from "@/integrations/supabase/client";

// Paid personal trip-planning service (/trip-planning/). The page collects a
// request; nothing is charged on the site. The owner reviews each request
// (our data has to actually cover that city + allergy) and only then emails a
// payment link. See docs/trip-planning-service.md for the whole flow.
//
// TripPlan is the shape of a finished plan. The sample on
// /trip-planning/sample-rome/ and every delivered plan (trip_plan_requests.plan,
// shown at /trip-planning/plan/?token=...) render through the same component,
// so the sample is exactly what a paying traveler receives.

export type PackageId = "essentials" | "complete";

export interface TripPackage {
  id: PackageId;
  name: string;
  priceUsd: number;
  turnaround: string;
  includes: string[];
}

/** Launch prices (owner asked for cheaper ones, 2026-12-13). Change them here, in PRICES_USD in
 * supabase/functions/trip-plan/index.ts, and in the payment provider. */
export const TRIP_PACKAGES: TripPackage[] = [
  {
    id: "essentials",
    name: "Allergy check",
    priceUsd: 19,
    turnaround: "within 3 working days",
    includes: [
      "3 hotels with real guest-review evidence for your allergy, with the quotes and links",
      "6 or more restaurants near where you'll stay, with the same evidence",
      "Allergy card in the local language and emergency numbers for the country",
      "A short list of what to ask each place before you book",
    ],
  },
  {
    id: "complete",
    name: "Full trip plan",
    priceUsd: 49,
    turnaround: "within 5 working days",
    includes: [
      "Everything in the Allergy check",
      "A day-by-day plan: sights, and where to eat near each one",
      "We email up to 3 of the hotels or restaurants about your allergy and share their written answers",
      "One round of changes, and answers to your questions by email until you travel",
    ],
  },
];

export const TRIP_ALLERGENS: { id: string; label: string }[] = [
  { id: "gluten", label: "Gluten / celiac" },
  { id: "peanuts", label: "Peanuts" },
  { id: "tree nuts", label: "Tree nuts" },
  { id: "dairy", label: "Dairy / milk" },
  { id: "eggs", label: "Eggs" },
  { id: "fish", label: "Fish" },
  { id: "shellfish", label: "Shellfish" },
  { id: "sesame", label: "Sesame" },
  { id: "soy", label: "Soy" },
  { id: "other", label: "Other (tell us below)" },
];

export const TRIP_PLAN_DISCLAIMER =
  "This plan is research, not medical advice and not a guarantee. It is based on what real guests wrote in " +
  "public reviews and, where noted, on what venues told us. Kitchens, staff and menus change. Always tell " +
  "every hotel and restaurant about your allergy, confirm with them before you book and again when you order, " +
  "and carry your medication.";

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
