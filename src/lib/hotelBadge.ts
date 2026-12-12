import { supabase } from "@/integrations/supabase/client";

// Mirrors supabase/functions/hotel-badge/scoring.ts. The page only collects
// answers; the Edge Function computes the score and level.

export type Answer = "yes" | "partial" | "no";
export type AllergenSupport = "full" | "on_request" | "not_supported";

export interface BadgeQuestion {
  id: string;
  section: string;
  text: string;
}

export const BADGE_QUESTIONS: BadgeQuestion[] = [
  { id: "policy_written", section: "Policy", text: "Do you have a written food allergy policy?" },
  { id: "ask_at_booking", section: "Policy", text: "Do you ask guests about allergies at booking or check-in?" },
  { id: "named_contact", section: "Policy", text: "Is there a named staff member guests can contact about allergies?" },
  { id: "info_published", section: "Policy", text: "Is allergen information published on your website or menus?" },
  { id: "separate_prep", section: "Kitchen", text: "Do you use a separate preparation area or dedicated utensils for allergy meals?" },
  { id: "separate_fryer", section: "Kitchen", text: "Do you have a separate fryer for allergen-free items?" },
  { id: "ingredient_records", section: "Kitchen", text: "Do you keep ingredient and allergen records for every dish served?" },
  { id: "safe_meal_all_outlets", section: "Kitchen", text: "Can a guest order an allergy-safe meal in every restaurant on site?" },
  { id: "buffet_labels", section: "Buffet and labeling", text: "Are buffet items labeled with the 14 main allergens?" },
  { id: "breakfast_separate", section: "Buffet and labeling", text: "Are allergen-free breakfast items served or packed separately?" },
  { id: "gluten_free_bread", section: "Buffet and labeling", text: "Do you offer sealed gluten-free bread or toaster bags?" },
  { id: "kitchen_training", section: "Training", text: "Were kitchen staff trained on food allergies in the last 12 months?" },
  { id: "staff_training", section: "Training", text: "Were restaurant and front-desk staff trained?" },
  { id: "emergency_procedure", section: "Training", text: "Do staff know the emergency procedure for an allergic reaction?" },
  { id: "allergen_matrix", section: "Evidence", text: "Do you have an allergen menu or allergen matrix you can share?" },
  { id: "external_certification", section: "Evidence", text: "Do you hold an external allergy certification (for example Allergy UK or FARECheck)?" },
];

export const BADGE_ALLERGENS: { id: string; label: string }[] = [
  { id: "gluten", label: "Gluten / celiac" },
  { id: "peanuts", label: "Peanuts" },
  { id: "tree nuts", label: "Tree nuts" },
  { id: "dairy", label: "Dairy" },
  { id: "eggs", label: "Eggs" },
  { id: "fish", label: "Fish" },
  { id: "shellfish", label: "Shellfish" },
  { id: "sesame", label: "Sesame" },
  { id: "soy", label: "Soy" },
];

export const LEVEL_NAMES: Record<number, string> = {
  1: "Allergy Aware",
  2: "Allergy Friendly",
  3: "Allergy Free Travel Verified",
};

export const BADGE_DISCLAIMER =
  "Badge levels are based on information provided by the hotel and reviewed by Allergy Free Travel. " +
  "They are not a guarantee that any meal is free of allergens. Always tell the hotel about your allergy " +
  "before you travel and confirm with staff on arrival.";

export const SITE_URL = "https://www.allergy-free-travel.com";

export function badgeEmbedCode(slug: string, level: number): string {
  const name = LEVEL_NAMES[level] ?? "Allergy Free Travel";
  return (
    `<a href="${SITE_URL}/verified/?utm_source=badge#${slug}" title="${name} hotel - Allergy Free Travel">\n` +
    `  <img src="${SITE_URL}/badges/${slug}.svg" alt="${name} - Allergy Free Travel" width="160" height="160">\n` +
    `</a>`
  );
}

export interface BadgeResult {
  ok: boolean;
  code?: string;
  [key: string]: unknown;
}

/** Calls the `hotel-badge` Edge Function and unwraps non-2xx bodies (see utils/newsletter.ts). */
export async function callHotelBadge(body: Record<string, unknown>): Promise<BadgeResult> {
  try {
    const { data, error } = await supabase.functions.invoke("hotel-badge", { body });
    if (!error && data && typeof data === "object") return data as BadgeResult;
    const ctx = (error as { context?: unknown } | null)?.context;
    if (ctx instanceof Response) {
      try {
        const parsed = await ctx.json();
        if (parsed && typeof parsed === "object" && "ok" in parsed) return parsed as BadgeResult;
      } catch {
        /* fall through */
      }
    }
    return { ok: false, code: "network_error" };
  } catch {
    return { ok: false, code: "network_error" };
  }
}
