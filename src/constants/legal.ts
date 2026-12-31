// Facts the legal pages (Privacy, Terms, Affiliate Disclosure,
// Accessibility) need and that only the site owner can supply
// (2026-12-31). Every value in square brackets is a placeholder for Aviad,
// with a lawyer where noted. Don't invent a legal name, address, company
// number or retention period here: leave the placeholder until he gives it.

export const LEGAL = {
  /** Who is legally responsible for the site and its data (person or company). */
  controllerName: '[Controller legal name: a person or a registered company, to be completed by the owner]',
  /** Company or business registration number, if the controller is a company. */
  controllerRegistration: '[Company / business number, if any]',
  /** Postal address for legal notices (required in several jurisdictions). */
  controllerAddress: '[Postal address for privacy and legal notices]',
  /** Published on the site already (FAQ, contact error dialog). */
  contactEmail: 'support@allergy-free-travel.com',
  /** EU/UK representative (GDPR Art. 27 / UK GDPR): needed if the controller is outside the EU/UK. Lawyer to confirm. */
  euRepresentative: '[EU and UK representative, if required: lawyer to confirm]',
  /** Date these pages' text was last changed. Update by hand with every real change. */
  privacyUpdated: '[Date, to be set when the owner approves this text]',
  termsUpdated: '[Date, to be set when the owner approves this text]',
  accessibilityUpdated: '[Date, to be set when the owner approves this text]',
  /** Accessibility contact person / coordinator (Israeli regulations ask for one). */
  accessibilityCoordinator: '[Name of the accessibility coordinator]',
  accessibilityPhone: '[Phone number for accessibility requests, if required]',
} as const;
