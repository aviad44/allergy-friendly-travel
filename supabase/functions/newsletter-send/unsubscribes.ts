// Unsubscribes that still have to reach Kit (2026-12-19).
//
// The site's unsubscribe page saves the unsubscribe first and then tells Kit.
// If that Kit call fails, the person is still "active" in Kit and a broadcast
// to all subscribers would reach them. Before every Kit issue, this retries
// every row that is unsubscribed here but not yet confirmed in Kit
// (`kit_unsubscribed_at` null). If any of them still fails, the issue is not
// created: nobody who unsubscribed may get it. Addresses are never logged.

export interface PendingRow {
  id: string;
  email: string;
}

/** The subset of the Supabase client this module uses. */
export interface UnsubDb {
  from(table: "newsletter_subscribers"): {
    select(cols: string): {
      eq(col: string, v: string): {
        is(col: string, v: null): {
          limit(n: number): PromiseLike<{ data: PendingRow[] | null; error: { message: string } | null }>;
        };
      };
    };
    update(values: Record<string, unknown>): {
      eq(col: string, v: string): PromiseLike<{ error: { message: string } | null }>;
    };
  };
}

export async function pendingKitUnsubscribes(db: UnsubDb): Promise<PendingRow[]> {
  const { data, error } = await db
    .from("newsletter_subscribers")
    .select("id, email")
    .eq("status", "unsubscribed")
    .is("kit_unsubscribed_at", null)
    .limit(1000);
  if (error) throw new Error(`pending unsubscribes: ${error.message}`);
  return data ?? [];
}

/**
 * Retries each pending unsubscribe in Kit. Returns how many are still not
 * unsubscribed there; the caller must not send while that is above 0.
 */
export async function flushKitUnsubscribes(
  db: UnsubDb,
  unsubscribe: (email: string) => Promise<void>,
): Promise<{ pending: number; done: number; failed: number }> {
  const rows = await pendingKitUnsubscribes(db);
  let done = 0;
  for (const r of rows) {
    try {
      await unsubscribe(r.email);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error("newsletter-send: Kit unsubscribe retry failed:", msg.slice(0, 200));
      await db.from("newsletter_subscribers").update({ kit_error: msg.slice(0, 500) }).eq("id", r.id);
      continue;
    }
    const { error } = await db
      .from("newsletter_subscribers")
      .update({ kit_unsubscribed_at: new Date().toISOString(), kit_error: null })
      .eq("id", r.id);
    // Kit has it either way; a failed write only means it's retried next time.
    if (error) console.error("newsletter-send: could not record Kit unsubscribe:", error.message);
    done++;
  }
  return { pending: rows.length, done, failed: rows.length - done };
}
