import React, { Suspense, lazy, useEffect, useRef } from 'react';
import { trackMetaPageView } from '@/utils/metaPixel';
import {
  BrowserRouter as Router,
  Route,
  Routes,
  useLocation
} from 'react-router-dom';
import { ThemeProvider } from '@/components/theme-provider';
import { useTheme } from 'next-themes';
import { Toaster } from '@/components/ui/toaster';
import { MainLayout } from '@/components/MainLayout';
import { HelmetProvider } from 'react-helmet-async';
import { SEOHead } from "@/components/SEOHead";
import { DefaultMetaTags } from "@/components/DefaultMetaTags";
// Statically imported (not lazy): "/" is the single most common landing
// route, so lazy-loading it only added a chunk-fetch round trip before its
// LCP hero image could even be discovered — pure cost, no bundle savings.
import Index from '@/pages/Index';
import { ALLERGY_CARD_LANGUAGES } from '@/data/allergyCardLanguages';

const DestinationsIndex = lazy(() => import('@/pages/destinations'));
const HotelChains = lazy(() => import('@/pages/destinations/HotelChains'));
const Contact = lazy(() => import('@/pages/Contact'));
const AboutUs = lazy(() => import('@/pages/AboutUs'));
const Categories = lazy(() => import('@/pages/Categories'));
const NotFound = lazy(() => import('@/pages/NotFound'));
const DirectChat = lazy(() => import('@/pages/DirectChat'));
const Reviews = lazy(() => import('@/pages/Reviews'));
const FAQ = lazy(() => import('@/pages/FAQ'));
const SearchResults = lazy(() => import('@/pages/SearchResults'));
const Sitemap = lazy(() => import('@/pages/Sitemap'));
const Terms = lazy(() => import('@/pages/Terms'));
const AllergyTranslationCard = lazy(() => import('@/pages/AllergyTranslationCard'));
const ThaiPeanutAllergyCard = lazy(() => import('@/pages/ThaiPeanutAllergyCard'));
const AllergyCardLanguagePage = lazy(() => import('@/pages/AllergyCardLanguagePage'));
const Privacy = lazy(() => import('@/pages/Privacy'));
const AffiliateDisclosure = lazy(() => import('@/pages/AffiliateDisclosure'));
const Accessibility = lazy(() => import('@/pages/Accessibility'));
const CruiseLines = lazy(() => import('@/pages/destinations/CruiseLines'));
const Airlines = lazy(() => import('./pages/destinations/Airlines'));
const NewYearsEve = lazy(() => import('./pages/destinations/NewYearsEve'));
const ValentinesDayHotels = lazy(() => import('./pages/destinations/ValentinesDayHotels'));
const GlutenFreePizza = lazy(() => import('./pages/destinations/GlutenFreePizza'));
const Madrid = lazy(() => import('./pages/destinations/Madrid'));
const FlyingWithEpipens = lazy(() => import('./pages/destinations/FlyingWithEpipens'));
const FlyingWithEpipensNorthAmerica = lazy(() => import('./pages/destinations/FlyingWithEpipensNorthAmerica'));
const ArticleDetail = lazy(() => import('@/pages/ArticleDetail'));
const Restaurants = lazy(() => import('@/pages/Restaurants'));
const RestaurantDetail = lazy(() => import('@/pages/RestaurantDetail'));
const DestinationRegionHub = lazy(() => import('@/pages/destinations/RegionHub'));
const RestaurantRegionHub = lazy(() => import('@/pages/restaurants/RegionHub'));
const GlutenFree = lazy(() => import('@/pages/GlutenFree'));
const GlutenFreeHotels = lazy(() => import('@/pages/GlutenFreeHotels'));
const NewsIndex = lazy(() => import('@/pages/news/NewsIndex'));
const NewsArticle = lazy(() => import('@/pages/news/NewsArticle'));
const NewsletterAction = lazy(() => import('@/pages/NewsletterAction'));
const TripPackThanks = lazy(() => import('@/pages/TripPackThanks'));
const PlaceReviewAction = lazy(() => import('@/pages/PlaceReviewAction'));
const LatestGuides = lazy(() => import('@/pages/LatestGuides'));
const GetTheBadge = lazy(() => import('@/pages/GetTheBadge'));
const HotelBadgeConfirm = lazy(() => import('@/pages/HotelBadgeConfirm'));
const VerifiedHotels = lazy(() => import('@/pages/VerifiedHotels'));
// import MenuScanner from "./pages/MenuScanner"; // Temporarily disabled

const RouteLoader = () => (
  <div className="flex justify-center items-center min-h-[60vh]">
    <div className="w-8 h-8 border-2 border-[#00b397] border-t-transparent rounded-full animate-spin"></div>
  </div>
);

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

// Meta Pixel PageView on in-app navigation (the Pixel's own history tracking
// is off, see index.html). The first page is reported by index.html.
const MetaRoutePageViews = () => {
  const { pathname, search } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    trackMetaPageView();
  }, [pathname, search]);
  return null;
};

const AppContent = () => {
  const { theme, setTheme } = useTheme();
  const location = useLocation();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const storedTheme = localStorage.getItem('theme');
      if (storedTheme) {
        setTheme(storedTheme);
      } else {
        setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      }
    }
  }, [setTheme]);

  return (
    <>
      <ScrollToTop />
      <MetaRoutePageViews />
      <SEOHead />
      <DefaultMetaTags />
      <Toaster />
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route path="/" element={<Index />} />
            <Route path="/destinations" element={<DestinationsIndex />} />
            <Route path="/destinations/hotel-chains" element={<HotelChains />} />
            <Route path="/search-results" element={<SearchResults />} />
            <Route path="/restaurants" element={<Restaurants />} />
            <Route path="/restaurants/region/:region" element={<RestaurantRegionHub />} />
            <Route path="/restaurants/:slug" element={<RestaurantDetail />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/about" element={<AboutUs />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/direct-chat" element={<DirectChat />} />
            <Route path="/reviews" element={<Reviews />} />
            <Route path="/reviews/confirm" element={<PlaceReviewAction mode="confirm" />} />
            <Route path="/reviews/moderate" element={<PlaceReviewAction mode="moderate" />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/sitemap" element={<Sitemap />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/allergy-translation-card" element={<AllergyTranslationCard />} />
            <Route path="/allergy-translation-card/thai-peanut-allergy" element={<ThaiPeanutAllergyCard />} />
            {/* Language landing pages (japanese, thai, italian...), one per entry in src/data/allergyCardLanguages.ts */}
            {ALLERGY_CARD_LANGUAGES.map((l) => (
              <Route key={l.slug} path={`/allergy-translation-card/${l.slug}`} element={<AllergyCardLanguagePage language={l} />} />
            ))}
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/affiliate-disclosure" element={<AffiliateDisclosure />} />
            <Route path="/accessibility" element={<Accessibility />} />
            <Route path="/destinations/cruise-lines" element={<CruiseLines />} />
            <Route path="/destinations/airlines" element={<Airlines />} />
            <Route path="/destinations/new-years-eve-food-allergies" element={<NewYearsEve />} />
            <Route path="/destinations/valentines-day-allergy-friendly-hotels" element={<ValentinesDayHotels />} />
            <Route path="/destinations/gluten-free-pizza-celiac" element={<GlutenFreePizza />} />
            <Route path="/destinations/madrid" element={<Madrid />} />
            <Route path="/destinations/flying-with-epipens" element={<FlyingWithEpipens />} />
            <Route path="/destinations/flying-with-epipens-north-america" element={<FlyingWithEpipensNorthAmerica />} />
            <Route path="/destinations/region/:region" element={<DestinationRegionHub />} />
            <Route path="/gluten-free" element={<GlutenFree />} />
            <Route path="/gluten-free-hotels" element={<GlutenFreeHotels />} />
            <Route path="/news" element={<NewsIndex />} />
            <Route path="/news/:slug" element={<NewsArticle />} />
            {/* Landing pages for links inside newsletter emails. noindex, and
                deliberately not in STATIC_PATHS (sitemap/prerender). */}
            <Route path="/newsletter/confirm" element={<NewsletterAction action="confirm" />} />
            <Route path="/newsletter/unsubscribe" element={<NewsletterAction action="unsubscribe" />} />
            <Route path="/trip-pack/london" element={<TripPackThanks />} />
            <Route path="/trip-pack/gluten-free-hotels" element={<TripPackThanks pack="gluten-free-hotels" />} />
            {/* Hotel badge program: questionnaire, email confirmation landing (noindex), public list. */}
            <Route path="/get-the-badge" element={<GetTheBadge />} />
            <Route path="/get-the-badge/confirm" element={<HotelBadgeConfirm />} />
            <Route path="/verified" element={<VerifiedHotels />} />
            {/* Instagram "link in bio" page: noindex, not in STATIC_PATHS. */}
            <Route path="/latest" element={<LatestGuides />} />
            {/* <Route path="/menu-scanner" element={<MenuScanner />} /> */}
            {/* Catch-all for auto-generated hotel-guide slugs not covered by a
                static page above (React Router ranks literal segments above
                this dynamic one, so none of the routes above are shadowed).
                ArticleDetail renders its own NotFound if the slug doesn't
                exist in seo_articles. */}
            <Route path="/destinations/:slug" element={<ArticleDetail />} />
            {/* Catch-all for any URL no route above matches. Without it React
                Router matched nothing and rendered a completely blank page
                (not even the header/footer) for unknown URLs, and for any
                brand-new route requested by a visitor still holding the
                previous deploy's cached index.html. React Router ranks "*"
                below every other route, so nothing above is shadowed. The
                host still answers 200 for these (SPA rewrite), so this is a
                "soft 404": NotFound sets robots noindex to keep them out of
                the index. */}
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  );
};

function App() {
  return (
    <Router>
      <HelmetProvider>
        <ThemeProvider defaultTheme="system" storageKey="vite-ui-theme">
          <AppContent />
        </ThemeProvider>
      </HelmetProvider>
    </Router>
  );
}

export default App;
