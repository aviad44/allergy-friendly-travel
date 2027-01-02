import React, { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { useLocation } from "react-router-dom";
import { DEFAULT_SOCIAL_IMAGE, DESTINATION_OG_IMAGES, getAbsoluteImageUrl } from "@/utils/socialSharing";
import { buildCanonical } from "@/utils/seo";
import { organizationJsonLd, breadcrumbJsonLd, touristDestinationJsonLd } from "@/utils/jsonld";
import { destinations } from "@/data/destinations-list";
import { ALLERGY_CARD_LANGUAGES } from "@/data/allergyCardLanguages";

export type MetaType = "website" | "article" | "profile";

export interface RouteMeta {
  title: string;
  description: string;
  image?: string;
  type?: MetaType;
  canonical?: string;
}

// Legacy compatibility with previous SocialTags API
export interface LegacySocialTagsProps {
  title: string;
  description: string;
  imageUrl?: string;
  url?: string;
  type?: MetaType;
}


export interface MetaManagerProps {
  routeKey?: string; // when omitted or 'auto', uses location.pathname
  dynamicData?: Partial<RouteMeta> & {
    jsonLdExtra?: Record<string, unknown> | Record<string, unknown>[];
    robots?: string;
  };
}

const BASE_URL = "https://www.allergy-free-travel.com";

// Central route metadata registry
const routeMeta: Record<string, RouteMeta> = {
  "/": {
    // 2026-12-10: the homepage's top Search Console queries are "allergy
    // friendly hotels" / "allergy-friendly hotels" (position ~8), so the
    // title now leads with that exact phrase.
    title: "Allergy-Friendly Hotels & Restaurants | Real Guest Reviews",
    description:
      "Find allergy-friendly hotels and restaurants backed by real guest reviews for gluten-free, nut-free and dairy-free travelers, plus free allergy translation cards.",
    image:
      "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
    type: "website",
    canonical: `${BASE_URL}/`,
  },
  "/get-the-badge": {
    title: "Get the Allergy Free Travel Badge | For Hotels",
    description:
      "Free food allergy questionnaire for hotels. Answer 8 short questions about your kitchen, buffet labels and staff training and get a badge you can show on your website.",
    image: DEFAULT_SOCIAL_IMAGE,
    type: "website",
  },
  "/verified": {
    title: "Hotels with an Allergy Free Travel Badge",
    description:
      "Hotels that answered our food allergy questionnaire and confirmed their kitchen practices, buffet labeling and staff training, listed by destination.",
    image: DEFAULT_SOCIAL_IMAGE,
    type: "website",
  },
  "/contact": {
    title: "Contact Us | Allergy-Friendly Travel Support",
    description:
      "Get in touch with our team for personalized allergy-friendly travel advice and assistance. We're here to help with your dietary restriction travel needs.",
    image: DEFAULT_SOCIAL_IMAGE,
    type: "website",
  },
  "/reviews": {
    title: "Traveler Reviews | Allergy-Friendly Travel Guide",
    description:
      "Read authentic traveler reviews about allergy-friendly hotels worldwide. Share your own experience to help other travelers choose.",
    image: DEFAULT_SOCIAL_IMAGE,
    type: "website",
  },
  "/privacy": {
    title: "Privacy Policy | Allergy-Free Travel",
    description:
      "Who is responsible for your data on Allergy-Free Travel, what we collect, why, how long we keep it, who processes it, and your rights and choices.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/affiliate-disclosure": {
    title: "Affiliate Disclosure | Allergy-Free Travel",
    description:
      "How Allergy-Free Travel earns money from affiliate links to Booking.com and other partners, and why it never decides which places we list.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/accessibility": {
    title: "Accessibility Statement | Allergy-Free Travel",
    description:
      "What Allergy-Free Travel does to make the site accessible, the gaps we know about, and how to ask for help.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/terms": {
    title: "Terms of Use | Allergy-Free Travel",
    description:
      "Terms and conditions for using Allergy-Free Travel and related services.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/faq": {
    title: "FAQ | Allergy-Friendly Travel",
    description:
      "Answers to common questions about allergy-friendly hotels, dining, and travel planning.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/categories": {
    title: "Categories | Allergy-Friendly Travel",
    description:
      "Explore tips, guides, and hotel reviews for allergy-friendly travel.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/direct-chat": {
    title: "AI Travel Assistant | Allergy-Friendly Hotels",
    description:
      "Chat with our AI assistant for personalized allergy-friendly hotel recommendations.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/about": {
    title: "About Us | Allergy-Free Travel",
    description: "Why Allergy-Free Travel exists and how it uses real guest reviews that mention food allergies.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/sitemap": {
    title: "Sitemap | Allergy-Free Travel",
    description: "Explore all pages on Allergy-Free Travel.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/allergy-translation-card": {
    title: "Allergy Translation Card Generator | Free, No Signup",
    description:
      "Create multilingual allergy translation cards to communicate dietary needs while traveling.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/allergy-translation-card/thai-peanut-allergy": {
    title: "Thai Peanut Allergy Card: Free Printable Card in Thai",
    description:
      "Free printable peanut allergy card in Thai, with key phrases, Thai dishes that often contain peanuts, and what to say in an emergency. No sign-up.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  // Language landing pages for the card (2026-12-20); the page sets the same values in its own Helmet.
  ...Object.fromEntries(
    ALLERGY_CARD_LANGUAGES.map((l) => [
      `/allergy-translation-card/${l.slug}`,
      { title: l.title, description: l.description, image: DEFAULT_SOCIAL_IMAGE },
    ]),
  ),
  "/menu-scanner": {
    title: "Menu Allergen Scanner | Allergy-Free Travel",
    description:
      "Scan restaurant menus to identify potential allergens. Upload a photo and get instant allergen detection powered by AI.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/destinations": {
    // 2026-12-26: 631 impressions / 4 weeks at position ~13 and a 1.6% CTR
    // with the old one-line description; the title now names what the page
    // lists. Baseline: docs/seo-title-test-2026-12-26.md.
    title: "Allergy-Friendly Hotels & Restaurants by Destination",
    description:
      "City and country guides to hotels and restaurants for travelers with food allergies or celiac disease, built from real guest reviews. Free allergy translation cards too.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  // Rewritten 2026-11-09 (weekly GSC audit): 0 clicks across 78 impressions
  // at an average position of 2.0-6.4 over the last 6 weeks (seo_search_
  // console_snapshots) — the page ranks well but the old title/description
  // read as a generic listicle with no concrete hook. Named the two chains
  // actually covered (Four Seasons, Hyatt — src/data/destination-hotel-
  // chains.ts) instead of an unspecific "worldwide" claim, to make the
  // snippet both more compelling and more accurate.
  "/destinations/hotel-chains": {
    // 2026-12-26: 544 impressions / 4 weeks at position ~6 but a 1.1% CTR.
    // Its queries are "hotels+allergies", "allergy friendly hotel rooms" and
    // how Marriott handles allergies; the old title led with Four Seasons.
    // Baseline: docs/seo-title-test-2026-12-26.md.
    title: "How Hotel Chains Handle Food Allergies: Marriott, Hilton, Hyatt",
    description:
      "A general overview of six hotel chains (Hyatt, Marriott, Four Seasons, Hilton, Accor, IHG) for travelers with food allergies, with real guest reports where we have them.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  // Dedicated overrides (not hotel/restaurant guides, so the generic
  // destination template's appended "Reviews for food-allergy travelers"
  // was both inaccurate and read as an odd non-sequitur in the SERP
  // snippet — a likely contributor to 0 clicks despite good average
  // Search Console position, per the 2026-10-03 GSC audit).
  "/destinations/flying-with-epipens": {
    // 2026-12-10: 1,000+ impressions / 28 days at position ~7 but a 1.5%
    // CTR; searchers ask it as a question ("can i bring epinephrine
    // injectors through airport security?"), so the title answers it.
    title: "Can You Bring EpiPens on a Plane? Europe Airport & Airline Rules",
    description:
      "Yes: EpiPens go in your cabin bag. What European airport security and airlines allow, when you need a doctor's letter, and a free letter template.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/destinations/flying-with-epipens-north-america": {
    title: "Flying with EpiPens in North America: TSA & Airline Rules",
    description:
      "A practical guide to flying with EpiPens through TSA and CATSA security in North America — airline policies and what to carry on board.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/search-results": {
    title: "Search Results | Allergy-Free Travel",
    description: "Personalized results for your allergy-friendly hotel search.",
    image: DEFAULT_SOCIAL_IMAGE,
  },
  "/news": {
    title: "Food Allergy Travel News | Allergy-Free Travel",
    description:
      "Fact-checked news on airline, hotel and travel policies for people with food allergies, with every claim linked to its primary source.",
    image: DEFAULT_SOCIAL_IMAGE,
    type: "website",
  },
  "/restaurants": {
    title: "Allergy-Friendly Restaurant Guides | Allergy-Free Travel",
    description:
      "Restaurant guides built from real Google reviews mentioning food allergies — real restaurants, real evidence, no invented reviews.",
    image: DEFAULT_SOCIAL_IMAGE,
    type: "website",
  },
};

export const MetaManager: React.FC<MetaManagerProps> = ({ routeKey = "auto", dynamicData }) => {
  const location = useLocation();

  const path = location.pathname;
  const isDestination = path.startsWith("/destinations/");
  const destId = isDestination ? path.split("/")[2] : undefined;

const computed: RouteMeta = useMemo(() => {
  const key = routeKey === "auto" || !routeKey ? path : routeKey;
  // Prefer exact match, then fallback to base path (e.g., /destinations)
  const base = routeMeta[key] || routeMeta[key.split("/").slice(0, 2).join("/")] || routeMeta["/"];

  // An exact routeMeta[path] entry always wins over the generic
  // destination-template guess below — added 2026-10-03 after finding that
  // isDestination's branch previously intercepted *every* /destinations/*
  // path unconditionally, silently discarding any dedicated routeMeta entry
  // for that exact path (e.g. /destinations/hotel-chains's own entry above
  // was dead code). That generic template always appends a hardcoded
  // "Reviews for food-allergy travelers." suffix, which is actively wrong
  // for non-review topic pages (flying-with-epipens, hotel-chains) and was
  // flagged in a Search Console audit as a likely cause of 0 clicks despite
  // a good average ranking position.
  if (routeMeta[path]) {
    return { ...routeMeta[path], ...(dynamicData || {}) };
  }

  // Destination-specific overrides — built from the same description/subtitle
  // data the on-page H1 uses, so the <title>/meta description actually match
  // what the page is about (rather than a generic "Hotels in X" template that
  // was wrong for topic pages like /destinations/airlines). Skipped when the
  // caller passes its own dynamicData.title (e.g. an auto-generated article
  // mounted at /destinations/:slug) — otherwise this branch would silently
  // discard the real AI-written title/description in favor of this guess.
  if (isDestination && destId && !dynamicData?.title) {
    const dest = destinations.find((d) => d.id === destId);
    const prettyName = destId
      .replace(/-/g, " ")
      .replace(/\b\w/g, (m) => m.toUpperCase());
    const destImage = DESTINATION_OG_IMAGES[destId as keyof typeof DESTINATION_OG_IMAGES] || DEFAULT_SOCIAL_IMAGE;

    let title: string;
    let description: string;
    if (dest?.description) {
      const suffix = " | Allergy-Free Travel";
      title = dest.description.length + suffix.length <= 60 ? `${dest.description}${suffix}` : dest.description;
      if (title.length > 60) title = `${title.slice(0, 57)}...`;
      description = dest.subtitle
        ? `${dest.description}. ${dest.subtitle}. Reviews for food-allergy travelers.`
        : `${dest.description}. Reviews and tips for food-allergy travelers.`;
      if (description.length > 160) description = `${dest.description}.`;
    } else {
      title = `Allergy-Friendly Hotels in ${prettyName} | Dining Guide`;
      description = `Discover the best allergy-friendly hotels in ${prettyName}. Expert reviews of accommodations catering to gluten-free, dairy-free, and other dietary needs.`;
    }

    return {
      title,
      description,
      image: destImage,
      type: "website",
      canonical: `${BASE_URL}${path}`,
    };
  }

  // Dynamic search results page
  if (key.startsWith("/search-results")) {
    const params = new URLSearchParams(location.search);
    const dest = params.get("destination") || "your destination";
    const allergiesParam = params.get("allergies") || "allergies";
    const allergiesDisplay = allergiesParam.includes(',') ? allergiesParam.replace(/,/g, ', ') : allergiesParam;
    return {
      title: `Allergy-Friendly Hotels in ${dest} | Dining with ${allergiesDisplay} Allergies`,
      description: `Discover the best allergy-friendly hotels in ${dest} for travelers with ${allergiesDisplay} allergies. Based on what guests reported.`,
      image: DEFAULT_SOCIAL_IMAGE,
      type: "article",
      canonical: `${BASE_URL}/search-results?destination=${encodeURIComponent(dest)}&allergies=${encodeURIComponent(allergiesParam)}`,
    };
  }

  return {
    ...base,
    ...(dynamicData || {}),
  } as RouteMeta;
}, [routeKey, dynamicData, path, isDestination, destId, location.search]);

  const absoluteImage = getAbsoluteImageUrl(computed.image || DEFAULT_SOCIAL_IMAGE);
  const canonicalUrl = buildCanonical(
    computed.canonical || `${BASE_URL}${path}`
  );

  const orgJson = organizationJsonLd({
    name: "Allergy-Free Travel",
    url: BASE_URL,
    logo: `${BASE_URL}/og-image.png`,
  });
  const breadcrumbsJson = breadcrumbJsonLd({ baseUrl: BASE_URL, pathname: path });
  // Only for real places in destinations-list (topic pages like
  // /destinations/airlines/ are not a destination and get no place entity).
  const destEntry = isDestination && destId && !dynamicData?.title
    ? destinations.find((d) => d.id === destId)
    : undefined;
  const destinationJson = destEntry
    ? touristDestinationJsonLd({ baseUrl: BASE_URL, destId: destEntry.id, name: destEntry.name, country: destEntry.country, image: absoluteImage })
    : null;

  return (
    <Helmet>
      <title>{computed.title}</title>
      <meta name="description" content={computed.description} />
      <link rel="canonical" href={canonicalUrl} />
      {dynamicData?.robots && <meta name="robots" content={dynamicData.robots} />}
      {/* No image preload here: `computed.image` is the OG/social-share
          image, which on several routes (e.g. "/") is a different image
          than the actual on-page hero — preloading it wasted bandwidth on
          an unused image at high priority. The real hero <img> tags already
          carry loading="eager"/fetchPriority="high" directly. */}

      {/* Open Graph */}
      <meta property="og:type" content={computed.type || "website"} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:title" content={computed.title} />
      <meta property="og:description" content={computed.description} />
      <meta property="og:image" content={absoluteImage} />
      <meta property="og:image:secure_url" content={absoluteImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:site_name" content="Allergy-Free Travel" />
      <meta property="og:locale" content="en_US" />
      <meta property="fb:app_id" content="allergy.free.travel" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@allergyfreetravel" />
      <meta name="twitter:title" content={computed.title} />
      <meta name="twitter:description" content={computed.description} />
      <meta name="twitter:image" content={absoluteImage} />

      {/* Direct image link for crawlers */}
      <link rel="image_src" href={absoluteImage} />
      
      {/* Additional SEO meta tags */}
      <meta name="author" content="Allergy-Free Travel Team" />
      <meta name="publisher" content="Allergy-Free Travel" />
      
      {/* Mobile optimization */}
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-status-bar-style" content="default" />
      <meta name="apple-mobile-web-app-title" content="Allergy-Free Travel" />

      {/* JSON-LD */}
      <script type="application/ld+json">{JSON.stringify(orgJson)}</script>
      {breadcrumbsJson && (
        <script type="application/ld+json">{JSON.stringify(breadcrumbsJson)}</script>
      )}
      {destinationJson && (
        <script type="application/ld+json">{JSON.stringify(destinationJson)}</script>
      )}

      {/* Additional JSON-LD from pages if provided */}
      {dynamicData?.jsonLdExtra && Array.isArray(dynamicData.jsonLdExtra)
        ? dynamicData.jsonLdExtra.map((node, idx) => (
            <script key={idx} type="application/ld+json">{JSON.stringify(node)}</script>
          ))
        : dynamicData?.jsonLdExtra && (
            <script type="application/ld+json">{JSON.stringify(dynamicData.jsonLdExtra)}</script>
          )}
    </Helmet>
  );
};

export default MetaManager;
