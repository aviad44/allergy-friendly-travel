import { useEffect } from "react";
import { guideTopicFor, setGuideContext, toSlugPart } from "@/utils/audienceContext";
import { trackGuideView } from "@/utils/googleAnalytics";

/**
 * Audience plan (2027-01-01). While a guide is on screen, tells the booking /
 * restaurant click events and the email signup forms which destination and
 * allergen topic the PAGE is about, and fires `guide_view` once per session
 * per guide when the guide has finished loading (so the destination is known).
 * Nothing leaves the browser before analytics consent (see index.html).
 */
export function useGuideAudience(opts: {
  slug: string | undefined;
  title: string | undefined;
  kind: "hotels" | "restaurants";
  /** The guide's rows have loaded (its destination is final). */
  ready: boolean;
  destination: string | null | undefined;
}) {
  const { slug, title, kind, ready, destination } = opts;
  useEffect(() => {
    if (!slug) return;
    const topic = guideTopicFor(slug, title);
    setGuideContext({ destination, topic });
    if (ready) trackGuideView(slug, kind, toSlugPart(destination) || null, topic);
    return () => setGuideContext(null);
  }, [slug, title, kind, ready, destination]);
}
