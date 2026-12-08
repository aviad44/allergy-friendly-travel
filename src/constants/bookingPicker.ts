// Pilot scope for the stay-date picker (BookingDatePicker), owner-approved
// 2026-12-07: he worried a full date box everywhere could overload visitors,
// so it ships as a measured pilot. It shows only on the hotel search results
// page and on these guides — the 5 pages with the most `hotel_booking_click`
// events in the 30 days to 2026-12-06 (ga4-report: Rome 23, Tokyo 5,
// London 3, Cyprus 2, Cancun 1 of 39) — and starts collapsed behind one
// "Add your dates" button. Every other page renders exactly as before.
//
// To widen or end the pilot, edit this list (empty = picker only on search
// results). Compare GA4 `hotel_booking_click` on these paths (it now carries
// `has_dates`) against the weeks before launch, plus `booking_picker_opened`,
// `booking_dates_set` and `booking_picker_search`.
export const BOOKING_PICKER_PILOT_PATHS = [
  '/destinations/rome/',
  '/destinations/exploring-tokyo-food-allergies/',
  '/destinations/london/',
  '/destinations/cyprus/',
  '/destinations/cancun-food-allergy-hotel-guide/',
];

export function isBookingPickerPilotPage(pathname: string): boolean {
  const withSlash = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return BOOKING_PICKER_PILOT_PATHS.includes(withSlash.toLowerCase());
}
