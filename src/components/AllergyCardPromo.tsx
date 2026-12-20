import { Link } from "react-router-dom";
import { Languages } from "lucide-react";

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
// pages for Japan, Thailand and Italy added 2026-12-20, so every Tokyo,
// Bangkok, Rome (and other guide in those countries) links back to its page.
const READY_MADE_CARDS: Record<string, { to: string; label: string }[]> = {
  japan: [{ to: "/allergy-translation-card/japanese/", label: "Japanese allergy card: allergen words, phrases for staff and local traps" }],
  thailand: [
    { to: "/allergy-translation-card/thai/", label: "Thai allergy card: allergen words, phrases for staff and local traps" },
    { to: "/allergy-translation-card/thai-peanut-allergy/", label: "Peanut allergy? Get the ready-made Thai card" },
  ],
  italy: [{ to: "/allergy-translation-card/italian/", label: "Italian allergy card: allergen words, phrases for staff and local traps" }],
};

// `refTag` (optional) adds ?ref=<tag> to the button's link, for guides whose
// clicks the owner wants to tell apart (src/data/guideCtas.ts).
export const AllergyCardPromo = ({ country, refTag }: { country?: string | null; refTag?: string }) => {
  const readyMade = country ? READY_MADE_CARDS[country.trim().toLowerCase()] : undefined;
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
