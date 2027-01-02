import React from 'react';
import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { HOME_CONTENT } from '@/constants/home';
import { LEGAL } from '@/constants/legal';
import { openConsentPreferences } from '@/utils/consent';

// Rewritten 2026-12-31 (owner's privacy/legal fix). Facts only the owner
// can give (controller, address, retention periods, date) come from
// src/constants/legal.ts and show as [placeholders] until he fills them in.
// This text needs a lawyer's review before it is relied on: see
// docs/privacy-legal-audit-2026-12.md.
// Keep "Last updated" a fixed date (LEGAL.privacyUpdated): it used to show
// today's date on every visit, which said the policy changed every day.

const H2 = ({ id, children }: { id?: string; children: React.ReactNode }) => (
  <h2 id={id} className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700 scroll-mt-24">{children}</h2>
);

const Privacy = () => {
  return <>
      <MetaManager
        routeKey="/privacy"
        dynamicData={{
          title: `Privacy Policy | ${HOME_CONTENT.navigation.brand}`,
          description: "Who is responsible for your data on Allergy-Free Travel, what we collect, why, how long we keep it, who processes it, and your rights and choices.",
        }}
      />

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        <section className="bg-white p-8 rounded-lg shadow-sm">
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-6 text-blue-800">Privacy Policy</h1>
          <p className="text-gray-600 italic mb-6">Last updated: {LEGAL.privacyUpdated}</p>

          <p className="mb-4">
            This policy explains how {HOME_CONTENT.navigation.brand} (allergy-free-travel.com, "we") handles personal
            information when you use the website, our newsletter, the allergy translation card and our other tools.
          </p>

          <H2 id="controller">1. Who is responsible</H2>
          <ul className="list-disc pl-6 mb-4 space-y-1">
            <li>Controller: {LEGAL.controllerName}, who runs the site as an individual</li>
            {LEGAL.controllerRegistration && <li>Registration number: {LEGAL.controllerRegistration}</li>}
            {LEGAL.controllerAddress && <li>Address: {LEGAL.controllerAddress}</li>}
            <li>Email for privacy requests: <a className="text-blue-700 underline" href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a></li>
            {LEGAL.euRepresentative && <li>Representative in the EU and UK: {LEGAL.euRepresentative}</li>}
          </ul>

          <H2 id="health">2. Allergy information is health information</H2>
          <p className="mb-4">
            Some things you can enter here (the allergies on your translation card, the allergies you tick on a
            review, a message about your allergy) are information about your health. We only collect them when you
            choose to enter them, only to do what you asked for, and we never use them for advertising. Where the law
            requires it, entering them and pressing the button to submit is your explicit consent to that use. You can
            use every guide on the site without telling us anything about your health.
          </p>

          <H2 id="what">3. What we collect, why, and on what legal basis</H2>
          <div className="overflow-x-auto mb-4">
            <table className="w-full text-sm border border-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-2 text-left border-b">What</th>
                  <th className="p-2 text-left border-b">Why</th>
                  <th className="p-2 text-left border-b">Legal basis (EU/UK GDPR)</th>
                </tr>
              </thead>
              <tbody className="align-top">
                <tr>
                  <td className="p-2 border-b">Technical data your browser sends (IP address, browser, page requested), kept in our hosting provider's logs</td>
                  <td className="p-2 border-b">To deliver the site and keep it secure</td>
                  <td className="p-2 border-b">Legitimate interests</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Analytics (Google Analytics 4): pages viewed, approximate location, device, clicks on booking links</td>
                  <td className="p-2 border-b">To learn which guides help travelers</td>
                  <td className="p-2 border-b">Consent (off until you accept)</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Advertising measurement (Meta Pixel): pages viewed after arriving from our Facebook or Instagram ads (never a search results page, whose address holds the allergies you searched for)</td>
                  <td className="p-2 border-b">To measure our ads</td>
                  <td className="p-2 border-b">Consent (off until you accept)</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Newsletter and free PDFs: email address, signup form, the page, destination and ad campaign you signed up from, dates you asked and confirmed</td>
                  <td className="p-2 border-b">To send what you asked for</td>
                  <td className="p-2 border-b">Consent (double opt-in)</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Allergy translation card: the allergies and text you enter; your email if you ask us to email the card</td>
                  <td className="p-2 border-b">To translate the card and send it to you</td>
                  <td className="p-2 border-b">Explicit consent (you enter it and submit)</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Reviews you write: display name, email, allergies you tick, month of visit, rating, text, a one-way hash of your IP address</td>
                  <td className="p-2 border-b">To publish your review after you confirm it, and to limit spam</td>
                  <td className="p-2 border-b">Explicit consent for the allergy details; legitimate interests for the IP hash</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Contact form: your name, email and message</td>
                  <td className="p-2 border-b">To answer you</td>
                  <td className="p-2 border-b">Legitimate interests (answering your message)</td>
                </tr>
                <tr>
                  <td className="p-2 border-b">Hotel questionnaire (for hotels applying for our badge): the hotel's answers and the contact person's details</td>
                  <td className="p-2 border-b">To review the application and contact the hotel</td>
                  <td className="p-2 border-b">Legitimate interests / steps at the hotel's request</td>
                </tr>
                <tr>
                  <td className="p-2">Searches you run on the site (destination, filters)</td>
                  <td className="p-2">To show matching places</td>
                  <td className="p-2">Legitimate interests</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mb-4">
            When we rely on legitimate interests, you can object (see section 8). When we rely on consent, you can
            withdraw it at any time; this doesn't affect what was done before.
          </p>

          <H2 id="cookies">4. Cookies and similar technologies</H2>
          <p className="mb-4">
            Google Analytics and the Meta Pixel are not loaded until you accept them in the banner, and each one is a
            separate choice. If you reject or ignore the banner, neither is loaded. Your browser's Global Privacy
            Control signal is treated as a refusal of advertising tracking. You can change your choice at any time:{" "}
            <button type="button" onClick={openConsentPreferences} className="text-blue-700 underline">open cookie settings</button>.
          </p>
          <ul className="list-disc pl-6 mb-4 space-y-1">
            <li><strong>Necessary (always on):</strong> your consent choice (stored on your device), your stay dates for booking links (kept only for this browser tab), your last search and your display preferences (both on your device only). These are not used for tracking.</li>
            <li><strong>Analytics:</strong> Google Analytics 4 cookies (names starting with _ga), set only after you accept analytics.</li>
            <li><strong>Advertising:</strong> Meta Pixel cookies (_fbp, _fbc), set only after you accept advertising.</li>
          </ul>
          <p className="mb-4">
            Because this site is about food allergies, the pages you visit could suggest that you or someone you travel
            with has an allergy. That is why both tools are off by default. Meta also lets you control how it uses data
            in your Facebook or Instagram ad preferences.
          </p>

          <H2 id="processors">5. Who processes your data for us</H2>
          <p className="mb-2">We use these service providers. Each only gets what it needs for its task:</p>
          <ul className="list-disc pl-6 mb-4 space-y-1">
            <li>Supabase: database and server functions (newsletter list, reviews, questionnaire answers).</li>
            <li>Netlify: website hosting (server logs).</li>
            <li>Resend: sending confirmation emails, the translation card email, review confirmations and welcome emails.</li>
            <li>Kit (ConvertKit): the weekly newsletter, only if you subscribe to it. Kit gets your email address with tags for the page, destination and campaign you signed up from, never the allergies you enter on a translation card or in a search.</li>
            <li>OpenAI: translating the text of your allergy translation card, and answering questions you type into our chat tool, where offered. We don't send your name or email with them, so please don't type them in.</li>
            <li>Google: Google Analytics (only with your consent), Google Places (to look up hotels and restaurants for a destination you search), and Google Fonts (font files load from Google's servers, which see your IP address).</li>
            <li>Meta Platforms: the Meta Pixel (only with your consent).</li>
            <li>Unsplash: photos load from Unsplash's servers, which see your IP address.</li>
          </ul>
          <p className="mb-4">
            When you click a booking link, you leave our site. Booking links go through CJ Affiliate, an affiliate
            network, and then to Booking.com, which use their own cookies to record the referral. Their privacy policies
            apply there; see our <Link to="/affiliate-disclosure/" className="text-blue-700 underline">Affiliate Disclosure</Link>.
          </p>

          <H2 id="transfers">6. International transfers</H2>
          <p className="mb-4">
            Several of these providers are based in, or store data in, the United States and other countries outside
            your own. Where the law requires it, these transfers rely on adequacy decisions or the European Commission's
            standard contractual clauses offered by each provider.
          </p>

          <H2 id="retention">7. How long we keep it</H2>
          <ul className="list-disc pl-6 mb-4 space-y-1">
            <li>Newsletter and PDF signups: until you unsubscribe. Signups never confirmed: until you ask us to delete them. After you unsubscribe we keep only your address as an opt-out record, so we don't email you again; ask us to erase it entirely.</li>
            <li>Reviews: up to 3 years from when you submit them, whether published, declined or never confirmed. Ask us to remove yours sooner at any time.</li>
            <li>Contact messages: up to 1 year after our last reply.</li>
            <li>Hotel questionnaire answers: until the hotel asks us to delete them.</li>
            <li>Allergy card text: we don't store it after the translation; OpenAI's own retention terms apply to what it receives.</li>
            <li>Google Analytics data: for the retention period set in our Google Analytics account.</li>
            <li>Hosting logs: as set by our hosting provider, Netlify.</li>
          </ul>

          <H2 id="rights">8. Your rights</H2>
          <p className="mb-2">Depending on where you live, you can ask us to:</p>
          <ul className="list-disc pl-6 mb-4 space-y-1">
            <li>tell you what personal information we hold about you and give you a copy;</li>
            <li>correct it, or delete it;</li>
            <li>restrict or object to how we use it, including objecting to any use based on legitimate interests;</li>
            <li>give it to you in a portable format;</li>
            <li>withdraw your consent at any time (cookie settings, the unsubscribe link in every email, or by email to us).</li>
          </ul>
          <p className="mb-4">
            Email <a className="text-blue-700 underline" href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
            We answer within one month (EU/UK) or 45 days (US states), and may need to confirm it's you first. You can
            also complain to your data protection authority, for example the one in the EU country where you live, the
            UK Information Commissioner's Office, or Israel's Privacy Protection Authority.
          </p>

          <H2 id="us-states">9. US state privacy rights, including "Do Not Sell or Share"</H2>
          <p className="mb-4">
            We do not sell personal information for money. Allowing the Meta Pixel to measure our ads may count as
            "sharing" personal information for cross-context behavioral advertising under some US state laws, such as
            California's. You can opt out at any time with the "Do Not Sell or Share My Personal Information" link at the
            bottom of every page, which turns advertising tracking off. We honor the Global Privacy Control signal as a
            valid opt-out. We don't treat you differently for using these rights. Allergy information is consumer health
            data under some state laws (for example Washington's My Health My Data Act); we collect it only to do what
            you ask, never share it for advertising, and never sell it.
          </p>

          <H2 id="children">10. Children</H2>
          <p className="mb-4">
            The site is for adults planning travel, including parents planning for a child with allergies. It is not
            meant for children under 16, and we don't knowingly collect personal information from them. If you think a
            child has sent us personal information, email us and we will delete it.
          </p>

          <H2 id="reviews-public">11. What is public</H2>
          <p className="mb-4">
            A review you write is shown publicly with your chosen display name, the allergies you tick, the month of your
            visit, your rating and your text. Your email address is never shown. Only share what you're comfortable
            making public.
          </p>

          <H2 id="security">12. Security</H2>
          <p className="mb-4">
            We use the access controls and encryption our providers offer, and keep access to personal data to what each
            task needs. No system is completely secure, so we can't promise absolute protection.
          </p>

          <H2 id="changes">13. Changes</H2>
          <p className="mb-4">
            When we change this policy we update the date at the top. If a change affects how we use information you
            already gave us, we will tell you before it applies, for example by email to newsletter subscribers.
          </p>

          <p className="mb-2 text-sm text-gray-600">
            See also our <Link to="/terms/" className="text-blue-700 underline">Terms of Use</Link> and{" "}
            <Link to="/accessibility/" className="text-blue-700 underline">Accessibility Statement</Link>.
          </p>
        </section>
      </div>
    </>;
};
export default Privacy;
