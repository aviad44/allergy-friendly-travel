// Scoring for the hotel badge questionnaire. Kept dependency-free so it can be
// tested with plain Node (scripts/test-hotel-badge-scoring.mjs) and so the
// page (src/lib/hotelBadge.ts) can mirror the same question ids.
//
// The server is the only place a score is computed: the page never sends a
// score, only answers.

export type Answer = "yes" | "partial" | "no";
export type AllergenSupport = "full" | "on_request" | "not_supported";

/** id -> points for a "yes" ("partial" = half, "no" = 0). Sums to 100. */
export const QUESTION_POINTS: Record<string, number> = {
  policy_written: 5,
  ask_at_booking: 5,
  named_contact: 5,
  info_published: 5,
  separate_prep: 10,
  separate_fryer: 5,
  ingredient_records: 10,
  safe_meal_all_outlets: 5,
  buffet_labels: 10,
  breakfast_separate: 5,
  gluten_free_bread: 5,
  kitchen_training: 10,
  staff_training: 5,
  emergency_procedure: 5,
  allergen_matrix: 5,
  external_certification: 5,
};

/**
 * A hotel can't go above level 1 on a well-written policy alone: these two
 * must be a full "yes" for level 2 or 3.
 */
export const GATE_QUESTIONS = ["separate_prep", "kitchen_training"] as const;

export const ALLERGENS = [
  "gluten",
  "peanuts",
  "tree nuts",
  "dairy",
  "eggs",
  "fish",
  "shellfish",
  "sesame",
  "soy",
] as const;

const ANSWERS: readonly string[] = ["yes", "partial", "no"];
const SUPPORT: readonly string[] = ["full", "on_request", "not_supported"];

export interface ScoreResult {
  score: number;
  level: 0 | 1 | 2 | 3;
  gatePassed: boolean;
}

/** Returns null when any scored question is missing or has an unknown value. */
export function cleanAnswers(raw: unknown): Record<string, Answer> | null {
  if (!raw || typeof raw !== "object") return null;
  const out: Record<string, Answer> = {};
  for (const id of Object.keys(QUESTION_POINTS)) {
    const v = (raw as Record<string, unknown>)[id];
    if (typeof v !== "string" || !ANSWERS.includes(v)) return null;
    out[id] = v as Answer;
  }
  return out;
}

/** Unknown allergens/values are dropped; missing ones are simply absent. */
export function cleanAllergens(raw: unknown): Record<string, AllergenSupport> {
  const out: Record<string, AllergenSupport> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const a of ALLERGENS) {
    const v = (raw as Record<string, unknown>)[a];
    if (typeof v === "string" && SUPPORT.includes(v)) out[a] = v as AllergenSupport;
  }
  return out;
}

/**
 * Level 3 also needs evidence (an allergen menu/matrix or certificate link)
 * and a human review; review happens after this, so `level` here is the
 * level the answers qualify for.
 */
export function scoreAnswers(answers: Record<string, Answer>, hasEvidence: boolean): ScoreResult {
  let score = 0;
  for (const [id, pts] of Object.entries(QUESTION_POINTS)) {
    const a = answers[id];
    if (a === "yes") score += pts;
    else if (a === "partial") score += pts / 2;
  }
  score = Math.round(score);
  const gatePassed = GATE_QUESTIONS.every((q) => answers[q] === "yes");

  let level: 0 | 1 | 2 | 3 = 0;
  if (score >= 50) level = 1;
  if (gatePassed && score >= 70) level = 2;
  if (gatePassed && score >= 85 && hasEvidence) level = 3;
  return { score, level, gatePassed };
}

export const LEVEL_NAMES: Record<number, string> = {
  1: "Allergy Aware",
  2: "Allergy Friendly",
  3: "Allergy Free Travel Verified",
};
