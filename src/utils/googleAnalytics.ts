// Thin wrapper around GA4's `gtag` global (loaded in index.html, deferred
// until window 'load' — see the comment there). Mirrors utils/metaPixel.ts:
// guards every call so a page never throws if gtag hasn't finished loading
// yet, or if an ad blocker stripped it out entirely.

import { getBookingDates } from './bookingDates';
import { getGuideContext, getLandingCampaign, type GuideTopic } from './audienceContext';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    loadAnalytics?: () => void;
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

// index.html waits for the first interaction before loading the analytics
// scripts. Call this on a page whose first tap opens a file or leaves the
// site: there the page can be gone before the scripts arrive, and everything
// queued on it is lost.
export function loadAnalyticsNow() {
  try {
    window.loadAnalytics?.();
  } catch {
    // Tracking must never break the page.
  }
}

// Fired whenever someone clicks through to a hotel's own booking/website
// link — the clearest "this visitor found a specific hotel worth acting on"
// signal the site has. Mark this event as a GA4 Key event (Admin > Events >
// find "hotel_booking_click" > toggle the star) to use it as a real
// conversion metric for ad campaigns, instead of judging by reach/clicks alone.
//
// Audience plan (2027-01-01): this IS the plan's "booking_click". The name is
// kept so GA4's history, the Key event star and ga4-report/weekly-content-plan
// keep working. `city` comes from the guide (or search) on screen; it is
// absent on cross-city pages (gluten-free hotels, verified hotels, chains).
export function trackHotelBookingClick(hotelName: string, url?: string) {
  const city = getGuideContext()?.destination;
  trackGAEvent('hotel_booking_click', {
    hotel_name: hotelName,
    link_url: url,
    ...(city ? { city } : {}),
    // Date-picker pilot: did this click carry the visitor's stay dates?
    has_dates: getBookingDates() ? 'yes' : 'no',
  });
}

// Fired when someone clicks through to a restaurant's own website. Kept
// separate from `hotel_booking_click` so restaurant clicks don't inflate the
// hotel booking metric. In GA4, register `restaurant_name` as a custom
// dimension (Admin > Custom definitions) to break this event down by name.
export function trackRestaurantClick(restaurantName: string, url?: string) {
  const city = getGuideContext()?.destination;
  trackGAEvent('restaurant_click', {
    restaurant_name: restaurantName,
    link_url: url,
    ...(city ? { city } : {}),
  });
}

// ------------------------------------------------------------------------
// Audience data plan (owner, 2027-01-01; docs/audience-data-plan.md).
// Like every gtag call, these only queue in this tab until the visitor
// accepts analytics (index.html): nothing reaches Google before consent.
// No email address, free text or a visitor's own allergy selection is ever
// sent. `topic` is what the guide page is about (the same fact its address
// already tells GA4), not something the visitor told us.
// Register `destination`, `topic`, `city`, `language`, `source_page` and
// `campaign` as event-scoped custom dimensions in GA4 (Admin > Custom
// definitions) before relying on them: a new dimension never applies to
// events collected before it existed (see CLAUDE.md).

/** A guide (hotel or restaurant) was viewed. Once per session per guide. */
export function trackGuideView(slug: string, kind: 'hotels' | 'restaurants', destination: string | null, topic: GuideTopic) {
  trackGAEventOncePerSession(
    'guide_view',
    { guide: slug.slice(0, 100), kind, ...(destination ? { destination } : {}), topic },
    `guide_view_${slug}`,
  );
}

/**
 * The allergy card file was created and handed to the browser. `language` is
 * the card's target language (it says where the visitor is going, not what
 * they are allergic to). The selected allergies are NOT sent: see
 * SEND_CARD_ALLERGENS_TO_GA4 in docs/audience-data-plan.md (needs a lawyer's
 * view first).
 */
export function trackCardDownload(format: 'pdf' | 'png', language: string | null | undefined) {
  const lang = String(language ?? '').toLowerCase().replace(/[^a-z-]/g, '').slice(0, 12);
  trackGAEvent('card_download', { format, ...(lang ? { language: lang } : {}) });
}

/** A hotel or restaurant search found nothing to show. Destination only, never the allergies searched for. */
export function trackSearchNoResult(destination: string, mode: 'hotels' | 'restaurants') {
  trackGAEvent('search_no_result', { destination: destination.trim().toLowerCase().slice(0, 60), mode });
}

/** Path of the page on screen, without the query (which can carry a search's allergies). */
function currentPagePath(): string {
  try {
    return window.location.pathname.slice(0, 120);
  } catch {
    return '';
  }
}

/** The plan's "whatsapp_click": the WhatsApp channel link was clicked. */
export function trackWhatsAppClick(placement: string) {
  trackGAEvent('whatsapp_channel_click', { placement, source_page: currentPagePath() });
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

// `onceKey` narrows "once" to something finer than the event name, e.g. once
// per session for each page.
export function trackGAEventOncePerSession(eventName: string, params?: Record<string, unknown>, onceKey = eventName) {
  const key = `ga_once_${onceKey}`;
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
  // Added 2026-12-20 with the thank-you block, "Email me my card" and the
  // share button. Same rules: once per session, no card content.
  /** The card is complete (translation ready) on the Download step. */
  generated: 'translation_card_generated',
  /** Clicked a matched destination guide (or the index) in the thank-you block. */
  guideClick: 'translation_card_guide_click',
  /** "Email me my card" accepted by the server (the card email is on its way). */
  emailCardSubmitted: 'translation_card_email_submitted',
  /** Newsletter form in the thank-you block accepted (confirmation email sent). */
  newsletterSignup: 'translation_card_newsletter_signup',
  /** "Send this to another allergy traveler" (share sheet or link copied). */
  shared: 'translation_card_shared',
} as const;

// "Support the project" pilot (owner, 2027-01-02; docs/support-offer-pilot.md).
// Both once per session. The click carries only `amount_tier` ('5', '10' or
// '20', the button pressed); never a payment detail, an email, the card's
// allergies or its language. Register `amount_tier` as an event-scoped custom
// dimension before relying on it (it doesn't apply to earlier events). Like every gtag call, they
// only reach Google after the visitor accepts analytics (index.html), so the
// pilot counts consenting visitors only. A completed payment is NEVER read
// from these: payments are counted from the provider's own report.
export const SUPPORT_OFFER_EVENTS = {
  /** At least half of the offer was on screen after a card download. */
  view: 'support_offer_view',
  /** Clicked an amount button (opens the provider's page). */
  click: 'support_offer_click',
} as const;

// London trip pack (owner, 2026-12-26). `page_source` is the guide it came
// from ('london-hotels' / 'london-restaurants'); register it as a custom
// dimension in GA4 before launch, it doesn't apply to earlier events. Never
// pass an email address or an allergen in these events.
export const TRIP_PACK_EVENTS = {
  /** The offer box was on screen. Once per session and page. */
  view: 'trip_pack_view',
  /** Form accepted by the server (before the confirmation click). */
  signup: 'trip_pack_signup',
  /** Clicked the PDF button on the thank-you page. Once per session. */
  download: 'trip_pack_download',
} as const;

/**
 * `email_signup`: any email signup form on the site was accepted by the server
 * (the visitor still has to confirm). `form` is a coarse placement, not the
 * stored source: the allergy card's source carries the card's language, which
 * never goes to GA4.
 */
export function trackEmailSignup(source: string) {
  let form = 'guide';
  if (source === 'footer' || source === 'trip-pack') form = source;
  else if (source.startsWith('allergy-card')) form = 'allergy-card';
  else if (source === 'gluten-free') form = 'hub';
  else if (source === 'airline_policies') form = 'airlines';
  // Audience plan (2027-01-01): the page it happened on and the campaign the
  // visitor landed from, so signups can be read by page and by source.
  const campaign = getLandingCampaign();
  trackGAEvent('email_signup', { form, source_page: currentPagePath(), ...(campaign ? { campaign } : {}) });
}
