// Audience data plan (owner, 2027-01-01; docs/audience-data-plan.md).
//
// What an email signup may tell us about where it happened, and the Kit tags
// made from it. Pure functions (no Deno, no network) so scripts/test-audience.mjs
// can run them with plain Node.
//
//   signup_page        path of the page the form was on ("/destinations/prague-hotels/")
//   signup_destination the guide's city or country, as a slug part ("prague")
//   signup_topic       what the PAGE is about ("gluten"): health-adjacent, so it
//                      is kept and tagged ONLY while the Supabase secret
//                      KIT_TOPIC_TAGS is exactly "true" (off until a lawyer
//                      has looked at it and the owner turns it on)
//   signup_campaign    utm_campaign of the address the visitor landed on
//
// Never: the email in a tag, a visitor's own allergy selection (translation
// card, search), free text.

const PART_RE = /^[a-z0-9_-]{1,40}$/;
const PAGE_RE = /^\/[a-z0-9\/_-]{0,119}$/;

/** What a guide page can be about (src/utils/audienceContext.ts GuideTopic, minus "general"). */
export const TOPICS = new Set(["gluten", "nuts", "dairy", "egg", "shellfish", "fish", "soy", "sesame", "multiple"]);

export interface SignupAudience {
  signup_page: string | null;
  signup_destination: string | null;
  signup_topic: string | null;
  signup_campaign: string | null;
}

function part(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  return PART_RE.test(v) ? v : null;
}

/** Validates the signup fields a form sent. Anything malformed is dropped, never stored. */
export function parseSignupAudience(body: Record<string, unknown>, topicTagsOn: boolean): SignupAudience {
  const page = typeof body.signup_page === "string" ? body.signup_page.trim().toLowerCase() : "";
  const topic = part(body.signup_topic);
  return {
    signup_page: PAGE_RE.test(page) ? page : null,
    signup_destination: part(body.signup_destination),
    signup_topic: topicTagsOn && topic && TOPICS.has(topic) ? topic : null,
    signup_campaign: part(body.signup_campaign),
  };
}

/** True only for the exact value "true" (same convention as the other live switches). */
export function topicTagsEnabled(value: string | undefined | null): boolean {
  return value === "true";
}

/**
 * Kit tags for the stored signup fields: dest-<city>, campaign-<utm>, and
 * topic-<allergen> only while the switch is on (a row stored before the switch
 * was turned off can still hold a topic: it is not tagged either).
 */
export function audienceKitTags(
  row: { signup_destination?: string | null; signup_topic?: string | null; signup_campaign?: string | null },
  topicTagsOn: boolean,
): string[] {
  const tags: string[] = [];
  const dest = part(row.signup_destination);
  if (dest) tags.push(`dest-${dest}`.slice(0, 64));
  const campaign = part(row.signup_campaign);
  if (campaign) tags.push(`campaign-${campaign}`.slice(0, 64));
  const topic = part(row.signup_topic);
  if (topicTagsOn && topic && TOPICS.has(topic)) tags.push(`topic-${topic}`);
  return tags;
}

/** Only the columns that have a value, for an insert or update. */
export function audienceColumns(a: SignupAudience): Partial<SignupAudience> {
  const out: Partial<SignupAudience> = {};
  for (const [k, v] of Object.entries(a) as Array<[keyof SignupAudience, string | null]>) {
    if (v) out[k] = v;
  }
  return out;
}
