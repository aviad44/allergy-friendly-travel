// Audience data plan (owner, 2027-01-01; docs/audience-data-plan.md).
//
// Small, import-free helpers shared by the GA4 events, the email signup forms
// and the Meta Pixel guard. Kept free of "@/..." imports so the offline test
// (scripts/test-audience.mjs) can load this file with plain Node.
//
// Rules this file exists to keep:
//   - Nothing here is stored on the visitor's device. The landing campaign is
//     kept in memory for this tab only (lost on reload), so it needs no
//     storage consent of its own; it only leaves the browser with an email
//     signup the visitor submits, or inside GA4 events after analytics consent.
//   - A guide's allergen "topic" describes the PAGE (the gluten-free hotels
//     page is about gluten), never what a visitor told us about themselves.
//     A visitor's own allergy selection (search form, translation card) never
//     goes to GA4, Meta or Kit from these helpers.
//   - Meta never gets a page whose address carries the visitor's own
//     allergies (the search results URL has ?allergies=...).

/** Same shape as a Kit tag part: lowercase letters, digits, hyphens. */
export function toSlugPart(value: string | null | undefined, max = 40): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

// ------------------------------------------------------------ guide topic

/**
 * The allergen a guide is ABOUT, from its slug/title/keyword. "gluten" also
 * covers coeliac (celiac) disease. Most city guides are about food allergies
 * in general: "general".
 */
export type GuideTopic =
  | "gluten" | "nuts" | "dairy" | "egg" | "shellfish" | "fish" | "soy" | "sesame"
  | "multiple" | "general";

const TOPIC_PATTERNS: Array<[Exclude<GuideTopic, "multiple" | "general">, RegExp]> = [
  ["gluten", /\b(gluten|celiac|coeliac|wheat)/],
  ["nuts", /\b(peanut|tree[- ]?nut|nut[- ]?free|nuts?\b)/],
  ["dairy", /\b(dairy|lactose|milk)/],
  ["egg", /\beggs?\b|\begg[- ]free/],
  ["shellfish", /\b(shellfish|crustacean|shrimp|prawn)/],
  ["fish", /\bfish[- ]?free|\bfish allerg/],
  ["soy", /\b(soy|soya)\b/],
  ["sesame", /\bsesame\b/],
];

export function guideTopicFor(...texts: Array<string | null | undefined>): GuideTopic {
  const hay = texts.filter(Boolean).join(" ").toLowerCase().replace(/[-_]+/g, " ");
  const found = TOPIC_PATTERNS.filter(([, re]) => re.test(hay)).map(([t]) => t);
  if (found.length === 0) return "general";
  if (found.length > 1) return "multiple";
  return found[0];
}

// ------------------------------------------------------ guide page context

export interface GuideContext {
  /** City (or country for multi-city guides), as a slug part: "prague". */
  destination: string;
  topic: GuideTopic;
}

let guideContext: GuideContext | null = null;

/** Set by a guide page (and the search results page) while it is on screen. */
export function setGuideContext(ctx: { destination?: string | null; topic?: GuideTopic | null } | null) {
  if (!ctx) {
    guideContext = null;
    return;
  }
  const destination = toSlugPart(ctx.destination);
  guideContext = destination || ctx.topic ? { destination, topic: ctx.topic ?? "general" } : null;
}

export function getGuideContext(): GuideContext | null {
  return guideContext;
}

// --------------------------------------------------------- landing campaign

/** Kit tag part / GA4 value for a campaign: [a-z0-9_-], max 40. */
export function sanitizeCampaign(value: string | null | undefined): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

let landingCampaign: string | null = null;
let captured = false;

/**
 * Reads utm_campaign from the address the visitor landed on, once per page
 * load (call it at startup, before the first SPA navigation drops the query).
 * Memory only: nothing is written to the device.
 */
export function captureLandingCampaign(search?: string) {
  if (captured) return;
  captured = true;
  try {
    const q = search ?? (typeof window !== "undefined" ? window.location.search : "");
    const value = sanitizeCampaign(new URLSearchParams(q).get("utm_campaign"));
    landingCampaign = value || null;
  } catch {
    landingCampaign = null;
  }
}

export function getLandingCampaign(): string | null {
  return landingCampaign;
}

/** Test hook. */
export function resetAudienceContextForTests() {
  guideContext = null;
  landingCampaign = null;
  captured = false;
}

// --------------------------------------------------------------- Meta guard

/**
 * True when an address carries the visitor's own allergy selection. Meta gets
 * no event at all from such a page (the Pixel sends the full page address
 * with every event). Keep in sync with the same check in index.html.
 */
export function urlHasVisitorAllergies(search: string | null | undefined): boolean {
  try {
    const params = new URLSearchParams(search ?? "");
    return params.has("allergies") || params.has("allergens");
  } catch {
    return true; // can't tell: treat as sensitive
  }
}

// ------------------------------------------------------- signup page fields

/**
 * What an email signup sends about where it happened (never the email, never
 * a visitor's own allergies): the page path, the guide's destination and
 * topic, and the landing campaign. The server decides what it keeps.
 */
export function signupContext(pathname: string | null | undefined) {
  const ctx = getGuideContext();
  const page = String(pathname ?? "").split("?")[0].slice(0, 120);
  return {
    signup_page: page || null,
    signup_destination: ctx?.destination || null,
    signup_topic: ctx && ctx.topic !== "general" ? ctx.topic : null,
    signup_campaign: getLandingCampaign(),
  };
}
