import { useEffect, useId, useState } from "react";
import { CalendarDays, ExternalLink, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackGAEvent, trackHotelBookingClick } from "@/utils/googleAnalytics";
import { withBookingAffiliate, outboundRel, isAffiliateActive } from "@/utils/bookingAffiliate";
import {
  MAX_ADULTS,
  MAX_NIGHTS,
  addDaysIso,
  isValidStay,
  nightsBetween,
  setBookingDates,
  todayIso,
  useBookingDates,
} from "@/utils/bookingDates";

// Check-in / check-out / guests for Booking.com. Choosing a stay here updates
// every Booking.com link on the page (hotel cards, region lists, chains, the
// "Plan your trip" box) through src/utils/bookingDates.ts — the CJ tracking
// wrapper is unchanged. Native date inputs on purpose: they open the phone's
// own date wheel/calendar on mobile, need no extra JS, and are accessible.
//
// With `city`, also shows a "Search hotels in {city}" button that opens a
// dated Booking.com search for the whole city.

interface BookingDatePickerProps {
  city?: string | null;
  placement: string;
  className?: string;
}

export const BookingDatePicker = ({ city, placement, className = "" }: BookingDatePickerProps) => {
  const saved = useBookingDates();
  const id = useId();
  const [checkin, setCheckin] = useState(saved?.checkin ?? "");
  const [checkout, setCheckout] = useState(saved?.checkout ?? "");
  const [adults, setAdults] = useState(saved?.adults ?? 2);

  // Another picker on the page changed the shared dates: mirror them here.
  // A null store while this picker holds a half-edited/invalid range is our
  // own doing (commit() clears it), so don't wipe what the visitor typed.
  useEffect(() => {
    if (saved) {
      setCheckin(saved.checkin);
      setCheckout(saved.checkout);
      setAdults(saved.adults);
    } else if (isValidStay({ checkin, checkout, adults })) {
      setCheckin("");
      setCheckout("");
      setAdults(2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const today = todayIso();

  const commit = (nextCheckin: string, nextCheckout: string, nextAdults: number) => {
    const next = { checkin: nextCheckin, checkout: nextCheckout, adults: nextAdults };
    if (isValidStay(next, today)) {
      if (
        !saved ||
        saved.checkin !== next.checkin ||
        saved.checkout !== next.checkout ||
        saved.adults !== next.adults
      ) {
        setBookingDates(next);
        trackGAEvent("booking_dates_set", {
          placement,
          nights: nightsBetween(next.checkin, next.checkout),
          adults: next.adults,
        });
      }
    } else if (saved) {
      setBookingDates(null);
    }
  };

  const onCheckin = (value: string) => {
    let nextCheckout = checkout;
    // Keep the range valid as check-in moves: keep the same stay length
    // (3 nights by default) if check-out is now missing, before check-in,
    // or too far out.
    if (value && (!checkout || checkout <= value || nightsBetween(value, checkout) > MAX_NIGHTS)) {
      const previousNights = checkin && checkout ? nightsBetween(checkin, checkout) : 3;
      nextCheckout = addDaysIso(value, Math.min(Math.max(previousNights, 1), MAX_NIGHTS));
    }
    setCheckin(value);
    setCheckout(nextCheckout);
    commit(value, nextCheckout, adults);
  };

  const onCheckout = (value: string) => {
    setCheckout(value);
    commit(checkin, value, adults);
  };

  const onAdults = (value: number) => {
    setAdults(value);
    commit(checkin, checkout, value);
  };

  const clear = () => {
    setCheckin("");
    setCheckout("");
    setAdults(2);
    setBookingDates(null);
  };

  const hasStay = isValidStay(saved, today);
  const nights = hasStay ? nightsBetween(saved.checkin, saved.checkout) : 0;
  const rangeError = checkin && checkout && !isValidStay({ checkin, checkout, adults }, today);

  const cityUrl = city ? `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(city)}` : "";

  const labelClass = "block text-xs font-medium text-muted-foreground mb-1";
  const inputClass =
    "w-full min-w-0 h-10 rounded-md border border-input bg-background px-3 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <section
      className={`rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 min-w-0 ${className}`}
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-base sm:text-lg font-semibold mb-1">
        <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
        When are you traveling?
      </h2>
      <p className="text-sm text-muted-foreground mb-3">
        Add your dates and every "Check Availability" link on this page opens Booking.com with live prices for your stay.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end">
        <div className="min-w-0">
          <label htmlFor={`${id}-in`} className={labelClass}>Check-in</label>
          <input
            id={`${id}-in`}
            type="date"
            className={inputClass}
            min={today}
            value={checkin}
            onChange={e => onCheckin(e.target.value)}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-out`} className={labelClass}>Check-out</label>
          <input
            id={`${id}-out`}
            type="date"
            className={inputClass}
            min={checkin ? addDaysIso(checkin, 1) : addDaysIso(today, 1)}
            max={checkin ? addDaysIso(checkin, MAX_NIGHTS) : undefined}
            value={checkout}
            onChange={e => onCheckout(e.target.value)}
          />
        </div>
        <div className="min-w-0 col-span-2 sm:col-span-1">
          <label htmlFor={`${id}-adults`} className={labelClass}>Adults</label>
          <select
            id={`${id}-adults`}
            className={`${inputClass} sm:w-24`}
            value={adults}
            onChange={e => onAdults(Number(e.target.value))}
          >
            {Array.from({ length: MAX_ADULTS }, (_, i) => i + 1).map(n => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
        <p className="text-sm min-w-0 flex-1" aria-live="polite">
          {rangeError ? (
            <span className="text-red-700">Check-out must be after check-in (up to {MAX_NIGHTS} nights).</span>
          ) : hasStay ? (
            <span className="text-green-800">
              {nights} night{nights === 1 ? "" : "s"}, {saved.adults} adult{saved.adults === 1 ? "" : "s"}: hotel links now open with these dates.
            </span>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2">
          {hasStay && (
            <Button type="button" variant="ghost" size="sm" onClick={clear} className="gap-1">
              <X className="h-4 w-4" aria-hidden="true" />
              Clear dates
            </Button>
          )}
          {cityUrl && isAffiliateActive() && (
            <Button asChild size="sm" className="gap-1 w-full sm:w-auto">
              <a
                href={withBookingAffiliate(cityUrl, `${placement}-dates`)}
                target="_blank"
                rel={outboundRel(cityUrl)}
                onClick={() => trackHotelBookingClick(`City search: ${city}`, cityUrl)}
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                Search hotels in {city}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Button>
          )}
        </div>
      </div>
    </section>
  );
};
