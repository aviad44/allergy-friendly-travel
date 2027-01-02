import { Link } from "react-router-dom";
import { Wheat } from "lucide-react";

/**
 * Links from a gluten-free city guide to the two gluten-free hub pages
 * (2027-01-02, src/utils/glutenGuide.ts). Plain internal links, no numbers:
 * the hubs compute their counts from live data, and this box must not go
 * stale or claim anything the hub page doesn't show.
 */
export function GlutenFreeHubLinks({ kind }: { kind: "hotel" | "restaurant" }) {
  const hotelsFirst = kind === "hotel";
  const hotels = (
    <li>
      <Link to="/gluten-free-hotels/" className="font-medium text-blue-700 hover:text-blue-900 underline">
        Gluten-free hotels by country
      </Link>
      <span className="text-gray-700">: hotels where guests described the gluten-free options they were given, with the review excerpt.</span>
    </li>
  );
  const hub = (
    <li>
      <Link to="/gluten-free/" className="font-medium text-blue-700 hover:text-blue-900 underline">
        Gluten-free and coeliac travel guides
      </Link>
      <span className="text-gray-700">: every city where our guides list places with a gluten-free guest review.</span>
    </li>
  );
  return (
    <nav aria-labelledby="gf-hub-links" className="rounded-xl border border-amber-200 bg-amber-50/60 p-5">
      <h2 id="gf-hub-links" className="text-lg font-semibold text-amber-900 mb-2">
        <Wheat className="inline h-5 w-5 mr-2 -mt-1" aria-hidden="true" />
        More for gluten-free travel
      </h2>
      <ul className="list-disc pl-5 space-y-1 text-sm">
        {hotelsFirst ? hotels : hub}
        {hotelsFirst ? hub : hotels}
      </ul>
    </nav>
  );
}
