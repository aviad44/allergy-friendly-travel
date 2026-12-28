// Hand-written calls to action for specific guide pages (owner request,
// 2026-12-18: paid-ad visitors on the Christmas markets guide read and left).
// Rendered at view time by ArticleDetail; the stored article text in
// seo_articles is never changed. Every hotel claim here points to a guide
// whose hotels come from real guest reviews (no-fabrication policy).

export interface GuideCta {
  heading: string;
  text: string;
  buttons: { label: string; to: string }[];
}

export interface GuideCtaConfig {
  /** Box shown right after the article's "Quick answer" paragraph. */
  afterQuickAnswer?: GuideCta;
  /** `ref` tag added to the allergy card box's link on this guide. */
  allergyCardRef?: string;
  /** Links in the article's lists shown as "See allergy-friendly hotels in <city>" buttons (path -> city). */
  cityButtons?: Record<string, string>;
}

export const GUIDE_CTAS: Record<string, GuideCtaConfig> = {
  "christmas-markets-food-allergies-hotel-guide": {
    afterQuickAnswer: {
      heading: "Still deciding where to go?",
      text: "Prague, Budapest and Vienna keep their markets open after Christmas. These are the hotels guests with allergies and coeliac disease actually reported good experiences at. Pick your city:",
      buttons: [
        { label: "See allergy-friendly hotels in Prague", to: "/destinations/prague-christmas-markets-allergy-friendly-hotels/?ref=christmas-guide-top-prague" },
        { label: "See allergy-friendly hotels in Budapest", to: "/destinations/budapest-christmas-markets-allergy-friendly-hotels/?ref=christmas-guide-top-budapest" },
        { label: "See allergy-friendly hotels in Vienna", to: "/destinations/vienna-christmas-markets-allergy-friendly-hotels/?ref=christmas-guide-top-vienna" },
        // 2026-12-26: after the 25th most ad visitors here are planning New Year, not the markets.
        { label: "Going for New Year's Eve? 15 city guides", to: "/destinations/new-years-eve-food-allergies/?ref=christmas-guide-top-nye" },
      ],
    },
    allergyCardRef: "christmas-guide-card",
    cityButtons: {
      "/destinations/vienna-christmas-markets-allergy-friendly-hotels/": "Vienna",
      "/destinations/strasbourg-christmas-market-allergy-friendly-hotel/": "Strasbourg",
      "/destinations/cologne-christmas-markets-allergy-friendly-hotels/": "Cologne",
      "/destinations/innsbruck-christmas-markets-allergy-friendly-hotels/": "Innsbruck",
      "/destinations/prague-christmas-markets-allergy-friendly-hotels/": "Prague",
      "/destinations/budapest-christmas-markets-allergy-friendly-hotels/": "Budapest",
      "/destinations/montreal-christmas-market-allergy-friendly-hotel/": "Montreal",
      "/destinations/new-york-holiday-season-allergy-friendly-hotels/": "New York",
      "/destinations/boston-holiday-season-allergy-friendly-hotel/": "Boston",
    },
  },
};
