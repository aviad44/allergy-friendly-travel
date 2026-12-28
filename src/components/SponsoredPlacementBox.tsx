import { trackRestaurantClick } from "@/utils/googleAnalytics";
import type { SponsoredPlacement } from "@/data/sponsoredPlacements";

// The paid box on a restaurant guide (src/data/sponsoredPlacements.ts). Kept
// visibly apart from the guest-review list, and says so in its own words.
export default function SponsoredPlacementBox({ placement }: { placement: SponsoredPlacement }) {
  return (
    <aside
      aria-label="Sponsored"
      className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 sm:p-5"
      data-nosnippet
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-amber-800 mb-1">Sponsored</p>
      <p className="font-semibold text-gray-900">{placement.restaurantName}</p>
      <p className="text-sm text-gray-700 mt-1">{placement.text}</p>
      <a
        href={placement.url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        onClick={() => trackRestaurantClick(placement.restaurantName, placement.url, "sponsored")}
        className="mt-3 inline-block text-sm font-medium text-blue-700 hover:text-blue-900 underline"
      >
        Visit {placement.restaurantName}
      </a>
      <p className="text-xs text-gray-500 mt-3">
        Paid placement. The restaurant wrote this text. Our list below is based on guest reviews and is not
        affected by payment. Always confirm your allergy with the restaurant.
      </p>
    </aside>
  );
}
