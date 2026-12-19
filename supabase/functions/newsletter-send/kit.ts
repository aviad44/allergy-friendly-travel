// Weekly newsletter through Kit (kit.com), added 2026-12-19.
//
// Kit holds the list (confirmed signups are pushed there by the `newsletter`
// function), sends the email, and adds its own unsubscribe link and the
// account's postal address. This module only builds the issue from real
// published articles and creates one Kit broadcast for it.
//
// One switch, the same one the Resend path uses: NEWSLETTER_LIVE_SEND.
//   exactly "true" -> the broadcast is scheduled and Kit sends it ~10 minutes
//                     later (time to cancel it in Kit -> Broadcasts).
//   anything else  -> the broadcast is saved as a DRAFT in Kit; nothing is
//                     sent until the owner presses Send there.
// Because this path replaces the Resend path whenever KIT_API_KEY exists
// (unless NEWSLETTER_PROVIDER=resend), the list can never get the same issue
// from both providers.

const KIT_API = "https://api.kit.com/v4";
/** Minutes between creating a live broadcast and Kit sending it. */
export const KIT_SEND_DELAY_MIN = 10;

export function kitEnabled(): boolean {
  const provider = (Deno.env.get("NEWSLETTER_PROVIDER") ?? "").trim().toLowerCase();
  if (provider === "resend") return false;
  return !!Deno.env.get("KIT_API_KEY");
}

async function kitFetch(path: string, init: RequestInit = {}): Promise<Record<string, unknown>> {
  const key = Deno.env.get("KIT_API_KEY");
  if (!key) throw new Error("KIT_API_KEY not configured");
  const res = await fetch(`${KIT_API}${path}`, {
    ...init,
    headers: { "X-Kit-Api-Key": key, "Content-Type": "application/json", Accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Kit ${path}: HTTP ${res.status} ${text.slice(0, 300)}`);
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

/** Active subscribers in Kit (the people a broadcast to "all subscribers" reaches). */
export async function kitActiveSubscriberCount(): Promise<number> {
  const body = await kitFetch("/subscribers?status=active&per_page=1&include_total_count=true");
  const n = (body.pagination as { total_count?: number } | undefined)?.total_count;
  if (typeof n !== "number") throw new Error("Kit: no total_count in response");
  return n;
}

export interface KitBroadcast {
  id: number;
  status: string;
  send_at: string | null;
}

/**
 * Creates the broadcast. `sendAt` null = draft. `content` is the email body
 * (no <html>/<body>): Kit's default template wraps it and adds the footer.
 */
export async function kitCreateBroadcast(opts: {
  subject: string;
  previewText: string;
  description: string;
  content: string;
  sendAt: string | null;
  /** Only subscribers with this Kit tag id get it (preview); omitted = everyone. */
  tagId?: number;
}): Promise<KitBroadcast> {
  const nowIso = new Date().toISOString();
  const body = await kitFetch("/broadcasts", {
    method: "POST",
    body: JSON.stringify({
      subject: opts.subject,
      preview_text: opts.previewText,
      description: opts.description,
      content: opts.content,
      public: false,
      published_at: opts.sendAt ?? nowIso,
      send_at: opts.sendAt,
      ...(opts.tagId ? { subscriber_filter: [{ all: [{ type: "tag", ids: [opts.tagId] }] }] } : {}),
    }),
  });
  const b = body.broadcast as KitBroadcast | undefined;
  if (!b?.id) throw new Error("Kit: no broadcast in response");
  if (opts.tagId) {
    // Fail closed: a preview must never reach the whole list. If Kit didn't
    // keep the tag filter, delete the broadcast before its send time.
    const filter = JSON.stringify((body.broadcast as Record<string, unknown>).subscriber_filter ?? null);
    if (!filter.includes(String(opts.tagId))) {
      await kitFetch(`/broadcasts/${b.id}`, { method: "DELETE" }).catch(() => {});
      throw new Error("Kit: tag filter not applied; preview broadcast deleted");
    }
  }
  return { id: b.id, status: b.status, send_at: b.send_at };
}

/** The inside of <body>, which is what Kit's content field expects. */
export function bodyContent(html: string): string {
  const m = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  return (m ? m[1] : html).trim();
}

/** Tag id for a tag name (Kit returns the existing tag if it already exists). */
export async function kitTagId(name: string): Promise<number> {
  const body = await kitFetch("/tags", { method: "POST", body: JSON.stringify({ name }) });
  const id = (body.tag as { id?: number } | undefined)?.id;
  if (!id) throw new Error("Kit: no tag in response");
  return id;
}

/** Kit tag that holds only the owner's address: the target of preview sends. */
export const KIT_PREVIEW_TAG = "owner-copy";

/** Unsubscribes the address in Kit, if Kit knows it. Throws on any failure. */
export async function kitUnsubscribe(email: string): Promise<void> {
  const body = await kitFetch(`/subscribers?email_address=${encodeURIComponent(email)}&status=all`);
  const subs = (body.subscribers as Array<{ id: number }> | undefined) ?? [];
  for (const s of subs) await kitFetch(`/subscribers/${s.id}/unsubscribe`, { method: "POST", body: "{}" });
}
