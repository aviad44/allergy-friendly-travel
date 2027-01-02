// Thin wrapper around the Meta Pixel's `fbq` global (loaded in index.html,
// only after "advertising" consent — see the comment there). Guards every
// call so pages never throw if the pixel hasn't finished loading yet, or if
// an ad blocker stripped it out entirely.
//
// Health data guard (audience plan, 2027-01-01): the Pixel sends the full
// page address with every event, and the search results address carries the
// visitor's own allergies (?allergies=peanuts). So:
//   - no Meta event is sent from a page whose address has visitor allergies;
//   - events are sent only once the real Pixel is running (`callMethod`), never
//     queued, because a queued event is sent later with whatever address is on
//     screen by then;
//   - no allergen is ever put in an event's parameters.

import { urlHasVisitorAllergies } from './audienceContext';

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { callMethod?: unknown };
  }
}

function pixelReadyForThisPage(): boolean {
  if (typeof window === 'undefined' || typeof window.fbq !== 'function') return false;
  // Only set by fbevents.js itself, i.e. after advertising consent.
  if (!window.fbq.callMethod) return false;
  return !urlHasVisitorAllergies(window.location.search);
}

export function trackMetaPixelEvent(eventName: string, params?: Record<string, unknown>) {
  try {
    if (pixelReadyForThisPage()) window.fbq!('track', eventName, params);
  } catch {
    // Never let a tracking failure break the actual feature (search, etc.)
  }
}

/**
 * PageView for an in-app navigation. index.html turns off the Pixel's own
 * history tracking (fbq.disablePushState), so this is the only place a
 * later page is reported, and it skips pages with visitor allergies.
 */
export function trackMetaPageView() {
  trackMetaPixelEvent('PageView');
}

// Was fired on every hotel/restaurant search. Every search results address
// carries the visitor's allergies, so the guard above now stops it there; it
// stays for any search page that doesn't (audience plan, 2027-01-01). Only the
// destination and the mode are sent, never the allergies.
export function trackSiteSearch(destination: string, mode: 'hotels' | 'restaurants') {
  trackMetaPixelEvent('Search', {
    search_string: destination,
    content_category: mode,
  });
}
