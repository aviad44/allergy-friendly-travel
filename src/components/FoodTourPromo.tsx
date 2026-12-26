import { UtensilsCrossed } from "lucide-react";
import { AFFILIATE_REL } from "@/constants/affiliates";
import { trackGAEvent } from "@/utils/googleAnalytics";
import type { FoodTour } from "@/data/foodTours";

// Food tour box on a restaurant guide, right after the restaurant cards
// (src/data/foodTours.ts). Renders only when the tour has an affiliate link.
export const FoodTourPromo = ({ tour }: { tour: FoodTour }) => (
  <aside
    className="rounded-xl border border-amber-200 bg-amber-50/60 p-5 sm:p-6 mb-10"
    aria-labelledby="food-tour-heading"
  >
    <div className="flex gap-3">
      <UtensilsCrossed className="h-6 w-6 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <h2 id="food-tour-heading" className="text-lg font-semibold mb-1">
          Prefer a guided tasting in {tour.city}?
        </h2>
        <p className="font-medium mb-2">{tour.title}</p>
        <ul className="list-disc pl-5 text-sm text-gray-700 space-y-1 mb-3">
          {tour.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="text-sm text-gray-700 mb-3">{tour.caveat}</p>
        <a
          href={tour.affiliateUrl}
          target="_blank"
          rel={AFFILIATE_REL}
          onClick={() =>
            trackGAEvent("affiliate_click", { partner: "viator", placement: "restaurant-guide-food-tour" })
          }
          className="inline-block rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700"
        >
          See the tour on Viator
        </a>
        <p className="text-xs text-gray-500 mt-2">
          Affiliate link: we may earn a commission if you book, at no extra cost to you.
        </p>
      </div>
    </div>
  </aside>
);
