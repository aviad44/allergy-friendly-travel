// Factual tags and "Quick answer" facts for a hotel/restaurant card, built
// ONLY from the guest review excerpt shown on that card (2026-12-21).
//
// Replaces the old "Allergy score: x/5" line. That number was not a rating:
// it was the bucket of a keyword classifier on one review (0.75 -> 3.8 for
// "mentions a food allergy", 0.9 -> 4.5 when a "safe/careful" word was also
// there), so 491 of 714 listed hotels and 945 of 1,153 restaurants showed the
// same 3.8/5, and a review about pregnancy and mobility could show 4.5/5.
// Every tag here can be checked against the quote right below it on the page;
// nothing is inferred from the venue's name, its own marketing, or another
// source. When in doubt a tag says "mentioned", never "accommodated".
//
// Relative import with .ts extension, no "@/": also runs under
// `node --experimental-strip-types` (scripts/test-venue-evidence.mjs).
import { classifyGlutenEvidence, splitSentences } from '../../supabase/functions/content-pipeline/evidence.ts';

export type TagTone = 'positive' | 'warning' | 'info';
export type EvidenceTag = { label: string; tone: TagTone };

const TONE_PREFIX: Record<TagTone, string> = { positive: '✅ ', warning: '⚠️ ', info: 'ℹ️ ' };
/** Tag as the card shows it (the card takes plain strings). */
export const tagText = (t: EvidenceTag) => TONE_PREFIX[t.tone] + t.label;

const CELIAC_RE = /\b(celiac|coeliac)\b/i;
const GLUTEN_RE = /\bgluten\b|\bgf\b/i;
// A food allergy without a named allergen. Not hay fever, dust, pets, etc.
const FOOD_ALLERGY_RE = /\b(food )?allerg(y|ies|ic|en|ens)\b/i;
const NON_FOOD_ALLERGY_RE = /\b(dust|pollen|pets?|cats?|dogs?|feathers?|mould|mold|hay ?fever|bedding|pillows?|fragrance|perfume|smoke|alcohol|chemicals?|cleaning|soap|detergents?|carpets?)\b/i;
const FOOD_WORD_RE = /\b(food|meals?|breakfast|dinner|lunch|menu|kitchen|chef|restaurant|eat|ate|dish(es)?|buffet)\b/i;
const DIETARY_RE = /\bdietary\b|\bspecial diets?\b|\bdiet needs\b|\bintoleran\w*|\bfood (needs|restrictions|requirements)\b/i;
const VEGAN_RE = /\bvegan\b|\bplant[- ]based\b/i;
const VEGETARIAN_RE = /\bvegetarian\b/i;

// Specific allergens. `re` is strict on its own ("great cheese" is not a
// dairy report, "nuts about this place" is not a nut allergy); `inList` only
// counts inside a sentence that also talks about an allergy ("food allergies
// (dairy, eggs, nuts)").
const ALLERGENS: { key: string; name: string; re: RegExp; inList?: RegExp }[] = [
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
const FREE_FROM: Record<string, { re: RegExp; label: string }> = {
  dairy: { re: /\bdairy[- ]?free|\bnon[- ]?dairy\b/i, label: 'Dairy-free options reported' },
  lactose: { re: /\blactose[- ]?free\b/i, label: 'Lactose-free options reported' },
  nuts: { re: /\bnut[- ]?free\b/i, label: 'Nut-free options reported' },
  eggs: { re: /\begg[- ]?free\b/i, label: 'Egg-free options reported' },
};
// A free-from sentence counts as a report only when it says the food was there.
const SERVED_RE = /\b(options?|items?|food|foods|menu|dishes|meals?|bread|version|choices?|selection|provided|available|offered|served|had|have|has)\b/i;

// The guest says the place handled it.
const HANDLED_RE = /\b(handled|accommodat\w*|accomodat\w*|catered|cater(s|ing)?|took care|taken care|looked after|cared for|careful(ly)?|attentive|aware|knowledgeable|understood|understanding|prepared|made sure|ensured?|ensuring|safe|adapted|tailored|separate|special(ly)? (meal|menu|dish)\w*|labell?ed|marked|no problem|no issues|went (out of their way|above)|out of (their|the|her|his) way|provided|available|offered|options?|double[- ]checked|checked|washed|advised?|explained|made (her|him|me|us|them)\b|able to eat|fresh plate)\b/i;
// Allergen labelling on the menu/buffet rather than an individual request.
const LABEL_RE = /\b(label\w*|clearly (states?|marked|shows?)|allergen (info\w*|filter|list|menu))\b/i;
// The guest reports a problem: a bad outcome anywhere in the sentence, a wish
// for something that wasn't there, or a negation close to the allergy/option
// words ("they did not have any nut-free options"). Praise phrased with a
// negation ("no issues at all") is removed first.
const STRONG_PROBLEM_RE = /\b(failed|unfortunately|sadly|crook stomach|upset stomach|stomach (ache|upset|pain)|disappoint\w*|(got|was|were|became|felt) (very |really |so )?(sick|ill)|allergic reaction|hospital|used (my|his|her|our) epipen|careless|ignored|mistakes?|wrong (dish|meal|order|food)|(couldn['’]?t|could not|can['’]?t|cannot|unable to) eat|only (a )?(small|few|limited)|small selection|limited (options?|selection|choices?)|some issues|still had (some )?issues)\b/i;
const WISH_RE = /\b(would (have been|be) (nice|great|good|better)|it would be great if|could (be|have been) (even )?better|i wish|wish(ed)? (they|there)|should (have|offer|add)|with more [\w-]+ (food )?options)\b/i;
const NEAR_NEGATION_RE = /\b(no|not|never|didn['’]?t|did not|couldn['’]?t|could not|wasn['’]?t|weren['’]?t|don['’]?t|doesn['’]?t|lack\w*)\b[^.!?]{0,30}\b(allerg\w*|free|options?|gluten|dairy|nuts?|peanuts?|accommodat\w*|cater\w*|menu|aware|safe|alternatives?|enough)\b/i;
const PRAISE_NEGATION_RE = /\b(no|not a|never an?|without any?) (problems?|issues?|hesitation|fuss|trouble|worries|concerns?|questions?|(allergic )?reactions?)( at all)?\b|\bnot only\b|\b(couldn['’]?t|could not|can['’]?t|cannot) (have )?(been|be) (more|better)\b|\b(didn['’]?t|did not|never) (have to |had to |need to )?(worry|feel unsafe)\b|\bnothing (was )?too much\b|\bnever have a hard time\b/gi;
// "He has coeliac which means items such as bread need to be gluten free":
// what the guest needs, not what the place did.
const NEED_RE = /\b(needs? to be|must (follow|be|have)|requires?|has to be|have to be)\b/i;
const DID_RE = /\b(accommodat\w*|catered|provided|prepared|made|gave|brought|had|available|offered|served|tailored|took care|looked after|cared for)\b/i;

// Felt unwell anywhere in the excerpt, even in a sentence that names no
// allergen (Dandy's Hong Kong: "sadly get a really crook stomach").
const UNWELL_RE = /\b(sadly|crook stomach|upset stomach|stomach (ache|upset|pain)|(got|was|were|became|felt) (very |really |so )?(sick|ill)|allergic reaction|hospital|used (my|his|her|our) epipen|vomit\w*|threw up)\b/i;

const hasProblem = (s: string) => {
  const t = s.replace(PRAISE_NEGATION_RE, '');
  return STRONG_PROBLEM_RE.test(t) || WISH_RE.test(t) || NEAR_NEGATION_RE.test(t);
};
const needOnly = (s: string) => NEED_RE.test(s) && !DID_RE.test(s.replace(NEED_RE, ''));
const isFoodAllergySentence = (s: string) => FOOD_ALLERGY_RE.test(s) && !NON_FOOD_ALLERGY_RE.test(s);

// "Nut allergy" only when the guest says allergy; "Dairy intolerance" when
// they say intolerance (San Firenze: "gluten, egg and dairy intolerance").
function allergenLabel(name: string, hits: string[]): string {
  if (name === 'Lactose') return 'Lactose intolerance';
  if (hits.some((s) => /\ballerg/i.test(s))) return `${name} allergy`;
  if (hits.some((s) => /\bintoleran/i.test(s))) return `${name} intolerance`;
  return `${name}-free diet`;
}

function allergenSentences(sentences: string[], a: (typeof ALLERGENS)[number]): string[] {
  return sentences.filter((s) => a.re.test(s) || (!!a.inList && a.inList.test(s) && (isFoodAllergySentence(s) || /\bintoleran/i.test(s))));
}

// Single reviews the classifier misreads, read in full by hand. Matched on the
// exact stored text, so nothing else changes and an edited or longer excerpt
// goes back to the normal rules.
const HAND_CHECKED_GLUTEN_POSITIVE = new Set<string>([
  // The Bite, San Francisco (2026-12-24): "doesn't have gluten in it" is about
  // the fryer and reads as "doesn't have gluten-free". No problem is reported.
  'Plenty of gluten free and vegan options. I have celiac and they wiped down the grill to make my kebab, plus the fryer doesn’t have gluten in it so celiac-safe fries!!',
  // 18° sin gluten, Las Palmas (2026-12-28): "knowledgeable on all things
  // allergies and cross-contamination" is praise, not a problem report.
  "Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac's, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner.",
]);

// Reviews that report a problem in words the rules above don't catch. Same
// exact-text matching.
const HAND_CHECKED_WARNING = new Set<string>([
  // Cake Fit, Panama City (2026-12-26): the shop refused to show the ingredients.
  'I asked today for a list of ingredients to make sure I’m not eating something that I don’t want to. They refused to disclose them. They just asked me if I had some allergies.',
  // Calma café, Gran Canaria (2026-12-28): wrong or contaminated dishes on a
  // special-diet order (Google's translation from Italian).
  "It's a shame that orders were a bit careless: on a couple of occasions, we received incorrect or contaminated dishes (including a dish with bacon and real eggs despite the specific request being vegan). When dealing with special diets or intolerances, a little more precision is required.",
]);

type GlutenRead = { verdict: 'positive' | 'mixed' | 'negative' | 'mentioned' | 'none'; options: string[] };

// The shared gluten classifier (same rule as /gluten-free-hotels/ and the
// quality gate), plus two checks of our own before a sentence is quoted as a
// gluten-free report: a wish or a limited-choice note makes it mixed, and a
// sentence that only states the guest's need is not a report.
function readGluten(text: string, sentences: string[]): GlutenRead {
  if (!GLUTEN_RE.test(text) && !CELIAC_RE.test(text)) return { verdict: 'none', options: [] };
  if (HAND_CHECKED_GLUTEN_POSITIVE.has(text)) {
    return { verdict: 'positive', options: sentences.filter((s) => GLUTEN_RE.test(s) || CELIAC_RE.test(s)) };
  }
  const g = classifyGlutenEvidence(text);
  if (g.verdict === 'negative' || g.verdict === 'mixed') return { verdict: g.verdict, options: [] };
  const glutenSentences = sentences.filter((s) => GLUTEN_RE.test(s) || CELIAC_RE.test(s));
  const troubled = glutenSentences.some(hasProblem);
  const options = g.options.filter((s) => !needOnly(s) && !hasProblem(s));
  // The shared classifier found no failure, so ours (a wish, a short
  // selection) is a mixed report, not a failure.
  if (troubled) return { verdict: 'mixed', options: [] };
  if (options.length) return { verdict: 'positive', options };
  return { verdict: 'mentioned', options: [] };
}

/**
 * Factual tags for one card, from its own review excerpt. Always pass the
 * FULL stored excerpt (never a shortened quote: a warning can sit at the end).
 */
export function evidenceTags(excerpt: string | null | undefined): EvidenceTag[] {
  const text = (excerpt || '').trim();
  if (!text) return [{ label: 'No review excerpt stored', tone: 'info' }];
  const sentences = splitSentences(text);
  const tags: EvidenceTag[] = [];
  const celiac = CELIAC_RE.test(text);

  const gluten = readGluten(text, sentences);
  if (gluten.verdict === 'negative') {
    tags.push({ label: `${celiac ? 'Celiac' : 'Gluten-free'}: guest reported a problem, read the review`, tone: 'warning' });
  } else if (gluten.verdict === 'mixed') {
    tags.push({ label: 'Mixed guest report: read the review', tone: 'warning' });
  } else if (gluten.verdict === 'positive') {
    if (celiac) tags.push({ label: 'Celiac guest review', tone: 'positive' });
    const breakfast = gluten.options.some((s) => /\bbreakfast|\bbuffet|\btoast(er)?\b|\bbread\b/i.test(s));
    tags.push({ label: breakfast ? 'Gluten-free breakfast reported' : 'Gluten-free options reported', tone: 'positive' });
  } else if (gluten.verdict === 'mentioned') {
    tags.push({ label: celiac ? 'Celiac guest review' : 'Gluten-free mentioned', tone: 'info' });
  }

  for (const a of ALLERGENS) {
    const hits = allergenSentences(sentences, a);
    if (hits.length === 0) continue;
    const free = FREE_FROM[a.key];
    const name = allergenLabel(a.name, hits);
    if (hits.some(hasProblem)) {
      tags.push({ label: `${a.key === 'lactose' ? 'Lactose' : name}: mixed guest report, read the review`, tone: 'warning' });
    } else if (free && hits.some((s) => free.re.test(s) && SERVED_RE.test(s) && !needOnly(s))) {
      tags.push({ label: free.label, tone: 'positive' });
    } else if (hits.some((s) => HANDLED_RE.test(s) && !needOnly(s))) {
      tags.push({ label: `${name} accommodated`, tone: 'positive' });
    } else {
      tags.push({ label: `${name} mentioned`, tone: 'info' });
    }
  }

  if (!tags.some((t) => t.label !== 'Gluten-free mentioned')) {
    const hits = sentences.filter(isFoodAllergySentence);
    if (hits.length > 0) {
      if (hits.some(hasProblem)) tags.push({ label: 'Food allergy: mixed guest report, read the review', tone: 'warning' });
      else if (hits.some((s) => LABEL_RE.test(s))) tags.push({ label: 'Allergen labelling reported', tone: 'positive' });
      else if (hits.some((s) => HANDLED_RE.test(s))) tags.push({ label: 'Food allergy accommodated', tone: 'positive' });
      else tags.push({ label: 'Food allergy mentioned', tone: 'info' });
    }
  }

  if (HAND_CHECKED_WARNING.has(text)) {
    return [{ label: 'Guest reported a problem: read the review', tone: 'warning' }];
  }

  if (sentences.some((x) => UNWELL_RE.test(x.replace(PRAISE_NEGATION_RE, ''))) && !tags.some((t) => t.tone === 'warning')) {
    tags.unshift({ label: 'Guest reported a problem: read the review', tone: 'warning' });
  }

  if (tags.length === 0) {
    // Nothing about a food allergy, celiac disease or an allergen in the quote.
    tags.push(DIETARY_RE.test(text)
      ? { label: 'Dietary needs mentioned, no allergen named', tone: 'info' }
      : { label: 'No allergen named in this review', tone: 'info' });
  }
  if (VEGAN_RE.test(text)) tags.push({ label: 'Vegan options mentioned', tone: 'info' });
  else if (VEGETARIAN_RE.test(text)) tags.push({ label: 'Vegetarian options mentioned', tone: 'info' });
  return tags;
}

/** Does the excerpt name a food allergy, celiac disease or a specific allergen? */
export function namesAllergyOrAllergen(excerpt: string | null | undefined): boolean {
  return !evidenceTags(excerpt).every((t) => /^(Dietary needs mentioned|No allergen named|No review excerpt|Vegan|Vegetarian)/.test(t.label));
}

export type QuickFact = { name: string; city?: string | null; quote: string; topic: string };

const MIN_QUOTE_WORDS = 7;
const MAX_QUOTE_WORDS = 32;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

// The one sentence of the excerpt that carries the evidence, verbatim. Never
// from a place with any warning, never a sentence that only states a need,
// never cut mid-sentence: if no sentence fits, the place is skipped.
function bestSentence(excerpt: string): { quote: string; topic: string; rank: number } | null {
  const text = (excerpt || '').trim();
  if (!text) return null;
  const tags = evidenceTags(text);
  if (tags.some((t) => t.tone === 'warning')) return null;
  const sentences = splitSentences(text).map((x) => x.replace(/^[-–•*]\s+/, ''));
  const ok = (s: string) => {
    const n = words(s);
    return n >= MIN_QUOTE_WORDS && n <= MAX_QUOTE_WORDS && !hasProblem(s) && !needOnly(s) && !/(\.\.\.|…)$/.test(s);
  };

  const gluten = readGluten(text, sentences);
  if (CELIAC_RE.test(text) && gluten.verdict === 'positive') {
    const s = gluten.options.filter((x) => CELIAC_RE.test(x)).find(ok)
      || sentences.filter((x) => CELIAC_RE.test(x) && HANDLED_RE.test(x)).find(ok);
    if (s) return { quote: s, topic: 'celiac', rank: 0 };
  }
  for (const a of ALLERGENS) {
    const s = allergenSentences(sentences, a).find((x) => (HANDLED_RE.test(x) || FREE_FROM[a.key]?.re.test(x)) && ok(x));
    if (s) return { quote: s, topic: a.key, rank: 1 };
  }
  if (gluten.verdict === 'positive') {
    const s = gluten.options.find(ok);
    if (s) return { quote: s, topic: 'gluten', rank: 2 };
  }
  const s = sentences.find((x) => isFoodAllergySentence(x) && HANDLED_RE.test(x) && ok(x));
  if (s) return { quote: s, topic: 'allergy', rank: 3 };
  return null;
}

/**
 * Up to three specific, quoted facts for the guide's Quick answer: one per
 * place, preferring different allergens (celiac, then named allergens, then
 * gluten-free, then a food allergy without a named allergen). Each fact is a
 * verbatim sentence from the excerpt already shown on that place's card.
 */
export function quickAnswerFacts(
  venues: { name: string; city?: string | null; excerpt?: string | null }[],
  max = 3,
): QuickFact[] {
  const candidates = venues
    .map((v, i) => {
      const best = bestSentence(v.excerpt || '');
      return best ? { ...best, name: v.name, city: v.city, i } : null;
    })
    .filter((c): c is NonNullable<typeof c> => !!c)
    .sort((a, b) => a.rank - b.rank || a.i - b.i);
  const out: QuickFact[] = [];
  const topics = new Set<string>();
  const take = (c: (typeof candidates)[number]) =>
    out.push({ name: c.name, city: c.city, quote: c.quote.replace(/^[-–•*]\s+/, ''), topic: c.topic });
  // First pass: one fact per allergen; second pass: fill up with other places.
  for (const c of candidates) {
    if (out.length >= max) break;
    if (topics.has(c.topic)) continue;
    topics.add(c.topic);
    take(c);
  }
  for (const c of candidates) {
    if (out.length >= max) break;
    if (!out.some((o) => o.name === c.name)) take(c);
  }
  return out;
}

/**
 * A place can have several stored guest review excerpts. Show the one that
 * best documents a food allergy, celiac or allergen experience, and, when a
 * DIFFERENT review of the same place reports a problem, show that one too, so
 * a warning is never hidden behind a positive quote (Hotel Drumlerhof: one
 * celiac guest enjoyed the food, another guest's partner was sick).
 */
export function pickReviews(excerpts: (string | null | undefined)[]): { primary: string; warning?: string; evidence: boolean } {
  const texts = [...new Set(excerpts.map((t) => (t || '').trim()).filter(Boolean))];
  if (texts.length === 0) return { primary: '', evidence: false };
  // Bio Hotel Panorama: "allergy friendly", and in the longer excerpt of the
  // same review, no chemical cleaning products or perfumed soap. When any
  // review of the place talks about a non-food allergy without food words, a
  // bare "allergy" mention in its reviews is not counted as food evidence.
  const nonFoodPlace = texts.some((t) => NON_FOOD_ALLERGY_RE.test(t) && FOOD_ALLERGY_RE.test(t) && !FOOD_WORD_RE.test(t));
  const genericOnly = (t: string) => evidenceTags(t).every((x) => /^(Food allergy|Allergen labelling|Vegan|Vegetarian)/.test(x.label));
  const scored = texts.map((t) => {
    const tags = evidenceTags(t);
    const evidence = namesAllergyOrAllergen(t) && !(nonFoodPlace && genericOnly(t));
    const warn = tags.some((x) => x.tone === 'warning');
    const positive = tags.filter((x) => x.tone === 'positive').length;
    return { t, evidence, warn, positive };
  });
  const rank = (s: (typeof scored)[number]) => (s.evidence ? 100 : 0) + (s.warn ? 0 : 50) + s.positive * 5 - (/(\.\.\.|…)\s*$/.test(s.t) ? 1 : 0);
  const best = [...scored].sort((a, b) => rank(b) - rank(a))[0];
  const warning = best.warn ? undefined : scored.find((s) => s.warn && s.evidence && s.t !== best.t)?.t;
  return { primary: best.t, warning, evidence: best.evidence };
}

/** Tags for a card that shows a second, warning review below the main one. */
export function secondReviewTags(warning: string | undefined): EvidenceTag[] {
  if (!warning) return [];
  return [{ label: 'Another guest reported a problem: read both reviews', tone: 'warning' }];
}
