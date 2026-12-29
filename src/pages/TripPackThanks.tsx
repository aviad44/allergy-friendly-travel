import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetaManager } from "@/components/MetaManager";
import { WhatsAppChannelLink } from "@/components/newsletter/WhatsAppChannelLink";
import { GF_PACK_PDF_PATH, TRIP_PACK_PDF_PATH, isGfPackPage, isTripPackPage } from "@/constants/tripPack";
import { TRIP_PACK_EVENTS, loadAnalyticsNow, trackGAEventOncePerSession } from "@/utils/googleAnalytics";

type Pack = "london" | "gluten-free-hotels";

const PACKS: Record<Pack, { route: string; name: string; pdf: string; file: string; heading: string; note: string; isPage: (v: unknown) => boolean }> = {
  london: {
    route: "/trip-pack/london",
    name: "London trip pack",
    pdf: TRIP_PACK_PDF_PATH,
    file: "london-trip-pack.pdf",
    heading: "Your London trip pack is ready",
    note: "Confirm your allergens directly with each hotel and restaurant before you book.",
    isPage: isTripPackPage,
  },
  "gluten-free-hotels": {
    route: "/trip-pack/gluten-free-hotels",
    name: "gluten-free hotels PDF",
    pdf: GF_PACK_PDF_PATH,
    file: "gluten-free-hotels-pack.pdf",
    heading: "Your gluten-free hotels PDF is ready",
    note: "Confirm your needs directly with each hotel before you book and again when you arrive.",
    isPage: isGfPackPage,
  },
};

/**
 * Where a visitor lands after confirming their email for a pack
 * (/trip-pack/london/?from=<guide>, /trip-pack/gluten-free-hotels/?from=<page>).
 * noindex and not in STATIC_PATHS (sitemap/prerender), like the newsletter confirm page.
 */
const TripPackThanks = ({ pack = "london" }: { pack?: Pack }) => {
  const [params] = useSearchParams();
  const from = params.get("from");
  const info = PACKS[pack];
  const pageSource = info.isPage(from) ? (from as string) : "unknown";

  // The first tap here is usually the PDF button, which can take the visitor
  // off the page before analytics has loaded.
  useEffect(() => loadAnalyticsNow(), []);

  return (
    <div className="container mx-auto px-4 py-12 max-w-xl">
      <MetaManager
        routeKey={info.route}
        dynamicData={{
          title: `Your ${info.name} | Allergy-Free Travel`,
          description: `Download the free ${info.name}.`,
          robots: "noindex, nofollow",
        }}
      />
      <h1 className="font-display text-3xl font-bold mb-3">{info.heading}</h1>
      <p className="mb-6 text-muted-foreground">Thanks for confirming your email.</p>
      <Button asChild size="lg" className="w-full sm:w-auto">
        <a
          href={info.pdf}
          download={info.file}
          onClick={() => trackGAEventOncePerSession(TRIP_PACK_EVENTS.download, { page_source: pageSource })}
        >
          <Download className="h-4 w-4 mr-2" aria-hidden="true" />
          Download the PDF
        </a>
      </Button>
      <p className="mt-6 text-sm">
        The pack shows what individual guests reported. It is not a safety guarantee. {info.note}
      </p>

      <h2 className="text-lg font-semibold mt-10 mb-2">Next: make your free allergy card</h2>
      <p className="text-sm text-muted-foreground mb-3">
        List your allergies on a card you can show to staff. It's free and there's no signup.
      </p>
      <Link to="/allergy-translation-card/" className="text-teal-700 underline hover:text-teal-900 font-medium">
        Make my allergy card
      </Link>

      <WhatsAppChannelLink placement="trip-pack-thanks" className="mt-10" />
    </div>
  );
};

export default TripPackThanks;
