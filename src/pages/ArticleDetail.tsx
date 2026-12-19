import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArticleMarkdown } from "@/components/ArticleMarkdown";
import { supabase } from "@/integrations/supabase/client";
import { MetaManager } from "@/components/MetaManager";
import { TopHotelsSection } from "@/components/reviews/TopHotelsSection";
import { Hotel } from "@/types/definitions";
import NotFound from "@/pages/NotFound";
import { markPrerenderNotReady, markPrerenderReady } from "@/utils/prerenderReady";
import { loadPublishedGuide, loadRelatedGuides, type RelatedGuide } from "@/utils/guideData";
import { GuideLoadFailed } from "@/components/GuideLoadFailed";
import { RelatedGuides } from "@/components/RelatedGuides";
import { placesItemListJsonLd, faqJsonLdFromMarkdown } from "@/utils/jsonld";
import { QuickAnswer } from "@/components/QuickAnswer";
import { AllergyCardPromo } from "@/components/AllergyCardPromo";
import { GuideCtaBlock } from "@/components/GuideCtaBlock";
import { GUIDE_CTAS } from "@/data/guideCtas";
import { TravelEssentials } from "@/components/TravelEssentials";
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup";
import { WhatsAppChannelLink } from "@/components/newsletter/WhatsAppChannelLink";
import { guideNewsletterSource } from "@/utils/newsletter";
import { MoreOptionsOnGoogleMaps } from "@/components/MoreOptionsOnGoogleMaps";
import { ArticleByline } from "@/components/ArticleByline";
import { SITE_AUTHOR } from "@/constants/author";
import { loadApprovedReviews, type PlaceReview } from "@/utils/placeReviews";
import { classifyGlutenEvidence, excerptMentionsAllergen } from "../../supabase/functions/content-pipeline/evidence.ts";

interface Article {
  title: string;
  slug: string;
  meta_description: string | null;
  content_markdown: string | null;
  hotel_ids: string[] | null;
  published_at: string | null;
  updated_at: string | null;
  hero_image_url: string | null;
  hero_image_credit: string | null;
}

interface HotelRow {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  website_url: string | null;
  booking_url: string | null;
  allergy_score: number | null;
}

const ALLERGEN_FEATURE_LABELS: Record<string, string> = {
  gluten: "🌾 Gluten-free options",
  dairy: "🥛 Dairy-free options",
  nuts: "🥜 Nut-aware kitchen",
  peanuts: "🥜 Peanut-aware kitchen",
  eggs: "🥚 Egg-free options",
  soy: "🫘 Soy-free options",
  shellfish: "🦐 Shellfish-aware kitchen",
  sesame: "Sesame-aware kitchen",
  vegan: "🌱 Vegan options",
  vegetarian: "🌱 Vegetarian options",
};

// Gluten tag from the same evidence rule as /gluten-free-hotels/ (classified
// on the full review excerpt). A wish or a bare keyword gets no tag; a
// warning in the review gets a warning tag, never "Gluten-free options".
const GLUTEN_TAG_BY_VERDICT: Record<string, string | null> = {
  positive: "🌾 Gluten-free options (guest-reported)",
  mixed: "⚠️ Gluten-free: mixed guest report, read the review",
  negative: "⚠️ Celiac / gluten-free: guest reported a problem, read the review",
  none: null,
};

function allergenTag(allergen: string, excerpt: string): string | null {
  if (!excerptMentionsAllergen(excerpt, allergen)) return null; // tag its own review doesn't support
  if (allergen === "gluten") return GLUTEN_TAG_BY_VERDICT[classifyGlutenEvidence(excerpt).verdict];
  return ALLERGEN_FEATURE_LABELS[allergen] || `${allergen} options`;
}

const ArticleDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [reviewsByHotel, setReviewsByHotel] = useState<Record<string, PlaceReview[]>>({});
  const [destinationCity, setDestinationCity] = useState<string | null>(null);
  const [destinationCountry, setDestinationCountry] = useState<string | null>(null);
  const [guideCities, setGuideCities] = useState<string[]>([]);
  const [relatedGuides, setRelatedGuides] = useState<RelatedGuide[]>([]);
  const [, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!slug) return;

    const fetchArticle = async () => {
      setIsLoading(true);
      markPrerenderNotReady();
      setNotFound(false);
      setLoadFailed(false);
      setArticle(null);
      const result = await loadPublishedGuide<Article>(
        slug, 'hotel',
        'title, slug, meta_description, content_markdown, hotel_ids, published_at, updated_at, hero_image_url, hero_image_credit',
      );

      if (result.state === 'missing') {
        setNotFound(true);
        setIsLoading(false);
        markPrerenderReady();
        return;
      }
      if (result.state === 'error') {
        // Not "ready": prerender must not snapshot this (see GuideLoadFailed).
        console.error('Guide failed to load:', result.message);
        setLoadFailed(true);
        setIsLoading(false);
        return;
      }
      const data = result.data;

      setArticle(data);

      const relatedPromise = loadRelatedGuides({ slug: data.slug, title: data.title });

      if (data.hotel_ids && data.hotel_ids.length > 0) {
        const [{ data: hotelRows }, { data: sourceRows }, { data: allergyRows }, approvedReviews] = await Promise.all([
          supabase
            .from('hotels')
            .select('id, name, address, city, country, website_url, booking_url, allergy_score')
            .in('id', data.hotel_ids),
          supabase
            .from('hotel_sources')
            .select('hotel_id, snippet, raw_text')
            .in('hotel_id', data.hotel_ids)
            .eq('source_type', 'google'),
          supabase
            .from('hotel_allergy_info')
            .select('hotel_id, allergen_type, support_level, notes')
            .in('hotel_id', data.hotel_ids),
          // Loaded before markPrerenderReady() so approved reviews are in the static HTML.
          loadApprovedReviews('hotel', data.hotel_ids),
        ]);
        setReviewsByHotel(approvedReviews);

        if (hotelRows) {
          // Real evidence gathered by content-pipeline: an actual guest review
          // excerpt per hotel and, where the automated classifier recognized
          // specific allergens, structured per-allergen support info. Falls
          // back to a generic badge when no allergen was specifically matched
          // — never invents a claim the review didn't make.
          const mergedHotels: Hotel[] = (hotelRows as HotelRow[]).map((hotel) => {
            const source = sourceRows?.find((s) => s.hotel_id === hotel.id);
            const allergens = (allergyRows || []).filter((a) => a.hotel_id === hotel.id);

            const quote = source?.raw_text || source?.snippet || '';
            // Each tag is checked against the review it came from (its own
            // stored excerpt, falling back to the quote shown on the card).
            const features = allergens.length > 0
              ? [...new Set(allergens.map((a) => allergenTag(a.allergen_type, a.notes || quote)).filter((t): t is string => !!t))]
              : ['✅ Allergy-conscious reviews from real guests'];

            // No positive score next to a guest's warning (owner review
            // 2026-12-19, Scala / Intersur Buenos Aires: "3.8/5" beside a
            // celiac guest's problem report).
            const hasGlutenWarning = allergens.some(
              (a) => a.allergen_type === 'gluten' && classifyGlutenEvidence(a.notes || quote).verdict === 'negative',
            );
            if (hotel.allergy_score && !hasGlutenWarning) {
              features.push(`🛡️ Allergy score: ${hotel.allergy_score}/5`);
            }

            return {
              id: hotel.id,
              name: hotel.name,
              address: hotel.address || undefined,
              features,
              quote: source?.raw_text || source?.snippet || undefined,
              bookingUrl: hotel.booking_url || hotel.website_url || undefined,
              description: '',
            };
          });
          setHotels(mergedHotels);
          const firstCity = (hotelRows as HotelRow[]).find((h) => h.city)?.city;
          if (firstCity) setDestinationCity(firstCity);
          setGuideCities((hotelRows as HotelRow[]).map((h) => h.city).filter((c): c is string => !!c));
          const firstCountry = (hotelRows as HotelRow[]).find((r) => r.country)?.country;
          if (firstCountry) setDestinationCountry(firstCountry);
        }
      }

      setRelatedGuides(await relatedPromise);
      setIsLoading(false);
      markPrerenderReady();
    };

    fetchArticle();
  }, [slug]);

  if (notFound) return <NotFound />;
  if (loadFailed) return <GuideLoadFailed backTo="/destinations/" backLabel="All destination guides" />;
  // Render the article as soon as its own row is in; the venue cards and
  // "More Guides" fill in after. Each client render starts from scratch
  // (createRoot, not hydrate), so waiting for every request kept a generic
  // "Loading…" page on screen longer, and that identical shell is what Google
  // groups as duplicates ("Google chose different canonical than user").
  // Prerender still waits for markPrerenderReady(), so static HTML is complete.
  if (!article) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading…</div>;
  }

  // Trailing slash: matches the URL this route actually resolves to without
  // a redirect (see buildCanonical in utils/seo.ts for why).
  const articleUrl = `https://www.allergy-free-travel.com/destinations/${article.slug}/`;
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.meta_description || undefined,
    image: article.hero_image_url || undefined,
    datePublished: article.published_at || undefined,
    dateModified: article.updated_at || article.published_at || undefined,
    mainEntityOfPage: articleUrl,
    author: { "@type": "Organization", name: SITE_AUTHOR.name, url: SITE_AUTHOR.url },
    publisher: {
      "@type": "Organization",
      name: "Allergy-Free Travel",
      url: "https://www.allergy-free-travel.com/",
      logo: { "@type": "ImageObject", url: "https://www.allergy-free-travel.com/og-image.png" },
    },
    inLanguage: "en",
    // The place the guide is about, so search/AI engines can tie the page to
    // the city entity (only when the listed venues give us a real city).
    ...(destinationCity ? { about: { "@type": ["City", "TouristDestination"], name: destinationCity } } : {}),
  };
  // Real entities listed on the page (name + address only — no Review /
  // AggregateRating markup; see placesItemListJsonLd for why).
  const hotelsList = placesItemListJsonLd(
    hotels.map((p) => ({ name: p.name, address: p.address || undefined })),
    { type: "LodgingBusiness", name: `Allergy-friendly hotels in ${destinationCity || article.title}`, pageUrl: articleUrl },
  );
  // Only when the article itself has a visible FAQ section.
  const faqJsonLd = faqJsonLdFromMarkdown(article.content_markdown);
  const extraJsonLd = [articleJsonLd, hotelsList, faqJsonLd].filter(Boolean);
  const ctas = GUIDE_CTAS[article.slug];

  return (
    <div className="min-h-screen bg-white">
      <MetaManager
        dynamicData={{
          title: article.title,
          description: article.meta_description || undefined,
          image: article.hero_image_url || undefined,
          type: "article",
          canonical: articleUrl,
          jsonLdExtra: extraJsonLd,
        }}
      />

      <div className="container mx-auto px-4 py-12 max-w-3xl">
        <Link to="/destinations/" className="text-blue-600 hover:text-blue-800 text-sm font-medium mb-6 inline-block">
          &larr; All destinations
        </Link>

        <article className="bg-white">
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">{article.title}</h1>

          <ArticleByline publishedAt={article.published_at} updatedAt={article.updated_at} />

          <QuickAnswer
            kind="hotel"
            city={destinationCity}
            names={hotels.map((p) => p.name)}
            markdown={article.content_markdown}
          />

          {article.hero_image_url && (
            <figure className="mb-8">
              <img
                src={article.hero_image_url}
                alt={article.title}
                loading="eager"
                className="w-full h-64 sm:h-80 object-cover rounded-lg"
              />
              {article.hero_image_credit && (
                <figcaption className="text-xs text-gray-400 mt-1">{article.hero_image_credit}</figcaption>
              )}
            </figure>
          )}

          {article.meta_description && (
            <p className="text-lg text-muted-foreground mb-8">{article.meta_description}</p>
          )}

          {hotels.length > 0 && (
            <div className="mb-10">
              <TopHotelsSection
                hotels={hotels}
                destinationName={destinationCity || article.title}
                searchCity={destinationCity}
                reviewsByHotel={reviewsByHotel}
              />
              {destinationCity && <MoreOptionsOnGoogleMaps city={destinationCity} kind="hotels" />}
            </div>
          )}

          <div className="prose prose-blue max-w-none mb-10 border-t pt-8">
            <ArticleMarkdown
              markdown={article.content_markdown || ''}
              afterQuickAnswer={ctas?.afterQuickAnswer && (
                <GuideCtaBlock cta={ctas.afterQuickAnswer} placement={`${article.slug}-top`} />
              )}
              cityButtons={ctas?.cityButtons}
            />
          </div>

          <div className="mb-10">
            <AllergyCardPromo country={destinationCountry} refTag={ctas?.allergyCardRef} />
          </div>

          <div className="mb-10 empty:hidden">
            <TravelEssentials city={destinationCity} kind="hotel" />
          </div>

          <div className="mb-10">
            <NewsletterSignup source={guideNewsletterSource(article.slug, guideCities)} />
            <WhatsAppChannelLink placement="guide" className="mt-3 px-1" />
          </div>

          <RelatedGuides guides={relatedGuides} />

          <p className="text-sm text-gray-600">
            Looking for a specific destination?{" "}
            <Link to="/destinations/" className="text-blue-600 hover:text-blue-800 font-medium">
              Browse all destination guides →
            </Link>
          </p>
        </article>
      </div>
    </div>
  );
};

export default ArticleDetail;
