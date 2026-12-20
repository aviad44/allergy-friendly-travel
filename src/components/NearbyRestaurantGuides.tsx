import { Link } from "react-router-dom";
import type { NearbyRestaurantGuide } from "@/utils/guideData";

// Restaurant guides only (conversion rollout, src/data/restaurantGuideConversion.ts):
// 2-3 restaurant guides in the same country or region, each named by its city,
// and a link back to the restaurant guide index.
export function NearbyRestaurantGuides({ guides, city }: { guides: NearbyRestaurantGuide[]; city?: string | null }) {
  return (
    <nav className="border-t pt-8 mb-6" aria-labelledby="nearby-restaurant-guides">
      <h2 id="nearby-restaurant-guides" className="text-lg font-semibold text-blue-800 mb-4">
        {city ? `More restaurant guides near ${city}` : "More restaurant guides"}
      </h2>
      <ul className="space-y-2">
        {guides.map((g) => (
          <li key={g.href}>
            <Link to={g.href} className="text-blue-600 hover:text-blue-800">
              Allergy-friendly restaurants in {g.city}
            </Link>
          </li>
        ))}
        <li>
          <Link to="/restaurants/" className="text-blue-600 hover:text-blue-800 font-medium">
            All allergy-friendly restaurant guides by city →
          </Link>
        </li>
      </ul>
    </nav>
  );
}
