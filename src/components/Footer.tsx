import { Link, useLocation } from "react-router-dom";
import { HOME_CONTENT } from "@/constants/home";
import { Separator } from "@/components/ui/separator";
import { Facebook } from "lucide-react";
import { isAffiliateActive } from "@/utils/bookingAffiliate";
import { isAmazonActive, isSafetyWingActive } from "@/constants/affiliates";
import { NEWSLETTER_ENABLED } from "@/constants/newsletter";
import { NewsletterSignup } from "@/components/newsletter/NewsletterSignup";
import { WhatsAppChannelLink } from "@/components/newsletter/WhatsAppChannelLink";
import { ALLERGY_CARD_LANGUAGES } from "@/data/allergyCardLanguages";
import { hasConversionBlocks } from "@/data/restaurantGuideConversion";
import { tripPackPageFor } from "@/constants/tripPack";
import { openConsentPreferences } from "@/utils/consent";

// Card page + its language landing pages (no trailing slash): they embed the
// generator, whose thank-you block already has the email signup.
const CARD_SIGNUP_FREE_PATHS = new Set([
  "/allergy-translation-card",
  ...ALLERGY_CARD_LANGUAGES.map((l) => `/allergy-translation-card/${l.slug}`),
]);

export const Footer = () => {
  const currentYear = new Date().getFullYear();
  const menuItems = HOME_CONTENT.navigation.menu.items;
  // The translation card page has its own email + WhatsApp block (thank-you
  // block after a card is made), so the footer copy is left out there (owner, 2026-12-20).
  const { pathname } = useLocation();
  // Same on the language landing pages (/allergy-translation-card/japanese/ ...), which embed the generator.
  // Restaurant guides with the conversion blocks have their own email signup (city tag) and WhatsApp line.
  const restaurantGuide = pathname.match(/^\/restaurants\/([^/]+)\/?$/)?.[1];
  // The London guides end with the trip pack form, which is the same email list.
  const guideSlug = pathname.match(/^\/(?:restaurants|destinations)\/([^/]+)\/?$/)?.[1];
  const hideSignup =
    tripPackPageFor(guideSlug) !== undefined ||
    CARD_SIGNUP_FREE_PATHS.has(pathname.replace(/\/+$/, '')) ||
    (restaurantGuide !== undefined && restaurantGuide !== 'region' && hasConversionBlocks(restaurantGuide));
  
  return (
    <footer className="bg-muted/30 py-8 mt-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="text-base font-semibold mb-4">
              {HOME_CONTENT.navigation.brand}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              Helping travelers with allergies and dietary restrictions find places to stay and eat, with real guest reviews.
            </p>
            <p className="text-sm text-muted-foreground" itemProp="copyrightNotice">
              © {currentYear} {HOME_CONTENT.navigation.brand}. All rights reserved by <span itemProp="author" itemScope itemType="https://schema.org/Organization"><span itemProp="name">Allergy-Free Travel Team</span></span>
            </p>
            {(isAffiliateActive() || isSafetyWingActive() || isAmazonActive()) && (
              <p className="text-xs text-muted-foreground mt-2">
                Some links on this site (Booking.com{isSafetyWingActive() ? ", SafetyWing" : ""}{isAmazonActive() ? ", Amazon" : ""}) are affiliate links: if you book or buy through them we may earn a commission, at no extra cost to you. It never affects which hotels we list or how we rank them.
                {isAmazonActive() && " As an Amazon Associate we earn from qualifying purchases."}{" "}
                <Link to="/affiliate-disclosure/" className="underline hover:text-primary">How we earn money</Link>
              </p>
            )}
          </div>
          
          <div>
            <h3 className="text-base font-semibold mb-4">Quick Links</h3>
            <ul className="space-y-2">
              {menuItems.map((item, index) => (
                <li key={index}>
                  <Link 
                    to={item.href} 
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {item.title}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/allergy-translation-card/"
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Allergy Translation Card
                </Link>
              </li>
              <li>
                <Link
                  to="/get-the-badge/"
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Run a hotel? Get the badge
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-base font-semibold mb-4">Popular Destinations</h3>
            <ul className="space-y-2">
              <li>
                <Link to="/destinations/london/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  London, UK
                </Link>
              </li>
              <li>
                <Link to="/destinations/abu-dhabi/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Abu Dhabi, UAE
                </Link>
              </li>
              <li>
                <Link to="/destinations/cyprus/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Cyprus
                </Link>
              </li>
              <li>
                <Link to="/destinations/rome/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Rome, Italy
                </Link>
              </li>
              <li>
                <Link to="/destinations/madrid/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Madrid, Spain
                </Link>
              </li>
              <li>
                <Link to="/gluten-free/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Gluten-Free &amp; Celiac Guide
                </Link>
              </li>
              <li>
                <Link to="/gluten-free-hotels/" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Gluten-Free Hotels
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {!hideSignup && (
          <>
            <Separator className="my-6" />
            <div className="max-w-xl">
              {NEWSLETTER_ENABLED && <NewsletterSignup source="footer" variant="compact" />}
              <WhatsAppChannelLink placement="footer" className={NEWSLETTER_ENABLED ? "mt-3" : ""} />
            </div>
          </>
        )}

        <Separator className="my-6" />

        <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex flex-wrap gap-x-4 gap-y-2 items-center justify-center sm:justify-start">
            <Link to="/privacy/" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <Link to="/terms/" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              Terms of Use
            </Link>
            <Link to="/affiliate-disclosure/" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              Affiliate Disclosure
            </Link>
            <Link to="/accessibility/" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              Accessibility
            </Link>
            {/* Both reopen the consent panel (src/components/consent/ConsentBanner.tsx). */}
            <button
              type="button"
              onClick={openConsentPreferences}
              className="text-xs text-muted-foreground hover:text-primary transition-colors underline-offset-2"
            >
              Cookie settings
            </button>
            <button
              type="button"
              onClick={openConsentPreferences}
              className="text-xs text-muted-foreground hover:text-primary transition-colors underline-offset-2"
            >
              Do Not Sell or Share My Personal Information
            </button>
            <Link to="/sitemap/" className="text-xs text-muted-foreground hover:text-primary transition-colors">
              Sitemap
            </Link>
            <a 
              href="https://www.facebook.com/profile.php?id=61575678085420" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-muted-foreground hover:text-blue-600 transition-colors"
              aria-label="Allergy Free Travel Facebook Page"
            >
              <Facebook size={20} />
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            Last updated: {new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })}
          </p>
        </div>
      </div>
    </footer>
  );
};
