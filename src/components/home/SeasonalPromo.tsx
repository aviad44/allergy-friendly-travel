import { Link } from "react-router-dom";
import { trackGAEvent } from "@/utils/googleAnalytics";

// Seasonal link on the home page (2026-12-26, owner request). Most Facebook
// ad visitors land on the home page, so this is where a dated page gets seen
// in the few days it matters. Each season shows between its dates and hides
// itself after; add the next season here when its page exists.
const SEASONS = [
  {
    id: "nye",
    from: "2026-12-01T00:00:00Z",
    until: "2027-01-06T23:59:59Z",
    to: "/destinations/new-years-eve-food-allergies/?ref=home-nye",
    label: "New Year's Eve trips",
    heading: "Going away for New Year's Eve with a food allergy?",
    text: "15 popular New Year cities with guest-reviewed hotels and restaurants, and the holiday foods to ask about →",
  },
  {
    // 2026-12-29: the Valentine's hotels page (src/data/valentinesHotels.ts).
    id: "valentines",
    from: "2027-01-07T00:00:00Z",
    until: "2027-02-14T23:59:59Z",
    to: "/destinations/valentines-day-allergy-friendly-hotels/?ref=home-valentines",
    label: "Valentine's Day trips",
    heading: "A Valentine's trip when one of you has a food allergy?",
    text: "Hotels where a guest described how their partner's allergy or coeliac disease was handled, in their own words →",
  },
];

export const SeasonalPromo = () => {
  const now = Date.now();
  const season = SEASONS.find((s) => now >= Date.parse(s.from) && now <= Date.parse(s.until));
  if (!season) return null;
  return (
    <section aria-label={season.label} className="px-4 pt-6 sm:pt-8 w-full">
      <div className="container mx-auto max-w-3xl">
        <Link
          to={season.to}
          onClick={() => trackGAEvent("guide_cta_click", { placement: "home_seasonal", destination: season.to })}
          className="block rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 hover:bg-primary/10 transition-colors"
        >
          <p className="font-semibold text-blue-900">{season.heading}</p>
          <p className="text-sm text-muted-foreground mt-1">{season.text}</p>
        </Link>
      </div>
    </section>
  );
};
