// Acceptance test for the 2026-12-19 unsubscribe fix: an unsubscribe that
// failed to reach Kit must be retried, and while it keeps failing the
// address must not be in a send. Run: deno test supabase/functions/newsletter-send/
import { flushKitUnsubscribes, type PendingRow, type UnsubDb } from "./unsubscribes.ts";

function assertEquals(a: unknown, b: unknown, msg = "") {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
}

interface Row extends PendingRow {
  status: string;
  kit_unsubscribed_at: string | null;
  kit_error: string | null;
}

function fakeDb(rows: Row[]): UnsubDb {
  return {
    from: () => ({
      select: () => ({
        eq: (col: string, v: string) => ({
          is: (col2: string) => ({
            limit: () =>
              Promise.resolve({
                data: rows
                  .filter((r) => (r as unknown as Record<string, unknown>)[col] === v)
                  .filter((r) => (r as unknown as Record<string, unknown>)[col2] === null)
                  .map((r) => ({ id: r.id, email: r.email })),
                error: null,
              }),
          }),
        }),
      }),
      update: (values: Record<string, unknown>) => ({
        eq: (_col: string, id: string) => {
          const r = rows.find((x) => x.id === id);
          if (r) Object.assign(r, values);
          return Promise.resolve({ error: null });
        },
      }),
    }),
  } as unknown as UnsubDb;
}

/** Kit stand-in: who is active there, and whether its API is down. */
function fakeKit(active: Set<string>) {
  const state = { down: false };
  const unsubscribe = (email: string) => {
    if (state.down) return Promise.reject(new Error("Kit: HTTP 503"));
    active.delete(email);
    return Promise.resolve();
  };
  return { state, unsubscribe };
}

Deno.test("an unsubscribe that failed during a Kit outage is kept out of the send audience", async () => {
  const rows: Row[] = [
    { id: "1", email: "stay@example.com", status: "confirmed", kit_unsubscribed_at: null, kit_error: null },
    // Unsubscribed on the site while Kit was down: Kit still has it active.
    { id: "2", email: "left@example.com", status: "unsubscribed", kit_unsubscribed_at: null, kit_error: "HTTP 503" },
    // Unsubscribed earlier and confirmed in Kit: not retried.
    { id: "3", email: "old@example.com", status: "unsubscribed", kit_unsubscribed_at: "2026-12-01T00:00:00Z", kit_error: null },
  ];
  const kitActive = new Set(["stay@example.com", "left@example.com"]);
  const db = fakeDb(rows);
  const kit = fakeKit(kitActive);

  // Kit still down at send time: the send must be blocked (failed > 0).
  kit.state.down = true;
  const blocked = await flushKitUnsubscribes(db, kit.unsubscribe);
  assertEquals(blocked, { pending: 1, done: 0, failed: 1 }, "outage:");
  assertEquals(rows[1].kit_unsubscribed_at, null, "still pending:");

  // Kit back: the retry unsubscribes it, and the audience no longer has it.
  kit.state.down = false;
  const ok = await flushKitUnsubscribes(db, kit.unsubscribe);
  assertEquals(ok, { pending: 1, done: 1, failed: 0 }, "recovered:");
  assertEquals([...kitActive], ["stay@example.com"], "audience:");
  assertEquals(rows[1].kit_error, null, "error cleared:");

  // Nothing left to retry.
  assertEquals(await flushKitUnsubscribes(db, kit.unsubscribe), { pending: 0, done: 0, failed: 0 }, "idempotent:");
});
