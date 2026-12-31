
import React from 'react';
import { MetaManager } from '@/components/MetaManager';
import { Link } from 'react-router-dom';
import { HOME_CONTENT } from '@/constants/home';
import { LEGAL } from '@/constants/legal';

// Updated 2026-12-31 (privacy/legal fix): fixed date, operator details from
// src/constants/legal.ts, allergy warning, affiliate page link, consumer-law
// carve-out. Needs a lawyer's review: docs/privacy-legal-audit-2026-12.md.

const Terms = () => {
  return (
    <>
      <MetaManager 
        routeKey="/terms"
        dynamicData={{
          title: `Terms of Use | ${HOME_CONTENT.navigation.brand}`,
          description: "Terms of Use for Allergy Free Travel - read our website's terms and conditions.",
        }}
      />
      
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <section className="bg-white p-8 rounded-lg shadow-sm">
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-6 text-blue-800">Terms of Use</h1>
          <p className="text-gray-600 italic mb-6">Last updated: {LEGAL.termsUpdated}</p>
          <p className="mb-6">The Website is operated by {LEGAL.controllerName}{LEGAL.controllerAddress && `, ${LEGAL.controllerAddress}`}{LEGAL.controllerRegistration && ` (${LEGAL.controllerRegistration})`}. Contact: <a className="text-blue-700 underline" href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Important: allergies are your call, every time</h3>
          <p className="mb-6">Listings on the Website are based on what individual guests wrote in public reviews, or on what a business told us. They are not a safety guarantee, a certification or medical advice, and we don't inspect kitchens. Menus, staff and procedures change. Always tell the hotel or restaurant about your allergy before you book and again when you arrive, read ingredient information yourself, carry your prescribed medication, and follow your doctor's advice. In an emergency, call local emergency services.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700 mt-8">General</h3>
          <p className="mb-6">Welcome to {HOME_CONTENT.navigation.brand} ("the Website"), a platform providing information, recommendations, and services in the field of travel tailored to individuals with food allergies. Use of the Website is subject to the terms and conditions detailed below ("Terms of Use"). Please read these terms carefully. By accessing or using the Website, you agree to be bound by these Terms.<br/>
          If you do not agree to these Terms, please do not use the Website.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Purpose of the Website</h3>
          <p className="mb-6">The Website provides information, excerpts of public guest reviews, interactive tools (including AI-based tools) and other content for travelers with food allergies, to help them research where to stay and eat. The final decision, and checking that a place can handle your allergy, are yours.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Disclaimer of Liability</h3>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li>The content on the Website is provided for user convenience and does not constitute medical, nutritional, or legal advice.</li>
            <li>Information is collected from various sources, including users, third-party websites, AI systems, and travel companies, and may contain inaccuracies or errors.</li>
            <li>The Website operators are not responsible for the reliability, accuracy, timeliness, or completeness of the information.</li>
            <li>Use of the Website and its content is at the user's own risk.</li>
          </ul>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Use of Content and Services</h3>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li>Commercial use of the content on the Website is prohibited without prior written permission from the Website operators.</li>
            <li>No content or images may be copied, reproduced, distributed, published, or used in any other way without express permission.</li>
            <li>Users agree not to upload any illegal, harmful, or infringing content to the Website.</li>
          </ul>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Privacy and Data Security</h3>
          <p className="mb-6">How we handle personal information, including the service providers some tools use (for example OpenAI for the translation card), is explained in our <Link to="/privacy/" className="text-blue-700 underline">Privacy Policy</Link>.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Links to External Websites</h3>
          <p className="mb-6">The Website may contain links to third-party websites. We are not responsible for the content, privacy practices, or services of those external sites.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Affiliate Links</h3>
          <p className="mb-6">Some links on the Website, including links to Booking.com and, where shown, to travel insurance providers and Amazon, are affiliate links. If you make a booking or purchase through one of them, we may earn a commission, at no extra cost to you. As an Amazon Associate we earn from qualifying purchases. Affiliate relationships never influence which hotels or restaurants we feature or how we order them: a place is listed because of what guests wrote about allergies in their reviews. Details: <Link to="/affiliate-disclosure/" className="text-blue-700 underline">Affiliate Disclosure</Link>.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Changes to the Terms</h3>
          <p className="mb-6">The Website operators reserve the right to update these Terms at any time at their sole discretion. The latest update date will appear at the top of this page. Continued use of the Website after updates constitutes renewed acceptance of the updated Terms.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">Governing Law and Jurisdiction</h3>
          <p className="mb-6">These Terms, the use of the Website, and any dispute arising therefrom shall be governed exclusively by the laws of the State of Israel, without regard to conflict of law principles of any other jurisdiction.<br/>
          The exclusive jurisdiction for any dispute or claim arising from these Terms or use of the Website shall be the competent courts of Tel Aviv, Israel.<br/>
          The user expressly agrees to this jurisdiction, including if they are a resident or citizen of another country.<br/>
          Nothing in these Terms limits any right you have as a consumer under the mandatory laws of the country where you live, including the right to bring a claim in your own courts where those laws give it. [Lawyer to review this clause and the choice of law and courts above.]</p>
        </section>
      </div>
    </>
  );
};

export default Terms;
