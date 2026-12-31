// Cookie / tracking consent (2026-12-31, owner's privacy/legal fix).
//
// GA4 and the Meta Pixel are NOT loaded until the visitor chooses. The
// loader lives in index.html (it has to run before React); this module is
// the React side: it reads and writes the stored choice and asks index.html
// to apply it. Both sides use the same storage key and shape, so keep them
// in sync with the inline script in index.html.
//
// Categories:
//   analytics -> Google Analytics 4 (measurement only)
//   ads       -> Meta Pixel (Facebook/Instagram ad measurement). Under US
//                state laws (e.g. California) this counts as "sharing" for
//                cross-context behavioral advertising, so it is also what
//                "Do Not Sell or Share My Personal Information" turns off.
//
// A browser Global Privacy Control signal (navigator.globalPrivacyControl)
// always keeps `ads` off, whatever is stored.

export const CONSENT_STORAGE_KEY = 'aft_consent_v1';
/** Fired on window by the footer links to reopen the preferences dialog. */
export const OPEN_CONSENT_EVENT = 'aft:open-consent';

export type ConsentChoice = {
  v: 1;
  analytics: boolean;
  ads: boolean;
  /** ISO time the visitor made this choice. */
  at: string;
};

declare global {
  interface Window {
    aftApplyConsent?: (choice: ConsentChoice) => void;
  }
  interface Navigator {
    globalPrivacyControl?: boolean;
  }
}

export function hasGlobalPrivacyControl(): boolean {
  try {
    return typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true;
  } catch {
    return false;
  }
}

export function readConsent(): ConsentChoice | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.v !== 1) return null;
    return {
      v: 1,
      analytics: parsed.analytics === true,
      ads: parsed.ads === true && !hasGlobalPrivacyControl(),
      at: typeof parsed.at === 'string' ? parsed.at : '',
    };
  } catch {
    return null;
  }
}

export function saveConsent(analytics: boolean, ads: boolean): ConsentChoice {
  const choice: ConsentChoice = {
    v: 1,
    analytics,
    ads: ads && !hasGlobalPrivacyControl(),
    at: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Storage blocked: the choice still applies to this page view.
  }
  try {
    window.aftApplyConsent?.(choice);
  } catch {
    // Tracking must never break the page.
  }
  return choice;
}

export function openConsentPreferences() {
  try {
    window.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
  } catch {
    // Old browsers: nothing to do.
  }
}
