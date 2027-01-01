
import { Hotel } from "@/types/definitions";
import { HotelCard } from "@/components/hotels/HotelCard";
import { Star } from "lucide-react";
import { useLocation } from "react-router-dom";
import { BookingDatePicker } from "@/components/booking/BookingDatePicker";
import { isBookingPickerPilotPage } from "@/constants/bookingPicker";
import { PlaceReviews } from "@/components/placeReviews/PlaceReviews";
import type { PlaceReview } from "@/utils/placeReviews";
import { Fragment, type ReactNode } from "react";

interface TopHotelsSectionProps {
  hotels: Hotel[];
  destinationName: string;
  /** Place name for the date picker's "Search hotels in …" button; omit for multi-place guides. */
  searchCity?: string | null;
  /**
   * Approved reviews from site visitors, by hotel id. When given, every hotel
   * that has an id gets its reviews and a "share your experience" form.
   */
  reviewsByHotel?: Record<string, PlaceReview[]>;
  /** Shown after the 3rd hotel when the guide lists more than 3 (newsletter box, 2026-12-28). */
  afterThird?: ReactNode;
}

export const TopHotelsSection = ({ hotels, destinationName, searchCity, reviewsByHotel, afterThird }: TopHotelsSectionProps) => {
  const hasHotels = Array.isArray(hotels) && hotels.length > 0;
  const { pathname } = useLocation();
  // Date-picker pilot: only on the pages listed in constants/bookingPicker.ts.
  const showDatePicker = hasHotels && isBookingPickerPilotPage(pathname);

  return (
    <section className="space-y-4 sm:space-y-6 md:space-y-8">
      <h2 className="text-xl sm:text-2xl md:text-3xl font-display font-semibold flex items-center">
        <Star className="mr-2 h-6 w-6 text-amber-500" aria-hidden="true" />
        Top Allergy-Friendly Hotels in {destinationName}
      </h2>
      {/*
        min-w-0 on the grid and on every grid item below: CSS Grid items get
        the same "automatic minimum size = content size" default as flex
        items, so without it a long address or a wide row of badges inside
        HotelCard stretches the grid cell (and the whole page) past the
        viewport instead of wrapping/truncating inside it — the min-w-0
        added to HotelCard's own internal flex rows never got a bounded box
        to shrink into in the first place. Confirmed live on iPhone 13.
      */}
      <div className="grid gap-6 sm:gap-8 md:gap-10 min-w-0">
        {hasHotels ? (
          hotels.map((hotel, index) => (
            <Fragment key={hotel.id || index}>
            <div className="min-w-0">
              <HotelCard
                category="hotel"
                name={hotel.name}
                address={hotel.address || hotel.location}
                features={hotel.features || hotel.amenities}
                description={hotel.description}
                quote={hotel.guestReview || hotel.quote}
                warningQuote={hotel.warningQuote}
                quoteSource={hotel.quoteSource}
                warningQuoteSource={hotel.warningQuoteSource}
                bookingUrl={hotel.bookingUrl || hotel.website}
                imageUrl={hotel.image || hotel.imageUrl}
                footerExtra={
                  reviewsByHotel && hotel.id ? (
                    <PlaceReviews
                      placeType="hotel"
                      placeId={hotel.id}
                      placeName={hotel.name}
                      reviews={reviewsByHotel[hotel.id] || []}
                    />
                  ) : undefined
                }
              />
            </div>
            {index === 2 && hotels.length > 3 && afterThird && <div className="min-w-0">{afterThird}</div>}
            </Fragment>
          ))
        ) : (
          <div className="col-span-full text-center p-5 bg-muted/30 rounded-lg">
            <p>No hotel information available for this destination at the moment.</p>
          </div>
        )}
      </div>
      {/* Pilot: after the last hotel (owner's call after seeing Rome), so
          the hotel list reads first and the box is the next step. */}
      {showDatePicker && <BookingDatePicker city={searchCity} placement="guide" />}
    </section>
  );
};
