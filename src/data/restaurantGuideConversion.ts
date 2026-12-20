// Conversion blocks on the city restaurant guides (owner, 2026-12-20).
//
// Every restaurant guide renders from one template (RestaurantDetail), so the
// blocks are added at view time and the stored guide text, restaurant rows and
// allergy scores are never touched. On a guide in the rollout:
//   1. allergy card box right after the intro, its button going to the
//      language page for the guide's country when there is one
//      (utm_source=guide&utm_medium=card_block&utm_campaign=<city>);
//   2. the same email signup box as the hotel guides, Kit tag "<city>-guide"
//      (double opt-in as everywhere), and the footer's copy is hidden there so
//      the page has one form;
//   3. the WhatsApp channel line right under that form;
//   4. the SafetyWing line in the "Plan your trip" box with
//      utm_source=guide&utm_medium=insurance&utm_campaign=<city>;
//   5. 2-3 restaurant guides in the same country, then the same region, plus a
//      link back to the restaurant guide index.
//
// Rolled out in batches so the owner can spot-check the first one. Batch 1:
// the 10 cities with an allergy card language page. Set ROLLOUT to "all" for
// the rest. Guides not in the rollout render exactly as before.

const BATCH_1 = [
  "gluten-free-dining-madrid-food-allergies", // Madrid -> Spanish
  "navigating-food-allergies-in-paris", // Paris -> French
  "berlin-food-allergies-restaurants-guide", // Berlin -> German
  "gluten-free-eating-in-rome", // Rome -> Italian
  "gluten-free-dining-tokyo-food-allergies", // Tokyo -> Japanese
  "food-allergies-bangkok-restaurants-guide", // Bangkok -> Thai
  "food-allergy-dining-hong-kong", // Hong Kong -> Chinese
  "navigating-food-allergies-seoul", // Seoul -> Korean
  "explore-lisbon-food-allergy", // Lisbon -> Portuguese
  "dining-in-istanbul-food-allergies", // Istanbul -> Turkish
];

export const ROLLOUT: "all" | string[] = BATCH_1;

export function hasConversionBlocks(slug: string | null | undefined): boolean {
  if (!slug) return false;
  return ROLLOUT === "all" || ROLLOUT.includes(slug);
}

/** "Hong Kong" -> "hong-kong", for utm_campaign. */
export function cityCampaign(city: string): string {
  return city
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Adds utm_source/medium/campaign to a link, keeping its other parameters. */
export function withGuideUtm(href: string, medium: string, city: string): string {
  const [base, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("utm_source", "guide");
  params.set("utm_medium", medium);
  params.set("utm_campaign", cityCampaign(city));
  return `${base}?${params.toString()}`;
}
