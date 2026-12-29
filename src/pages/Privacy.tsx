import React from 'react';
import { MetaManager } from '@/components/MetaManager';
import { HOME_CONTENT } from '@/constants/home';
const Privacy = () => {
  const currentDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  return <>
      <MetaManager 
        routeKey="/privacy"
        dynamicData={{
          title: `Privacy Policy | ${HOME_CONTENT.navigation.brand}`,
          description: "Our privacy policy outlines how we collect, use, and protect your personal information when using our allergy-friendly hotel finding service.",
        }}
      />
      
      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <section className="bg-white p-8 rounded-lg shadow-sm">
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-6 text-blue-800">Privacy Policy</h1>
          <p className="text-gray-600 italic mb-6">Last Updated: {currentDate}</p>

          <p className="mb-6">This Privacy Policy describes how we collect, use, and protect your personal information when you use our website, which helps travelers with food allergies find allergy-friendly hotels.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">1. Information We Collect</h3>
          <p className="mb-4">We may collect the following types of information:</p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li>Basic contact information (e.g., email, if you subscribe or contact us)</li>
            <li>Search preferences (e.g., destinations, allergy types)</li>
            <li>Feedback and reviews you choose to submit</li>
            <li>Usage data collected via cookies or analytics tools (e.g., pages visited, time spent)</li>
          </ul>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">2. How We Use Your Information</h3>
          <p className="mb-4">We use the information we collect to:</p>
          <ul className="list-disc pl-6 mb-6 space-y-2">
            <li>Personalize hotel suggestions and destination content</li>
            <li>Improve website functionality and user experience</li>
            <li>Respond to inquiries or feedback</li>
            <li>Send occasional updates or newsletters (only if you opt in)</li>
          </ul>

          <p className="mb-6">
            <strong>Newsletter.</strong> If you subscribe to our newsletter we store your email address, the
            date you confirmed your subscription and which signup form you used. We only email you after you
            confirm via a link we send you (double opt-in), and every email includes an unsubscribe link. We
            use two providers solely to send these emails on our behalf: Resend for the confirmation email and
            Kit for the newsletter. Kit also stores a label for the signup form you used. Asking for the
            London trip pack adds you to the same newsletter. Asking for the gluten-free hotels PDF gets you
            the PDF and 4 short welcome emails over 9 days, sent by Resend; you join the newsletter (and Kit)
            only if you tick its box. We never sell
            or share your address for marketing by others. Unsubscribed addresses are kept only as an
            opt-out record so we don't email you again; contact us to have it erased entirely.
          </p>

          <p className="mb-6">
            <strong>Reviews of hotels and restaurants.</strong> If you write a review on our guide pages we store
            what you submit: the name you choose to show, your email address, the allergies you select, the
            month of your visit, your rating and your text. Everything except your email address is shown
            publicly with the review, including the allergies you select, so only share what you're comfortable
            making public. We use your email address only to send you the link that confirms your review (sent
            through Resend), and we never show it or add it to the newsletter. We also keep a one-way hash of
            your IP address to limit spam. We read every review before publishing it and may decline reviews.
            Contact us to have your review and email address removed.
          </p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">3. Use of AI (GPT-Based Tools)</h3>
          <p className="mb-6">Our website may include GPT-based chat tools to assist with hotel recommendations. While these tools use your input to generate responses, we do not store personal conversations unless explicitly submitted via a form or email.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">4. Data Sharing</h3>
          <p className="mb-6">We do not sell or rent your personal information. We may share non-identifiable, aggregated data for analytics or improvement purposes. If you click on a booking link, your data will be subject to the third-party site's policies.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">5. Cookies and Tracking Technologies</h3>
          <p className="mb-6">We use cookies and similar technologies to understand user behavior and improve our services, including Google Analytics and the Meta Pixel (Facebook/Instagram). The Meta Pixel helps us measure the performance of our Facebook and Instagram ads and understand which searches on our site lead visitors here from those ads. It does not affect the hotel or restaurant results we show you. You can manage your cookie preferences via your browser settings, and you can control how Meta uses your data through your Facebook ad preferences.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">6. Third-Party Links</h3>
          <p className="mb-6">Our site contains links to third-party platforms, such as hotel booking websites. We are not responsible for their privacy practices. We recommend reviewing their privacy policies before sharing any personal information.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">7. Data Security</h3>
          <p className="mb-6">We implement appropriate technical and organizational measures to protect your personal data. However, no system is entirely secure, and we cannot guarantee absolute protection.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">8. Your Rights</h3>
          <p className="mb-6">You may request to access, correct, or delete your personal data by contacting us. You may also opt out of email communications at any time.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">9. Policy Updates</h3>
          <p className="mb-6">We reserve the right to update this Privacy Policy. Any changes will be posted on this page with the updated date.</p>

          <h3 className="font-display text-xl font-semibold mb-3 text-blue-700">
        </h3>
          <p className="mb-6">
        </p>
        </section>
      </div>
    </>;
};
export default Privacy;