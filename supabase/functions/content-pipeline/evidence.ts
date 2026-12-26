// Gluten-free evidence classifier (2026-12-11). One rule, used everywhere a
// guest review is turned into a gluten-free claim:
//   - /gluten-free-hotels/ (src/pages/GlutenFreeHotels.tsx)
//   - the allergen tags on city hotel guides (src/pages/ArticleDetail.tsx)
//   - the pre-publish quality gate for new articles (./quality.ts)
//
// The rule: a review counts as positive gluten-free evidence only if the
// WHOLE stored excerpt describes a gluten-free option the hotel actually
// provided, and nothing in it warns against it. A keyword, a tag, a guest's
// wish ("I would have loved gluten-free toast"), the hotel's own advertising,
// a guest's request, or a restaurant down the street is not evidence. A
// warning anywhere in the excerpt (shared toaster, same equipment,
// cross-contamination, got sick) makes it "mixed" (an option was described
// AND a warning) or "negative" (only the warning). Classify first, trim
// later: callers must classify the full text, never a shortened quote.
//
// Three hotels prompted this (owner review, 2026-12-11): Sapphire House
// Antwerp (wish only -> none), The Verb Hotel Boston (advertised option +
// complete cross-contamination -> negative; the page used to cut the quote
// right before the warning), Scandic St. Olavs plass Oslo (gluten-free
// section + "wouldn't use the dedicated toaster, seen it used on regular
// bread" -> mixed).
//
// No imports: runs under Deno (Edge Functions), Vite (the site) and
// `node --experimental-strip-types` (scripts/test-gluten-evidence.mjs).

export type GlutenVerdict = 'positive' | 'mixed' | 'negative' | 'none';

export type GlutenEvidence = {
  verdict: GlutenVerdict;
  /** Sentences that describe a gluten-free option the hotel provided. */
  options: string[];
  /** Sentences that warn, complain, or only wish (shown in full, never cut). */
  warnings: string[];
  /** The stored excerpt itself was already cut ("..." at the end). */
  truncated: boolean;
};

const GF_RE = /gluten|celiac|coeliac|\bgf\b/i;
const A = "['’]"; // straight or curly apostrophe

// Cross-contact risk or a bad outcome.
const WARNING_RES: RegExp[] = [
  /\b(same|shared|common)\b[^.!?]{0,40}\b(equipment|toasters?|fryers?|grills?|waffle|irons?|utensils|tongs|surfaces?|oil|boards?)\b/i,
  /\bused\b[^.!?]{0,20}\b(on|for|with)\b[^.!?]{0,15}\b(regular|normal|wheat|ordinary)\b/i,
  new RegExp(`\\b(wouldn${A}?t|would not|don${A}?t|do not|didn${A}?t|did not)\\s+(use|trust|risk|feel safe)\\b`, 'i'),
  // A celiac guest's failed request (Scala Hotel Buenos Aires, 2026-12-19).
  /\bfailed to\b/i,
  // Advises celiac guests to eat elsewhere (Intersur Recoleta, 2026-12-19).
  /\b(advis|recommend|suggest)\w*\b[^.!?]{0,60}\b(different|another|other)\s+(place|hotel|restaurant)s?\b|\b(go|eat) elsewhere\b/i,
];
// "Cross-contamination" is a warning unless the sentence says it was handled.
const CROSS_RE = /cross[- ]?contaminat\w*/i;
const CROSS_HANDLED_RE = /(no (chance|risk|sign)s? of|avoid\w*|prevent\w*|catered for|knowledgeable about|understanding of|aware of|careful (about|with)|in case|risks? of)[^.!?]{0,50}cross[- ]?contaminat|cross[- ]?contaminat\w*[^.!?]{0,30}\b(was|were) (catered|avoided|handled|taken care|prevented)/i;
// Got sick (whole excerpt, past tense only: "I get very sick with traces of
// gluten, but I had no issues" is not a warning).
const SICK_RE = /\b(got|was|were|became|felt) (very |really |so )?(sick|ill)\b|\bglutened\b|\bvomit\w*|\bthrew up\b|\bbucket\b/i;

// No option / a failure about gluten.
const NEGATIVE_RES: RegExp[] = [
  /\b(no|not|never|nothing|none)\b[^.!?]{0,30}(gluten|\bgf\b|celiac|coeliac)/i,
  new RegExp(`\\b(didn${A}?t|did not|don${A}?t|doesn${A}?t|couldn${A}?t|could not|can${A}?t|cannot|wasn${A}?t|weren${A}?t)\\s+(have|offer|provide|accommodate|cater|serve|get)\\b`, 'i'),
  /\b(out of stock|ran out of|very limited|limited options|lack(ed|ing)?|disappoint\w*|unfortunately|downside)\b/i,
  // "gluten free options are few" (Intersur Recoleta). Needs the gluten words
  // first, so "breakfast options were limited, but GF bread" stays an option.
  /(gluten[- ]?free|\bgf\b|celiac|coeliac)\s+(options?|choices?|items?|selection)\s+(are|were|is|was)\s+(very\s+)?(few|scarce|minimal|limited|poor)\b/i,
];
// General context, not a complaint about this hotel ("it's not easy to find
// gluten-free options in Japan", "so rare to be found in France").
const CONTEXT_RE = /\b(not|never)\b[^.!?]{0,20}\b(easy|hard|difficult)\b[^.!?]{0,10}\bfind|usually a challenge|rare to (be )?f(i|ou)nd|so rare\b/i;

// A wish or suggestion: not evidence that the option exists.
const WISH_RE = new RegExp([
  'would have (loved|liked|been nice|appreciated)', '\\bi wish\\b', '\\bwish(ed)? (they|there)\\b',
  'would recommend that to', 'would be (great|nice|good|better) if', '\\b(can|could) be better\\b',
  'could have been', `could${A}ve`, '\\bshould (have|offer|add)\\b', '\\bhope (the|they)\\b',
  '\\bneeds? (more|to add|to improve)\\b', '\\bwe wanted\\b',
].join('|'), 'i');

// Not about what this hotel served: somewhere else, the hotel's own
// marketing, or what the guest asked for / why they booked.
const NEUTRAL_RE = new RegExp([
  '\\bnearest\\b', '\\bnearby\\b', '\\bclose by\\b', '\\bwhich is close\\b', 'around the corner', 'down the street',
  '\\bplaces in\\b', 'minute walk', '\\beat out\\b', 'your own breakfast',
  '\\badvertis\\w*', 'website says', `\\b(we|i)${A}?d? (requested|asked (for|about))\\b`, '\\b(we|i) (requested|asked (for|about))\\b',
  '\\bchose (the|this)\\b', '\\bpicked (it|this)\\b',
  // "Non celiac options have good variety": about food that is NOT gluten-free.
  '\\bnon[- ]?(celiac|coeliac|gluten[- ]?free|gf)\\b',
].join('|'), 'i');

// Describes a gluten-free option / accommodation at the hotel.
const OPTION_RE = /\b(options?|selection|section|corner|table|menu|bread|toast|rolls?|pancakes?|pastr(y|ies)|muffins?|cakes?|brownies?|waffles?|croissants?|items?|choices?|alternatives?|foods?|meals?|breakfast|products|dishes|sandwich(es)?|scones|pies|toaster|catered|cater(s|ing)?|accommodat\w*|accomodat\w*|provided?|available|offer(s|ed)?|serve[sd]?|supplied|made|prepared|looked after|cared for|care|careful|attentive|safe|label+ed|marked|adapt\w*|friendly|everything|(do|does|did) (gluten|gf))\b/i;
// A gluten sentence with no option word ("Our son must follow a gluten-free
// diet.") still counts when the next sentence says the hotel provided it.
const FOLLOW_UP_RE = /\b(accommodat\w*|accomodat\w*|catered|cater(s|ing)?|prepared|tailored|looked after|cared for|made sure|provided|took care|went above)\b/i;

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?…])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

export function classifyGlutenEvidence(text: string | null | undefined): GlutenEvidence {
  const full = (text || '').trim();
  const truncated = /(\.\.\.|…)\s*$/.test(full);
  const out: GlutenEvidence = { verdict: 'none', options: [], warnings: [], truncated };
  if (!full || !GF_RE.test(full)) return out;

  const sentences = splitSentences(full);
  const sick = SICK_RE.test(full);
  let wish = false;
  let bad = false;

  sentences.forEach((s, i) => {
    if (!GF_RE.test(s)) {
      if (SICK_RE.test(s) && !out.warnings.includes(s)) out.warnings.push(s);
      return;
    }
    const warning = WARNING_RES.some((re) => re.test(s)) || (CROSS_RE.test(s) && !CROSS_HANDLED_RE.test(s)) || SICK_RE.test(s);
    const negative = !CONTEXT_RE.test(s) && NEGATIVE_RES.some((re) => re.test(s));
    const isWish = WISH_RE.test(s);
    if (warning || negative || isWish) {
      out.warnings.push(s);
      if (warning || negative) bad = true;
      if (isWish) wish = true;
      // A sentence can describe an option AND warn ("the advertised
      // gluten-free bread was toasted in the same equipment") — the warning
      // wins for that sentence; it is never counted as an option.
      return;
    }
    if (NEUTRAL_RE.test(s)) return;
    const next = sentences[i + 1];
    if (OPTION_RE.test(s) || (next && !GF_RE.test(next) && FOLLOW_UP_RE.test(next))) out.options.push(s);
  });
  if (sick) bad = true;

  if (out.options.length > 0) out.verdict = bad || wish ? 'mixed' : 'positive';
  else if (bad) out.verdict = 'negative';
  return out;
}

// Does a review excerpt actually mention this allergen? Used so a guide never
// shows a tag (e.g. "Peanut-aware kitchen") its own quoted review doesn't
// talk about. Generous on purpose: it only removes tags with no mention at all.
const ALLERGEN_MENTION: Record<string, RegExp> = {
  gluten: GF_RE,
  dairy: /dairy|lactose|\bmilk|cheese|butter|cream/i,
  nuts: /\bnuts?\b|nut[- ]?(free|allerg)|almond|walnut|hazelnut|cashew|pecan|pistachio/i,
  peanuts: /peanut/i,
  eggs: /\beggs?\b|egg[- ]?free/i,
  soy: /\bsoy|soya/i,
  shellfish: /shellfish|shrimp|prawn|crab|lobster|seafood|fish allerg/i,
  sesame: /sesame/i,
  vegan: /vegan|plant[- ]based/i,
  vegetarian: /vegetarian|veggie/i,
};

export function excerptMentionsAllergen(text: string | null | undefined, allergen: string): boolean {
  const re = ALLERGEN_MENTION[allergen];
  return re ? re.test(text || '') : true;
}

// ---------------------------------------------------------------------------
// Does a guest review name a food allergy, celiac disease or a specific
// allergen? The listing policy on /about/#listing-policy. One set of patterns
// for the cards (src/utils/venueEvidence.ts) and for the daily agent, which
// lists a place only when hasAllergyEvidence() is true (owner, 2026-12-26).
// ---------------------------------------------------------------------------
export const CELIAC_RE = /\b(celiac|coeliac)\b/i;
export const GLUTEN_RE = /\bgluten\b|\bgf\b/i;
// A food allergy without a named allergen. Not hay fever, dust, pets, etc.
export const FOOD_ALLERGY_RE = /\b(food )?allerg(y|ies|ic|en|ens)\b/i;
export const NON_FOOD_ALLERGY_RE = /\b(dust|pollen|pets?|cats?|dogs?|feathers?|mould|mold|hay ?fever|bedding|pillows?|fragrance|perfume|smoke|alcohol|chemicals?|cleaning|soap|detergents?|carpets?)\b/i;
export const FOOD_WORD_RE = /\b(food|meals?|breakfast|dinner|lunch|menu|kitchen|chef|restaurant|eat|ate|dish(es)?|buffet)\b/i;

// Specific allergens. `re` is strict on its own ("great cheese" is not a
// dairy report, "nuts about this place" is not a nut allergy); `inList` only
// counts inside a sentence that also talks about an allergy ("food allergies
// (dairy, eggs, nuts)").
export const ALLERGENS: { key: string; name: string; re: RegExp; inList?: RegExp }[] = [
  { key: 'peanuts', name: 'Peanut', re: /\bpeanuts?\b/i },
  { key: 'nuts', name: 'Nut', re: /\bnut[- ]?(free|allerg\w*)|\btree[- ]?nuts?\b|\ballergic to (\w+ )?nuts\b|\bnuts? allerg\w*/i, inList: /\bnuts\b/i },
  { key: 'dairy', name: 'Dairy', re: /\bdairy\b|\bmilk allerg\w*|\ballergic to (dairy|milk)\b/i, inList: /\bmilk\b/i },
  { key: 'lactose', name: 'Lactose', re: /\blactose\b/i },
  { key: 'eggs', name: 'Egg', re: /\begg[- ]?(free|allerg\w*)|\ballergic to eggs?\b/i, inList: /\beggs?\b/i },
  { key: 'shellfish', name: 'Shellfish', re: /\b(shellfish|crustaceans?)\b|\b(seafood|shrimp|prawn) allerg\w*|\ballerg\w* to (seafood|shrimp|prawns?|shellfish)\b/i, inList: /\bseafood\b/i },
  { key: 'fish', name: 'Fish', re: /\bfish allerg\w*|\ballerg\w* to fish\b/i },
  { key: 'sesame', name: 'Sesame', re: /\bsesame\b/i },
  { key: 'soy', name: 'Soy', re: /\bsoy[- ]?(free|allerg\w*)|\bsoya\b|\ballerg\w* to soy\b/i },
];

export const isFoodAllergySentence = (s: string) => FOOD_ALLERGY_RE.test(s) && !NON_FOOD_ALLERGY_RE.test(s);

export function allergenSentences(sentences: string[], a: (typeof ALLERGENS)[number]): string[] {
  return sentences.filter((s) => a.re.test(s) || (!!a.inList && a.inList.test(s) && (isFoodAllergySentence(s) || /\bintoleran/i.test(s))));
}

/**
 * True when at least one of a place's stored reviews names a food allergy,
 * celiac disease or a specific allergen. "Dietary needs", "intolerance" without
 * a named allergen, vegan and vegetarian don't count. Pass every stored review
 * of the place: when one of them is about a non-food allergy (dust, soap), a
 * bare "allergy" in another one doesn't count (same as pickReviews()).
 */
export function hasAllergyEvidence(reviews: (string | null | undefined)[]): boolean {
  const texts = reviews.map((t) => (t || '').trim()).filter(Boolean);
  const nonFoodPlace = texts.some((t) => NON_FOOD_ALLERGY_RE.test(t) && FOOD_ALLERGY_RE.test(t) && !FOOD_WORD_RE.test(t));
  return texts.some((t) => {
    if (CELIAC_RE.test(t) || GLUTEN_RE.test(t)) return true;
    const sentences = splitSentences(t);
    if (ALLERGENS.some((a) => allergenSentences(sentences, a).length > 0)) return true;
    return !nonFoodPlace && sentences.some(isFoodAllergySentence);
  });
}
