
import { Link } from "react-router-dom";
import { Rocket, ExternalLink, Hotel, Star, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { useEffect, useState } from "react";
import { DESTINATION_IMAGES } from "@/constants/destinations";
import { DESTINATION_OG_IMAGES } from "@/utils/socialSharing";
import { MetaManager } from "@/components/MetaManager";
import { withBookingAffiliate, outboundRel } from "@/utils/bookingAffiliate";
import { AffiliateNotice } from "@/components/legal/AffiliateNotice";
import { useBookingDates } from "@/utils/bookingDates";
import { trackHotelBookingClick } from "@/utils/googleAnalytics";
import { ArticleByline } from "@/components/ArticleByline";

// Date of the last real content change to this page (shown in the byline).
const UPDATED_AT = "2026-12-21";

export default function HotelChains() {
  const imageUrl = DESTINATION_OG_IMAGES['hotel-chains'];
  
  const [heroImageLoaded, setHeroImageLoaded] = useState(false);
  // Re-render the Booking.com links when the visitor picks stay dates.
  useBookingDates();
  
  // Preload hero image
  useEffect(() => {
    const img = new Image();
    img.src = imageUrl;
    img.onload = () => setHeroImageLoaded(true);
  }, [imageUrl]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <MetaManager />

      {/* Hero Image */}
      <div className="relative h-60 sm:h-72 md:h-96 overflow-hidden">
        <img 
          src={imageUrl} 
          alt="Luxurious hotel lobby with comfortable seating and high ceilings" 
          className="w-full h-full object-cover object-center"
          onError={(e) => {
            console.error("Failed to load hotel chains hero image");
            // Fall back to another reliable Pexels image
            (e.target as HTMLImageElement).src = "https://images.pexels.com/photos/261102/pexels-photo-261102.jpeg?auto=compress&cs=tinysrgb&w=1200&h=800&dpr=1";
          }}
          loading="eager"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 to-black/30"></div>
        <div className="absolute inset-0 flex items-center justify-center text-center px-4">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-white max-w-4xl leading-tight">
            🌍 Top Global Hotel Chains with Food Allergy-Friendly Policies
          </h1>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-grow container mx-auto px-4 py-8 md:py-12">
        <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-md p-5 sm:p-8">
          <ArticleByline updatedAt={UPDATED_AT} />
          <div className="prose prose-blue max-w-none">
            {/* Introduction */}
            <p className="text-lg text-gray-700 mb-6">
              Big hotel chains are a common choice for travelers with food allergies, because their brands and booking systems are familiar. This page is a short overview of six global chains and what to ask them, plus real guest reports from hotels of these chains that appear in our city guides.
            </p>

            <aside className="not-prose mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold mb-1">General overview, not a review-based recommendation</p>
              <p>
                Unlike our city guides, this page does not list a chain because of guest reviews. How a hotel handles allergies depends on
                the individual property and its kitchen team, not on the brand. The links below go to each chain's own pages, which are
                mostly about hygiene and cleaning programs rather than food allergies. Always confirm your allergen directly with the
                specific hotel before booking and again on arrival.
              </p>
            </aside>

            <Separator className="my-8" />

            <AffiliateNotice className="mb-6" />

            {/* Hotel Chain Sections */}
            <section className="mb-10">
              <div className="flex items-start gap-4">
                <div className="bg-blue-50 p-3 rounded-full flex-shrink-0">
                  <Hotel className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-display font-bold text-gray-800 mb-2">1. Hyatt Hotels & Resorts</h2>
                  <p className="mb-2"><strong>Notable Programs:</strong> "Food. Thoughtfully Sourced. Carefully Served."</p>
                  <p className="mb-4">Hyatt's food program page is linked below. We don't yet have a guest review from a Hyatt hotel in our guides that mentions a food allergy. Ask the specific property how its kitchen handles your allergen.</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="https://www.hyatt.com/info/food-thoughtfully-sourced-carefully-served?utm_source=allergy-free-travel.com&utm_medium=chatbot&utm_campaign=hotel_recommendation" target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Hyatt Allergy Policy <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                    <span className="text-gray-400">|</span>
                    <a href={withBookingAffiliate("https://www.booking.com/searchresults.html?ss=Hyatt", "hotel-chains")} target="_blank" rel={outboundRel("https://www.booking.com/searchresults.html?ss=Hyatt")} onClick={() => trackHotelBookingClick("Hyatt", "https://www.booking.com/searchresults.html?ss=Hyatt")} className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Book Hyatt <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="my-8" />

            <section className="mb-10">
              <div className="flex items-start gap-4">
                <div className="bg-blue-50 p-3 rounded-full flex-shrink-0">
                  <Hotel className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-display font-bold text-gray-800 mb-2">2. Marriott International</h2>
                  <p className="mb-2"><strong>Brands Include:</strong> Ritz-Carlton, Westin, Sheraton, JW Marriott</p>
                  <p className="mb-4">The Marriott page linked below is about its cleanliness program, not food allergies. We don't yet have a guest review from a Marriott hotel in our guides that mentions a food allergy. Ask the specific property about allergen menus and separate preparation.</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="https://clean.marriott.com/?utm_source=allergy-free-travel.com&utm_medium=chatbot&utm_campaign=hotel_recommendation" target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Marriott Cleanliness & Allergy Info <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                    <span className="text-gray-400">|</span>
                    <a href={withBookingAffiliate("https://www.booking.com/searchresults.html?ss=Marriott", "hotel-chains")} target="_blank" rel={outboundRel("https://www.booking.com/searchresults.html?ss=Marriott")} onClick={() => trackHotelBookingClick("Marriott", "https://www.booking.com/searchresults.html?ss=Marriott")} className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Book Marriott <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="my-8" />

            <section className="mb-10">
              <div className="flex items-start gap-4">
                <div className="bg-blue-50 p-3 rounded-full flex-shrink-0">
                  <Hotel className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-display font-bold text-gray-800 mb-2">3. Four Seasons Hotels & Resorts</h2>
                  <p className="mb-4">The Four Seasons page linked below is about wellness dining. We don't yet have a guest review from a Four Seasons hotel in our guides that mentions a food allergy. Ask the specific property how it prevents cross-contact for your allergen.</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="https://www.fourseasons.com/wellness/?utm_source=allergy-free-travel.com&utm_medium=chatbot&utm_campaign=hotel_recommendation" target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Four Seasons Wellness Dining <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                    <span className="text-gray-400">|</span>
                    <a href={withBookingAffiliate("https://www.booking.com/searchresults.html?ss=Four%20Seasons", "hotel-chains")} target="_blank" rel={outboundRel("https://www.booking.com/searchresults.html?ss=Four%20Seasons")} onClick={() => trackHotelBookingClick("Four Seasons", "https://www.booking.com/searchresults.html?ss=Four%20Seasons")} className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Book Four Seasons <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="my-8" />

            <section className="mb-10">
              <div className="flex items-start gap-4">
                <div className="bg-blue-50 p-3 rounded-full flex-shrink-0">
                  <Hotel className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-display font-bold text-gray-800 mb-2">4. Hilton Hotels & Resorts</h2>
                  <p className="mb-2"><strong>Brands Include:</strong> Waldorf Astoria, Conrad, DoubleTree</p>
                  <p className="mb-4">The Hilton CleanStay page linked below is about cleaning standards, not food allergies.</p>
                  <p className="mb-4"><strong>Guest reports from our guides:</strong> at The Gantry London, Curio Collection by Hilton, a guest with a gluten allergy wrote that staff made them a fresh plate of the buffet items they wanted, to be safe. At Hilton London Angel Islington, a guest wrote that breakfast had suitable options for allergens. Both are in our <Link to="/destinations/london/" className="text-blue-600 hover:text-blue-800 underline">London hotel guide</Link>.</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="https://www.hilton.com/en/hilton-cleanstay/?utm_source=allergy-free-travel.com&utm_medium=chatbot&utm_campaign=hotel_recommendation" target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Hilton CleanStay Program <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                    <span className="text-gray-400">|</span>
                    <a href={withBookingAffiliate("https://www.booking.com/searchresults.html?ss=Hilton", "hotel-chains")} target="_blank" rel={outboundRel("https://www.booking.com/searchresults.html?ss=Hilton")} onClick={() => trackHotelBookingClick("Hilton", "https://www.booking.com/searchresults.html?ss=Hilton")} className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Book Hilton <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="my-8" />

            <section className="mb-10">
              <div className="flex items-start gap-4">
                <div className="bg-blue-50 p-3 rounded-full flex-shrink-0">
                  <Hotel className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-display font-bold text-gray-800 mb-2">5. Accor Hotels</h2>
                  <p className="mb-2"><strong>Brands Include:</strong> Sofitel, Novotel, Fairmont, Pullman</p>
                  <p className="mb-4">The ALLSAFE label linked below is a hygiene program, not a food allergy program.</p>
                  <p className="mb-4"><strong>Guest report from our guides:</strong> at the Mercure Tokyo Hibiya, a guest wrote that the hotel had some gluten-free bread at breakfast. It is in our <Link to="/destinations/exploring-tokyo-food-allergies/" className="text-blue-600 hover:text-blue-800 underline">Tokyo hotel guide</Link>.</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="https://group.accor.com/en/Actualites/2020/06/allsafe-label?utm_source=allergy-free-travel.com&utm_medium=chatbot&utm_campaign=hotel_recommendation" target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Accor ALLSAFE Program <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                    <span className="text-gray-400">|</span>
                    <a href={withBookingAffiliate("https://www.booking.com/searchresults.html?ss=Accor", "hotel-chains")} target="_blank" rel={outboundRel("https://www.booking.com/searchresults.html?ss=Accor")} onClick={() => trackHotelBookingClick("Accor", "https://www.booking.com/searchresults.html?ss=Accor")} className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Book Accor <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="my-8" />

            <section className="mb-10">
              <div className="flex items-start gap-4">
                <div className="bg-blue-50 p-3 rounded-full flex-shrink-0">
                  <Hotel className="h-8 w-8 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-display font-bold text-gray-800 mb-2">6. IHG Hotels & Resorts</h2>
                  <p className="mb-2"><strong>Brands Include:</strong> InterContinental, Kimpton, Holiday Inn</p>
                  <p className="mb-4">The IHG Clean Promise page linked below is about cleaning standards, not food allergies.</p>
                  <p className="mb-4"><strong>Guest reports from our guides:</strong> at ANA InterContinental Tokyo by IHG, a guest wrote that their wife has an allergy and that the hotel treated them fantastically. At Kimpton Shinjuku Tokyo, a gluten-free guest found limited options but wrote that staff were careful to make sure they wouldn't get sick. Both are in our <Link to="/destinations/exploring-tokyo-food-allergies/" className="text-blue-600 hover:text-blue-800 underline">Tokyo hotel guide</Link>.</p>
                  <div className="flex flex-wrap gap-3">
                    <a href="https://www.ihg.com/content/us/en/customer-care/clean-promise?utm_source=allergy-free-travel.com&utm_medium=chatbot&utm_campaign=hotel_recommendation" target="_blank" rel="noopener noreferrer" className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      IHG Clean Promise <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                    <span className="text-gray-400">|</span>
                    <a href={withBookingAffiliate("https://www.booking.com/searchresults.html?ss=IHG", "hotel-chains")} target="_blank" rel={outboundRel("https://www.booking.com/searchresults.html?ss=IHG")} onClick={() => trackHotelBookingClick("IHG", "https://www.booking.com/searchresults.html?ss=IHG")} className="inline-flex items-center text-sm text-blue-600 hover:text-blue-800">
                      Book IHG <ExternalLink className="ml-1 h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            </section>

            <Separator className="my-8" />

            {/* Final Thoughts */}
            <section className="mb-10 bg-blue-50 p-6 rounded-xl">
              <h2 className="text-2xl font-display font-bold text-gray-800 mb-4">🌐 Final Thoughts</h2>
              <p className="mb-4">A chain's name tells you little about how one of its hotels will handle your allergy. Call the specific property ahead to ask how it prepares food for your allergen, and alert staff again on arrival. For hotels with real guest reviews that mention food allergies, see our <Link to="/destinations/" className="text-blue-600 hover:text-blue-800 underline">city guides</Link>.</p>
              <p className="mb-2"><strong>Want personalized allergy-friendly hotel suggestions?</strong></p>
              <div className="bg-white p-4 rounded-lg shadow-sm">
                <Link to="/direct-chat/" className="flex items-center justify-center gap-2 text-blue-600 hover:text-blue-800 font-medium">
                  <span>Try our Allergy-Friendly Hotel Finder</span>
                  <ExternalLink className="h-4 w-4" />
                </Link>
              </div>
            </section>

            {/* Resources */}
            <section className="mb-10">
              <h3 className="text-xl font-display font-bold text-gray-800 mb-4">📌 Resources:</h3>
              <ul className="space-y-2 list-none pl-0">
                <li className="bg-gray-50 p-3 rounded hover:bg-gray-100 transition-colors">
                  <a href="https://celiac.org/about-the-foundation/travel/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-blue-600 hover:text-blue-800">
                    <ExternalLink className="h-4 w-4" />
                    <span>Celiac Disease Foundation Travel Guide</span>
                  </a>
                </li>
                <li className="bg-gray-50 p-3 rounded hover:bg-gray-100 transition-colors">
                  <a href="https://www.foodallergy.org/life-with-food-allergies/food-allergy-safe-travel" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-blue-600 hover:text-blue-800">
                    <ExternalLink className="h-4 w-4" />
                    <span>FARE Travel Tips</span>
                  </a>
                </li>
              </ul>
            </section>

            {/* Search Tool */}
            <section className="mb-10 bg-gradient-to-r from-blue-50 to-teal-50 p-6 rounded-xl">
              <h3 className="text-xl font-display font-bold text-gray-800 mb-4 flex items-center gap-2">
                <Search className="h-5 w-5 text-blue-600" />
                Enter Your Destination:
              </h3>
              <p className="italic mb-4">Use our tool to find personalized allergy-friendly hotels around the world.</p>
              <div className="flex items-center gap-2">
                <Link to="/direct-chat/">
                  <Button className="bg-blue-600 hover:bg-blue-700">
                    Search Allergy-Friendly Hotels
                  </Button>
                </Link>
              </div>
            </section>

            {/* Rating Section */}
            <section className="mt-12 p-6 bg-gray-50 rounded-xl text-center">
              <p className="font-medium mb-3">📝 <strong>Please rate this guide:</strong></p>
              <div className="flex justify-center gap-1">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Star 
                    key={rating}
                    className="h-8 w-8 text-amber-300 hover:text-amber-500 cursor-pointer transition-colors"
                  />
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
