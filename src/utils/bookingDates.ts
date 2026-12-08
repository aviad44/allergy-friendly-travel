// Visitor-chosen stay dates for Booking.com links (BookingDatePicker).
//
// One tiny store shared by the whole page: picking dates in any picker
// updates every Booking.com link on the site, because withBookingAffiliate()
// adds them to the Booking URL *before* it's wrapped in the CJ tracking link
// — so the commission tracking is unchanged, Booking just opens on the
// visitor's dates instead of a dateless search.
//
// Kept in sessionStorage (not localStorage): dates are about this trip
// search, and a stale stay from weeks ago shouldn't follow the visitor.
// Nothing is sent anywhere except inside the Booking.com URL itself.

import { useSyncExternalStore } from 'react';

export interface BookingDates {
  checkin: string; // YYYY-MM-DD
  checkout: string; // YYYY-MM-DD
  adults: number;
  /** One entry per child: age in years (0-17), as Booking.com requires. */
  children: number[];
}

const STORAGE_KEY = 'aft-booking-dates';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_ADULTS = 10;
export const MAX_CHILDREN = 6;
export const MAX_CHILD_AGE = 17;
// Booking.com refuses stays longer than 90 nights (30 for some properties);
// cap at its hard limit so we never generate a search it rejects outright.
export const MAX_NIGHTS = 90;

export function todayIso(): string {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nightsBetween(checkin: string, checkout: string): number {
  return Math.round(
    (Date.parse(`${checkout}T12:00:00Z`) - Date.parse(`${checkin}T12:00:00Z`)) / 86400000,
  );
}

// A stay is only applied to links when it's a real, future, bookable range.
export function isValidStay(dates: BookingDates | null | undefined, today = todayIso()): dates is BookingDates {
  if (!dates) return false;
  const { checkin, checkout, adults } = dates;
  if (!ISO_DATE.test(checkin) || !ISO_DATE.test(checkout)) return false;
  if (Number.isNaN(Date.parse(checkin)) || Number.isNaN(Date.parse(checkout))) return false;
  if (checkin < today) return false;
  const nights = nightsBetween(checkin, checkout);
  if (nights < 1 || nights > MAX_NIGHTS) return false;
  if (!Number.isInteger(adults) || adults < 1 || adults > MAX_ADULTS) return false;
  const children = dates.children ?? [];
  return (
    Array.isArray(children) &&
    children.length <= MAX_CHILDREN &&
    children.every(age => Number.isInteger(age) && age >= 0 && age <= MAX_CHILD_AGE)
  );
}

// --- store -----------------------------------------------------------------

let current: BookingDates | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function load(): BookingDates | null {
  if (loaded) return current;
  loaded = true;
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as BookingDates) : null;
    current = isValidStay(parsed) ? { ...parsed, children: parsed.children ?? [] } : null;
  } catch {
    current = null;
  }
  return current;
}

export function getBookingDates(): BookingDates | null {
  const dates = load();
  // Dates can expire while a tab stays open (yesterday's check-in).
  return isValidStay(dates) ? dates : null;
}

export function setBookingDates(dates: BookingDates | null): void {
  current = isValidStay(dates) ? dates : null;
  loaded = true;
  try {
    if (typeof window !== 'undefined') {
      if (current) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      else window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // Private mode / storage disabled: dates still work for this page view.
  }
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Call this in any component that renders a Booking.com link, so the link
// re-renders with the new dates when the visitor picks them.
export function useBookingDates(): BookingDates | null {
  return useSyncExternalStore(subscribe, getBookingDates, () => null);
}

// Booking.com's own search parameters. They work on both search-results
// URLs (searchresults.html?ss=...) and hotel pages (/hotel/xx/...).
export function applyBookingDates(url: string, dates: BookingDates | null): string {
  if (!isValidStay(dates)) return url;
  try {
    const u = new URL(url.trim());
    u.searchParams.set('checkin', dates.checkin);
    u.searchParams.set('checkout', dates.checkout);
    u.searchParams.set('group_adults', String(dates.adults));
    const children = dates.children ?? [];
    u.searchParams.set('group_children', String(children.length));
    // Booking.com takes one repeated `age` parameter per child.
    u.searchParams.delete('age');
    children.forEach(age => u.searchParams.append('age', String(age)));
    u.searchParams.set('no_rooms', '1');
    return u.toString();
  } catch {
    return url;
  }
}

// --- URL round-trip --------------------------------------------------------
// The picker's Search button runs the site's own allergy-vetted hotel search
// (/search-results/) and carries the stay in the URL too, so a results link
// is shareable and opens with the same dates. Parameter names mirror
// Booking's own: checkin, checkout, adults, children (comma-separated ages).

export function bookingDatesToParams(dates: BookingDates | null): Record<string, string> {
  if (!isValidStay(dates)) return {};
  const params: Record<string, string> = {
    checkin: dates.checkin,
    checkout: dates.checkout,
    adults: String(dates.adults),
  };
  if (dates.children.length) params.children = dates.children.join(',');
  return params;
}

export function bookingDatesFromParams(params: URLSearchParams): BookingDates | null {
  const checkin = params.get('checkin') ?? '';
  const checkout = params.get('checkout') ?? '';
  const adults = Number(params.get('adults') ?? '2');
  const childrenRaw = params.get('children');
  const children = childrenRaw ? childrenRaw.split(',').map(Number) : [];
  const dates = { checkin, checkout, adults, children };
  return isValidStay(dates) ? dates : null;
}
