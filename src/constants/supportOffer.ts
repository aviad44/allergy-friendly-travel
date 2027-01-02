// "Support the project" pilot (owner, 2027-01-02): a voluntary one-time $5
// contribution offered after a visitor has downloaded the free allergy card.
// docs/support-offer-pilot.md has the plan, the provider comparison and the
// stop/continue rules.
//
// SUPPORT_OFFER_URL is EMPTY until the owner has picked a provider and
// created the hosted $5 payment page himself. While it is empty the offer
// never renders on the production site; it shows only on PR previews and
// local dev, with a placeholder button, so the design can be reviewed.
// To stop the pilot at any time, set the URL back to ''.
//
// The link goes to the provider's own secure page. Nothing about the card
// (allergies, language, the card itself) is ever added to it.
export const SUPPORT_OFFER_URL = '';

// PayPal sandbox payment link, for test payments on PR previews and local dev
// only (never used on the production site). Empty = placeholder button.
export const SUPPORT_OFFER_SANDBOX_URL = '';

/** Shown on the button. The real amount is fixed on the provider's page. */
export const SUPPORT_OFFER_AMOUNT_LABEL = '$5';

/** Netlify PR previews (pr-<n>--<site>.netlify.app) and local dev. */
export function isPreviewHost(hostname: string = typeof window !== 'undefined' ? window.location.hostname : ''): boolean {
  return /^pr-\d+--.*\.netlify\.app$/.test(hostname) || hostname === 'localhost' || hostname === '127.0.0.1';
}

/**
 * The link must be the provider's own https page: PayPal, Ko-fi or Buy Me a
 * Coffee (docs/support-offer-pilot.md), with no query string, so nothing
 * about the visitor or the card can ride along. Anything else keeps the
 * offer off.
 */
const PROVIDER_HOSTS = ['paypal.com', 'www.paypal.com', 'ko-fi.com', 'buymeacoffee.com', 'www.buymeacoffee.com'];
export function isAllowedSupportUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' && PROVIDER_HOSTS.includes(u.hostname) && !u.search && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function isAllowedSandboxUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' && u.hostname === 'www.sandbox.paypal.com' && !u.search && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function isSupportOfferLive(): boolean {
  return isAllowedSupportUrl(SUPPORT_OFFER_URL);
}

/**
 * The link the button opens: the real one once it is set; on previews only,
 * the sandbox one for a test payment. '' = placeholder button.
 */
export function supportOfferHref(): string {
  if (isSupportOfferLive()) return SUPPORT_OFFER_URL.trim();
  if (isPreviewHost() && isAllowedSandboxUrl(SUPPORT_OFFER_SANDBOX_URL)) return SUPPORT_OFFER_SANDBOX_URL.trim();
  return '';
}

/** Live on any host once the URL is set; before that, previews only. */
export function isSupportOfferActive(): boolean {
  return isSupportOfferLive() || isPreviewHost();
}
