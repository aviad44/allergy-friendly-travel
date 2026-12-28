import { Link } from "react-router-dom";
import { MetaManager } from "@/components/MetaManager";

// Offer page for the Rome sponsored-box test (owner, 2026-12-28). Linked only
// from the emails Aviad sends to restaurants already listed in the Rome guide;
// noindex and not in the sitemap. The numbers are GA4's, from the weekly
// ga4-report run of 2026-12-27; update them by hand if the offer is reused.
const GUIDE_PATH = "/restaurants/gluten-free-eating-in-rome/";

export default function SponsoredSpotRome() {
  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <MetaManager
        routeKey="/for-restaurants/rome-sponsored"
        dynamicData={{
          title: "Sponsored spot on our Rome gluten-free guide | Allergy-Free Travel",
          description: "A labelled sponsored box at the top of our Rome restaurant guide, for restaurants already listed in it.",
          robots: "noindex, nofollow",
        }}
      />

      <h1 className="font-display text-3xl font-bold text-blue-800 mb-4">
        A sponsored spot on our Rome gluten-free guide
      </h1>
      <p className="text-gray-700 mb-6">
        Our <Link to={GUIDE_PATH} className="text-blue-700 underline">Rome guide</Link> lists restaurants
        that guests with coeliac disease or food allergies wrote about in their reviews. We are offering one
        restaurant at a time a clearly labelled box at the top of that guide.
      </p>

      <h2 className="text-xl font-semibold mb-2">What our readers do</h2>
      <ul className="list-disc pl-5 text-gray-700 mb-6 space-y-1">
        <li>From 28 September to 26 December 2026, readers of the Rome guide clicked through to restaurant websites 32 times.</li>
        <li>Today those clicks are spread across more than 10 restaurants, and no single place gets more than 4.</li>
        <li>The box sits above the list, so it is the first restaurant readers see.</li>
      </ul>

      <h2 className="text-xl font-semibold mb-2">What you get</h2>
      <ul className="list-disc pl-5 text-gray-700 mb-6 space-y-1">
        <li>Your restaurant's name, one or two sentences you write, and a link to your website or booking page.</li>
        <li>A monthly count of the clicks from the box to your site.</li>
        <li>One restaurant at a time, so you are not competing with another sponsor on the page.</li>
      </ul>

      <h2 className="text-xl font-semibold mb-2">Our rules</h2>
      <ul className="list-disc pl-5 text-gray-700 mb-6 space-y-1">
        <li>Only restaurants already in the guide because of guest reviews can take the spot.</li>
        <li>The box is marked "Sponsored". Paying never changes the list, its order or what it says about you.</li>
        <li>Your text can describe your food and your kitchen, but we don't publish promises that a meal is safe.</li>
      </ul>

      <h2 className="text-xl font-semibold mb-2">Price</h2>
      <p className="text-gray-700 mb-6">
        $25 a month, for a first period of 3 months ($75). No automatic renewal: after 3 months we send you the
        click count and you decide whether to continue.
      </p>

      <h2 className="text-xl font-semibold mb-2">How to start</h2>
      <p className="text-gray-700">
        Reply to the email we sent you. We will send a payment link and ask for your text, and the box goes live
        within two days of payment.
      </p>
    </div>
  );
}
