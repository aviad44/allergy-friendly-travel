// "Support the project" pilot (owner, 2027-01-02): a voluntary one-time
// contribution offered after a visitor has downloaded the free allergy card.
// Three fixed amounts, $5 highlighted as the default (owner, 2027-01-02).
// Provider: PayPal payment links, one link per amount.
// docs/support-offer-pilot.md has the plan, the provider comparison and the
// stop/continue rules.
//
// Every `url` is EMPTY until the owner has created the hosted PayPal page for
// that amount himself. The offer renders on the production site only once
// the $5 link is set; an amount with no link is left out. Before that it
// shows only on PR previews and local dev, with placeholder buttons (or the
// sandbox links below), so the design can be reviewed. To stop the pilot at
// any time, set the $5 url back to ''.
//
// Each link goes to the provider's own secure page. Nothing about the card
// (allergies, language, the card itself) is ever added to it.
export type SupportTier = {
  /** Whole dollars; also the GA4 `amount_tier` value. */
  amount: 5 | 10 | 20;
  /** Live PayPal payment link for this amount. */
  url: string;
  /** PayPal sandbox link, used on PR previews and local dev only. */
  sandboxUrl: string;
};

export const SUPPORT_TIERS: SupportTier[] = [
  { amount: 5, url: '', sandboxUrl: '' },
  { amount: 10, url: '', sandboxUrl: '' },
  { amount: 20, url: '', sandboxUrl: '' },
];

/** The highlighted default; the offer is live only when this one has a link. */
export const SUPPORT_DEFAULT_AMOUNT = 5;

/** Netlify PR previews (pr-<n>--<site>.netlify.app) and local dev. */
export function isPreviewHost(hostname: string = typeof window !== 'undefined' ? window.location.hostname : ''): boolean {
  return /^pr-\d+--.*\.netlify\.app$/.test(hostname) || hostname === 'localhost' || hostname === '127.0.0.1';
}

/**
 * The link must be the provider's own https page: PayPal, Ko-fi or Buy Me a
 * Coffee (docs/support-offer-pilot.md), with no query string, so nothing
 * about the visitor or the card can ride along. Anything else keeps the
 * amount off.
 */
const PROVIDER_HOSTS = ['paypal.com', 'www.paypal.com', 'ko-fi.com', 'buymeacoffee.com', 'www.buymeacoffee.com'];
function isCleanHttps(url: string, hosts: string[]): boolean {
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' && hosts.includes(u.hostname) && !u.search && !u.username && !u.password;
  } catch {
    return false;
  }
}
export function isAllowedSupportUrl(url: string): boolean {
  return isCleanHttps(url, PROVIDER_HOSTS);
}
export function isAllowedSandboxUrl(url: string): boolean {
  return isCleanHttps(url, ['www.sandbox.paypal.com']);
}

export function isSupportOfferLive(tiers: SupportTier[] = SUPPORT_TIERS): boolean {
  return tiers.some((t) => t.amount === SUPPORT_DEFAULT_AMOUNT && isAllowedSupportUrl(t.url));
}

/** Live on any host once the $5 link is set; before that, previews only. */
export function isSupportOfferActive(): boolean {
  return isSupportOfferLive() || isPreviewHost();
}

/**
 * The amounts to show and the link each button opens. Live: only amounts
 * with an allowed link. Preview (before going live): every amount, with its
 * sandbox link if set, else '' (placeholder button).
 */
export function supportOfferButtons(
  tiers: SupportTier[] = SUPPORT_TIERS,
  preview: boolean = isPreviewHost(),
): { amount: number; href: string }[] {
  if (isSupportOfferLive(tiers)) {
    return tiers.filter((t) => isAllowedSupportUrl(t.url)).map((t) => ({ amount: t.amount, href: t.url.trim() }));
  }
  if (!preview) return [];
  return tiers.map((t) => ({ amount: t.amount, href: isAllowedSandboxUrl(t.sandboxUrl) ? t.sandboxUrl.trim() : '' }));
}
