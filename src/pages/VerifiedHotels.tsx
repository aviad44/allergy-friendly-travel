import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { MetaManager } from "@/components/MetaManager";
import { BADGE_ALLERGENS, BADGE_DISCLAIMER, LEVEL_NAMES, callHotelBadge } from "@/lib/hotelBadge";
import { bookingUrlForHotel, outboundRel, withBookingAffiliate } from "@/utils/bookingAffiliate";
import { trackHotelBookingClick } from "@/utils/googleAnalytics";

interface Badge {
  slug: string;
  name: string;
  city: string | null;
  country: string | null;
  level: number;
  allergens: string[];
  valid_until: string;
  website_url: string;
  booking_url: string | null;
}

const ALLERGEN_LABEL: Record<string, string> = Object.fromEntries(BADGE_ALLERGENS.map((a) => [a.id, a.label]));

/**
 * Every hotel with a current badge, by destination. Each hotel has an anchor
 * (#<badge_slug>) that the badge on the hotel's own website links to.
 */
export default function VerifiedHotels() {
  const [badges, setBadges] = useState<Badge[] | null>(null);

  useEffect(() => {
    callHotelBadge({ action: "list" }).then((r) => {
      setBadges(r.ok && Array.isArray(r.badges) ? (r.badges as Badge[]) : []);
    });
  }, []);

  useEffect(() => {
    // Scroll to the hotel the visitor came from once the list has rendered.
    if (!badges?.length || !window.location.hash) return;
    const el = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [badges]);

  const byPlace = useMemo(() => {
    const groups = new Map<string, Badge[]>();
    for (const b of badges ?? []) {
      const key = [b.city, b.country].filter(Boolean).join(", ") || "Other";
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [badges]);

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      <MetaManager routeKey="/verified" />
      <header className="mb-8">
        <h1 className="font-display text-3xl md:text-4xl font-bold mb-4">Hotels with an Allergy Free Travel badge</h1>
        <p className="text-lg text-muted-foreground">
          These hotels answered our food allergy questionnaire about kitchen practices, labeling and staff training, and
          confirmed their answers. Each badge is valid for 12 months.
        </p>
        <p className="mt-3 text-sm text-muted-foreground">{BADGE_DISCLAIMER}</p>
      </header>

      {badges === null && <p className="text-muted-foreground">Loading hotels…</p>}

      {badges !== null && badges.length === 0 && (
        <p className="text-muted-foreground">
          We're reviewing the first hotels now. In the meantime, see our{" "}
          <Link to="/destinations/" className="underline">destination guides</Link>.
        </p>
      )}

      {byPlace.map(([place, list]) => (
        <section key={place} className="mb-10">
          <h2 className="text-2xl font-semibold mb-4">{place}</h2>
          <ul className="space-y-4">
            {list.map((b) => {
              const target = bookingUrlForHotel(b.name, [b.city, b.country].filter(Boolean).join(", "), b.booking_url);
              return (
                <li key={b.slug} id={b.slug} className="rounded-lg border p-4 scroll-mt-24">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="h-6 w-6 text-teal-600 shrink-0 mt-1" aria-hidden="true" />
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold">{b.name}</h3>
                      <p className="text-sm font-medium text-teal-700">{LEVEL_NAMES[b.level]}</p>
                      {b.allergens.length > 0 && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          Fully supported, as reported by the hotel: {b.allergens.map((a) => ALLERGEN_LABEL[a] ?? a).join(", ")}
                        </p>
                      )}
                      <a
                        href={withBookingAffiliate(target, "verified-badge")}
                        target="_blank"
                        rel={outboundRel(target)}
                        onClick={() => trackHotelBookingClick(b.name, target)}
                        className="mt-2 inline-flex items-center gap-1 text-primary hover:underline font-medium"
                      >
                        Check availability on Booking.com
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <aside className="mt-12 rounded-xl bg-muted/50 p-6">
        <h2 className="text-xl font-semibold mb-2">Run a hotel?</h2>
        <p className="text-muted-foreground mb-3">
          Answer our free 10-minute questionnaire and show allergy travelers how you look after them.
        </p>
        <Link to="/get-the-badge/" className="font-medium text-primary underline">Get the badge</Link>
      </aside>
    </div>
  );
}
