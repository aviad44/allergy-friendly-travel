import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { trackGAEvent } from "@/utils/googleAnalytics";
import type { GuideCta } from "@/data/guideCtas";

// Call-to-action box placed inside a guide's body (see src/data/guideCtas.ts).
// Same look as AllergyCardPromo (the box already shown on every guide), but
// with room for several buttons, stacked full width on phones.
export const GuideCtaBlock = ({ cta, placement }: { cta: GuideCta; placement: string }) => (
  <aside className="not-prose my-8 bg-primary/5 border border-primary/10 rounded-xl p-4 sm:p-6">
    <div className="flex items-start gap-3 mb-4">
      <MapPin className="hidden sm:block h-7 w-7 text-primary/70 shrink-0 mt-0.5" aria-hidden="true" />
      <div>
        <h2 className="text-lg font-semibold mb-1">{cta.heading}</h2>
        <p className="text-sm text-muted-foreground">{cta.text}</p>
      </div>
    </div>
    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
      {cta.buttons.map((b) => (
        <Link
          key={b.to}
          to={b.to}
          onClick={() => trackGAEvent("guide_cta_click", { placement, destination: b.to })}
          className="px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium text-center hover:bg-primary/90 transition-colors"
        >
          {b.label} →
        </Link>
      ))}
    </div>
  </aside>
);

// The city guide links in a guide's own lists, shown as buttons. Same URL,
// only the look and the label change.
export const GuideCityButton = ({ to, city }: { to: string; city: string }) => (
  <Link
    to={to}
    onClick={() => trackGAEvent("guide_cta_click", { placement: "city-list", destination: to })}
    className="not-prose inline-block mt-2 px-3 py-1.5 bg-primary text-white rounded-lg text-sm font-medium no-underline hover:bg-primary/90 transition-colors"
  >
    See allergy-friendly hotels in {city} →
  </Link>
);
