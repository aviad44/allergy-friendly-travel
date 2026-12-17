// Pure helpers for the place-review function: input validation and escaping.
// Kept in their own file so they can be tested without starting the server.

export const ALLERGENS = [
  "peanuts", "tree_nuts", "milk", "eggs", "gluten", "soy", "fish",
  "shellfish", "sesame", "mustard", "celery", "lupin", "sulphites", "other",
] as const;

export const ALLERGEN_LABELS: Record<string, string> = {
  peanuts: "Peanuts", tree_nuts: "Tree nuts", milk: "Milk", eggs: "Eggs",
  gluten: "Gluten / celiac", soy: "Soy", fish: "Fish", shellfish: "Shellfish",
  sesame: "Sesame", mustard: "Mustard", celery: "Celery", lupin: "Lupin",
  sulphites: "Sulphites", other: "Other",
};

export const EMAIL_RE = /^[^\s@<>"',;:()\[\]\\]+@[^\s@<>"',;:()\[\]\\]+\.[^\s@<>"',;:()\[\]\\]{2,}$/;
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
const SOURCE_PAGE_RE = /^\/[a-z0-9/_-]{0,200}$/;

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Collapses control characters and runs of blank lines; keeps single line breaks. */
export function cleanText(s: string, maxLen: number): string {
  return s
    .replace(/\r\n?/g, "\n")
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLen);
}

export interface SubmitInput {
  placeType: "hotel" | "restaurant";
  placeId: string;
  authorName: string;
  email: string;
  allergens: string[];
  visitMonth: string | null; // YYYY-MM-01
  rating: number;
  wouldReturn: boolean | null;
  body: string;
  sourcePage: string | null;
}

/** Validates a submit body. Returns the cleaned input, or an error code. */
export function validateSubmit(b: Record<string, unknown>, now = new Date()): SubmitInput | { error: string } {
  const placeType = b.placeType;
  if (placeType !== "hotel" && placeType !== "restaurant") return { error: "invalid_place" };
  const placeId = typeof b.placeId === "string" ? b.placeId : "";
  if (!UUID_RE.test(placeId)) return { error: "invalid_place" };

  const authorName = typeof b.authorName === "string" ? cleanText(b.authorName, 40).replace(/\s+/g, " ") : "";
  if (authorName.length < 1) return { error: "invalid_name" };
  if (/https?:|www\.|@/i.test(authorName)) return { error: "invalid_name" };

  const email = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  if (email.length < 3 || email.length > 254 || !EMAIL_RE.test(email)) return { error: "invalid_email" };

  const rawAllergens = Array.isArray(b.allergens) ? b.allergens : [];
  const allergens = [...new Set(rawAllergens.filter((a): a is string => typeof a === "string"))];
  if (allergens.length < 1 || allergens.length > ALLERGENS.length) return { error: "invalid_allergens" };
  if (!allergens.every((a) => (ALLERGENS as readonly string[]).includes(a))) return { error: "invalid_allergens" };

  let visitMonth: string | null = null;
  if (typeof b.visitMonth === "string" && b.visitMonth !== "") {
    const m = MONTH_RE.exec(b.visitMonth);
    if (!m) return { error: "invalid_month" };
    const year = Number(m[1]);
    const month = Number(m[2]);
    const thisMonth = now.getUTCFullYear() * 12 + now.getUTCMonth();
    const given = year * 12 + (month - 1);
    // Not in the future, and not more than 10 years back.
    if (given > thisMonth || given < thisMonth - 120) return { error: "invalid_month" };
    visitMonth = `${m[1]}-${m[2]}-01`;
  }

  const rating = typeof b.rating === "number" ? b.rating : Number.NaN;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "invalid_rating" };

  const wouldReturn = typeof b.wouldReturn === "boolean" ? b.wouldReturn : null;

  const body = typeof b.body === "string" ? cleanText(b.body, 2000) : "";
  if (body.length < 30) return { error: "too_short" };
  // More than two links in a review is almost always spam.
  if ((body.match(/https?:\/\/|www\./gi) ?? []).length > 2) return { error: "too_many_links" };

  const sourcePage =
    typeof b.sourcePage === "string" && SOURCE_PAGE_RE.test(b.sourcePage) ? b.sourcePage : null;

  return { placeType, placeId, authorName, email, allergens, visitMonth, rating, wouldReturn, body, sourcePage };
}
