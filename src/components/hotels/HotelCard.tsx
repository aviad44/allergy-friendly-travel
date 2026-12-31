
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Star, ExternalLink, Check, Bed, Home, UtensilsCrossed } from "lucide-react";
import { useState, type ReactNode } from "react";
import { trackHotelBookingClick, trackRestaurantClick } from "@/utils/googleAnalytics";
import { withBookingAffiliate, outboundRel, bookingUrlForHotel } from "@/utils/bookingAffiliate";
import { useBookingDates } from "@/utils/bookingDates";
import { type QuoteSource, formatRetrieved, googleMapsSourceUrl } from "@/utils/quoteSource";

export interface HotelCardProps {
  name: string;
  address: string;
  features: string[];
  description?: string;
  quote?: string;
  /** A different guest review of the same place that reports a problem. */
  warningQuote?: string;
  /** Where `quote` came from (Google link, retrieval date). Legacy hand-written pages have none. */
  quoteSource?: QuoteSource;
  /** Where `warningQuote` came from. */
  warningQuoteSource?: QuoteSource;
  bookingUrl: string;
  imageUrl?: string;
  /** Restaurants reuse this card but link to their own website — Booking.com doesn't list restaurants. */
  category?: 'hotel' | 'restaurant';
  /** Shown right after the guest review, e.g. details the owner sent us. */
  afterQuote?: ReactNode;
  /** Shown under the booking/website button, e.g. reviews from site visitors. */
  footerExtra?: ReactNode;
}

// A restaurant's website as a clickable URL (adds https:// if missing), or
// '' when there's no usable URL — the card then shows no link button.
const toHttpUrl = (url?: string): string => {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed === '#') return '';
  try {
    return new URL(/^https?:\/\//.test(trimmed) ? trimmed : `https://${trimmed}`).toString();
  } catch {
    return '';
  }
};

// Source line under a quoted guest review (2026-12-31): Google as the source,
// when we retrieved it, and a link to the place's Google Maps page, where the
// full review and its author can be seen. Nothing when the quote has no
// stored source (legacy hand-written pages).
const QuoteAttribution = ({ source }: { source?: QuoteSource }) => {
  if (!source) return null;
  const url = googleMapsSourceUrl(source.url);
  const retrieved = formatRetrieved(source.retrievedAt);
  return (
    <p className="text-[11px] text-muted-foreground mt-1 not-italic">
      Excerpt from a guest review on Google{retrieved ? `, retrieved ${retrieved}` : ""}.
      {url && (
        <>
          {" "}
          <a href={url} target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">
            Reviews on Google Maps
          </a>
        </>
      )}
    </p>
  );
};

export const HotelCard = ({
  name,
  address,
  features,
  description,
  quote,
  warningQuote,
  quoteSource,
  warningQuoteSource,
  bookingUrl,
  category = 'hotel',
  afterQuote,
  footerExtra,
}: HotelCardProps) => {
  // Re-render the Booking.com link when the visitor picks stay dates.
  useBookingDates();
  // Debug log for individual hotel data rendering
  console.log("Rendering HotelCard:", { name, address });
  
  // Generate Google Maps URL for the hotel location
  const getGoogleMapsUrl = (hotelName: string, hotelAddress: string) => {
    const query = encodeURIComponent(`${hotelName}, ${hotelAddress}`);
    return `https://www.google.com/maps/search/?api=1&query=${query}`;
  };

  // Extract star rating from name if available
  const starRating = name.includes('★') ? name.split('★').length - 1 : 0;
  const cleanName = name.replace(/★+$/, '').trim();
  // Hotels always exit to Booking.com (never the hotel's own site), so the
  // click can earn commission. Restaurants keep their own website link.
  const isRestaurant = category === 'restaurant';
  const linkTarget = isRestaurant ? toHttpUrl(bookingUrl) : bookingUrlForHotel(cleanName, address, bookingUrl);

  // Determine icon based on hotel name/type
  const isResort = name.toLowerCase().includes('resort') || name.toLowerCase().includes('palace');
  const isChalet = name.toLowerCase().includes('chalet') || name.toLowerCase().includes('airbnb');
  const CardIcon = isRestaurant ? UtensilsCrossed : isChalet ? Home : Bed;

  return (
    <Card className="w-full min-w-0 transition-all duration-300 hover:shadow-lg border-primary/20 overflow-hidden group">
      <div className="bg-gradient-to-r from-primary/5 to-primary/10 h-2"></div>
      
      <CardHeader className="space-y-2 sm:space-y-3 pt-5 pb-2 px-4">
        <div className="flex justify-between items-start min-w-0">
          <CardTitle className="text-lg font-display text-primary/90 flex items-center gap-2 line-clamp-1 min-w-0">
            <CardIcon className="h-4 w-4 shrink-0 text-primary/70" />
            <span>{cleanName}</span>
          </CardTitle>
          {starRating > 0 && (
            <div className="flex space-x-0.5 shrink-0 ml-1">
              {Array(starRating).fill(0).map((_, i) => (
                <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              ))}
            </div>
          )}
        </div>
        <CardDescription>
          <a
            href={getGoogleMapsUrl(cleanName, address)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center text-xs text-muted-foreground hover:text-primary transition-colors min-w-0"
          >
            <MapPin className="h-3.5 w-3.5 mr-1 shrink-0 text-primary/70" />
            <span className="truncate">{address}</span>
            <ExternalLink className="h-3 w-3 ml-1 opacity-70 shrink-0" />
          </a>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 px-4 py-2">
        <div className="flex flex-wrap gap-1.5 mt-1">
          {features.map((feature, index) => (
            <span 
              key={index} 
              className={`text-xs px-2 py-0.5 rounded-full flex items-center ${
                feature.startsWith('⚠️') ? 'bg-amber-100 text-amber-900 font-medium' : 'bg-primary/5 text-primary/80'
              }`}
            >
              {feature}
            </span>
          ))}
        </div>
        
        {description && (
          <p className="text-xs text-muted-foreground line-clamp-2">{description}</p>
        )}

        {quote ? (
          <>
          <blockquote className="bg-primary/5 rounded-lg p-3 relative mt-1 border-l-2 border-primary/30">
            <p className="text-xs text-primary/90 relative z-10 italic">"{quote}"</p>
            <QuoteAttribution source={quoteSource} />
          </blockquote>
          {warningQuote && (
            <blockquote className="bg-amber-50 rounded-lg p-3 relative border-l-2 border-amber-400">
              <p className="text-xs font-medium text-amber-900 mb-1">Another guest's review:</p>
              <p className="text-xs text-amber-900 italic">"{warningQuote}"</p>
              <QuoteAttribution source={warningQuoteSource} />
            </blockquote>
          )}
          </>
        ) : (
          <div className="bg-primary/5 rounded-lg p-3 relative mt-1">
            <p className="text-xs text-primary/80 relative z-10">
              Guest review data isn't available for this {isRestaurant ? 'restaurant' : 'property'} yet.
            </p>
          </div>
        )}
        {afterQuote}
      </CardContent>
      <CardFooter className="pt-0 pb-4 px-4">
        {linkTarget && (
          <Button 
            asChild 
            className="w-full sm:w-auto transition-all duration-300 hover:scale-105 bg-primary/90 hover:bg-primary text-sm h-9"
          >
            <a
              href={isRestaurant ? linkTarget : withBookingAffiliate(linkTarget, "guide")}
              target="_blank"
              rel={outboundRel(linkTarget)}
              onClick={() => (isRestaurant ? trackRestaurantClick(cleanName, linkTarget) : trackHotelBookingClick(cleanName, linkTarget))}
              className="flex items-center justify-center gap-1"
            >
              {isRestaurant ? "Visit Website" : "Check Availability on Booking.com"}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
        )}
      </CardFooter>
      {footerExtra && <div className="px-4 pb-4">{footerExtra}</div>}
    </Card>
  );
};
