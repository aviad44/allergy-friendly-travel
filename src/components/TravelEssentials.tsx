import { BedDouble, ShieldPlus, ShoppingBag } from "lucide-react";
import { withBookingAffiliate, isAffiliateActive } from "@/utils/bookingAffiliate";
import {
  AFFILIATE_REL,
  AMAZON_ESSENTIALS,
  SAFETYWING_REFERRAL_URL,
  amazonSearchUrl,
  isAmazonActive,
  isSafetyWingActive,
} from "@/constants/affiliates";
import { trackGAEvent } from "@/utils/googleAnalytics";
import { useBookingDates } from "@/utils/bookingDates";
import { withGuideUtm } from "@/data/restaurantGuideConversion";

// "Plan your trip" box at the end of every auto-generated guide (hotel guides
// via ArticleDetail, restaurant guides via RestaurantDetail). It renders at
// view time, so every article the daily content-pipeline publishes gets it
// automatically, with no change to the stored article text.
//
// Each card only shows when its partner is configured (see
// src/constants/affiliates.ts); with nothing configured the box is hidden.
// Copy stays factual: no claims about any specific product or policy.

interface TravelEssentialsProps {
  city?: string | null;
  // Restaurant guides have no hotel cards, so they get a Booking.com
  // "hotels in {city}" card. Hotel guides already link every hotel to Booking.
  kind: "hotel" | "restaurant";
  // Restaurant guides in the conversion rollout (src/data/restaurantGuideConversion.ts):
  // the SafetyWing link carries utm_source=guide&utm_medium=insurance&utm_campaign=<city>.
  insuranceUtmCity?: string | null;
}

function track(partner: string, kind: string) {
  trackGAEvent("affiliate_click", { partner, placement: `${kind}-guide-essentials` });
}

export const TravelEssentials = ({ city, kind, insuranceUtmCity }: TravelEssentialsProps) => {
  // Stay dates picked anywhere on the site this visit carry into the Booking.com link.
  useBookingDates();
  const showBooking = kind === "restaurant" && !!city && isAffiliateActive();
  const showInsurance = isSafetyWingActive();
  const showAmazon = isAmazonActive();

  if (!showBooking && !showInsurance && !showAmazon) return null;

  // Our UTMs replace SafetyWing's own utm_source/utm_medium; referenceID (the
  // Ambassador referral) is kept as it is.
  const insuranceUrl = insuranceUtmCity
    ? withGuideUtm(SAFETYWING_REFERRAL_URL, "insurance", insuranceUtmCity)
    : SAFETYWING_REFERRAL_URL;

  const bookingUrl = city
    ? withBookingAffiliate(
        `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(city)}`,
        "restaurant-guide",
      )
    : "";

  return (
    <section className="border rounded-xl p-5 sm:p-6 bg-muted/20" aria-labelledby="plan-your-trip">
      <h2 id="plan-your-trip" className="text-lg font-semibold mb-4">
        Plan your trip{city ? ` to ${city}` : ""}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {showBooking && (
          <div className="flex gap-3">
            <BedDouble className="h-6 w-6 text-primary/70 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="font-medium">Where to stay in {city}</h3>
              <p className="text-sm text-muted-foreground mb-1">
                Compare hotels and filter by kitchen, breakfast and cancellation policy.
              </p>
              <a
                href={bookingUrl}
                target="_blank"
                rel={AFFILIATE_REL}
                onClick={() => track("booking", kind)}
                className="text-sm font-medium text-blue-600 hover:text-blue-800"
              >
                See hotels on Booking.com →
              </a>
            </div>
          </div>
        )}

        {showInsurance && (
          <div className="flex gap-3">
            <ShieldPlus className="h-6 w-6 text-primary/70 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="font-medium">Travel medical insurance</h3>
              <p className="text-sm text-muted-foreground mb-1">
                An emergency room visit abroad can be expensive. Read the policy wording on
                pre-existing conditions before you buy, since a known allergy may count as one.
              </p>
              <a
                href={insuranceUrl}
                target="_blank"
                rel={AFFILIATE_REL}
                onClick={() => track("safetywing", kind)}
                className="text-sm font-medium text-blue-600 hover:text-blue-800"
              >
                Get a quote from SafetyWing →
              </a>
            </div>
          </div>
        )}

        {showAmazon && (
          <div className="flex gap-3">
            <ShoppingBag className="h-6 w-6 text-primary/70 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="font-medium">Pack your allergy kit</h3>
              <ul className="text-sm space-y-1">
                {AMAZON_ESSENTIALS.map((item) => (
                  <li key={item.query}>
                    <a
                      href={amazonSearchUrl(item.query)}
                      target="_blank"
                      rel={AFFILIATE_REL}
                      onClick={() => track("amazon", kind)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      {item.label} on Amazon →
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-4">
        These are affiliate links: if you buy through them we may earn a commission, at no extra
        cost to you. It never affects which hotels or restaurants we feature.
        {showAmazon && " As an Amazon Associate we earn from qualifying purchases."}
      </p>
    </section>
  );
};
