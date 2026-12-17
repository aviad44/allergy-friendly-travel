import { supabase } from "@/integrations/supabase/client";

/**
 * Reviews written on this site by travelers with food allergies, about one
 * hotel or restaurant (table `place_reviews`, Edge Function `place-review`).
 * Only approved reviews are readable with the anon key, and only the public
 * columns below: the email address is never exposed.
 */
export type PlaceType = "hotel" | "restaurant";

export interface PlaceReview {
  id: string;
  author_name: string;
  allergens: string[];
  visit_month: string | null;
  rating: number;
  would_return: boolean | null;
  body: string;
  moderated_at: string | null;
}

/** Keep in sync with supabase/functions/place-review/validate.ts and the table's check constraint. */
export const REVIEW_ALLERGENS: { value: string; label: string }[] = [
  { value: "peanuts", label: "Peanuts" },
  { value: "tree_nuts", label: "Tree nuts" },
  { value: "milk", label: "Milk" },
  { value: "eggs", label: "Eggs" },
  { value: "gluten", label: "Gluten / celiac" },
  { value: "soy", label: "Soy" },
  { value: "fish", label: "Fish" },
  { value: "shellfish", label: "Shellfish" },
  { value: "sesame", label: "Sesame" },
  { value: "mustard", label: "Mustard" },
  { value: "celery", label: "Celery" },
  { value: "lupin", label: "Lupin" },
  { value: "sulphites", label: "Sulphites" },
  { value: "other", label: "Other" },
];

export const allergenLabel = (value: string): string =>
  REVIEW_ALLERGENS.find((a) => a.value === value)?.label ?? value;

const PUBLIC_COLUMNS =
  "id, hotel_id, restaurant_id, author_name, allergens, visit_month, rating, would_return, body, moderated_at";

/**
 * Approved reviews for the given places, grouped by place id. Never throws:
 * a failed load just means no reviews are shown, and must not break the guide
 * page (or keep prerender from marking it ready).
 */
export async function loadApprovedReviews(
  placeType: PlaceType,
  ids: string[],
): Promise<Record<string, PlaceReview[]>> {
  if (ids.length === 0) return {};
  const column = placeType === "hotel" ? "hotel_id" : "restaurant_id";
  try {
    const { data, error } = await supabase
      // Not in the generated types yet (new table); the query shape is checked by the columns above.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .from("place_reviews" as any)
      .select(PUBLIC_COLUMNS)
      .in(column, ids)
      .order("moderated_at", { ascending: false })
      .limit(200);
    if (error || !Array.isArray(data)) return {};
    const grouped: Record<string, PlaceReview[]> = {};
    for (const row of data as unknown as (PlaceReview & { hotel_id: string | null; restaurant_id: string | null })[]) {
      const key = (placeType === "hotel" ? row.hotel_id : row.restaurant_id) ?? "";
      if (!key) continue;
      (grouped[key] ||= []).push(row);
    }
    return grouped;
  } catch {
    return {};
  }
}

export interface PlaceReviewResult {
  ok: boolean;
  code?: string;
  already?: boolean;
  status?: string;
  review?: {
    status: string;
    placeType: PlaceType;
    placeName: string | null;
    authorName: string;
    allergens: string[];
    visitMonth: string | null;
    rating: number;
    wouldReturn: boolean | null;
    body: string;
    sourcePage: string | null;
  };
}

export type PlaceReviewRequest =
  | {
      action: "submit";
      placeType: PlaceType;
      placeId: string;
      authorName: string;
      email: string;
      allergens: string[];
      visitMonth: string;
      rating: number;
      wouldReturn: boolean | null;
      body: string;
      sourcePage: string;
      website: string;
    }
  | { action: "confirm"; token: string }
  | { action: "preview"; token: string }
  | { action: "moderate"; token: string; decision: "approve" | "reject" };

/** Calls the `place-review` Edge Function and unwraps non-2xx bodies (same pattern as callNewsletter). */
export async function callPlaceReview(body: PlaceReviewRequest): Promise<PlaceReviewResult> {
  try {
    const { data, error } = await supabase.functions.invoke("place-review", { body });
    if (!error && data && typeof data === "object") return data as PlaceReviewResult;
    const ctx = (error as { context?: unknown } | null)?.context;
    if (ctx instanceof Response) {
      try {
        const parsed = await ctx.json();
        if (parsed && typeof parsed === "object" && "ok" in parsed) return parsed as PlaceReviewResult;
      } catch {
        /* fall through */
      }
    }
    return { ok: false, code: "network_error" };
  } catch {
    return { ok: false, code: "network_error" };
  }
}

export function formatVisitMonth(visitMonth: string | null): string {
  if (!visitMonth) return "";
  const d = new Date(`${visitMonth.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}
