// Tells the thank-you block that a card file (PDF or PNG) was created and
// handed to the browser. Fired by useAllergyCardSharing only after the
// existing download functions resolve true, so a failed export never shows
// the support offer. It carries the format only: no allergies, no language,
// no card content.

export const CARD_DOWNLOADED_EVENT = 'aft:card-downloaded';

export type CardDownloadedDetail = { format: 'pdf' | 'png' };

export function notifyCardDownloaded(format: 'pdf' | 'png') {
  try {
    window.dispatchEvent(new CustomEvent<CardDownloadedDetail>(CARD_DOWNLOADED_EVENT, { detail: { format } }));
  } catch {
    // Old browsers without CustomEvent: the offer just doesn't show.
  }
}

const SHOWN_KEY = 'aft_support_offer_shown';
let shownInMemory = false;

/**
 * The support offer appears at most once per browser session (tab-scoped
 * sessionStorage, with an in-memory fallback). Returns true the first time it
 * is called in a session and false after that, so a second download, a
 * re-mount or a reload in the same tab never shows the offer again.
 */
export function claimSupportOfferForSession(): boolean {
  if (shownInMemory) return false;
  shownInMemory = true;
  try {
    if (window.sessionStorage.getItem(SHOWN_KEY)) return false;
    window.sessionStorage.setItem(SHOWN_KEY, '1');
  } catch {
    // Storage blocked: the in-memory flag still limits it to this page load.
  }
  return true;
}
