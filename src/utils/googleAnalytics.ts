// Thin wrapper around GA4's `gtag` global (loaded in index.html, deferred
// until window 'load' — see the comment there). Mirrors utils/metaPixel.ts:
// guards every call so a page never throws if gtag hasn't finished loading
// yet, or if an ad blocker stripped it out entirely.

import { getBookingDates } from './bookingDates';
import { trackMetaPixelEvent } from './metaPixel';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

export function trackGAEvent(eventName: string, params?: Record<string, unknown>) {
  try {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
      window.gtag('event', eventName, params);
    }
  } catch {
    // Never let a tracking failure break the actual feature (booking links, etc.)
  }
}

// Fired whenever someone clicks through to a hotel's own booking/website
// link — the clearest "this visitor found a specific hotel worth acting on"
// signal the site has. Mark this event as a GA4 Key event (Admin > Events >
// find "hotel_booking_click" > toggle the star) to use it as a real
// conversion metric for ad campaigns, instead of judging by reach/clicks alone.
export function trackHotelBookingClick(hotelName: string, url?: string) {
  trackGAEvent('hotel_booking_click', {
    hotel_name: hotelName,
    link_url: url,
    // Date-picker pilot: did this click carry the visitor's stay dates?
    has_dates: getBookingDates() ? 'yes' : 'no',
  });
  // Same click as a Meta Pixel standard event, so Facebook/Instagram ads can
  // be measured (and later optimized) on the click that can earn a Booking.com
  // commission, not only on page views. Standard event (not a custom one) so it
  // can be picked as the conversion event in Ads Manager without a custom
  // conversion. Only the hotel name and category are sent: no allergen words,
  // no destination URL, so nothing health-related goes to Meta.
  trackMetaPixelEvent('InitiateCheckout', {
    content_name: hotelName,
    content_category: 'hotel',
  });
}

// Fired when someone clicks through to a restaurant's own website. Kept
// separate from `hotel_booking_click` so restaurant clicks don't inflate the
// hotel booking metric. In GA4, register `restaurant_name` as a custom
// dimension (Admin > Custom definitions) to break this event down by name.
export function trackRestaurantClick(restaurantName: string, url?: string) {
  trackGAEvent('restaurant_click', {
    restaurant_name: restaurantName,
    link_url: url,
  });
}

// Fires `eventName` at most once per browser session (tab-scoped
// sessionStorage, with an in-memory fallback when storage is blocked). Used
// where the question is "how many sessions did X", not "how many times was X
// clicked": re-renders, re-mounts, going Back and forward through a wizard,
// or clicking a button five times all count once. Report these with GA4's
// Sessions metric filtered by event name (Explore > Free form) — the event
// count will track sessions closely but GA4's own session boundary (30 min
// idle) is not identical to a tab's sessionStorage lifetime.
const firedThisSession = new Set<string>();

export function trackGAEventOncePerSession(eventName: string, params?: Record<string, unknown>) {
  const key = `ga_once_${eventName}`;
  if (firedThisSession.has(key)) return;
  firedThisSession.add(key);
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, '1');
  } catch {
    // sessionStorage unavailable (private mode, blocked storage) — the
    // in-memory Set above still prevents duplicates for this page load.
  }
  trackGAEvent(eventName, params);
}

// Allergy translation card funnel (/allergy-translation-card/). Deliberately
// separate event names instead of one event with a `format` param, so each
// is countable in GA4 immediately without registering a custom dimension
// (a new custom dimension does not apply to events collected before it
// existed — see CLAUDE.md). Never pass selected allergies, free text, the
// card's content or its language in these events.
export const TRANSLATION_CARD_EVENTS = {
  downloadStepView: 'translation_card_download_step_view',
  pdfExported: 'translation_card_pdf_exported',
  pngExported: 'translation_card_png_exported',
  destinationsClick: 'translation_card_destinations_click',
} as const;
