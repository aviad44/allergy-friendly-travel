import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CalendarDays, MapPin, Search, X } from "lucide-react";
import { suggestDestinations, destinationSearchText, type BookingDestination } from "@/data/bookingDestinations";
import { Button } from "@/components/ui/button";
import { trackGAEvent, trackHotelBookingClick } from "@/utils/googleAnalytics";
import { withBookingAffiliate, outboundRel } from "@/utils/bookingAffiliate";
import {
  MAX_ADULTS,
  MAX_CHILDREN,
  MAX_CHILD_AGE,
  MAX_NIGHTS,
  addDaysIso,
  isValidStay,
  nightsBetween,
  setBookingDates,
  todayIso,
  useBookingDates,
  type BookingDates,
} from "@/utils/bookingDates";

// Destination / check-in / check-out / adults / children (with ages) for
// Booking.com. Choosing a stay here updates every Booking.com link on the
// page (hotel cards, region lists, chains, the "Plan your trip" box) through
// src/utils/bookingDates.ts — the CJ tracking wrapper is unchanged. The
// Search button opens a Booking.com search for the destination with the same
// stay, also through CJ. Native date inputs on purpose: phones open their own
// date picker, and they're accessible with no extra JS (see .aft-date-input in
// index.css for the iOS width fix).

interface BookingDatePickerProps {
  /** Prefills the destination field (city guides, search results). */
  city?: string | null;
  placement: string;
  className?: string;
}

// null = a child was added but their age isn't chosen yet.
type ChildAges = (number | null)[];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const BookingDatePicker = ({ city, placement, className = "" }: BookingDatePickerProps) => {
  const saved = useBookingDates();
  const id = useId();
  const destinationRef = useRef<HTMLInputElement>(null);
  const [destination, setDestination] = useState(city ?? "");
  const [checkin, setCheckin] = useState(saved?.checkin ?? "");
  const [checkout, setCheckout] = useState(saved?.checkout ?? "");
  const [adults, setAdults] = useState(saved?.adults ?? 2);
  const [childAges, setChildAges] = useState<ChildAges>(saved?.children ?? []);
  const [needDestination, setNeedDestination] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const suggestions = useMemo(() => suggestDestinations(destination), [destination]);
  const showSuggestions =
    suggestOpen &&
    suggestions.length > 0 &&
    !suggestions.some(d => destinationSearchText(d).toLowerCase() === destination.trim().toLowerCase());

  const pickSuggestion = (d: BookingDestination) => {
    setDestination(destinationSearchText(d));
    setNeedDestination(false);
    setSuggestOpen(false);
    setActiveSuggestion(-1);
  };

  useEffect(() => {
    setDestination(city ?? "");
  }, [city]);

  // Another picker on the page changed the shared stay: mirror it here.
  // A null store while this picker holds a half-edited/invalid stay is our
  // own doing (commit() clears it), so don't wipe what the visitor entered.
  useEffect(() => {
    if (saved) {
      setCheckin(saved.checkin);
      setCheckout(saved.checkout);
      setAdults(saved.adults);
      setChildAges(saved.children);
    } else if (
      childAges.every(age => age !== null) &&
      isValidStay({ checkin, checkout, adults, children: childAges as number[] })
    ) {
      setCheckin("");
      setCheckout("");
      setAdults(2);
      setChildAges([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved]);

  const today = todayIso();
  const agesComplete = childAges.every(age => age !== null);

  const commit = (next: { checkin: string; checkout: string; adults: number; childAges: ChildAges }) => {
    const stay: BookingDates = {
      checkin: next.checkin,
      checkout: next.checkout,
      adults: next.adults,
      children: next.childAges.filter((age): age is number => age !== null),
    };
    const complete = next.childAges.every(age => age !== null);
    if (complete && isValidStay(stay, today)) {
      const changed =
        !saved ||
        saved.checkin !== stay.checkin ||
        saved.checkout !== stay.checkout ||
        saved.adults !== stay.adults ||
        saved.children.join(",") !== stay.children.join(",");
      if (changed) {
        setBookingDates(stay);
        trackGAEvent("booking_dates_set", {
          placement,
          nights: nightsBetween(stay.checkin, stay.checkout),
          adults: stay.adults,
          children: stay.children.length,
        });
      }
    } else if (saved) {
      setBookingDates(null);
    }
  };

  const current = { checkin, checkout, adults, childAges };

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
    commit({ ...current, checkin: value, checkout: nextCheckout });
  };

  const onCheckout = (value: string) => {
    setCheckout(value);
    commit({ ...current, checkout: value });
  };

  const onAdults = (value: number) => {
    setAdults(value);
    commit({ ...current, adults: value });
  };

  const onChildCount = (count: number) => {
    const next = Array.from({ length: count }, (_, i) => childAges[i] ?? null);
    setChildAges(next);
    commit({ ...current, childAges: next });
  };

  const onChildAge = (index: number, age: number | null) => {
    const next = childAges.map((a, i) => (i === index ? age : a));
    setChildAges(next);
    commit({ ...current, childAges: next });
  };

  const clear = () => {
    setCheckin("");
    setCheckout("");
    setAdults(2);
    setChildAges([]);
    setBookingDates(null);
  };

  const hasStay = isValidStay(saved, today);
  const nights = hasStay ? nightsBetween(saved.checkin, saved.checkout) : 0;
  const rangeError =
    checkin && checkout && !isValidStay({ checkin, checkout, adults, children: [] }, today);

  const place = destination.trim();
  const searchTarget = place
    ? `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(place)}`
    : "";

  const guestsText = hasStay
    ? [
        plural(saved.adults, "adult", "adults"),
        saved.children.length ? plural(saved.children.length, "child", "children") : "",
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  const labelClass = "block text-xs font-medium text-muted-foreground mb-1";
  const fieldClass =
    "w-full min-w-0 h-11 rounded-md border border-input bg-background px-3 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <section
      className={`rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 min-w-0 max-w-full overflow-hidden ${className}`}
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="flex items-center gap-2 text-base sm:text-lg font-semibold mb-1">
        <CalendarDays className="h-5 w-5 text-primary shrink-0" aria-hidden="true" />
        When are you traveling?
      </h2>
      <p className="text-sm text-muted-foreground mb-3">
        Add your dates and every "Check Availability" link on this page opens Booking.com with live prices for your stay.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0">
        <div className="col-span-2 sm:col-span-4 min-w-0 relative">
          <label htmlFor={`${id}-dest`} className={labelClass}>Destination</label>
          <input
            id={`${id}-dest`}
            ref={destinationRef}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showSuggestions}
            aria-controls={`${id}-dest-list`}
            aria-activedescendant={showSuggestions && activeSuggestion >= 0 ? `${id}-dest-${activeSuggestion}` : undefined}
            className={fieldClass}
            placeholder="City, region or hotel"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            value={destination}
            onChange={e => {
              setDestination(e.target.value);
              setSuggestOpen(true);
              setActiveSuggestion(-1);
              if (e.target.value.trim()) setNeedDestination(false);
            }}
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => setSuggestOpen(false)}
            onKeyDown={e => {
              if (!showSuggestions) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveSuggestion(i => (i + 1) % suggestions.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveSuggestion(i => (i <= 0 ? suggestions.length - 1 : i - 1));
              } else if (e.key === "Enter" && activeSuggestion >= 0) {
                e.preventDefault();
                pickSuggestion(suggestions[activeSuggestion]);
              } else if (e.key === "Escape") {
                setSuggestOpen(false);
              }
            }}
          />
          {showSuggestions && (
            <ul
              id={`${id}-dest-list`}
              role="listbox"
              aria-label="Destination suggestions"
              className="absolute left-0 right-0 top-full mt-1 z-50 max-h-72 overflow-y-auto rounded-md border border-input bg-background shadow-lg py-1"
            >
              {suggestions.map((d, i) => (
                <li
                  key={d.name}
                  id={`${id}-dest-${i}`}
                  role="option"
                  aria-selected={i === activeSuggestion}
                  // mousedown (not click) so the input's blur doesn't close
                  // the list before the pick registers; works for taps too.
                  onMouseDown={e => {
                    e.preventDefault();
                    pickSuggestion(d);
                  }}
                  className={`flex items-center gap-2 px-3 min-h-[2.75rem] py-2 cursor-pointer text-base sm:text-sm ${i === activeSuggestion ? "bg-primary/10" : "hover:bg-primary/5"}`}
                >
                  <MapPin className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden="true" />
                  <span className="font-medium">{d.name}</span>
                  {d.country && <span className="text-muted-foreground truncate">{d.country}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-in`} className={labelClass}>Check-in</label>
          <input
            id={`${id}-in`}
            type="date"
            className={`${fieldClass} aft-date-input`}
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
            className={`${fieldClass} aft-date-input`}
            min={checkin ? addDaysIso(checkin, 1) : addDaysIso(today, 1)}
            max={checkin ? addDaysIso(checkin, MAX_NIGHTS) : undefined}
            value={checkout}
            onChange={e => onCheckout(e.target.value)}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-adults`} className={labelClass}>Adults</label>
          <select
            id={`${id}-adults`}
            className={fieldClass}
            value={adults}
            onChange={e => onAdults(Number(e.target.value))}
          >
            {Array.from({ length: MAX_ADULTS }, (_, i) => i + 1).map(n => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-children`} className={labelClass}>Children</label>
          <select
            id={`${id}-children`}
            className={fieldClass}
            value={childAges.length}
            onChange={e => onChildCount(Number(e.target.value))}
          >
            {Array.from({ length: MAX_CHILDREN + 1 }, (_, i) => i).map(n => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </div>
      </div>

      {childAges.length > 0 && (
        <fieldset className="mt-3 min-w-0">
          <legend className={labelClass}>Age of each child at check-out (Booking.com needs it for the right price)</legend>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 min-w-0">
            {childAges.map((age, i) => (
              <select
                key={i}
                aria-label={`Child ${i + 1} age`}
                className={`${fieldClass} px-2 ${age === null ? "border-amber-500" : ""}`}
                value={age ?? ""}
                onChange={e => onChildAge(i, e.target.value === "" ? null : Number(e.target.value))}
              >
                <option value="">Age</option>
                {Array.from({ length: MAX_CHILD_AGE + 1 }, (_, a) => a).map(a => (
                  <option key={a} value={a}>{a === 0 ? "Under 1" : a}</option>
                ))}
              </select>
            ))}
          </div>
        </fieldset>
      )}

      <p className="text-sm mt-3 min-h-[1.25rem]" aria-live="polite">
        {rangeError ? (
          <span className="text-red-700">Check-out must be after check-in (up to {MAX_NIGHTS} nights).</span>
        ) : !agesComplete ? (
          <span className="text-amber-800">Choose each child's age to apply your dates.</span>
        ) : needDestination ? (
          <span className="text-amber-800">Type a destination to search.</span>
        ) : hasStay ? (
          <span className="text-green-800">
            {plural(nights, "night", "nights")}, {guestsText}: hotel links now open with these dates.
          </span>
        ) : null}
      </p>

      <div className="mt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
        {hasStay && (
          <Button type="button" variant="ghost" size="sm" onClick={clear} className="gap-1 self-start sm:self-auto">
            <X className="h-4 w-4" aria-hidden="true" />
            Clear dates
          </Button>
        )}
        {searchTarget ? (
          <Button asChild className="gap-2 w-full sm:w-auto h-11 text-base">
            <a
              href={withBookingAffiliate(searchTarget, `${placement}-search`)}
              target="_blank"
              rel={outboundRel(searchTarget)}
              onClick={() => trackHotelBookingClick(`Search: ${place}`, searchTarget)}
            >
              <Search className="h-5 w-5" aria-hidden="true" />
              Search on Booking.com
            </a>
          </Button>
        ) : (
          <Button
            type="button"
            className="gap-2 w-full sm:w-auto h-11 text-base"
            onClick={() => {
              setNeedDestination(true);
              destinationRef.current?.focus();
            }}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            Search on Booking.com
          </Button>
        )}
      </div>
    </section>
  );
};
