import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArticleMarkdown } from "@/components/ArticleMarkdown";
import { supabase } from "@/integrations/supabase/client";
import { MetaManager } from "@/components/MetaManager";
import { TopHotelsSection } from "@/components/reviews/TopHotelsSection";
import { Hotel } from "@/types/definitions";
import NotFound from "@/pages/NotFound";
import { markPrerenderNotReady, markPrerenderReady } from "@/utils/prerenderReady";
import { placesItemListJsonLd, faqJsonLdFromMarkdown } from "@/utils/jsonld";
import { QuickAnswer } from "@/components/QuickAnswer";
import { AllergyCardPromo } from "@/components/AllergyCardPromo";
import { RomePilotPromo } from "@/components/tripPlan/RomePilotPromo";
import { TravelEssentials } from "@/components/TravelEssentials";
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup";
import { MoreOptionsOnGoogleMaps } from "@/components/MoreOptionsOnGoogleMaps";
import { ArticleByline } from "@/components/ArticleByline";
import { SITE_AUTHOR } from "@/constants/author";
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
  negative: "⚠️ Gluten-free: guest reported a cross-contamination problem",
  none: null,
};

function allergenTag(allergen: string, excerpt: string): string | null {
  if (!excerptMentionsAllergen(excerpt, allergen)) return null; // tag its own review doesn't support
  if (allergen === "gluten") return GLUTEN_TAG_BY_VERDICT[classifyGlutenEvidence(excerpt).verdict];
  return ALLERGEN_FEATURE_LABELS[allergen] || `${allergen} options`;
}

interface RelatedArticle {
  slug: string;
  title: string;
}

const ArticleDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const [article, setArticle] = useState<Article | null>(null);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [destinationCity, setDestinationCity] = useState<string | null>(null);
  const [relatedArticles, setRelatedArticles] = useState<RelatedArticle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;

    const fetchArticle = async () => {
      setIsLoading(true);
      markPrerenderNotReady();
      const { data, error } = await supabase
        .from('seo_articles')
        .select('title, slug, meta_description, content_markdown, hotel_ids, published_at, updated_at, hero_image_url, hero_image_credit')
        .eq('slug', slug)
        .eq('status', 'published')
        .eq('content_type', 'hotel')
        .single();

      if (error || !data) {
        setNotFound(true);
        setIsLoading(false);
        markPrerenderReady();
        return;
      }

      setArticle(data);

      const { data: related } = await supabase
        .from('seo_articles')
        .select('slug, title')
        .eq('status', 'published')
        .eq('content_type', 'hotel')
        .neq('slug', slug)
        .order('published_at', { ascending: false })
        .limit(3);
      if (related) setRelatedArticles(related);

      if (data.hotel_ids && data.hotel_ids.length > 0) {
        const [{ data: hotelRows }, { data: sourceRows }, { data: allergyRows }] = await Promise.all([
          supabase
            .from('hotels')
            .select('id, name, address, city, website_url, booking_url, allergy_score')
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
        ]);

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

            if (hotel.allergy_score) {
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
        }
      }

      setIsLoading(false);
      markPrerenderReady();
    };

    fetchArticle();
  }, [slug]);

  if (notFound) return <NotFound />;
  if (isLoading || !article) {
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
              />
              {destinationCity && <MoreOptionsOnGoogleMaps city={destinationCity} kind="hotels" />}
            </div>
          )}

          <div className="prose prose-blue max-w-none mb-10 border-t pt-8">
            <ArticleMarkdown markdown={article.content_markdown || ''} />
          </div>

          {/* Rome Celiac Shortlist pilot: its only link on the site (docs/trip-planning-service.md). */}
          {slug === "rome" && (
            <div className="mb-10">
              <RomePilotPromo />
            </div>
          )}

          <div className="mb-10">
            <AllergyCardPromo />
          </div>

          <div className="mb-10 empty:hidden">
            <TravelEssentials city={destinationCity} kind="hotel" />
          </div>

          <div className="mb-10">
            <NewsletterSignup source="article" />
          </div>

          {relatedArticles.length > 0 && (
            <div className="border-t pt-8 mb-6">
              <h2 className="text-lg font-semibold text-blue-800 mb-4">More Guides</h2>
              <ul className="space-y-2">
                {relatedArticles.map((a) => (
                  <li key={a.slug}>
                    <Link to={`/destinations/${a.slug}/`} className="text-blue-600 hover:text-blue-800">
                      {a.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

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
