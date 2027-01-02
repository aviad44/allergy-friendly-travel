// Facts the legal pages (Privacy, Terms, Affiliate Disclosure,
// Accessibility) need and that only the site owner can supply
// (2026-12-31). Every value in square brackets is a placeholder for Aviad,
// with a lawyer where noted. Don't invent a legal name, address, company
// number or retention period here: leave the placeholder until he gives it.

// Filled 2026-12-31 from the owner's answer. An empty string means "not
// given": the pages leave that line out rather than show a blank.
export const LEGAL = {
  /** Who is legally responsible for the site and its data (owner, 2026-12-31: himself, as an individual). */
  controllerName: 'Aviad Beit Halachmi',
  /** Company or business registration number: none given (individual). */
  controllerRegistration: '',
  /** Postal address for legal notices: not given. Lawyer to confirm whether one is required. */
  controllerAddress: '',
  /** Contact for privacy, accessibility and affiliate questions. */
  contactEmail: 'support@allergy-free-travel.com',
  /** EU/UK representative (GDPR Art. 27 / UK GDPR): lawyer to confirm whether one is needed. Empty = not shown. */
  euRepresentative: '',
  /** Date these pages' text was last changed. Update by hand with every real change. */
  privacyUpdated: 'December 31, 2026',
  termsUpdated: 'December 31, 2026',
  accessibilityUpdated: 'December 31, 2026',
  /** Accessibility coordinator (owner, 2026-12-31: himself). */
  accessibilityCoordinator: 'Aviad Beit Halachmi',
  /** Phone for accessibility requests: not given. Empty = not shown. */
  accessibilityPhone: '',
} as const;
