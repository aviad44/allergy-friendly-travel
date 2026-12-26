import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { FileText } from "lucide-react";
import { NEWSLETTER_ENABLED } from "@/constants/newsletter";
import { TRIP_PACK_COUNTS, TRIP_PACK_SIGNUP_SOURCE, type TripPackPage } from "@/constants/tripPack";
import { EmailSignupForm } from "@/components/newsletter/EmailSignupForm";
import { TRIP_PACK_EVENTS, trackEmailSignup, trackGAEvent, trackGAEventOncePerSession } from "@/utils/googleAnalytics";

interface TripPackOfferProps {
  page: TripPackPage;
  placement: "intro" | "end";
}

/**
 * Offer for the free London trip pack PDF, inline on the two London guides
 * (owner, 2026-12-26). Never a popup and never a gate: everything on the guide
 * stays readable without it.
 */
export function TripPackOffer({ page, placement }: TripPackOfferProps) {
  const ref = useRef<HTMLElement>(null);

  // Seen = half the box on screen. Once per session and page, whichever of the
  // two boxes comes first.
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
  const headingId = `trip-pack-${placement}`;

  return (
    <section ref={ref} aria-labelledby={headingId} className="mb-10">
      <EmailSignupForm
        source={TRIP_PACK_SIGNUP_SOURCE[page]}
        className="rounded-xl border border-teal-200 bg-teal-50/60 p-5 sm:p-6"
        buttonLabel="Send me the pack"
        submittingLabel="Sending…"
        onSubscribed={() => {
          trackGAEvent(TRIP_PACK_EVENTS.signup, { page_source: page, placement });
          trackEmailSignup("trip-pack");
        }}
        doneMessage="Check your inbox. Click the link in our email to get your pack. If it isn't there in a few minutes, look in your spam folder."
        intro={
          <>
            <h2 id={headingId} className="text-lg sm:text-xl font-semibold text-teal-900 mb-2">
              <FileText className="inline h-5 w-5 mr-2 -mt-1" aria-hidden="true" />
              {placement === "intro" ? "Free London trip pack (PDF)" : "Take London with you: free PDF pack"}
            </h2>
            <ul className="list-disc pl-5 text-sm text-foreground space-y-1 mb-4">
              <li>
                {TRIP_PACK_COUNTS.hotels} hotels and {TRIP_PACK_COUNTS.restaurants} restaurants, with what guests reported
              </li>
              <li>A question to ask each hotel, and an email you can copy and send</li>
              <li>A checklist to go through before you travel</li>
            </ul>
          </>
        }
        privacy={
          <>
            We'll email you a link to confirm. You'll also get our travel guides by email, about once a
            week. Unsubscribe anytime.{" "}
            <Link to="/privacy/" className="underline hover:text-primary">
              Privacy Policy
            </Link>
          </>
        }
      />
    </section>
  );
}
