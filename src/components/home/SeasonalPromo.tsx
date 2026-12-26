import { Link } from "react-router-dom";
import { trackGAEvent } from "@/utils/googleAnalytics";

// Seasonal link on the home page (2026-12-26, owner request). Most Facebook
// ad visitors land on the home page, so this is where a dated page gets seen
// in the few days it matters. Hides itself after SHOW_UNTIL; remove or reuse
// it for the next season.
const SHOW_UNTIL = "2027-01-06T23:59:59Z";
const TO = "/destinations/new-years-eve-food-allergies/?ref=home-nye";

export const SeasonalPromo = () => {
  if (Date.now() > Date.parse(SHOW_UNTIL)) return null;
  return (
    <section aria-label="New Year's Eve trips" className="px-4 pt-6 sm:pt-8 w-full">
      <div className="container mx-auto max-w-3xl">
        <Link
          to={TO}
          onClick={() => trackGAEvent("guide_cta_click", { placement: "home_seasonal", destination: TO })}
          className="block rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 hover:bg-primary/10 transition-colors"
        >
          <p className="font-semibold text-blue-900">Going away for New Year's Eve with a food allergy?</p>
          <p className="text-sm text-muted-foreground mt-1">
            15 popular New Year cities with guest-reviewed hotels and restaurants, and the holiday foods to ask about →
          </p>
        </Link>
      </div>
    </section>
  );
};
