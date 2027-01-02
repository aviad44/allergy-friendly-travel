import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { NEWSLETTER_ENABLED } from "@/constants/newsletter";
import { GF_PACK_HOTEL_COUNT, gfPackSignupSource, type GfPackOfferPage } from "@/constants/tripPack";
import { EmailSignupForm } from "@/components/newsletter/EmailSignupForm";
import { TRIP_PACK_EVENTS, trackEmailSignup, trackGAEvent, trackGAEventOncePerSession } from "@/utils/googleAnalytics";

interface GfHotelsPackOfferProps {
  page: GfPackOfferPage;
  placement: "intro" | "end";
}

/**
 * Offer for the free gluten-free hotels pack PDF (owner, 2026-12-29), inline on
 * /gluten-free-hotels/, /gluten-free/ and gluten-free city guides. Never a popup and never a gate: every
 * hotel in the pack is also listed on /gluten-free-hotels/ with its guest quote.
 * The weekly newsletter is a separate box, unticked by default.
 */
export function GfHotelsPackOffer({ page, placement }: GfHotelsPackOfferProps) {
  const ref = useRef<HTMLElement>(null);

  // Seen = half the box on screen. Once per session and page.
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        trackGAEventOncePerSession(
          TRIP_PACK_EVENTS.view,
          { page_source: page, placement },
          `${TRIP_PACK_EVENTS.view}_${page}`,
        );
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [page, placement]);

  if (!NEWSLETTER_ENABLED) return null;
  const headingId = `gf-pack-${placement}`;

  return (
    <section ref={ref} aria-labelledby={headingId} className="my-10">
      <EmailSignupForm
        source={gfPackSignupSource(page)}
        topic="gluten"
        className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 sm:p-6"
        buttonLabel="Send me the PDF"
        submittingLabel="Sending…"
        onSubscribed={(optedIn) => {
          trackGAEvent(TRIP_PACK_EVENTS.signup, { page_source: page, placement, weekly_opt_in: optedIn ? "yes" : "no" });
          trackEmailSignup("trip-pack");
        }}
        doneMessage="Check your inbox. Click the link in our email to get the PDF. If it isn't there in a few minutes, look in your spam folder."
        intro={
          <>
            <h2 id={headingId} className="text-lg sm:text-xl font-semibold text-teal-900 mb-2">
              <FileText className="inline h-5 w-5 mr-2 -mt-1" aria-hidden="true" />
              Free PDF: {GF_PACK_HOTEL_COUNT} hotels where coeliac guests reported gluten-free meals
            </h2>
            <ul className="list-disc pl-5 text-sm text-foreground space-y-1 mb-4">
              <li>Hotels from Rome to Kyoto, with what one guest reported at each</li>
              <li>A question to ask each hotel, and an email you can copy and send</li>
              <li>A checklist to go through before you travel</li>
            </ul>
          </>
        }
        optInLabel="Also send me new allergy-friendly travel guides by email, about once a week."
        privacy={
          <>
            We'll email you a link to confirm. After that you'll get the PDF and 4 short emails over 9
            days with tips for booking. Unsubscribe anytime.{" "}
            <Link to="/privacy/" className="underline hover:text-primary">
              Privacy Policy
            </Link>
          </>
        }
      />
    </section>
  );
}
