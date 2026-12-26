import { ExternalLink } from "lucide-react";
import { trackHotelBookingClick, trackRestaurantClick } from "@/utils/googleAnalytics";
import {
  withBookingAffiliate,
  withBookingAffiliateNoDates,
  outboundRel,
  bookingUrlForHotel,
} from "@/utils/bookingAffiliate";
import { useBookingDates } from "@/utils/bookingDates";

// "At a glance" table at the top of every hotel and restaurant guide
// (2026-12-21, owner-approved). One row per place listed on the page, with
// the same tags as its card below (src/utils/venueEvidence.ts, built only
// from the guest review excerpt quoted on that card) and the same exit link.
// Nothing here is new information: it restates the cards in a form people
// can scan and AI answer engines / agents can lift as a table.
//
// Hotel rows also carry data-agent-* attributes. scripts/prerender.mjs reads
// them from the rendered page to build /hotels.json and /hotels.txt (the
// hotels feed for AI agents), so the feed always matches what the page
// shows, and strips the long excerpt attribute before saving the HTML.

export interface SummaryRow {
  id?: string;
  name: string;
  city?: string | null;
  country?: string | null;
  address?: string;
  /** Tag strings exactly as the card shows them ("✅ Gluten-free options reported"). */
  features: string[];
  /** The guest review excerpt quoted on the card. Feed only, never shown here. */
  quote?: string;
  /** A second excerpt on the card that reports a problem. Feed only. */
  warningQuote?: string;
  /** The quoted review names a food allergy, celiac or allergen (venueEvidence.pickReviews). Feed only lists these. */
  evidence?: boolean;
  /** Hotel: stored Booking.com URL (or none). Restaurant: its website. */
  link?: string;
}

interface Props {
  kind: "hotel" | "restaurant";
  rows: SummaryRow[];
  placeName: string;
  guideUrl: string;
  guideTitle: string;
}

const toHttpUrl = (url?: string): string => {
  const trimmed = (url || "").trim();
  if (!trimmed || trimmed === "#") return "";
  try {
    return new URL(/^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`).toString();
  } catch {
    return "";
  }
};

const cleanName = (name: string) => name.replace(/★+$/, "").trim();

export const GuideSummaryTable = ({ kind, rows, placeName, guideUrl, guideTitle }: Props) => {
  // Re-render the Booking.com links when the visitor picks stay dates.
  useBookingDates();
  if (rows.length === 0) return null;
  const isHotel = kind === "hotel";
  // The Area column only when the guide spans several cities (Swiss Alps,
  // Crete...); on a one-city guide it would repeat the heading on every row
  // and push the Book link off a phone screen.
  const showArea = new Set(rows.map((r) => (r.city || "").trim().toLowerCase()).filter(Boolean)).size > 1;
  const noun = isHotel ? (rows.length === 1 ? "hotel" : "hotels") : (rows.length === 1 ? "restaurant" : "restaurants");

  return (
    <section
      className="mb-10"
      aria-labelledby="guide-summary-heading"
      data-agent-table={kind}
      data-agent-guide-url={guideUrl}
      data-agent-guide-title={guideTitle}
    >
      <h2 id="guide-summary-heading" className="text-xl sm:text-2xl font-display font-semibold mb-2">
        At a glance: {rows.length} {noun} in {placeName}
      </h2>
      <p className="text-sm text-muted-foreground mb-3">
        What guests reported comes only from the review quoted on each {isHotel ? "hotel" : "restaurant"}'s card
        below. Read the review, and confirm your allergy needs directly before you book.
      </p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-primary/5 text-left">
            <tr>
              <th scope="col" className="px-3 py-2 font-semibold">{isHotel ? "Hotel" : "Restaurant"}</th>
              {showArea && <th scope="col" className="px-3 py-2 font-semibold">Area</th>}
              <th scope="col" className="px-3 py-2 font-semibold">What guests reported</th>
              <th scope="col" className="px-3 py-2 font-semibold">{isHotel ? "Book" : "Website"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const name = cleanName(row.name);
              const target = isHotel ? bookingUrlForHotel(name, row.address, row.link) : toHttpUrl(row.link);
              const agentAttrs = isHotel
                ? {
                    "data-agent-name": name,
                    "data-agent-city": row.city || "",
                    "data-agent-country": row.country || "",
                    "data-agent-address": row.address || "",
                    "data-agent-tags": JSON.stringify(row.features),
                    "data-agent-excerpt": row.quote || "",
                    "data-agent-warning-excerpt": row.warningQuote || "",
                    "data-agent-evidence": row.evidence ? "true" : "false",
                    "data-agent-booking": withBookingAffiliateNoDates(target, "agent"),
                  }
                : {
                    // Read by scripts/prerender.mjs for the trip pack PDF and
                    // removed before the page is saved.
                    "data-agent-name": name,
                    "data-agent-address": row.address || "",
                    "data-agent-excerpt": row.quote || "",
                    "data-agent-warning-excerpt": row.warningQuote || "",
                  };
              return (
                <tr key={row.id || i} className="border-t align-top" {...agentAttrs}>
                  <th scope="row" className="px-3 py-2 text-left font-medium">{name}</th>
                  {showArea && <td className="px-3 py-2 text-muted-foreground">{row.city || ""}</td>}
                  <td className="px-3 py-2">
                    {row.features.length > 0 ? (
                      <ul className="space-y-0.5">
                        {row.features.map((f, j) => (
                          <li key={j} className={f.startsWith("⚠️") ? "text-amber-900 font-medium" : ""}>{f}</li>
                        ))}
                      </ul>
                    ) : null}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {target ? (
                      <a
                        href={isHotel ? withBookingAffiliate(target, "guide-table") : target}
                        target="_blank"
                        rel={outboundRel(target)}
                        onClick={() => (isHotel ? trackHotelBookingClick(name, target) : trackRestaurantClick(name, target))}
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 underline"
                      >
                        {isHotel ? "Booking.com" : "Website"}
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
