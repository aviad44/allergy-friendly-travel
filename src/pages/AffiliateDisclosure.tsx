import { Link } from 'react-router-dom';
import { MetaManager } from '@/components/MetaManager';
import { HOME_CONTENT } from '@/constants/home';
import { LEGAL } from '@/constants/legal';
import { isAffiliateActive } from '@/utils/bookingAffiliate';
import { isAmazonActive, isSafetyWingActive } from '@/constants/affiliates';

// Affiliate Disclosure (2026-12-31, privacy/legal fix). Linked from the
// short notice shown before the first Booking.com link on each page
// (src/components/legal/AffiliateNotice.tsx) and from the footer.
const AffiliateDisclosure = () => (
  <>
    <MetaManager
      routeKey="/affiliate-disclosure"
      dynamicData={{
        title: `Affiliate Disclosure | ${HOME_CONTENT.navigation.brand}`,
        description: 'How Allergy-Free Travel earns money from affiliate links to Booking.com and other partners, and why it never decides which places we list.',
      }}
    />
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <section className="bg-white p-8 rounded-lg shadow-sm">
        <h1 className="font-display text-3xl sm:text-4xl font-bold mb-6 text-blue-800">Affiliate Disclosure</h1>

        <p className="mb-4">
          {HOME_CONTENT.navigation.brand} is free to use. We pay for it partly through affiliate links: when you click
          one and then book or buy, the partner may pay us a commission. You pay the same price as you would going to
          the partner directly.
        </p>

        <h2 className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700">Our affiliate partners</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          {isAffiliateActive() && (
            <li>Booking.com, through the CJ Affiliate network. Every "Check availability on Booking.com" button is an affiliate link.</li>
          )}
          {isSafetyWingActive() && <li>SafetyWing (travel medical insurance), through its ambassador program.</li>}
          {isAmazonActive() && <li>Amazon. As an Amazon Associate we earn from qualifying purchases.</li>}
        </ul>
        <p className="mb-4">Links to a restaurant's own website, Google Maps and other sources are not affiliate links.</p>

        <h2 className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700">What commissions never change</h2>
        <ul className="list-disc pl-6 mb-4 space-y-1">
          <li>Which hotels and restaurants we list. A place is listed because of what guests wrote about allergies in their reviews, whether or not we earn anything from it.</li>
          <li>The order of the list, and what we quote. We quote guest reviews as they were written, including negative ones.</li>
          <li>Whether a place can handle your allergy. That is for you to check with the place directly, every time.</li>
        </ul>
        <p className="mb-4">No hotel, restaurant or partner pays to be listed or to be described in a certain way.</p>

        <h2 className="font-display text-xl font-semibold mt-8 mb-3 text-blue-700">Tracking when you click</h2>
        <p className="mb-4">
          When you click an affiliate link, the affiliate network and the partner record the referral with their own
          cookies on their own sites, under their privacy policies. Our <Link to="/privacy/" className="text-blue-700 underline">Privacy Policy</Link> explains
          what happens on our side.
        </p>

        <p className="mb-4">
          Questions: <a className="text-blue-700 underline" href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>.
        </p>
      </section>
    </div>
  </>
);

export default AffiliateDisclosure;
