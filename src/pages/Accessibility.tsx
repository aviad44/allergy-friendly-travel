import { MetaManager } from '@/components/MetaManager';
import { HOME_CONTENT } from '@/constants/home';
import { LEGAL } from '@/constants/legal';

// Accessibility Statement (2026-12-31, privacy/legal fix). It claims no
// conformance level we haven't checked: there has been no full independent
// audit. Israeli accessibility regulations (Equal Rights for Persons with
// Disabilities, service accessibility, reg. 35) ask for a coordinator's
// contact details and the statement's date: placeholders in
// src/constants/legal.ts until the owner fills them in. Lawyer/accessibility
// consultant to confirm what the site must meet.
const Accessibility = () => (
  <>
    <MetaManager
      routeKey="/accessibility"
      dynamicData={{
        title: `Accessibility Statement | ${HOME_CONTENT.navigation.brand}`,
        description: 'What Allergy-Free Travel does to make the site accessible, the gaps we know about, and how to ask for help or report a problem.',
      }}
    />
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <section className="bg-white p-8 rounded-lg shadow-sm">
        <h1 className="font-display text-3xl sm:text-4xl font-bold mb-6 text-blue-800">Accessibility Statement</h1>
        <p className="text-gray-600 italic mb-6">Last updated: {LEGAL.accessibilityUpdated}</p>

        <p className="mb-4">
          We want everyone, including people with disabilities, to be able to use {HOME_CONTENT.navigation.brand}. We
          work towards the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA, the level Israeli Standard 5568
          is based on. We have not yet had a full independent accessibility audit, so we don't claim full conformance.
        </p>

        <h2 className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700">What we aim for</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          <li>Headings, lists and labelled links that screen readers can follow.</li>
          <li>Text alternatives for meaningful images.</li>
          <li>Everything usable with a keyboard, including the cookie choices panel.</li>
          <li>Automated accessibility checks (axe) on pages we change.</li>
        </ul>

        <h2 className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700">Known gaps</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          <li>Some older destination pages may have low-contrast text or images without useful descriptions.</li>
          <li>The free PDF guides may not be fully tagged for screen readers. Email us and we'll send the same content as plain text.</li>
          <li>Guest review excerpts and photos come from third parties and are shown as written.</li>
          <li>Booking.com, Google Maps and other sites we link to have their own accessibility.</li>
        </ul>

        <h2 className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700">Ask for help or report a problem</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          <li>Accessibility coordinator: {LEGAL.accessibilityCoordinator}</li>
          <li>Email: <a className="text-blue-700 underline" href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a></li>
          {LEGAL.accessibilityPhone && <li>Phone: {LEGAL.accessibilityPhone}</li>}
        </ul>
        <p className="mb-4">Tell us the page and what went wrong, and we'll reply and fix it or send you the information another way.</p>
      </section>
    </div>
  </>
);

export default Accessibility;
