import { Link } from "react-router-dom";
import { AlertTriangle, CalendarDays, Hotel, MapPin, Phone, Printer, Quote, UtensilsCrossed, Languages, ListChecks, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { outboundRel, withBookingAffiliate } from "@/utils/bookingAffiliate";
import { TRIP_PLAN_DISCLAIMER, type PlanPlace, type TripPlan } from "@/lib/tripPlan";

// Renders a trip plan. Used by the public sample (/trip-planning/sample-rome/)
// and by delivered plans (/trip-planning/plan/?token=...), so a traveler gets
// exactly what the sample shows. Print-friendly: "Save as PDF" uses the
// browser's print dialog.

function PlaceCard({ place, kind, placement }: { place: PlanPlace; kind: "hotel" | "restaurant"; placement: string }) {
  const booking = place.bookingUrl ? withBookingAffiliate(place.bookingUrl, placement) : null;
  return (
    <article className="rounded-xl border p-5 break-inside-avoid" id={`${kind}-${place.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>
      <h3 className="text-lg font-semibold">{place.name}</h3>
      <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {place.address}
          {place.area ? ` · ${place.area}` : ""}
        </span>
      </p>
      <p className="mt-3">{place.why}</p>
      {place.quotes.map((q, i) => (
        <blockquote key={i} className="mt-3 border-l-4 border-teal-500 bg-teal-50/60 px-4 py-2 text-sm italic">
          <Quote className="mb-1 h-3 w-3 text-teal-700" aria-hidden="true" />
          "{q.text}"
          <footer className="mt-1 not-italic text-xs text-muted-foreground">
            <a href={q.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
              {q.source}
            </a>
          </footer>
        </blockquote>
      ))}
      {place.notConfirmed && (
        <p className="mt-3 text-sm">
          <span className="font-medium">What this report doesn't confirm: </span>
          <span className="text-muted-foreground">{place.notConfirmed}</span>
        </p>
      )}
      {place.warnings && (
        <div className="mt-3 text-sm">
          <p className="flex items-center gap-1 font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" /> Warnings from other guests
          </p>
          {place.warnings.length === 0 ? (
            <p className="text-muted-foreground">None in the reviews we have for this place.</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {place.warnings.map((w, i) => (
                <li key={i} className="rounded border border-amber-200 bg-amber-50 px-3 py-1">
                  "{w.text}"{" "}
                  <a href={w.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs underline">
                    {w.source}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {place.askBeforeBooking && place.askBeforeBooking.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-medium">Ask them before you book:</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {place.askBeforeBooking.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-3 text-sm print:hidden">
        {booking && (
          <a href={booking} target="_blank" rel={outboundRel(booking)} className="font-medium text-primary underline">
            Check prices on Booking.com
          </a>
        )}
        {place.mapsUrl && (
          <a href={place.mapsUrl} target="_blank" rel="noopener noreferrer" className="underline">
            Open in Google Maps
          </a>
        )}
      </div>
    </article>
  );
}

export function TripPlanView({ plan, placement }: { plan: TripPlan; placement: string }) {
  const hasBooking = plan.hotels.some((h) => h.bookingUrl);
  return (
    <div id="trip-plan" className="space-y-12">
      <section>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-wide text-teal-700">
              {plan.destination}, {plan.country}
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold">{plan.title}</h1>
          </div>
          <Button variant="outline" onClick={() => window.print()} className="print:hidden">
            <Printer className="mr-2 h-4 w-4" aria-hidden="true" /> Save as PDF
          </Button>
        </div>
        <dl className="mt-6 grid gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-lg border p-3">
            <dt className="font-medium">Who</dt>
            <dd className="text-muted-foreground">{plan.travelers}</dd>
          </div>
          <div className="rounded-lg border p-3">
            <dt className="font-medium">When</dt>
            <dd className="text-muted-foreground">{plan.dates}</dd>
          </div>
          <div className="rounded-lg border p-3">
            <dt className="font-medium">Allergies</dt>
            <dd className="text-muted-foreground">{plan.allergens.join(", ")}</dd>
          </div>
        </dl>
        <p className="mt-6 text-lg">{plan.summary}</p>
        <p className="mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm">{TRIP_PLAN_DISCLAIMER}</p>
      </section>

      <section>
        <h2 className="mb-4 flex items-center gap-2 text-2xl font-semibold">
          <Hotel className="h-6 w-6 text-teal-600" aria-hidden="true" /> Where to stay
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {plan.hotels.map((h) => (
            <PlaceCard key={h.name} place={h} kind="hotel" placement={placement} />
          ))}
        </div>
        {hasBooking && (
          <p className="mt-3 text-xs text-muted-foreground">
            Booking.com links are affiliate links: if you book through them we may earn a commission, at no extra cost
            to you. It never affects which hotels we recommend.
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-4 flex items-center gap-2 text-2xl font-semibold">
          <UtensilsCrossed className="h-6 w-6 text-teal-600" aria-hidden="true" /> Where to eat
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {plan.restaurants.map((r) => (
            <PlaceCard key={r.name} place={r} kind="restaurant" placement={placement} />
          ))}
        </div>
      </section>

      {plan.venueReplies && plan.venueReplies.length > 0 && (
        <section>
          <h2 className="mb-4 flex items-center gap-2 text-2xl font-semibold">
            <MessageSquare className="h-6 w-6 text-teal-600" aria-hidden="true" /> What the venues told us
          </h2>
          <ul className="space-y-3">
            {plan.venueReplies.map((v) => (
              <li key={v.place + v.date} className="rounded-lg border p-4 text-sm">
                <p className="font-medium">
                  {v.place} <span className="font-normal text-muted-foreground">({v.date})</span>
                </p>
                <p className="mt-1 italic">"{v.reply}"</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan.days.length > 0 && (
        <section className={plan.daysIncluded === false ? "rounded-xl border-2 border-dashed border-gray-300 p-5" : undefined}>
          <h2 className="mb-4 flex items-center gap-2 text-2xl font-semibold">
            <CalendarDays className="h-6 w-6 text-teal-600" aria-hidden="true" /> Day by day
          </h2>
          {plan.daysIncluded === false && (
            <p className="mb-4 rounded-lg bg-gray-100 p-3 text-sm font-medium">
              Not included in the $19 shortlist. This day-by-day plan only shows what a fuller plan could look like.
            </p>
          )}
          <ol className="space-y-4">
            {plan.days.map((d) => (
              <li key={d.day} className="rounded-xl border p-5 break-inside-avoid">
                <h3 className="font-semibold">
                  Day {d.day}: {d.title}
                </h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {d.items.map((it, i) => (
                    <li key={i}>
                      <span className="font-medium">{it.time}:</span> {it.text}
                      {it.place && <span className="font-medium text-teal-700"> {it.place}</span>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
            <ListChecks className="h-5 w-5 text-teal-600" aria-hidden="true" /> Before you go
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            {plan.beforeYouGo.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
            <Languages className="h-5 w-5 text-teal-600" aria-hidden="true" /> Useful phrases
          </h2>
          <table className="w-full text-sm">
            <tbody>
              {plan.phrases.map((p) => (
                <tr key={p.english} className="border-b">
                  <td className="py-1 pr-3 text-muted-foreground">{p.english}</td>
                  <td className="py-1 font-medium">{p.local}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-sm">
            Full card:{" "}
            <Link to="/allergy-translation-card/" className="underline">
              free allergy translation card
            </Link>
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold">
          <Phone className="h-5 w-5 text-teal-600" aria-hidden="true" /> Emergency
        </h2>
        <ul className="space-y-1">
          {plan.emergency.map((e) => (
            <li key={e.label}>
              {e.label}: <span className="font-semibold">{e.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-muted-foreground">
        Prepared by Allergy Free Travel on {plan.preparedOn}. Quotes are excerpts from public guest reviews, linked to their
        source. {TRIP_PLAN_DISCLAIMER}
      </p>
    </div>
  );
}
