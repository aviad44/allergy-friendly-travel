import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArticleMarkdown } from "@/components/ArticleMarkdown";
import { supabase } from "@/integrations/supabase/client";
import { MetaManager } from "@/components/MetaManager";
import { HotelCard } from "@/components/hotels/HotelCard";
import { type QuoteSource, sourceForQuote } from "@/utils/quoteSource";
import NotFound from "@/pages/NotFound";
import { markPrerenderNotReady, markPrerenderReady } from "@/utils/prerenderReady";
import { publishGuideSnapshot, readGuideSnapshot } from "@/utils/guideSnapshot";
import {
  loadPublishedGuide,
  loadRelatedGuides,
  loadNearbyRestaurantGuides,
  type RelatedGuide,
  type NearbyRestaurantGuide,
} from "@/utils/guideData";
import { NearbyRestaurantGuides } from "@/components/NearbyRestaurantGuides";
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup";
import { guideNewsletterSource } from "@/utils/newsletter";
import { hasConversionBlocks } from "@/data/restaurantGuideConversion";
import { getRegionForCountry } from "@/utils/regions";
import { GuideLoadFailed } from "@/components/GuideLoadFailed";
import { RelatedGuides } from "@/components/RelatedGuides";
import { TripPackOffer } from "@/components/newsletter/TripPackOffer";
import { tripPackPageFor } from "@/constants/tripPack";
import { GfHotelsPackOffer } from "@/components/newsletter/GfHotelsPackOffer";
import { GlutenFreeHubLinks } from "@/components/GlutenFreeHubLinks";
import { isGlutenFreeGuide } from "@/utils/glutenGuide";
import { WhatsAppChannelLink } from "@/components/newsletter/WhatsAppChannelLink";
import { placesItemListJsonLd, faqJsonLdFromMarkdown, guestReportDescription } from "@/utils/jsonld";
import { GuideSummaryTable } from "@/components/GuideSummaryTable";
import { QuickAnswer } from "@/components/QuickAnswer";
import { EvidenceQuickAnswer } from "@/components/EvidenceQuickAnswer";
import { usesEvidenceQuickAnswer, hidesPlacesWithoutEvidence } from "@/data/evidenceGuides";
import { evidenceTags, tagText, pickReviews, secondReviewTags } from "@/utils/venueEvidence";
import { isInAnotherCountry } from "../../supabase/functions/content-pipeline/country.ts";
import { AllergyCardPromo } from "@/components/AllergyCardPromo";
import { TravelEssentials } from "@/components/TravelEssentials";
import { MoreOptionsOnGoogleMaps } from "@/components/MoreOptionsOnGoogleMaps";
import { ArticleByline } from "@/components/ArticleByline";
import { SITE_AUTHOR } from "@/constants/author";
import { loadApprovedReviews, type PlaceReview } from "@/utils/placeReviews";
import { OwnerProvidedDetails } from "@/components/OwnerProvidedDetails";
import { ownerDetailsFor } from "@/data/ownerProvidedDetails";
import { PlaceReviews } from "@/components/placeReviews/PlaceReviews";
import { useGuideAudience } from "@/hooks/useGuideAudience";

interface Article {
  title: string;
  slug: string;
  meta_description: string | null;
  content_markdown: string | null;
  restaurant_ids: string[] | null;
  published_at: string | null;
  updated_at: string | null;
  hero_image_url: string | null;
  hero_image_credit: string | null;
}

interface RestaurantRow {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  cuisine_type: string | null;
  website_url: string | null;
  booking_url: string | null;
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
  // Set by hand, only after checking the place's own website or menu listing
  // says the whole food menu is plant-based (see supabase/manual/
  // 20261213_osaka_vegan_pilot.sql). Never set by content-pipeline, which
  // only ever writes guest-review allergens, so a re-discovery can't
  // overwrite it.
  vegan_verified: "🌱 100% vegan menu (checked on its own site)",
};

interface RestaurantCard {
  id: string;
  name: string;
  address?: string;
  fullyVegan: boolean;
  features: string[];
  quote?: string;
  warningQuote?: string;
  quoteSource?: QuoteSource;
  warningQuoteSource?: QuoteSource;
  city?: string | null;
  bookingUrl?: string;
}

// Everything the page shows, as embedded in its static HTML (src/utils/guideSnapshot.ts).
interface GuideState {
  article: Article | null;
  restaurants: RestaurantCard[];
  reviewsByRestaurant: Record<string, PlaceReview[]>;
  destinationCity: string | null;
  destinationCountry: string | null;
  relatedGuides: RelatedGuide[];
  nearbyGuides: NearbyRestaurantGuide[];
}

const RestaurantDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const [initial] = useState(() => readGuideSnapshot<GuideState>('restaurant', slug));
  const [article, setArticle] = useState<Article | null>(initial?.article ?? null);
  const [restaurants, setRestaurants] = useState<RestaurantCard[]>(initial?.restaurants ?? []);
  const [reviewsByRestaurant, setReviewsByRestaurant] = useState<Record<string, PlaceReview[]>>(initial?.reviewsByRestaurant ?? {});
  const [destinationCity, setDestinationCity] = useState<string | null>(initial?.destinationCity ?? null);
  const [destinationCountry, setDestinationCountry] = useState<string | null>(initial?.destinationCountry ?? null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [relatedGuides, setRelatedGuides] = useState<RelatedGuide[]>(initial?.relatedGuides ?? []);
  const [nearbyGuides, setNearbyGuides] = useState<NearbyRestaurantGuide[]>(initial?.nearbyGuides ?? []);

  useEffect(() => {
    if (!slug) return;

    const fetchArticle = async () => {
      setIsLoading(true);
      markPrerenderNotReady();
      setNotFound(false);
      setLoadFailed(false);
      // A prerendered guide is already complete on screen: refresh it in the
      // background and keep it if that fails. Otherwise start from nothing.
      const embedded = readGuideSnapshot<GuideState>('restaurant', slug);
      const state: GuideState = embedded ? { ...embedded } : { article: null, restaurants: [], reviewsByRestaurant: {}, destinationCity: null, destinationCountry: null, relatedGuides: [], nearbyGuides: [] };
      const show = () => {
        setArticle(state.article);
        setRestaurants(state.restaurants);
        setReviewsByRestaurant(state.reviewsByRestaurant);
        setDestinationCity(state.destinationCity);
        setDestinationCountry(state.destinationCountry);
        setRelatedGuides(state.relatedGuides);
        setNearbyGuides(state.nearbyGuides);
      };
      if (embedded) show();
      else setArticle(null);
      const result = await loadPublishedGuide<Article>(
        slug, 'restaurant',
        'title, slug, meta_description, content_markdown, restaurant_ids, published_at, updated_at, hero_image_url, hero_image_credit',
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
      const nearbyPromise = hasConversionBlocks(data.slug)
        ? loadNearbyRestaurantGuides(data.slug, getRegionForCountry)
        : Promise.resolve([]);

      if (data.restaurant_ids && data.restaurant_ids.length > 0) {
        const [{ data: restaurantRows }, { data: sourceRows, error: sourcesError }, { data: allergyRows, error: allergyError }, approvedReviews] = await Promise.all([
          supabase
            .from('restaurants')
            .select('id, name, address, city, country, cuisine_type, website_url, booking_url')
            .in('id', data.restaurant_ids),
          supabase
            .from('restaurant_sources')
            .select('restaurant_id, snippet, raw_text, source_url, created_at')
            .in('restaurant_id', data.restaurant_ids)
            .eq('source_type', 'google'),
          supabase
            .from('restaurant_allergy_info')
            .select('restaurant_id, allergen_type, support_level')
            .in('restaurant_id', data.restaurant_ids),
          // Loaded before markPrerenderReady() so approved reviews are in the static HTML.
          loadApprovedReviews('restaurant', data.restaurant_ids),
        ]);
        // A partly failed refresh must not strip quotes or tags off a complete page.
        const keepEmbedded = embedded && (sourcesError || allergyError);
        if (!embedded || Object.keys(approvedReviews).length > 0) state.reviewsByRestaurant = approvedReviews;

        if (restaurantRows && !keepEmbedded) {
          // Same city name, other country (Athens, GA, USA in the Athens,
          // Greece guide): off the page. Everything below (table, cards,
          // counts, JSON-LD) is built from this one list.
          const inCountry = (restaurantRows as RestaurantRow[]).filter((r) => !isInAnotherCountry(r.address, r.country));
          // Listing policy (/about/#listing-policy): on reviewed guides, a
          // restaurant whose review names no food allergy, celiac or allergen
          // is left off (the hand-checked fully vegan ones stay).
          // Best-documented review per place, plus any other one reporting a
          // problem (src/utils/venueEvidence.ts pickReviews).
          const reviewsOf = (id: string) => pickReviews(
            (sourceRows || []).filter((s) => s.restaurant_id === id).map((s) => s.raw_text || s.snippet),
          );
          const listed = inCountry.filter((r) => {
            if (!hidesPlacesWithoutEvidence(data.slug)) return true;
            const verifiedVegan = (allergyRows || []).some((a) => a.restaurant_id === r.id && a.allergen_type === 'vegan_verified');
            return verifiedVegan || reviewsOf(r.id).evidence;
          });
          // Source line under each quote: Google Maps link + date we stored it (src/utils/quoteSource.ts).
          const sourcesOf = (id: string) => (sourceRows || [])
            .filter((s) => s.restaurant_id === id)
            .map((s) => ({ snippet: s.snippet, raw_text: s.raw_text, source_url: s.source_url, retrieved_at: s.created_at }));
          const merged: RestaurantCard[] = listed.map((restaurant) => {
            let allergens = (allergyRows || []).filter((a) => a.restaurant_id === restaurant.id);
            const fullyVegan = allergens.some((a) => a.allergen_type === 'vegan_verified');
            // The checked "100% vegan" tag replaces the weaker review-based one.
            if (fullyVegan) allergens = allergens.filter((a) => a.allergen_type !== 'vegan');

            // Tags only from the guest review excerpt on this card (see
            // src/utils/venueEvidence.ts); the old "Allergy score: x/5" was a
            // keyword-classifier bucket, not a rating (owner, 2026-12-21).
            // The hand-checked "100% vegan" tag is the one exception.
            const { primary: quote, warning } = reviewsOf(restaurant.id);
            const features = [...secondReviewTags(warning), ...evidenceTags(quote)].map(tagText);
            if (fullyVegan) features.unshift(ALLERGEN_FEATURE_LABELS.vegan_verified);
            if (restaurant.cuisine_type) features.unshift(`🍴 ${restaurant.cuisine_type}`);

            return {
              id: restaurant.id,
              name: restaurant.name,
              address: restaurant.address || undefined,
              fullyVegan,
              features,
              quote: quote || undefined,
              warningQuote: warning,
              quoteSource: sourceForQuote(sourcesOf(restaurant.id), quote),
              warningQuoteSource: sourceForQuote(sourcesOf(restaurant.id), warning),
              city: restaurant.city,
              bookingUrl: restaurant.booking_url || restaurant.website_url || undefined,
            };
          });
          state.restaurants = merged;
          const firstCity = inCountry.find((r) => r.city)?.city;
          if (firstCity) state.destinationCity = firstCity;
          const firstCountry = inCountry.find((r) => r.country)?.country;
          if (firstCountry) state.destinationCountry = firstCountry;
        }
        show();
      }

      const [related, nearby] = await Promise.all([relatedPromise, nearbyPromise]);
      if (nearby.length > 0) state.nearbyGuides = nearby;
      // Don't list a guide twice when it is already in the nearby block.
      const nearbySlugs = new Set(state.nearbyGuides.map((g) => g.slug));
      if (related.length > 0) state.relatedGuides = related.filter((g) => !(g.content_type === 'restaurant' && nearbySlugs.has(g.slug)));
      show();
      publishGuideSnapshot({ kind: 'restaurant', slug, state });
      setIsLoading(false);
      markPrerenderReady();
    };

    fetchArticle();
  }, [slug]);

  const fullyVeganNames = restaurants.filter((r) => r.fullyVegan).map((r) => r.name);
  // Conversion blocks (src/data/restaurantGuideConversion.ts). Only with a real
  // city from the guide's restaurant rows, which the UTMs and Kit tag use.
  const conversion = hasConversionBlocks(article?.slug) && !!destinationCity;

  // Audience plan (2027-01-01): guide_view, and the city for restaurant clicks / signups.
  useGuideAudience({
    slug: article?.slug,
    title: article?.title,
    kind: "restaurants",
    // A prerendered guide is complete from its snapshot; otherwise wait for the load.
    ready: !!article && (!isLoading || !!initial),
    destination: destinationCity || destinationCountry,
  });

  if (notFound) return <NotFound />;
  if (loadFailed) return <GuideLoadFailed backTo="/restaurants/" backLabel="All restaurant guides" />;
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
  const articleUrl = `https://www.allergy-free-travel.com/restaurants/${article.slug}/`;
  const tripPackPage = tripPackPageFor(article.slug);
  const glutenFreeGuide = isGlutenFreeGuide(article.title, article.slug);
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
  const restaurantsList = placesItemListJsonLd(
    restaurants.map((p) => ({ name: p.name, address: p.address || undefined, description: guestReportDescription(p.features) })),
    { type: "Restaurant", name: `Allergy-friendly restaurants in ${destinationCity || article.title}`, pageUrl: articleUrl },
  );
  // Only when the article itself has a visible FAQ section.
  const faqJsonLd = faqJsonLdFromMarkdown(article.content_markdown);
  const extraJsonLd = [articleJsonLd, restaurantsList, faqJsonLd].filter(Boolean);
  // Quoted Quick answer for guides in the current batch (src/data/evidenceGuides.ts).
  const evidenceQuickAnswer = usesEvidenceQuickAnswer(article.slug)
    ? EvidenceQuickAnswer({
        kind: 'restaurant',
        venues: restaurants.map((r) => ({ name: r.name, city: r.city, excerpt: r.quote })),
      })
    : null;

  return (
    <div className="min-h-screen bg-white">
      <MetaManager
        routeKey="/restaurants"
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
        <Link to="/restaurants/" className="text-blue-600 hover:text-blue-800 text-sm font-medium mb-6 inline-block">
          &larr; All restaurant guides
        </Link>

        <article className="bg-white">
          <h1 className="font-display text-3xl sm:text-4xl font-bold mb-3 text-blue-800">{article.title}</h1>

          <ArticleByline publishedAt={article.published_at} updatedAt={article.updated_at} />

          {!evidenceQuickAnswer && (
            <QuickAnswer
              kind="restaurant"
              city={destinationCity}
              names={restaurants.map((p) => p.name)}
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
            kind="restaurant"
            rows={restaurants.map((r) => ({ id: r.id, name: r.name, city: r.city, address: r.address, features: r.features, link: r.bookingUrl, quote: r.quote, warningQuote: r.warningQuote }))}
            placeName={destinationCity || article.title}
            guideUrl={articleUrl}
            guideTitle={article.title}
          />

          {evidenceQuickAnswer}

          {conversion && (
            <div className="mb-10">
              <AllergyCardPromo country={destinationCountry} utmCity={destinationCity} />
            </div>
          )}

          {restaurants.length > 0 && (
            <section className="space-y-4 sm:space-y-6 md:space-y-8 mb-10">
              <h2 className="text-xl sm:text-2xl md:text-3xl font-display font-semibold">
                Top Allergy-Friendly Restaurants in {destinationCity || article.title}
              </h2>
              {fullyVeganNames.length > 0 && (
                <aside className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-900">
                  <p className="font-semibold mb-1">
                    🌱 Fully vegan{destinationCity ? ` in ${destinationCity}` : ''}: {fullyVeganNames.join(', ')}
                  </p>
                  <p>
                    We checked each place's own website or menu listing, which says the whole food menu is
                    plant-based. Menus change, so confirm with the restaurant, especially about cross-contact
                    if you also have a food allergy.
                  </p>
                </aside>
              )}
              <div className="grid gap-6 sm:gap-8 md:gap-10">
                {restaurants.map((restaurant) => {
                  const ownerDetails = ownerDetailsFor(restaurant.id);
                  return (
                  <HotelCard
                    key={restaurant.id}
                    name={restaurant.name}
                    address={restaurant.address || ''}
                    features={restaurant.features}
                    quote={restaurant.quote}
                    warningQuote={restaurant.warningQuote}
                    quoteSource={restaurant.quoteSource}
                    warningQuoteSource={restaurant.warningQuoteSource}
                    bookingUrl={restaurant.bookingUrl || '#'}
                    category="restaurant"
                    afterQuote={ownerDetails && <OwnerProvidedDetails details={ownerDetails} />}
                    footerExtra={
                      <PlaceReviews
                        placeType="restaurant"
                        placeId={restaurant.id}
                        placeName={restaurant.name}
                        reviews={reviewsByRestaurant[restaurant.id] || []}
                      />
                    }
                  />
                  );
                })}
              </div>
              {destinationCity && <MoreOptionsOnGoogleMaps city={destinationCity} kind="restaurants" />}
            </section>
          )}

          <div className="prose prose-blue max-w-none mb-10 border-t pt-8">
            <ArticleMarkdown markdown={article.content_markdown || ''} />
          </div>

          {!conversion && (
            <div className="mb-10">
              <AllergyCardPromo country={destinationCountry} />
            </div>
          )}

          <div className="mb-10 empty:hidden">
            <TravelEssentials
              city={destinationCity}
              kind="restaurant"
              insuranceUtmCity={conversion ? destinationCity : undefined}
            />
          </div>

          {glutenFreeGuide && (
            <div className="mb-10">
              <GlutenFreeHubLinks kind="restaurant" />
            </div>
          )}

          {conversion ? (
            <div className="mb-10">
              {glutenFreeGuide && !tripPackPage ? (
                <GfHotelsPackOffer page="guide" placement="end" />
              ) : (
                <NewsletterSignup source={guideNewsletterSource(article.slug, [destinationCity])} />
              )}
              <WhatsAppChannelLink placement="restaurant-guide" className="mt-3 px-1" />
            </div>
          ) : (
            <div className="mb-10">
              {tripPackPage ? (
                <TripPackOffer page={tripPackPage} placement="end" />
              ) : (
                glutenFreeGuide && <GfHotelsPackOffer page="guide" placement="end" />
              )}
              <WhatsAppChannelLink placement="restaurant-guide" className="px-1" />
            </div>
          )}

          {conversion && <NearbyRestaurantGuides guides={nearbyGuides} city={destinationCity} />}

          <RelatedGuides guides={relatedGuides} />

          <p className="text-sm text-gray-600">
            Looking for a place to stay?{" "}
            <Link to="/destinations/" className="text-blue-600 hover:text-blue-800 font-medium">
              Browse all destination guides →
            </Link>
          </p>
        </article>
      </div>
    </div>
  );
};

export default RestaurantDetail;
