import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArticleMarkdown } from "@/components/ArticleMarkdown";
import { supabase } from "@/integrations/supabase/client";
import { MetaManager } from "@/components/MetaManager";
import { TopHotelsSection } from "@/components/reviews/TopHotelsSection";
import { Hotel } from "@/types/definitions";
import NotFound from "@/pages/NotFound";
import { markPrerenderNotReady, markPrerenderReady } from "@/utils/prerenderReady";
import { publishGuideSnapshot, readGuideSnapshot } from "@/utils/guideSnapshot";
import { loadPublishedGuide, loadRelatedGuides, type RelatedGuide } from "@/utils/guideData";
import { GuideLoadFailed } from "@/components/GuideLoadFailed";
import { RelatedGuides } from "@/components/RelatedGuides";
import { placesItemListJsonLd, faqJsonLdFromMarkdown, guestReportDescription } from "@/utils/jsonld";
import { GuideSummaryTable, type SummaryRow } from "@/components/GuideSummaryTable";
import { QuickAnswer } from "@/components/QuickAnswer";
import { AllergyCardPromo } from "@/components/AllergyCardPromo";
import { GuideCtaBlock } from "@/components/GuideCtaBlock";
import { GUIDE_CTAS } from "@/data/guideCtas";
import { TravelEssentials } from "@/components/TravelEssentials";
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup";
import { TripPackOffer } from "@/components/newsletter/TripPackOffer";
import { tripPackPageFor } from "@/constants/tripPack";
import { GfHotelsPackOffer } from "@/components/newsletter/GfHotelsPackOffer";
import { GlutenFreeHubLinks } from "@/components/GlutenFreeHubLinks";
import { isGlutenFreeGuide } from "@/utils/glutenGuide";
import { WhatsAppChannelLink } from "@/components/newsletter/WhatsAppChannelLink";
import { guideNewsletterSource } from "@/utils/newsletter";
import { MoreOptionsOnGoogleMaps } from "@/components/MoreOptionsOnGoogleMaps";
import { ArticleByline } from "@/components/ArticleByline";
import { AffiliateNotice } from "@/components/legal/AffiliateNotice";
import { SITE_AUTHOR } from "@/constants/author";
import { loadApprovedReviews, type PlaceReview } from "@/utils/placeReviews";
import { evidenceTags, tagText, pickReviews, secondReviewTags } from "@/utils/venueEvidence";
import { EvidenceQuickAnswer } from "@/components/EvidenceQuickAnswer";
import { usesEvidenceQuickAnswer, hidesPlacesWithoutEvidence } from "@/data/evidenceGuides";
import { sourceForQuote } from "@/utils/quoteSource";
import { useGuideAudience } from "@/hooks/useGuideAudience";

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
}

// Everything the page shows, as embedded in its static HTML (src/utils/guideSnapshot.ts).
interface GuideState {
  article: Article | null;
  hotels: Hotel[];
  summaryRows: SummaryRow[];
  reviewsByHotel: Record<string, PlaceReview[]>;
  destinationCity: string | null;
  destinationCountry: string | null;
  guideCities: string[];
  venueCities: [string, string | null][];
  relatedGuides: RelatedGuide[];
}

const ArticleDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const [initial] = useState(() => readGuideSnapshot<GuideState>('hotel', slug));
  const [article, setArticle] = useState<Article | null>(initial?.article ?? null);
  const [hotels, setHotels] = useState<Hotel[]>(initial?.hotels ?? []);
  const [summaryRows, setSummaryRows] = useState<SummaryRow[]>(initial?.summaryRows ?? []);
  const [reviewsByHotel, setReviewsByHotel] = useState<Record<string, PlaceReview[]>>(initial?.reviewsByHotel ?? {});
  const [destinationCity, setDestinationCity] = useState<string | null>(initial?.destinationCity ?? null);
  const [destinationCountry, setDestinationCountry] = useState<string | null>(initial?.destinationCountry ?? null);
  const [guideCities, setGuideCities] = useState<string[]>(initial?.guideCities ?? []);
  const [venueCities, setVenueCities] = useState<[string, string | null][]>(initial?.venueCities ?? []);
  const [relatedGuides, setRelatedGuides] = useState<RelatedGuide[]>(initial?.relatedGuides ?? []);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!slug) return;

    const fetchArticle = async () => {
      setIsLoading(true);
      markPrerenderNotReady();
      setNotFound(false);
      setLoadFailed(false);
      // A prerendered guide is already complete on screen: refresh it in the
      // background and keep it if that fails. Otherwise start from nothing.
      const embedded = readGuideSnapshot<GuideState>('hotel', slug);
      const state: GuideState = embedded ? { ...embedded } : { article: null, hotels: [], summaryRows: [], reviewsByHotel: {}, destinationCity: null, destinationCountry: null, guideCities: [], venueCities: [], relatedGuides: [] };
      const show = () => {
        setArticle(state.article);
        setHotels(state.hotels);
        setSummaryRows(state.summaryRows);
        setReviewsByHotel(state.reviewsByHotel);
        setDestinationCity(state.destinationCity);
        setDestinationCountry(state.destinationCountry);
        setGuideCities(state.guideCities);
        setVenueCities(state.venueCities);
        setRelatedGuides(state.relatedGuides);
      };
      if (embedded) show();
      else setArticle(null);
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
        if (!embedded) setLoadFailed(true);
        setIsLoading(false);
        return;
      }
      const data = result.data;

      state.article = data;
      if (!embedded) setArticle(data);

      const relatedPromise = loadRelatedGuides({ slug: data.slug, title: data.title });

      if (data.hotel_ids && data.hotel_ids.length > 0) {
        const [{ data: hotelRows }, { data: sourceRows, error: sourcesError }, approvedReviews] = await Promise.all([
          supabase
            .from('hotels')
            .select('id, name, address, city, country, website_url, booking_url')
            .in('id', data.hotel_ids),
          supabase
            .from('hotel_sources')
            .select('hotel_id, snippet, raw_text, source_url, scraped_at')
            .in('hotel_id', data.hotel_ids)
            .eq('source_type', 'google'),
          // Loaded before markPrerenderReady() so approved reviews are in the static HTML.
          loadApprovedReviews('hotel', data.hotel_ids),
        ]);
        if (!embedded || Object.keys(approvedReviews).length > 0) state.reviewsByHotel = approvedReviews;

        // A partly failed refresh must not strip quotes or tags off a complete page.
        if (hotelRows && !(embedded && sourcesError)) {
          // Each card's tags come only from the guest review excerpt shown on
          // that card (src/utils/venueEvidence.ts). The old "Allergy score:
          // x/5" was a keyword-classifier bucket, not a rating (3.8/5 on 491
          // of 714 hotels), so it is no longer shown (owner, 2026-12-21).
          // A hotel can have several stored Google review excerpts: show the
          // one that best documents an allergy experience, plus any other one
          // that reports a problem (src/utils/venueEvidence.ts pickReviews).
          const reviewsOf = (id: string) => pickReviews(
            (sourceRows || []).filter((s) => s.hotel_id === id).map((s) => s.raw_text || s.snippet),
          );
          // Listing policy (/about/#listing-policy): on reviewed guides, a hotel
          // whose review names no food allergy, celiac or allergen is left off.
          const listed = (hotelRows as HotelRow[]).filter(
            (h) => !hidesPlacesWithoutEvidence(data.slug) || reviewsOf(h.id).evidence,
          );
          // Source line under each quote: Google Maps link + retrieval date (src/utils/quoteSource.ts).
          const sourcesOf = (id: string) => (sourceRows || [])
            .filter((s) => s.hotel_id === id)
            .map((s) => ({ snippet: s.snippet, raw_text: s.raw_text, source_url: s.source_url, retrieved_at: s.scraped_at }));
          const mergedHotels: Hotel[] = listed.map((hotel) => {
            const { primary: quote, warning } = reviewsOf(hotel.id);
            const features = [...secondReviewTags(warning), ...evidenceTags(quote)].map(tagText);

            return {
              id: hotel.id,
              name: hotel.name,
              address: hotel.address || undefined,
              features,
              quote: quote || undefined,
              warningQuote: warning,
              quoteSource: sourceForQuote(sourcesOf(hotel.id), quote),
              warningQuoteSource: sourceForQuote(sourcesOf(hotel.id), warning),
              bookingUrl: hotel.booking_url || hotel.website_url || undefined,
              description: '',
            };
          });
          state.hotels = mergedHotels;
          state.summaryRows = listed.map((hotel, i) => ({
            evidence: reviewsOf(hotel.id).evidence,
            warningQuote: mergedHotels[i].warningQuote,
            id: hotel.id,
            name: hotel.name,
            city: hotel.city,
            country: hotel.country,
            address: hotel.address || undefined,
            features: mergedHotels[i].features || [],
            quote: mergedHotels[i].quote,
            link: mergedHotels[i].bookingUrl,
          }));
          state.venueCities = listed.map((h) => [h.name, h.city]);
          const firstCity = (hotelRows as HotelRow[]).find((h) => h.city)?.city;
          if (firstCity) state.destinationCity = firstCity;
          state.guideCities = (hotelRows as HotelRow[]).map((h) => h.city).filter((c): c is string => !!c);
          const firstCountry = (hotelRows as HotelRow[]).find((r) => r.country)?.country;
          if (firstCountry) state.destinationCountry = firstCountry;
        }
        show();
      }

      const related = await relatedPromise;
      if (related.length > 0) state.relatedGuides = related;
      show();
      publishGuideSnapshot({ kind: 'hotel', slug, state });
      setIsLoading(false);
      markPrerenderReady();
    };

    fetchArticle();
  }, [slug]);

  // Audience plan (2027-01-01): guide_view, and the city for booking clicks / signups.
  useGuideAudience({
    slug: article?.slug,
    title: article?.title,
    kind: "hotels",
    // A prerendered guide is complete from its snapshot; otherwise wait for the load.
    ready: !!article && (!isLoading || !!initial),
    destination: new Set(venueCities.map(([, c]) => (c || '').trim().toLowerCase()).filter(Boolean)).size > 1
      ? destinationCountry
      : destinationCity,
  });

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

  const cityByName = new Map(venueCities);
  // A guide whose hotels are in several cities (Swiss Alps: Zurich, Zermatt,
  // St. Moritz...) is about the country, not the first hotel's city.
  const multiCity = new Set(venueCities.map(([, c]) => (c || '').trim().toLowerCase()).filter(Boolean)).size > 1;
  const placeName = multiCity ? (destinationCountry || article.title) : (destinationCity || article.title);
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
    ...(destinationCity && !multiCity ? { about: { "@type": ["City", "TouristDestination"], name: destinationCity } } : {}),
  };
  // Real entities listed on the page (name + address only — no Review /
  // AggregateRating markup; see placesItemListJsonLd for why).
  const hotelsList = placesItemListJsonLd(
    hotels.map((p) => ({ name: p.name, address: p.address || undefined, description: guestReportDescription(p.features) })),
    { type: "LodgingBusiness", name: `Allergy-friendly hotels in ${placeName}`, pageUrl: articleUrl },
  );
  // Only when the article itself has a visible FAQ section.
  const faqJsonLd = faqJsonLdFromMarkdown(article.content_markdown);
  const extraJsonLd = [articleJsonLd, hotelsList, faqJsonLd].filter(Boolean);
  const ctas = GUIDE_CTAS[article.slug];
  const tripPackPage = tripPackPageFor(article.slug);
  const glutenFreeGuide = isGlutenFreeGuide(article.title, article.slug);
  // Quoted Quick answer (3 facts from the cards below), guide by guide while
  // the owner reviews each batch (src/data/evidenceGuides.ts). Falls back to
  // the generic one-paragraph answer when no excerpt qualifies.
  const evidenceQuickAnswer = usesEvidenceQuickAnswer(article.slug)
    ? EvidenceQuickAnswer({
        kind: 'hotel',
        venues: hotels.map((h) => ({ name: h.name, city: cityByName.get(h.name) ?? null, excerpt: h.quote })),
      })
    : null;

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

          {/* Before the first Booking.com link (Quick answer table, cards). */}
          {hotels.length > 0 && <AffiliateNotice className="mb-4" />}

          {!evidenceQuickAnswer && (
            <QuickAnswer
              kind="hotel"
              city={destinationCity}
              names={hotels.map((p) => p.name)}
              markdown={article.content_markdown}
            />
          )}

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

          {tripPackPage && <TripPackOffer page={tripPackPage} placement="intro" />}

          <GuideSummaryTable
            kind="hotel"
            rows={summaryRows}
            placeName={placeName}
            guideUrl={articleUrl}
            guideTitle={article.title}
          />

          {evidenceQuickAnswer}

          {hotels.length > 0 && (
            <div className="mb-10">
              <TopHotelsSection
                hotels={hotels}
                destinationName={placeName}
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

          {glutenFreeGuide && (
            <div className="mb-10">
              <GlutenFreeHubLinks kind="hotel" />
            </div>
          )}

          <div className="mb-10">
            {tripPackPage ? (
              <TripPackOffer page={tripPackPage} placement="end" />
            ) : glutenFreeGuide ? (
              <GfHotelsPackOffer page="guide" placement="end" />
            ) : (
              <NewsletterSignup source={guideNewsletterSource(article.slug, guideCities)} />
            )}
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
