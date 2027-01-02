// The data a guide page was prerendered with, embedded in its static HTML.
//
// Why (2027-01-01, see CHANGELOG): the browser render starts from scratch
// (createRoot), so it used to replace the finished static guide with an
// identical "Loading…" until Supabase answered. Supabase's request logs show
// Googlebot's renderer asking for a guide (CORS preflight) with no matching
// data request on about half of its renders, which leaves only that shell.
// Google then groups unrelated guides as duplicates of each other.
//
// Now the first browser render uses this snapshot, so the guide is complete
// with no request at all. The page still refreshes from Supabase afterwards,
// and a failed refresh keeps what is on screen.
//
// Only what the page already displays goes in here (never raw review rows).

export const GUIDE_SNAPSHOT_ID = "guide-snapshot";

export interface GuideSnapshot<T> {
  kind: "hotel" | "restaurant";
  slug: string;
  state: T;
}

let parsed: GuideSnapshot<unknown> | null | undefined;

function embedded(): GuideSnapshot<unknown> | null {
  if (parsed === undefined) {
    parsed = null;
    try {
      const text = document.getElementById(GUIDE_SNAPSHOT_ID)?.textContent;
      if (text) parsed = JSON.parse(text);
    } catch {
      // Unreadable snapshot: load from Supabase as if there were none.
    }
  }
  return parsed;
}

/** Which guide page this HTML was prerendered as, if any. */
export function embeddedGuideKind(): "hotel" | "restaurant" | null {
  return embedded()?.kind ?? null;
}

export function readGuideSnapshot<T>(kind: "hotel" | "restaurant", slug: string | undefined): T | null {
  const s = embedded();
  return s && s.kind === kind && s.slug === slug ? (s.state as T) : null;
}

/** Picked up by scripts/prerender.mjs, which writes it into the saved HTML. */
export function publishGuideSnapshot<T>(snapshot: GuideSnapshot<T>) {
  (window as unknown as { __guideSnapshot?: GuideSnapshot<T> }).__guideSnapshot = snapshot;
}
