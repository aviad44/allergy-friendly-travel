import { Link } from "react-router-dom";
import { Map } from "lucide-react";
import { trackGAEvent } from "@/utils/googleAnalytics";

// The pilot's one entry point on the site (owner: one link from the Rome
// guide, no paid campaign). `?ref=rome-guide` is stored with a request as its
// source, and the click is counted in GA4 as `trip_pilot_click` (placement
// only, no personal data), so entries from the guide can be measured without
// a dashboard.
export const RomePilotPromo = () => (
  <div className="rounded-xl border border-teal-200 bg-teal-50 p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
    <Map className="h-8 w-8 text-teal-700 shrink-0" aria-hidden="true" />
    <div className="flex-1">
      <h2 className="text-lg font-semibold mb-1">Planning Rome with celiac disease?</h2>
      <p className="text-sm text-muted-foreground">
        Pilot: a personal shortlist of 3 hotels and 6+ restaurants with the guest reports behind each one, for $19. Asking is
        free.
      </p>
    </div>
    <Link
      to="/trip-planning/?ref=rome-guide"
      onClick={() => trackGAEvent("trip_pilot_click", { placement: "rome-guide" })}
      className="shrink-0 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors whitespace-nowrap"
    >
      See the pilot →
    </Link>
  </div>
);
