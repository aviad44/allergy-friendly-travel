// Kit (kit.com, formerly ConvertKit) sync for newsletter subscribers.
//
// Added 2026-12-19. Kit is an ADDITIONAL destination: `newsletter_subscribers`
// stays the source of truth and our own double opt-in (Resend confirmation
// email -> /newsletter/confirm/) is unchanged. Only an address that has
// clicked our confirmation link is pushed to Kit, as an `active` subscriber,
// tagged with where it signed up (e.g. `prague-guide`, `christmas-guide`,
// `footer`). Nobody ever reaches Kit unconfirmed, so Kit never needs to send
// a second confirmation email.
//
// Inert until the Supabase secret KIT_API_KEY (a Kit v4 API key, Kit ->
// Settings -> Developer) exists. A Kit failure never fails the visitor's
// confirm or unsubscribe: it is recorded in `kit_error` and `kit_synced_at`
// stays null, so the row can be retried (action `kit_sync`).
//
// Email addresses are never written to logs.

import { tripPackTags } from "./trip-pack.ts";

const KIT_API = "https://api.kit.com/v4";
const TAG_RE = /^[a-z0-9_-]{1,64}$/;

export function kitConfigured(): boolean {
  return !!Deno.env.get("KIT_API_KEY");
}

async function kitFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const key = Deno.env.get("KIT_API_KEY");
  if (!key) throw new Error("KIT_API_KEY not configured");
  return await fetch(`${KIT_API}${path}`, {
    ...init,
    headers: {
      "X-Kit-Api-Key": key,
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(10_000),
  });
}

async function expectOk(res: Response, what: string): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!res.ok) {
    // Kit error bodies describe the problem, never echo the address back in
    // a way we log here: keep only status + a short slice.
    throw new Error(`${what}: HTTP ${res.status} ${text.slice(0, 200)}`);
  }
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

/** Normalizes a stored signup source into a Kit tag name. */
export function kitTagFor(source: string | null | undefined): string {
  const s = (source ?? "").trim().toLowerCase();
  if (!TAG_RE.test(s)) return "website";
  // Placements that predate per-guide tags.
  if (s === "article") return "guide";
  return s;
}

const CARD_TAG = "allergy-card";
const MID_SUFFIX = "-mid";

/**
 * All Kit tags for a stored signup source. Signups from the translation card
 * page (source "allergy-card" or "allergy-card-<language>", 2026-12-20) get
 * the shared "allergy-card" tag plus the language one, e.g.
 * ["allergy-card", "allergy-card-thai"]. London trip pack signups get
 * "london-trip-pack" plus the one naming the guide (trip-pack.ts). Every other source gets one tag.
 */
export function kitTagsFor(source: string | null | undefined): string[] {
  const packTags = tripPackTags(source);
  if (packTags.length > 0) return packTags;
  const tag = kitTagFor(source);
  // Box in the middle of a guide (2026-12-28): the guide's own tag, so Kit
  // segments by city stay whole, plus one shared "guide-mid" tag.
  if (tag.endsWith(MID_SUFFIX) && tag.length > MID_SUFFIX.length) {
    return [kitTagFor(tag.slice(0, -MID_SUFFIX.length)), "guide-mid"];
  }
  if (tag === CARD_TAG) return [CARD_TAG];
  if (tag.startsWith(`${CARD_TAG}-`)) return [CARD_TAG, tag];
  return [tag];
}

/**
 * Adds a confirmed address to Kit as an active subscriber and applies the tag(s).
 * Both calls are idempotent on Kit's side (create-subscriber upserts by email,
 * create-tag returns the existing tag of that name), so a retry is safe.
 */
export async function kitSubscribe(email: string, tagNames: string | string[]): Promise<void> {
  await expectOk(
    await kitFetch("/subscribers", {
      method: "POST",
      body: JSON.stringify({ email_address: email, state: "active" }),
    }),
    "create subscriber",
  );
  for (const tagName of Array.isArray(tagNames) ? tagNames : [tagNames]) {
    const tagBody = await expectOk(
      await kitFetch("/tags", { method: "POST", body: JSON.stringify({ name: tagName }) }),
      "create tag",
    );
    const tagId = (tagBody.tag as { id?: number } | undefined)?.id;
    if (!tagId) throw new Error("create tag: no id in response");
    await expectOk(
      await kitFetch(`/tags/${tagId}/subscribers`, {
        method: "POST",
        body: JSON.stringify({ email_address: email }),
      }),
      "tag subscriber",
    );
  }
}

/** Unsubscribes the address in Kit too, if Kit knows it. */
export async function kitUnsubscribe(email: string): Promise<void> {
  const body = await expectOk(
    await kitFetch(`/subscribers?email_address=${encodeURIComponent(email)}&status=all`),
    "find subscriber",
  );
  const subs = (body.subscribers as Array<{ id: number }> | undefined) ?? [];
  for (const s of subs) {
    await expectOk(
      await kitFetch(`/subscribers/${s.id}/unsubscribe`, { method: "POST", body: "{}" }),
      "unsubscribe",
    );
  }
}

/**
 * Delete on request (audience plan, 2027-01-01). Kit's API has no endpoint
 * that deletes a subscriber for good, so this does what the API allows:
 * removes every tag (so no destination, pack or topic tag stays on the
 * record) and unsubscribes. The owner then deletes the subscriber in Kit's
 * own app (Subscribers -> select -> Delete). Returns how many Kit records
 * matched, never the address.
 */
export async function kitEraseSubscriber(email: string): Promise<{ found: number; tagsRemoved: number }> {
  const body = await expectOk(
    await kitFetch(`/subscribers?email_address=${encodeURIComponent(email)}&status=all`),
    "find subscriber",
  );
  const subs = (body.subscribers as Array<{ id: number }> | undefined) ?? [];
  let tagsRemoved = 0;
  for (const s of subs) {
    const tagsBody = await expectOk(await kitFetch(`/subscribers/${s.id}/tags?per_page=1000`), "list tags");
    for (const t of (tagsBody.tags as Array<{ id: number }> | undefined) ?? []) {
      const res = await kitFetch(`/tags/${t.id}/subscribers/${s.id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error(`remove tag: HTTP ${res.status}`);
      tagsRemoved++;
    }
    await expectOk(
      await kitFetch(`/subscribers/${s.id}/unsubscribe`, { method: "POST", body: "{}" }),
      "unsubscribe",
    );
  }
  return { found: subs.length, tagsRemoved };
}
