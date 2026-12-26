import { Link } from "react-router-dom";
import { Languages } from "lucide-react";
import { ALLERGY_CARD_LANGUAGES, type AllergyCardLanguage } from "@/data/allergyCardLanguages";
import { withGuideUtm } from "@/data/restaurantGuideConversion";
import { trackGAEvent } from "@/utils/googleAnalytics";

// Contextual internal link to /allergy-translation-card, dropped into every
// destination and restaurant guide (both the ~35 auto-generated articles via
// ArticleDetail/RestaurantDetail, and the 26 curated destination pages via
// DestinationReviews). The tool itself has real SEO/GEO value (see the fixes
// on that page) but had almost no internal links pointing to it from the
// rest of the site — this is that link, framed as a genuinely useful next
// step for someone reading a destination guide, not a boilerplate footer ad.
//
// `country` (optional, from the guide's own hotels/restaurants rows) adds
// links to ready-made cards / language pages for that country when they
// exist. First: the Thai peanut allergy card (2026-12-14). Language landing
// pages added 2026-12-20 (10 languages), so every guide in those countries
// (Tokyo, Bangkok, Rome, Madrid, Paris...) links back to its page.
// Built from src/data/allergyCardLanguages.ts: every guide whose country has
// a language page links to it. Extra keys cover how countries are stored in
// the hotels/restaurants rows (Hong Kong guides are stored as "China").
const COUNTRY_ALIASES: Record<string, string[]> = {
  china: ["hong kong", "macau"],
  "south korea": ["korea", "republic of korea"],
  turkey: ["türkiye", "turkiye"],
};
const READY_MADE_CARDS: Record<string, { to: string; label: string }[]> = {};
const LANGUAGE_BY_COUNTRY: Record<string, AllergyCardLanguage> = {};
for (const l of ALLERGY_CARD_LANGUAGES) {
  const card = { to: `/allergy-translation-card/${l.slug}/`, label: `${l.name} allergy card: allergen words, phrases for staff and local traps` };
  const key = l.country.toLowerCase();
  for (const k of [key, ...(COUNTRY_ALIASES[key] ?? [])]) {
    (READY_MADE_CARDS[k] ??= []).push(card);
    LANGUAGE_BY_COUNTRY[k] ??= l;
  }
}
// Panama (2026-12-26): the Spanish card works there, but the Spanish page's
// emergency number and food traps are about Spain, so the label says so.
READY_MADE_CARDS.panama = [{ to: "/allergy-translation-card/spanish/", label: "Spanish allergy card: allergen words and phrases for staff (the emergency number and food tips on that page are for Spain)" }];
READY_MADE_CARDS.thailand.push({ to: "/allergy-translation-card/thai-peanut-allergy/", label: "Peanut allergy? Get the ready-made Thai card" });

// `refTag` (optional) adds ?ref=<tag> to the button's link, for guides whose
// clicks the owner wants to tell apart (src/data/guideCtas.ts).
//
// `utmCity` (restaurant guides in the conversion rollout, see
// src/data/restaurantGuideConversion.ts): "free" heading, and the button goes
// to the country's language page when there is one (else the main card page),
// with utm_source=guide&utm_medium=card_block&utm_campaign=<city>.
export const AllergyCardPromo = ({ country, refTag, utmCity }: { country?: string | null; refTag?: string; utmCity?: string | null }) => {
  const countryKey = country?.trim().toLowerCase() ?? "";
  if (utmCity) {
    const language = LANGUAGE_BY_COUNTRY[countryKey];
    const to = withGuideUtm(language ? `/allergy-translation-card/${language.slug}/` : "/allergy-translation-card/", "card_block", utmCity);
    // The language page is the button now; other ready-made cards (Thai peanut) stay as links.
    const others = (READY_MADE_CARDS[countryKey] ?? []).filter((c) => !language || c.to !== `/allergy-translation-card/${language.slug}/`);
    return (
      <aside className="bg-primary/5 border border-primary/10 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
        <Languages className="h-8 w-8 text-primary/70 shrink-0" aria-hidden="true" />
        <div className="flex-1">
          <h2 className="text-lg font-semibold mb-1">Before you go: prepare a free allergy translation card</h2>
          <p className="text-sm text-muted-foreground">
            {language
              ? `Free, printable, no signup. Make a card in ${language.name} that explains your allergies clearly to restaurant staff in ${utmCity}.`
              : "Free tool, 28 languages. Generate a printable card that explains your allergies clearly to restaurant and hotel staff, wherever you're headed."}
          </p>
          {others.map((card) => (
            <p key={card.to} className="text-sm mt-2">
              <Link to={withGuideUtm(card.to, "card_block", utmCity)} className="font-medium text-primary underline underline-offset-2 hover:text-primary/80">
                {card.label}
              </Link>
            </p>
          ))}
        </div>
        <Link
          to={to}
          onClick={() => trackGAEvent("guide_cta_click", { placement: "restaurant-guide-card-block", destination: to })}
          className="w-full sm:w-auto shrink-0 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium text-center hover:bg-primary/90 transition-colors whitespace-nowrap"
        >
          {language ? `Make my ${language.name} card →` : "Generate my card →"}
        </Link>
      </aside>
    );
  }
  const readyMade = countryKey ? READY_MADE_CARDS[countryKey] : undefined;
  return (
    <div className="bg-primary/5 border border-primary/10 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
      <Languages className="h-8 w-8 text-primary/70 shrink-0" aria-hidden="true" />
      <div className="flex-1">
        <h2 className="text-lg font-semibold mb-1">Before you go: prepare an allergy translation card</h2>
        <p className="text-sm text-muted-foreground">
          Free tool, 28 languages. Generate a printable card that explains your allergies clearly to restaurant and hotel staff, wherever you're headed.
        </p>
        {readyMade?.map((card) => (
          <p key={card.to} className="text-sm mt-2">
            <Link to={card.to} className="font-medium text-primary underline underline-offset-2 hover:text-primary/80">
              {card.label}
            </Link>
          </p>
        ))}
      </div>
      <Link
        to={refTag ? `/allergy-translation-card/?ref=${encodeURIComponent(refTag)}` : "/allergy-translation-card/"}
        className="shrink-0 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors whitespace-nowrap"
      >
        Generate my card →
      </Link>
    </div>
  );
};
