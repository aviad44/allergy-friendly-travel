import { supabase } from "@/integrations/supabase/client";

export interface NewsletterResult {
  ok: boolean;
  /** Machine-readable reason when ok is false (see supabase/functions/newsletter). */
  code?: string;
  /** confirm/unsubscribe: the address was already in the requested state. */
  already?: boolean;
  /** confirm: the page this address asked for a pack on, e.g. "london-hotels" or "gluten-free-hotels". */
  trip_pack_page?: string;
}

type NewsletterRequest =
  | {
      action: "subscribe";
      email: string;
      source?: string;
      website?: string;
      /** Gluten-free hotels pack form: the visitor ticked the weekly newsletter box (2026-12-29). */
      newsletter_opt_in?: boolean;
      /** Audience plan (2027-01-01): where the signup happened (src/utils/audienceContext.ts). */
      signup_page?: string | null;
      signup_destination?: string | null;
      /** What the page is about ("gluten"); the server keeps it only while KIT_TOPIC_TAGS=true. */
      signup_topic?: string | null;
      signup_campaign?: string | null;
    }
  | { action: "confirm"; token: string }
  | { action: "unsubscribe"; token: string }
  | {
      /** "Email me my card" on /allergy-translation-card/ (2026-12-20). */
      action: "email_card";
      email: string;
      source: string;
      website?: string;
      /** Language code of the card, e.g. "th". */
      language: string;
      allergies: string[];
      translated_text: string | null;
      /** Site path of the matched guide, e.g. "/destinations/rome/". */
      guide_path: string;
      /** Visitor ticked "Also send me travel guides" (2026-12-26): the email leads with the confirm button. */
      newsletter_opt_in?: boolean;
      /** Audience plan (2027-01-01): page and landing campaign only, never a topic. */
      signup_page?: string | null;
      signup_campaign?: string | null;
    };

/**
 * Calls the `newsletter` Edge Function. The function answers non-2xx for
 * expected outcomes (bad token, expired link, rate limit), and supabase-js
 * hides that body inside error.context — unwrap it so callers get the `code`.
 */
export async function callNewsletter(body: NewsletterRequest): Promise<NewsletterResult> {
  try {
    const { data, error } = await supabase.functions.invoke("newsletter", { body });
    if (!error && data && typeof data === "object") return data as NewsletterResult;
    const ctx = (error as { context?: unknown } | null)?.context;
    if (ctx instanceof Response) {
      try {
        const parsed = await ctx.json();
        if (parsed && typeof parsed === "object" && "ok" in parsed) {
          return parsed as NewsletterResult;
        }
      } catch {
        /* fall through */
      }
    }
    return { ok: false, code: "network_error" };
  } catch {
    return { ok: false, code: "network_error" };
  }
}

/** Pillar guides that cover several cities get a hand-picked Kit tag. */
const GUIDE_TAG_OVERRIDES: Record<string, string> = {
  "christmas-markets-food-allergies-hotel-guide": "christmas-guide",
};

const TAG_MAX = 64;

function toTagPart(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * The signup `source` for a guide's newsletter form, which becomes the
 * subscriber's tag in Kit: "<city>-guide" (e.g. "prague-guide") when every
 * hotel in the guide is in one city, a hand-picked tag for multi-city pillar
 * guides ("christmas-guide"), otherwise the guide's slug.
 */
/**
 * Source for the signup box in the middle of a guide (after the 3rd place,
 * 2026-12-28): the guide's own source plus "-mid", so the export list and the
 * weekly numbers can tell it from the box at the end. Kit still gets the
 * guide's tag (plus "guide-mid"), see kitTagsFor in the newsletter function.
 */
export function guideMidNewsletterSource(guideSource: string): string {
  return `${guideSource.slice(0, TAG_MAX - 4)}-mid`;
}

export function guideNewsletterSource(slug: string, cities: Array<string | null | undefined>): string {
  if (GUIDE_TAG_OVERRIDES[slug]) return GUIDE_TAG_OVERRIDES[slug];
  const distinct = Array.from(new Set(cities.filter(Boolean).map((c) => toTagPart(c as string)))).filter(Boolean);
  if (distinct.length === 1) return `${distinct[0]}-guide`.slice(0, TAG_MAX);
  return toTagPart(slug).slice(0, TAG_MAX) || "guide";
}
