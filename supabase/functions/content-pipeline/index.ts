import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { scoreArticle, summarize, stripInlineLinks, buildRevisionPrompt, placesBlamedByBlockers, dropPlaceSections, DEFAULT_QUALITY_THRESHOLD, type Entity, type QualityReport } from "./quality.ts";
import { isInAnotherCountry } from "./country.ts";
import { loadPlaceChecks, needsPaidCheck, recordPlaceCheck, DISCOVERY_DETAILS_FIELDS, WEBSITE_FIELDS, type PlaceCheck } from "../_shared/placeChecks.ts";
import { searchPlaceIds } from "../_shared/textSearch.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// ==========================================
// Destinations NOT already covered by a static /destinations/* page on the
// site — expands geographic coverage instead of competing with existing
// pages for the same keyword. Rotates one per run.
// ==========================================
const DESTINATIONS = [
  // Original 30
  { city: 'Vienna', country: 'Austria' },
  { city: 'Prague', country: 'Czech Republic' },
  { city: 'Berlin', country: 'Germany' },
  { city: 'Lisbon', country: 'Portugal' },
  { city: 'Dublin', country: 'Ireland' },
  { city: 'Copenhagen', country: 'Denmark' },
  { city: 'Florence', country: 'Italy' },
  { city: 'Zurich', country: 'Switzerland' },
  { city: 'San Francisco', country: 'USA' },
  { city: 'Chicago', country: 'USA' },
  { city: 'Los Angeles', country: 'USA' },
  { city: 'Miami', country: 'USA' },
  { city: 'Seattle', country: 'USA' },
  { city: 'Boston', country: 'USA' },
  { city: 'Vancouver', country: 'Canada' },
  { city: 'Montreal', country: 'Canada' },
  { city: 'Kyoto', country: 'Japan' },
  { city: 'Osaka', country: 'Japan' },
  { city: 'Singapore', country: 'Singapore' },
  { city: 'Bangkok', country: 'Thailand' },
  { city: 'Hong Kong', country: 'China' },
  { city: 'Seoul', country: 'South Korea' },
  { city: 'Dubai', country: 'UAE' },
  { city: 'Sydney', country: 'Australia' },
  { city: 'Melbourne', country: 'Australia' },
  { city: 'Budapest', country: 'Hungary' },
  { city: 'Reykjavik', country: 'Iceland' },
  { city: 'Edinburgh', country: 'Scotland' },
  { city: 'Porto', country: 'Portugal' },
  { city: 'Seville', country: 'Spain' },
  // Europe
  { city: 'Munich', country: 'Germany' },
  { city: 'Hamburg', country: 'Germany' },
  { city: 'Cologne', country: 'Germany' },
  { city: 'Frankfurt', country: 'Germany' },
  { city: 'Milan', country: 'Italy' },
  { city: 'Venice', country: 'Italy' },
  { city: 'Naples', country: 'Italy' },
  { city: 'Bologna', country: 'Italy' },
  { city: 'Turin', country: 'Italy' },
  { city: 'Valencia', country: 'Spain' },
  { city: 'Malaga', country: 'Spain' },
  { city: 'Bilbao', country: 'Spain' },
  { city: 'Nice', country: 'France' },
  { city: 'Lyon', country: 'France' },
  { city: 'Marseille', country: 'France' },
  { city: 'Bordeaux', country: 'France' },
  { city: 'Strasbourg', country: 'France' },
  { city: 'Brussels', country: 'Belgium' },
  { city: 'Antwerp', country: 'Belgium' },
  { city: 'Warsaw', country: 'Poland' },
  { city: 'Krakow', country: 'Poland' },
  { city: 'Bratislava', country: 'Slovakia' },
  { city: 'Ljubljana', country: 'Slovenia' },
  { city: 'Zagreb', country: 'Croatia' },
  { city: 'Split', country: 'Croatia' },
  { city: 'Dubrovnik', country: 'Croatia' },
  { city: 'Bucharest', country: 'Romania' },
  { city: 'Sofia', country: 'Bulgaria' },
  { city: 'Belgrade', country: 'Serbia' },
  { city: 'Vilnius', country: 'Lithuania' },
  { city: 'Riga', country: 'Latvia' },
  { city: 'Tallinn', country: 'Estonia' },
  { city: 'Helsinki', country: 'Finland' },
  { city: 'Oslo', country: 'Norway' },
  { city: 'Bergen', country: 'Norway' },
  { city: 'Gothenburg', country: 'Sweden' },
  { city: 'Geneva', country: 'Switzerland' },
  { city: 'Basel', country: 'Switzerland' },
  { city: 'Innsbruck', country: 'Austria' },
  { city: 'Salzburg', country: 'Austria' },
  { city: 'Manchester', country: 'UK' },
  { city: 'Glasgow', country: 'UK' },
  { city: 'Cork', country: 'Ireland' },
  { city: 'Belfast', country: 'UK' },
  { city: 'Cardiff', country: 'UK' },
  { city: 'Liverpool', country: 'UK' },
  // Americas
  { city: 'Washington DC', country: 'USA' },
  { city: 'Philadelphia', country: 'USA' },
  { city: 'Austin', country: 'USA' },
  { city: 'Denver', country: 'USA' },
  { city: 'Portland', country: 'USA' },
  { city: 'San Diego', country: 'USA' },
  { city: 'Las Vegas', country: 'USA' },
  { city: 'New Orleans', country: 'USA' },
  { city: 'Nashville', country: 'USA' },
  { city: 'Quebec City', country: 'Canada' },
  { city: 'Ottawa', country: 'Canada' },
  { city: 'Calgary', country: 'Canada' },
  { city: 'Mexico City', country: 'Mexico' },
  { city: 'Cancun', country: 'Mexico' },
  { city: 'Buenos Aires', country: 'Argentina' },
  { city: 'Rio de Janeiro', country: 'Brazil' },
  { city: 'Sao Paulo', country: 'Brazil' },
  { city: 'Lima', country: 'Peru' },
  { city: 'Santiago', country: 'Chile' },
  { city: 'Bogota', country: 'Colombia' },
  { city: 'Cartagena', country: 'Colombia' },
  // Asia
  { city: 'Taipei', country: 'Taiwan' },
  { city: 'Shanghai', country: 'China' },
  { city: 'Beijing', country: 'China' },
  { city: 'Busan', country: 'South Korea' },
  { city: 'Chiang Mai', country: 'Thailand' },
  { city: 'Phuket', country: 'Thailand' },
  { city: 'Bali', country: 'Indonesia' },
  { city: 'Kuala Lumpur', country: 'Malaysia' },
  { city: 'Ho Chi Minh City', country: 'Vietnam' },
  { city: 'Hanoi', country: 'Vietnam' },
  { city: 'Mumbai', country: 'India' },
  { city: 'Delhi', country: 'India' },
  { city: 'Goa', country: 'India' },
  { city: 'Colombo', country: 'Sri Lanka' },
  { city: 'Kathmandu', country: 'Nepal' },
  // Middle East & Africa
  { city: 'Doha', country: 'Qatar' },
  { city: 'Amman', country: 'Jordan' },
  { city: 'Marrakech', country: 'Morocco' },
  { city: 'Casablanca', country: 'Morocco' },
  { city: 'Cairo', country: 'Egypt' },
  { city: 'Cape Town', country: 'South Africa' },
  { city: 'Nairobi', country: 'Kenya' },
  // Oceania
  { city: 'Auckland', country: 'New Zealand' },
  { city: 'Brisbane', country: 'Australia' },
  { city: 'Perth', country: 'Australia' },
  { city: 'Queenstown', country: 'New Zealand' },
];

// ==========================================
// ALLERGY KEYWORD LISTS — same matcher as hotel-search/restaurants-search
// ==========================================
const STRICT_TERMS = [
  'food allergy', 'severe allergy', 'multiple allergies',
  'allergy aware', 'allergy conscious', 'allergy safe', 'allergy friendly',
  'allergen free', 'allergen menu', 'allergen info', 'allergen list',
  'gluten free', 'glutenfree', 'gluten-free',
  'dairy free', 'dairyfree', 'dairy-free', 'milk free',
  'lactose free', 'lactosefree', 'lactose-free',
  'nut free', 'nutfree', 'nut-free', 'peanut free', 'peanutfree', 'peanut-free',
  'egg free', 'eggfree', 'egg-free',
  'soy free', 'soyfree', 'soy-free',
  'sesame free', 'sesame-free',
  'wheat free', 'wheat-free',
  'celiac', 'coeliac', 'celiac disease',
  'lactose intolerant', 'gluten intolerant',
  'food sensitivities', 'food sensitivity', 'intolerance', 'intolerant',
  'peanut allergy', 'nut allergy', 'tree nut allergy',
  'milk allergy', 'egg allergy', 'soy allergy',
  'fish allergy', 'seafood allergy', 'shellfish allergy',
  'dietary needs', 'dietary requirements', 'special dietary',
  'gf menu', 'gf options', 'df options', 'nf options',
  'room service allergy', 'breakfast allergy', 'buffet allergy',
];

const WEAK_TERMS = [
  'gluten', 'dairy', 'lactose', 'wheat',
  'peanut', 'peanuts', 'tree nut', 'nuts', 'almond', 'hazelnut', 'walnut',
  'pecan', 'cashew', 'pistachio', 'macadamia',
  'soy', 'soya', 'sesame',
  'shellfish', 'shrimp', 'crab', 'lobster',
  'vegan', 'vegetarian', 'plant based', 'plant-based',
  'no eggs', 'no dairy', 'no nuts', 'no shellfish', 'no seafood',
  'without nuts', 'without dairy',
  'special diet', 'dietary', 'food restrictions',
];

const SAFETY_TERMS = [
  'cross contamination', 'cross contact',
  'traces', 'may contain', 'contains traces',
  'shared kitchen', 'shared fryer',
  'allergen menu', 'allergen information', 'allergen list',
  'dietary restrictions', 'dietary requirement', 'special diet',
  'accommodated my allergy', 'can accommodate', 'accommodating', 'very accommodating',
  'informed staff', 'knowledgeable staff', 'staff understood', 'took it seriously',
  'safe to eat', 'felt safe', 'felt comfortable', 'cautious', 'careful',
  'allergy protocol', 'allergy friendly kitchen',
];

const WARNING_PHRASES = [
  'not safe', 'unsafe', 'reaction', 'allergic reaction',
  'epipen', 'epi pen', 'anaphylaxis', 'anaphylactic',
];

// Bare 'allergy'/'allergies'/'allergic'/'allergen'/'allergens' match any kind
// of allergy — dust, pet, pollen, not just food (this is how "runny nose due
// to my dust allergy" ended up counted as food-allergy evidence for a hotel
// that has nothing to do with dietary accommodation). Unlike the more
// specific STRICT_TERMS phrases above, these only count as evidence when
// paired with something that shows the allergy discussion was actually
// about food.
const GENERIC_ALLERGY_TERMS = ['allergy', 'allergies', 'allergic', 'allergen', 'allergens'];
const FOOD_CONTEXT_TERMS = ['food', 'meal', 'meals', 'eat', 'eating', 'ate', 'menu', 'kitchen', 'diet', 'dish', 'dishes', 'cook', 'cooked', 'chef', 'restaurant', 'dining', 'breakfast', 'lunch', 'dinner', 'buffet', 'snack'];

// Negation/absence markers — a sentence saying a place does NOT have
// something ("No gluten free options", "doesn't have vegan options",
// "disappointing... no vegan options available") matches the exact same
// STRICT_TERMS/WEAK_TERMS keywords as a genuinely positive sentence, so
// without this check it scored identically — sometimes higher. Confirmed
// live 2026-10-01 on already-published hotels/restaurants (found via
// hotel-search, same bug applies here since content-pipeline shares the
// classifier).
const NEGATION_MARKERS = [
  'no ', 'not ', 'lack of', 'lacking', 'lacks', 'missing',
  'limited', 'disappointing', 'nothing for', 'none of', 'barely any', 'hardly any',
  'doesn t', 'didn t', 'don t', 'wasn t', 'isn t', 'aren t', 'weren t', 'haven t', 'hasn t', 'won t',
];
// Bare 'without ' deliberately excluded from NEGATION_MARKERS above — it's
// ambiguous (WEAK_TERMS' own 'without nuts'/'without dairy' entries are
// positive, meaning "prepared without nuts"; a blanket match would silently
// make those WEAK_TERMS entries unreachable, since every match would
// immediately negate itself). Likewise 'no '/'not ' are real negation
// signals most of the time, but not when paired with a double-negative like
// "no problem" or "without any problem" — confirmed live 2026-10-01: Hotel
// Plesnik's genuinely positive "accommodated our allergies... without any
// problem" would otherwise be wrongly excluded.
const DOUBLE_NEGATIVE_POSITIVES = [
  'no problem', 'no issue', 'no trouble', 'no worries', 'no complaints', 'no difficulty',
  'without any problem', 'without issue', 'without difficulty', 'without trouble', 'without a problem', 'without any issue',
];

// Contractions without an apostrophe ("dont", "cant", "wont"...) survive
// normalize() as a single word, not split into "don t"/"can t" the way
// NEGATION_MARKERS' apostrophe'd forms expect — confirmed live 2026-10-01:
// "they dont even have one version of a lactose free... milk" slipped
// through as a false positive because of this gap. Word-boundary regex
// (not a plain substring, since "cant" is also a real substring of
// "Cantonese"/"cantina") catches the informal spelling too.
const CONTRACTION_NEGATION_REGEX = /\b(dont|cant|wont|isnt|arent|wasnt|werent|hasnt|hadnt|doesnt|didnt|couldnt|wouldnt|shouldnt)\b/;

const ALLERGEN_LABELS: Record<string, string> = {
  'gluten free': 'gluten', 'glutenfree': 'gluten', 'gluten-free': 'gluten', 'gluten': 'gluten', 'celiac': 'gluten', 'coeliac': 'gluten', 'celiac disease': 'gluten',
  'dairy free': 'dairy', 'dairyfree': 'dairy', 'dairy-free': 'dairy', 'dairy': 'dairy', 'lactose': 'dairy', 'lactose free': 'dairy', 'lactose intolerant': 'dairy', 'milk free': 'dairy', 'milk allergy': 'dairy',
  'nut free': 'nuts', 'nutfree': 'nuts', 'nut-free': 'nuts', 'nuts': 'nuts', 'nut allergy': 'nuts', 'tree nut allergy': 'nuts', 'peanut': 'peanuts', 'peanuts': 'peanuts', 'peanut free': 'peanuts', 'peanut allergy': 'peanuts',
  'egg free': 'eggs', 'eggfree': 'eggs', 'egg-free': 'eggs', 'no eggs': 'eggs', 'egg allergy': 'eggs',
  'soy free': 'soy', 'soyfree': 'soy', 'soy-free': 'soy', 'soy': 'soy', 'soya': 'soy', 'soy allergy': 'soy',
  'shellfish': 'shellfish', 'shellfish allergy': 'shellfish', 'shrimp': 'shellfish', 'crab': 'shellfish', 'lobster': 'shellfish', 'seafood allergy': 'shellfish', 'fish allergy': 'shellfish',
  'sesame free': 'sesame', 'sesame-free': 'sesame', 'sesame': 'sesame',
  'vegan': 'vegan', 'vegetarian': 'vegetarian',
};

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Rare but real gpt-4o-mini glitch: a hyphenated compound word occasionally
// comes back corrupted mid-generation — e.g. "Food-Allergy Friendly" turns
// into "Food-A allergy Friendly" ("Allergy" broken into a stray one-letter
// word "A" plus a lowercase "allergy" fragment left over). Seen live on a
// published Belgrade article. Splitting on both spaces and hyphens and
// flagging any resulting one-letter token other than the legitimate
// standalone words "a"/"i" catches this without needing a dictionary, and
// without false-positiving on ordinary titles.
function looksMalformedTitle(title: unknown): boolean {
  if (typeof title !== 'string' || title.trim().length === 0) return true;
  const tokens = title.split(/[\s-]+/).filter(Boolean);
  return tokens.some((t) => t.length === 1 && !/^[ai]$/i.test(t));
}

function findTerms(text: string, terms: string[]): string[] {
  const matches: string[] = [];
  for (const term of terms) {
    const pattern = normalize(term).replace(/\s+/g, '\\s+');
    if (new RegExp(`\\b${pattern}\\b`, 'i').test(text)) matches.push(term);
  }
  return matches;
}

interface ReviewSnippet {
  text: string;
  score: number;
  matchedTerms: string[];
  allergens: string[];
}

// Matching happens per sentence, not across the whole review — two real
// bugs this fixes versus the old whole-text approach: (1) negation ("No
// gluten free options") used to score identically to a positive match on
// the same keywords; (2) a SAFETY_TERMS word like "careful" in one sentence
// could combine with "allergies" in a totally unrelated sentence to score a
// non-food complaint as strong allergy evidence. Same "don't match out of
// context" principle as the hasWarning exclusion, just one level deeper.
function classifyAndExtract(reviewText: string): ReviewSnippet | null {
  const positiveWords = ['great', 'excellent', 'amazing', 'delicious', 'wonderful', 'fantastic', 'recommend', 'love', 'best', 'perfect'];
  // vegan/vegetarian/plant-based excluded: this +hasPositive path has no
  // safety-language requirement, so "great vegan food!" alone would pass as
  // allergy evidence. They still count via WEAK_TERMS, which does require
  // safety/warning co-occurrence.
  const dietaryIndicators = ['gluten', 'dairy free', 'lactose'];

  const sentences = reviewText.split(/(?<=[.!?])\s+/);
  let bestScore = 0;
  const matchedSentences: string[] = [];
  const allMatchedSet = new Set<string>();

  for (const s of sentences) {
    const normS = normalize(s);

    const sStrict = findTerms(normS, STRICT_TERMS);
    const sWeak = findTerms(normS, WEAK_TERMS);
    const sSafety = findTerms(normS, SAFETY_TERMS);
    const sWarning = findTerms(normS, WARNING_PHRASES);
    const sGeneric = findTerms(normS, GENERIC_ALLERGY_TERMS);
    const sFoodCtx = findTerms(normS, FOOD_CONTEXT_TERMS);

    // A warning signal anywhere in a sentence disqualifies that sentence,
    // same as before — never positive proof.
    if (sWarning.length > 0) continue;

    const hasAnyAllergyTerm = sStrict.length > 0 || sWeak.length > 0 || sGeneric.length > 0;
    if (!hasAnyAllergyTerm) continue;

    // Negated ("no gluten free options") or a disguised complaint
    // ("I'd recommend they include a vegan option") — never counted.
    const isSuggestionComplaint = normS.includes('recommend') && normS.includes('include');
    const isDoubleNegativePositive = DOUBLE_NEGATIVE_POSITIVES.some(p => normS.includes(p));
    const isNegated = !isDoubleNegativePositive && (NEGATION_MARKERS.some(m => normS.includes(m)) || CONTRACTION_NEGATION_REGEX.test(normS));
    if (isSuggestionComplaint || isNegated) continue;

    const hasStrictS = sStrict.length > 0;
    const hasWeakS = sWeak.length > 0;
    const hasSafetyS = sSafety.length > 0;
    const hasGenericS = sGeneric.length > 0;
    const hasFoodCtxS = sFoodCtx.length > 0;
    const hasDietaryS = dietaryIndicators.some(d => normS.includes(d));
    const hasPositiveS = positiveWords.some(w => normS.includes(w));

    const hasFoodAllergyEvidenceS = hasStrictS || (hasGenericS && (hasWeakS || hasDietaryS || hasSafetyS || hasFoodCtxS));
    const isRelevantS = hasFoodAllergyEvidenceS || (hasWeakS && hasSafetyS) || (hasDietaryS && hasPositiveS);
    if (!isRelevantS) continue;

    let scoreS = 0;
    if (hasFoodAllergyEvidenceS && hasSafetyS) scoreS = 0.9;
    else if (hasFoodAllergyEvidenceS) scoreS = 0.75;
    else if (hasWeakS && hasSafetyS) scoreS = 0.6;
    else if (hasDietaryS && hasPositiveS) scoreS = 0.4;

    bestScore = Math.max(bestScore, scoreS);
    matchedSentences.push(s.trim());
    [...sStrict, ...sWeak, ...sSafety, ...(hasFoodAllergyEvidenceS ? sGeneric : [])].forEach(t => allMatchedSet.add(t));
  }

  if (matchedSentences.length === 0) return null;

  let snippetText = matchedSentences.join(' ');
  if (snippetText.length > 300) snippetText = snippetText.substring(0, 297) + '...';

  const allMatched = [...allMatchedSet];
  const allergens = [...new Set(allMatched.map(t => ALLERGEN_LABELS[t]).filter(Boolean))];

  return { text: snippetText, score: bestScore, matchedTerms: allMatched.slice(0, 6), allergens };
}

// Text Search: place IDs only, from Places API (New), free (2026-12-30,
// ../_shared/textSearch.ts). Up to 3 pages of 20 per query, as before; the
// legacy search is only a fallback, and then every page is counted.

// Minimum fields for a guest quote, plus name/address/location, which the
// ID-only search no longer returns (DISCOVERY_DETAILS_FIELDS, Basic Data, no
// extra charge). `website` was dropped from this call 2026-12-30: it is
// Contact Data, billed on every Details call, and only a place that passes
// needs it (fetchWebsite below).
async function fetchDetails(placeId: string, apiKey: string): Promise<any | null> {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=${DISCOVERY_DETAILS_FIELDS}&language=en&key=${apiKey}`;
  const res = await fetch(url);
  const data = await res.json();
  if (data.status !== 'OK' || !data.result) return null;
  return data.result;
}

// One extra Details call, only for a place that passed.
async function fetchWebsite(placeId: string, apiKey: string): Promise<string | null> {
  try {
    const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=${WEBSITE_FIELDS}&key=${apiKey}`;
    const data = await (await fetch(url)).json();
    return data.status === 'OK' ? (data.result?.website || null) : null;
  } catch {
    return null;
  }
}

// Places already checked and not due again (place_checks) cost nothing. A
// skipped PASS place still counts as discovered, from our own row, so a city
// that already has its places can still get or refresh its article; inactive
// rows (hidden by hand) are left out and never re-activated.
async function activeRowIds(supabase: any, table: 'hotels' | 'restaurants', ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { data } = await supabase.from(table).select('id, name').in('id', ids).eq('active', true);
  return new Map((data || []).map((r: any) => [r.id, r.name]));
}

function slugifyHotel(name: string, city: string): string {
  return `${name}-${city}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

interface UnsplashPhoto {
  url: string;
  credit: string;
}

// Unsplash returns each photo's dominant color as a hex string (e.g.
// "#c4c4c4") — a cheap way to estimate how bright a photo reads as a
// thumbnail without downloading and decoding the actual image. Standard
// perceived-luminance weighting (matches what most "is this color light or
// dark" heuristics use), scaled 0 (black) to 255 (white).
function hexBrightness(hex?: string | null): number {
  if (!hex) return 0;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return 0;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

// How colorful vs. flat-grey a photo's dominant color is (max channel minus
// min channel, 0-255). Brightness alone isn't enough to catch a dull photo —
// verified live against a real Belgrade search: the hazy overcast rooftop
// shot that actually got published had brightness 217 (well above any
// reasonable threshold) but a completely flat, zero-saturation dominant
// color, which is exactly why it read as grey and unappealing.
function hexSaturation(hex?: string | null): number {
  if (!hex) return 0;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return 0;
  return Math.max(r, g, b) - Math.min(r, g, b);
}

// Catches "moody" shots by what Unsplash's own alt text says, not just pixel
// averages — a warm sunset photo can average out to a perfectly "bright,
// colorful" dominant color despite visibly being a sunset (verified live: a
// real "sun is setting over a city" result scored higher than several
// genuine daytime photos on brightness+saturation alone). Description text
// catches what the color heuristic misses.
function isMoodyPhoto(desc?: string | null): boolean {
  if (!desc) return false;
  return /sunset|sunrise|dusk|night|dark|silhouette|twilight|storm|foggy|fog|overcast|gloomy/i.test(desc);
}

// A distant drone/aerial panorama reads as generic and unexciting for a
// social post thumbnail — it can score well on brightness+saturation (a
// clear-sky aerial shot isn't "moody") while still looking flat and
// unsales-y compared to a closer street/landmark shot with visible detail.
// Flagged by description text rather than pixel data, same approach as
// isMoodyPhoto — there's no reliable pixel signal for "shot from a drone".
function isDistantAerialShot(desc?: string | null): boolean {
  if (!desc) return false;
  return /aerial|drone|bird'?s[- ]eye|from above|overhead view|panoram|wide shot|cityscape/i.test(desc);
}

function photoScore(p: any): number {
  return hexBrightness(p.color) + hexSaturation(p.color);
}

// Picks the single most clear/bright/colorful photo out of a batch of
// Unsplash search results: prefers shots that are neither moody (see
// isMoodyPhoto) nor a distant aerial/drone panorama (see
// isDistantAerialShot), then the brightest + most colorful one among those.
// Falls back to progressively looser pools (moody-but-not-aerial, then the
// full batch) only if a stricter pool comes up empty — a destination guide
// should never end up with no hero image at all.
function pickBestPhoto(results: any[]): any | null {
  if (results.length === 0) return null;
  const ideal = results.filter((p) => !isMoodyPhoto(p.alt_description) && !isDistantAerialShot(p.alt_description));
  const nonAerial = results.filter((p) => !isDistantAerialShot(p.alt_description));
  const pool = ideal.length > 0 ? ideal : nonAerial.length > 0 ? nonAerial : results;
  return pool.reduce((best, p) => (photoScore(p) > photoScore(best) ? p : best), pool[0]);
}

async function fetchUnsplashCandidates(query: string, accessKey: string): Promise<any[]> {
  const searchRes = await fetch(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=10&orientation=landscape&content_filter=high`,
    { headers: { Authorization: `Client-ID ${accessKey}` }, signal: AbortSignal.timeout(10_000) }
  );
  if (!searchRes.ok) {
    console.error('Unsplash search failed:', searchRes.status, await searchRes.text());
    return [];
  }
  const data = await searchRes.json();
  return data.results || [];
}

// Unsplash API guidelines require a "download" tracking ping when a photo is
// used in production, on top of the photographer + Unsplash attribution
// already carried in the returned credit string.
async function confirmUnsplashDownload(photo: any, accessKey: string) {
  try {
    await fetch(`${photo.links.download_location}&client_id=${accessKey}`, { signal: AbortSignal.timeout(5_000) });
  } catch (err) {
    console.error('Unsplash download ping failed (non-fatal):', err);
  }
}

async function fetchUnsplashPhoto(query: string, accessKey: string): Promise<UnsplashPhoto | null> {
  try {
    const results = await fetchUnsplashCandidates(query, accessKey);
    const photo = pickBestPhoto(results);
    if (!photo) return null;
    await confirmUnsplashDownload(photo, accessKey);
    return {
      url: photo.urls.regular,
      credit: `Photo by ${photo.user.name} on Unsplash (${photo.links.html})`,
    };
  } catch (err) {
    console.error('Unsplash fetch error:', err);
    return null;
  }
}

// Fallback when Unsplash has nothing good for a query — Pixabay's free tier
// (no attribution required by its Content License, kept here anyway for
// consistency with the Unsplash credit) covers the gap.
async function fetchPixabayPhoto(query: string, apiKey: string): Promise<UnsplashPhoto | null> {
  try {
    const res = await fetch(
      `https://pixabay.com/api/?key=${apiKey}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&safesearch=true&per_page=3`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!res.ok) {
      console.error('Pixabay search failed:', res.status, await res.text());
      return null;
    }
    const data = await res.json();
    const hit = data.hits?.[0];
    if (!hit) return null;
    return { url: hit.largeImageURL, credit: `Photo by ${hit.user} on Pixabay` };
  } catch (err) {
    console.error('Pixabay fetch error:', err);
    return null;
  }
}

// A reliably attractive, recognizable shot of the destination itself beats a
// mediocre/irrelevant photo that's more narrowly "on topic" (e.g. a random
// plate of food) — skyline/landmark queries are what both providers do best,
// and Pixabay only gets tried if Unsplash has nothing.
//
// Queries "{city} skyline", "{city} landmark", and plain "{city}", merging
// all three before picking: a single "skyline" search can be thin for some
// cities and skew heavily toward dusk/sunset or distant-drone shots (verified
// live for Krakow — all 3 "skyline" results were sunset-themed; Santiago and
// Bogota's picks were technically bright/colorful but read as generic,
// unsales-y aerial panoramas), while "landmark" and the plain city-name
// query tend to surface closer, more inviting street/building photos that
// "skyline" alone misses — pickBestPhoto's isDistantAerialShot filter then
// steers away from whatever aerial shots still show up in the mix.
async function fetchDestinationPhoto(city: string, unsplashKey?: string, pixabayKey?: string): Promise<UnsplashPhoto | null> {
  if (unsplashKey) {
    try {
      const [skylineResults, landmarkResults, cityResults] = await Promise.all([
        fetchUnsplashCandidates(`${city} skyline`, unsplashKey),
        fetchUnsplashCandidates(`${city} landmark`, unsplashKey),
        fetchUnsplashCandidates(city, unsplashKey),
      ]);
      const seen = new Set<string>();
      const merged = [...skylineResults, ...landmarkResults, ...cityResults].filter((p: any) => {
        if (!p?.id || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
      const photo = pickBestPhoto(merged);
      if (photo) {
        await confirmUnsplashDownload(photo, unsplashKey);
        return {
          url: photo.urls.regular,
          credit: `Photo by ${photo.user.name} on Unsplash (${photo.links.html})`,
        };
      }
    } catch (err) {
      console.error('Unsplash destination photo error:', err);
    }
  }
  if (pixabayKey) {
    const photo = await fetchPixabayPhoto(`${city} skyline`, pixabayKey);
    if (photo) return photo;
  }
  return null;
}

// ==========================================
// BUSINESS-WEBSITE HERO PHOTO — real photo of the actual top-evidenced
// hotel/restaurant, sourced from the business's own site (not Google Places)
// ==========================================
// Reintroduced 2026-10-18 (user request, repeated feedback that the generic
// Unsplash city-skyline hero reads as a boring long-shot with no connection
// to the specific place the article is about). The previous attempt at a
// real specific-place photo (fetchRestaurantDishPhoto, removed 2026-09-22)
// hotlinked a raw Google Places photo URL — broken 65% of the time, exposed
// the live API key, and Google's own Places API terms don't permit
// redistributing that photo content to Facebook/Instagram/Pinterest at all
// (see isGooglePlacesPhotoUrl() in social-poster/pinterest-poster). A photo
// pulled from the business's own website is a different, materially lower-
// risk case: it isn't Google Places content, so that redistribution
// restriction doesn't apply, and it's used here as attributed, positive
// coverage that links back to the business (same spirit as any "best
// restaurants in X" write-up using a business's own promotional photo) —
// still not a zero-risk blanket license, which is why it's attributed
// ("Photo courtesy of <name>") rather than presented as our own content.
// Falls back to fetchDestinationPhoto() below whenever the business has no
// usable website photo, same safety net as before.
async function fetchOgImage(websiteUrl: string, timeoutMs = 6000): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(websiteUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AllergyFreeTravelBot/1.0; +https://www.allergy-free-travel.com)' },
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const html = await res.text();
    const metaTag = (prop: string) => {
      const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
      const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
      return html.match(re1)?.[1] || html.match(re2)?.[1] || null;
    };
    const raw = metaTag('og:image') || metaTag('twitter:image');
    if (!raw) return null;
    return new URL(raw, websiteUrl).toString();
  } catch {
    return null;
  }
}

async function verifyImageLoads(url: string, timeoutMs = 6000): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return false;
    return (res.headers.get('content-type') || '').startsWith('image/');
  } catch {
    return false;
  }
}

async function fetchBusinessWebsitePhoto(websiteUrl: string | null, businessName: string): Promise<{ url: string; credit: string } | null> {
  if (!websiteUrl) return null;
  const imageUrl = await fetchOgImage(websiteUrl);
  if (!imageUrl) return null;
  if (!(await verifyImageLoads(imageUrl))) return null;
  return { url: imageUrl, credit: `Photo courtesy of ${businessName}` };
}

// Picks the strongest-evidenced entity among an article's linked
// hotels/restaurants to represent it — not just the first one found — so
// the hero photo (when a business-website one is available) comes from the
// place with the best real allergy evidence, not an arbitrary pick.
async function pickLeadEntity(supabase: any, table: 'hotels' | 'restaurants', ids: string[]): Promise<{ name: string; website_url: string | null } | null> {
  if (!ids || ids.length === 0) return null;
  const { data } = await supabase
    .from(table)
    .select('name, website_url, allergy_score')
    .in('id', ids)
    .order('allergy_score', { ascending: false })
    .limit(1);
  return data?.[0] ?? null;
}

// String(err) on a plain object (not a real Error — e.g. a parsed API error
// body, or anything thrown as {message, code}) yields the useless literal
// "[object Object]", which is exactly what hid a real content_generation
// failure in pipeline_log for a full day (2026-09-12). This keeps whatever's
// actually diagnosable: an Error's message, or a JSON dump of anything else.
function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}


// Pinterest is the highest-leverage passive distribution channel for a new
// travel-content domain: its own search surfaces content on relevance signals
// much faster than Google trusts a young domain. This is a fire-and-forget
// side effect of publishing — never let it block or fail the actual article
// publish, hence the try/catch swallowing everything and returning silently
// when the credentials/board aren't configured yet.
//
// Pinterest access tokens expire after 30 days and must be renewed via the
// refresh token — and Pinterest rotates the refresh token itself on every
// use (the old one stops working the moment a new one is issued). A static
// Supabase secret can't hold a value that changes every run, so the current
// refresh token lives in the pinterest_auth table instead, and this
// function persists the newly-issued one back to that table after each
// successful refresh — otherwise the *next* run's refresh call would fail
// with an already-consumed token.
async function publishToPinterest(
  supabase: any,
  clientId: string,
  clientSecret: string,
  boardId: string,
  params: { title: string; description: string; slug: string; basePath: 'destinations' | 'restaurants'; imageUrl: string | null }
): Promise<void> {
  if (!params.imageUrl) return; // Pinterest requires an image; skip silently if we have none
  try {
    const { data: authRow, error: authErr } = await supabase
      .from('pinterest_auth')
      .select('refresh_token')
      .eq('id', true)
      .single();
    if (authErr || !authRow) {
      console.error('Pinterest publish skipped: no stored refresh token (non-fatal):', authErr?.message);
      return;
    }

    const basicAuth = btoa(`${clientId}:${clientSecret}`);
    const tokenRes = await fetch('https://api.pinterest.com/v5/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: authRow.refresh_token }),
    });
    if (!tokenRes.ok) {
      console.error('Pinterest token refresh failed (non-fatal):', tokenRes.status, await tokenRes.text());
      return;
    }
    const tokenData = await tokenRes.json();
    const accessToken: string | undefined = tokenData.access_token;
    const newRefreshToken: string | undefined = tokenData.refresh_token;
    if (!accessToken) {
      console.error('Pinterest token refresh returned no access_token (non-fatal)');
      return;
    }

    if (newRefreshToken && newRefreshToken !== authRow.refresh_token) {
      const { error: updateErr } = await supabase
        .from('pinterest_auth')
        .update({ refresh_token: newRefreshToken, updated_at: new Date().toISOString() })
        .eq('id', true);
      if (updateErr) console.error('Pinterest: failed to persist rotated refresh token (non-fatal):', updateErr.message);
    }

    const link = `https://www.allergy-free-travel.com/${params.basePath}/${params.slug}/`;
    const res = await fetch('https://api.pinterest.com/v5/pins', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        board_id: boardId,
        title: params.title.slice(0, 100),
        description: params.description.slice(0, 500),
        link,
        media_source: { source_type: 'image_url', url: params.imageUrl },
      }),
    });
    if (!res.ok) {
      console.error('Pinterest pin creation failed (non-fatal):', res.status, await res.text());
      return;
    }
    // Track success (was previously silent even on success, indistinguishable
    // in logs from PINTEREST_* secrets just not being configured — see the
    // pinterest-poster backlog sweep, which also relies on this column to
    // know an article doesn't need retrying).
    const { error: markErr } = await supabase
      .from('seo_articles')
      .update({ posted_to_pinterest_at: new Date().toISOString() })
      .eq('slug', params.slug);
    if (markErr) console.error('Pinterest: pinned but failed to mark posted_to_pinterest_at (non-fatal):', markErr.message);
    console.log(`✅ Pinterest: pinned "${params.slug}"`);
  } catch (err) {
    console.error('Pinterest publish error (non-fatal):', err);
  }
}

// Facebook Page + Instagram cross-posting is handled by the separate
// social-poster Edge Function (its own daily GitHub Action), which tracks
// posted_to_facebook_at/posted_to_instagram_at per article and works
// through any backlog — intentionally NOT duplicated here to avoid
// double-posting the same article once immediately and again from that
// backlog sweep.

// ==========================================
// MONTHLY BUDGET GUARD — shared Google budget ceiling with hotel-search/
// restaurants-search/discover-city
// ==========================================
// Added 2026-10-02: this function was making real billed Google Places calls
// every day (1 Text Search + up to 60 Place Details per discovery attempt,
// up to 5 attempts/run if a city keeps yielding zero) without ever checking
// the shared ceiling or logging to search_log — meaning its spend was
// completely invisible to the budget accounting every other Google-calling
// function respects, and could keep running even after the shared ceiling
// was already exhausted elsewhere. Same cost model/constants as
// hotel-search's copy of this guard (see its comment for the full
// calibration writeup); logs under mode 'content_pipeline' specifically so
// it's attributable, and hotel-search/restaurants-search/discover-city's own
// isMonthlyBudgetExceeded() checks now include this mode too, so the
// ceiling is genuinely shared both ways.
//
// Raised ₪100→₪250/month 2026-10-02, reverted back to ₪100 2026-10-15 —
// both with explicit user authorization — see hotel-search/index.ts's copy
// of this constant for the full writeup.
//
// 2026-12-17, owner (Aviad): the monthly budget stays ₪100 (shared with
// visitor searches, as before). Going over it needs his explicit approval:
// never raise it without asking him first. (A ₪200 shared ceiling and then a
// separate ₪120 one were briefly deployed the same morning and reverted.)
// To keep the ₪100 going further, each run now spends less: stored evidence
// first (no Google calls), one city per run instead of two, at most 4
// discovery attempts (see MAX_ATTEMPTS / TARGET_SUCCESSFUL_CITIES). When the
// ₪100 is reached and no stored-evidence city is left, the run publishes
// nothing and the Site Agent summary fails with "No new article today"
// (budget reached): that is the signal to ask the owner.
const MONTHLY_BUDGET_ILS = 100;
// One-month exception (owner approved 2026-12-19 on a decision card): for
// December 2026 only, up to ₪170 so an article goes up every day until
// 31.12 (stored evidence ran out on 19.12). Spending stops at ₪170 itself,
// not at 90% of it. From 2027-01-01 this table no longer matches and the
// ₪100 ceiling (with its 90% margin) applies again automatically.
const MONTHLY_BUDGET_OVERRIDES: Record<string, number> = { '2026-12': 170 };
function budgetForThisMonth(): { limitIls: number; tripAtIls: number } {
  const override = MONTHLY_BUDGET_OVERRIDES[new Date().toISOString().slice(0, 7)];
  return override
    ? { limitIls: override, tripAtIls: override }
    : { limitIls: MONTHLY_BUDGET_ILS, tripAtIls: MONTHLY_BUDGET_ILS * BUDGET_SAFETY_MARGIN };
}
const BUDGET_SAFETY_MARGIN = 0.9;
const COST_PER_CALL_ILS = 0.0342;

async function isMonthlyBudgetExceeded(supabase: any): Promise<boolean> {
  try {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('search_log')
      .select('google_calls_count')
      .in('mode', ['hotels_fast', 'fast', 'article_photo', 'content_pipeline', 'quote_verify'])
      .eq('cache_hit', false)
      .gte('created_at', monthStart.toISOString())
      .limit(100000);

    if (error || !data) {
      console.log('⚠️ Budget check query failed, failing closed:', error?.message);
      return true;
    }

    const totalCalls = data.reduce((sum: number, row: any) => sum + (row.google_calls_count || 0), 0);
    const costIls = totalCalls * COST_PER_CALL_ILS;
    const budget = budgetForThisMonth();
    console.log(`Google spend this month (all modes): ₪${costIls.toFixed(2)} / ₪${budget.limitIls} (stops at ₪${budget.tripAtIls.toFixed(0)})`);

    return costIls >= budget.tripAtIls;
  } catch (err) {
    console.log('⚠️ Budget check threw, failing closed:', err);
    return true;
  }
}

// ==========================================
// Three differently-phrased queries whose results are merged and
// deduplicated by place_id before scoring (ported from discover-city,
// 2026-10-02) — a single "allergy friendly hotels/restaurants in X" query
// skews heavily toward mainstream chains with generic reviews; running 3
// variants surfaces a meaningfully different, more specialty-skewed pool
// (small boutique hotels/restaurants that brand themselves around dietary
// accommodation) for barely more cost — each extra query is one cheap Text
// Search call, while the expensive part (Place Details) stays capped at 60
// TOTAL across the merged pool, not 60 per query.
// ==========================================
// Raised 60→90 2026-10-02 (user: maximize real evidence per daily run) —
// scans more candidates per city for barely more cost (30 extra Place
// Details calls ≈ ₪1.03 at COST_PER_CALL_ILS, trivial against the ₪250
// monthly ceiling) for a meaningfully better chance of finding genuine
// allergy evidence in a larger candidate pool.
//
// Lowered 90→40 2026-11-02, explicit user authorization. Real cost
// breakdown (search_log, Nov 2026): this function's own discovery
// (mode='content_pipeline') was 86% of ALL Google Places spend site-wide
// — far more than live visitor search (hotels_fast+fast, 14%) — at an
// average of ~69 calls/run (close to the old 93-call theoretical max: 3
// queries + up to 90 details). 90 was never actually "trivial" once run
// daily plus every manual-override dispatch; it compounds. Separately,
// the same cap being this high was also the root cause of a real
// indexing bug the same week (see 2026-11-02 CHANGELOG entry /
// content-pipeline.yml): a 2-city automatic run occasionally exceeded
// Supabase's 150s Edge Function idle timeout and got killed with a 504
// mid-second-city, which skipped that run's Netlify rebuild entirely —
// a smaller, faster per-city scan also reduces how often that timeout
// is hit. Trade-off: a city with a low real-evidence hit rate may need
// more daily attempts/days to clear MIN_FOR_NEW_ARTICLE, which the
// automatic 8-attempts-per-run retry (and next day's run) already
// absorbs — live search and the daily publish cadence are unaffected.
const GOOGLE_DETAILS_CAP = 40;

function buildQueries(city: string, isRestaurant: boolean): string[] {
  return isRestaurant
    ? [
        `allergy friendly restaurants in ${city}`,
        `gluten free restaurant ${city}`,
        `celiac friendly restaurant ${city}`,
      ]
    : [
        `allergy friendly hotels in ${city}`,
        `gluten free hotel ${city}`,
        `celiac friendly hotel ${city}`,
      ];
}

// ==========================================
// STEP 1: Discover real hotels + real allergy evidence for a destination
// ==========================================
async function discoverHotels(supabase: any, apiKey: string, destination: { city: string; country: string }, opts: { refreshPlaces?: boolean } = {}) {
  const queries = buildQueries(destination.city, false);
  const seenPlaceIds = new Set<string>();
  const candidates: any[] = [];
  let googleCalls = 0; // billed calls only
  let freeSearchCalls = 0;
  let searchApi: 'new' | 'legacy' = 'new';
  for (const q of queries) {
    // Place IDs only, free (../_shared/textSearch.ts). A legacy fallback
    // counts every page it fetches.
    const found = await searchPlaceIds(q, apiKey, 'lodging');
    googleCalls += found.billedCalls;
    freeSearchCalls += found.freeCalls;
    if (found.api === 'legacy') searchApi = 'legacy';
    for (const r of found.places) {
      if (r.place_id && !seenPlaceIds.has(r.place_id)) {
        seenPlaceIds.add(r.place_id);
        // Same city name, other country (Athens, GA in an Athens, Greece
        // search). The legacy fallback gives the address here; with IDs only
        // the same check runs after the Details call below.
        if (isInAnotherCountry(r.formatted_address, destination.country)) continue;
        candidates.push(r);
      }
    }
  }

  const discovered: { hotelId: string; name: string; allergens: string[] }[] = [];
  let detailsFetched = 0;
  let skippedChecked = 0;

  const window = candidates.slice(0, GOOGLE_DETAILS_CAP);
  const checks = await loadPlaceChecks(supabase, window.map((c: any) => c.place_id));
  const skipOpts = { refresh: opts.refreshPlaces, needsRow: true };
  const skippedPassRowIds = window
    .map((c: any) => checks.get(c.place_id))
    .filter((p: PlaceCheck | undefined) => p && p.verdict === 'pass' && p.row_id && !needsPaidCheck(p, skipOpts))
    .map((p: PlaceCheck | undefined) => p!.row_id!);
  const stillActive = await activeRowIds(supabase, 'hotels', skippedPassRowIds);

  for (const candidate of window) {
    if (detailsFetched >= GOOGLE_DETAILS_CAP) break;
    const prior: PlaceCheck | undefined = checks.get(candidate.place_id);
    if (!needsPaidCheck(prior, skipOpts)) {
      skippedChecked++;
      if (prior!.verdict === 'pass' && prior!.row_id && stillActive.has(prior!.row_id)) {
        discovered.push({ hotelId: prior!.row_id, name: stillActive.get(prior!.row_id) || '', allergens: prior!.allergens || [] });
      }
      continue;
    }
    const details = await fetchDetails(candidate.place_id, apiKey);
    detailsFetched++;
    googleCalls++;
    if (!details) continue; // failed call: not recorded, so it is tried again next time
    // Name, address and location come from Details now (the search gives IDs only).
    Object.assign(candidate, {
      name: details.name ?? candidate.name,
      formatted_address: details.formatted_address ?? candidate.formatted_address,
      geometry: details.geometry ?? candidate.geometry,
    });
    // Other country (see the search loop): not saved, not recorded. Rare, so
    // paying one Details call for it again on a later scan costs little.
    if (!candidate.name || isInAnotherCountry(candidate.formatted_address, destination.country)) continue;
    const reviews = details.reviews || [];

    let best: ReviewSnippet | null = null;
    for (const review of reviews.slice(0, 5)) {
      const snip = classifyAndExtract(review.text || '');
      if (snip && (!best || snip.score > best.score)) best = snip;
    }
    if (!best) {
      await recordPlaceCheck(supabase, {
        placeId: candidate.place_id, kind: 'hotel', city: destination.city, country: destination.country,
        verdict: 'fail', reviewsSeen: Math.min(reviews.length, 5), checkedBy: 'content-pipeline',
      }, prior);
      continue;
    }

    const website = await fetchWebsite(candidate.place_id, apiKey);
    googleCalls++;

    const slug = slugifyHotel(candidate.name, destination.city);
    const allergyScore = Math.min(5, Math.max(1, Math.round(best.score * 5 * 10) / 10));

    const { data: hotelRow, error: hotelErr } = await supabase
      .from('hotels')
      .upsert({
        name: candidate.name,
        slug,
        city: destination.city,
        country: destination.country,
        address: candidate.formatted_address || null,
        // Only set when found, so an existing website is never cleared.
        ...(website ? { website_url: website } : {}),
        booking_url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${candidate.name} ${destination.city}`)}`,
        latitude: candidate.geometry?.location?.lat ?? null,
        longitude: candidate.geometry?.location?.lng ?? null,
        allergy_score: allergyScore,
        verified: false,
        active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'slug' })
      .select('id')
      .single();

    if (hotelErr || !hotelRow) {
      console.log('hotels upsert error:', hotelErr?.message);
      continue;
    }

    await recordPlaceCheck(supabase, {
      placeId: candidate.place_id, kind: 'hotel', city: destination.city, country: destination.country,
      verdict: 'pass', allergens: best.allergens, rowId: hotelRow.id, reviewsSeen: Math.min(reviews.length, 5),
      checkedBy: 'content-pipeline',
    }, prior);

    await supabase.from('hotel_sources').insert({
      hotel_id: hotelRow.id,
      source_type: 'google',
      source_url: details?.url || `https://www.google.com/maps/place/?q=place_id:${candidate.place_id}`,
      title: candidate.name,
      snippet: best.text,
      allergy_score: allergyScore,
      raw_text: best.text,
      ai_summary: null,
    });

    for (const allergen of best.allergens) {
      await supabase.from('hotel_allergy_info').upsert({
        hotel_id: hotelRow.id,
        allergen_type: allergen,
        support_level: 'on_request',
        notes: best.text,
        source_url: details?.url || null,
      }, { onConflict: 'hotel_id,allergen_type' });
    }

    discovered.push({ hotelId: hotelRow.id, name: candidate.name, allergens: best.allergens });
  }

  return { candidatesFound: candidates.length, discovered, googleCalls, skippedChecked, freeSearchCalls, searchApi };
}

// Same real-evidence-only discovery as discoverHotels, pointed at
// restaurants instead of lodging. Deliberately not merged into one generic
// function — the two write to different tables with different columns
// (cuisine_type vs stars/hotel_chain), and keeping them separate is easier
// to follow than a shared function branching on every table/column name.
async function discoverRestaurants(supabase: any, apiKey: string, destination: { city: string; country: string }, opts: { refreshPlaces?: boolean } = {}) {
  const queries = buildQueries(destination.city, true);
  const seenPlaceIds = new Set<string>();
  const candidates: any[] = [];
  let googleCalls = 0; // billed calls only
  let freeSearchCalls = 0;
  let searchApi: 'new' | 'legacy' = 'new';
  for (const q of queries) {
    // Place IDs only, free (../_shared/textSearch.ts). A legacy fallback
    // counts every page it fetches.
    const found = await searchPlaceIds(q, apiKey, 'restaurant');
    googleCalls += found.billedCalls;
    freeSearchCalls += found.freeCalls;
    if (found.api === 'legacy') searchApi = 'legacy';
    for (const r of found.places) {
      if (r.place_id && !seenPlaceIds.has(r.place_id)) {
        seenPlaceIds.add(r.place_id);
        // Same city name, other country (Athens, GA in an Athens, Greece
        // search). The legacy fallback gives the address here; with IDs only
        // the same check runs after the Details call below.
        if (isInAnotherCountry(r.formatted_address, destination.country)) continue;
        candidates.push(r);
      }
    }
  }

  const discovered: { restaurantId: string; name: string; allergens: string[] }[] = [];
  let detailsFetched = 0;
  let skippedChecked = 0;

  const window = candidates.slice(0, GOOGLE_DETAILS_CAP);
  const checks = await loadPlaceChecks(supabase, window.map((c: any) => c.place_id));
  const skipOpts = { refresh: opts.refreshPlaces, needsRow: true };
  const skippedPassRowIds = window
    .map((c: any) => checks.get(c.place_id))
    .filter((p: PlaceCheck | undefined) => p && p.verdict === 'pass' && p.row_id && !needsPaidCheck(p, skipOpts))
    .map((p: PlaceCheck | undefined) => p!.row_id!);
  const stillActive = await activeRowIds(supabase, 'restaurants', skippedPassRowIds);

  for (const candidate of window) {
    if (detailsFetched >= GOOGLE_DETAILS_CAP) break;
    const prior: PlaceCheck | undefined = checks.get(candidate.place_id);
    if (!needsPaidCheck(prior, skipOpts)) {
      skippedChecked++;
      if (prior!.verdict === 'pass' && prior!.row_id && stillActive.has(prior!.row_id)) {
        discovered.push({ restaurantId: prior!.row_id, name: stillActive.get(prior!.row_id) || '', allergens: prior!.allergens || [] });
      }
      continue;
    }
    const details = await fetchDetails(candidate.place_id, apiKey);
    detailsFetched++;
    googleCalls++;
    if (!details) continue; // failed call: not recorded, so it is tried again next time
    // Name, address and location come from Details now (the search gives IDs only).
    Object.assign(candidate, {
      name: details.name ?? candidate.name,
      formatted_address: details.formatted_address ?? candidate.formatted_address,
      geometry: details.geometry ?? candidate.geometry,
    });
    // Other country (see the search loop): not saved, not recorded. Rare, so
    // paying one Details call for it again on a later scan costs little.
    if (!candidate.name || isInAnotherCountry(candidate.formatted_address, destination.country)) continue;
    const reviews = details.reviews || [];

    let best: ReviewSnippet | null = null;
    for (const review of reviews.slice(0, 5)) {
      const snip = classifyAndExtract(review.text || '');
      if (snip && (!best || snip.score > best.score)) best = snip;
    }
    if (!best) {
      await recordPlaceCheck(supabase, {
        placeId: candidate.place_id, kind: 'restaurant', city: destination.city, country: destination.country,
        verdict: 'fail', reviewsSeen: Math.min(reviews.length, 5), checkedBy: 'content-pipeline',
      }, prior);
      continue;
    }

    const website = await fetchWebsite(candidate.place_id, apiKey);
    googleCalls++;

    const slug = slugifyHotel(candidate.name, destination.city);
    const allergyScore = Math.min(5, Math.max(1, Math.round(best.score * 5 * 10) / 10));

    const { data: restaurantRow, error: restaurantErr } = await supabase
      .from('restaurants')
      .upsert({
        name: candidate.name,
        slug,
        city: destination.city,
        country: destination.country,
        address: candidate.formatted_address || null,
        // Only set when found, so an existing website is never cleared.
        ...(website ? { website_url: website } : {}),
        latitude: candidate.geometry?.location?.lat ?? null,
        longitude: candidate.geometry?.location?.lng ?? null,
        allergy_score: allergyScore,
        verified: false,
        active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'slug' })
      .select('id')
      .single();

    if (restaurantErr || !restaurantRow) {
      console.log('restaurants upsert error:', restaurantErr?.message);
      continue;
    }

    await recordPlaceCheck(supabase, {
      placeId: candidate.place_id, kind: 'restaurant', city: destination.city, country: destination.country,
      verdict: 'pass', allergens: best.allergens, rowId: restaurantRow.id, reviewsSeen: Math.min(reviews.length, 5),
      checkedBy: 'content-pipeline',
    }, prior);

    await supabase.from('restaurant_sources').insert({
      restaurant_id: restaurantRow.id,
      source_type: 'google',
      source_url: details?.url || `https://www.google.com/maps/place/?q=place_id:${candidate.place_id}`,
      title: candidate.name,
      snippet: best.text,
      allergy_score: allergyScore,
      raw_text: best.text,
      ai_summary: null,
    });

    for (const allergen of best.allergens) {
      await supabase.from('restaurant_allergy_info').upsert({
        restaurant_id: restaurantRow.id,
        allergen_type: allergen,
        support_level: 'on_request',
        notes: best.text,
        source_url: details?.url || null,
      }, { onConflict: 'restaurant_id,allergen_type' });
    }

    discovered.push({ restaurantId: restaurantRow.id, name: candidate.name, allergens: best.allergens });
  }

  return { candidatesFound: candidates.length, discovered, googleCalls, skippedChecked, freeSearchCalls, searchApi };
}

// ==========================================
// STEP 2: Write an SEO article grounded ONLY in the real evidence just discovered
// ==========================================
async function generateArticle(openaiKey: string, destination: { city: string; country: string }, hotelIds: string[], supabase: any) {
  const { data: sources } = await supabase
    .from('hotel_sources')
    .select('hotel_id, snippet, raw_text, source_url, hotels(name, address, website_url, booking_url)')
    .in('hotel_id', hotelIds)
    .eq('source_type', 'google');

  if (!sources || sources.length === 0) return { article: null, errorDetail: 'No hotel_sources rows found for discovered hotel IDs' };

  const allowedNames: string[] = sources.map((s: any) => s.hotels?.name).filter(Boolean);
  const evidenceBlock = sources.map((s: any, i: number) =>
    `Hotel ${i + 1}: ${s.hotels?.name}\nAddress: ${s.hotels?.address || 'N/A'}\nReal Google review excerpt: "${s.raw_text}"`
  ).join('\n\n');
  const allowedNamesList = allowedNames.map((n, i) => `${i + 1}. ${n}`).join('\n');

  const prompt = `You are writing a factual travel guide article for a food-allergy travel website. You may ONLY use the real hotels and real review excerpts provided below — do not invent hotels, quotes, or reviewer names. Do not attribute quotes to specific reviewer names (say "one guest wrote" instead).

THE ONLY HOTELS YOU ARE ALLOWED TO NAME ANYWHERE IN THIS ARTICLE (including the introduction and conclusion — do not name any other hotel, even a real, famous one you know from training data):
${allowedNamesList}

Destination: ${destination.city}, ${destination.country}

Real evidence (from actual Google reviews):
${evidenceBlock}

Write a JSON object with this exact shape, no markdown fences:
{
  "title": "SEO title 55-65 chars mentioning ${destination.city} and food allergies",
  "slug": "lowercase-hyphenated-slug",
  "meta_description": "150-160 char meta description",
  "focus_keyword": "primary keyword phrase",
  "related_keywords": ["keyword1", "keyword2", "keyword3"],
  "content_markdown": "full article in Markdown, 500-800 words: intro, a section per hotel referencing its real review excerpt (paraphrase or quote it directly, never invent new claims beyond what the excerpt supports), a short practical tips section that tells readers to confirm their allergy needs directly with the hotel before booking or visiting, and a conclusion. The conclusion must only reference hotels from the allowed list above. Start with a 2-3 sentence opening paragraph (under 80 words, naming the city) that directly answers where travelers with food allergies can stay there. Use one ## heading per hotel, containing its exact name. Do NOT include any links or URLs anywhere (the site adds booking links itself). Never promise safety (no \"100% safe\", \"guaranteed\", \"risk-free\"): report only what the guest excerpt says. Never call a place, meal, menu or kitchen \"safe\" in your own words (title and meta_description included): the word may only appear inside a direct guest quote.",
  "hotels_mentioned": ["every hotel name you named anywhere in content_markdown, including the conclusion — must be an exact or near-exact match to names from the allowed list above"]
}`;

  // Up to 2 attempts: gpt-4o-mini occasionally corrupts the title (see
  // looksMalformedTitle) — worth one free regeneration before falling back
  // to a deterministic title further down, since a retry usually produces a
  // clean one and the rest of the article is unaffected either way.
  let article: any = null;
  let errorDetail: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    // Bounded (2026-12-17): one hung OpenAI call ran the whole function into
    // its 150s idle timeout and nothing was published that day.
    if (remainingMs() < 60_000) { errorDetail = 'not enough run time left for article generation'; break; }
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      signal: AbortSignal.timeout(Math.min(45_000, remainingMs() - 50_000)),
      method: "POST",
      headers: { "Authorization": `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text();
      console.error('OpenAI API error:', res.status, bodyText);
      errorDetail = `OpenAI API ${res.status}: ${bodyText.slice(0, 300)}`;
      article = null;
      break;
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content || "";
    try {
      article = JSON.parse(raw.replace(/```json\s*/g, '').replace(/```\s*/g, ''));
      errorDetail = null;
    } catch (e) {
      console.error('Failed to parse article JSON:', e, raw.slice(0, 300));
      errorDetail = `JSON parse failed: ${String(e)}. Raw: ${raw.slice(0, 300)}`;
      article = null;
      break;
    }

    if (!looksMalformedTitle(article?.title)) break;
    console.log(`Regenerating article — malformed-looking title on attempt ${attempt + 1}: "${article?.title}"`);
  }

  if (!article) {
    return { article: null, errorDetail: errorDetail || 'Unknown error generating article' };
  }

  if (looksMalformedTitle(article.title)) {
    console.log(`Title still malformed after retry, applying a safe fallback. Was: "${article.title}"`);
    article.title = `${destination.city}: A Food-Allergy-Friendly Travel Guide`;
  }

  // Safety net: the model self-reports every hotel name it used (including in the
  // conclusion, where fabrication has actually happened in practice — it named a real
  // but unrelated hotel that was never in the evidence). Reject rather than publish
  // if any self-reported name doesn't match one we actually provided.
  const normalizeName = (s: string) => s.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalizedAllowed = allowedNames.map(normalizeName);
  const mentioned: string[] = Array.isArray(article.hotels_mentioned) ? article.hotels_mentioned : [];
  const unrecognized = mentioned.filter((m) => {
    const norm = normalizeName(String(m));
    return !normalizedAllowed.some((allowed) => norm.includes(allowed) || allowed.includes(norm));
  });

  if (unrecognized.length > 0) {
    console.error('Fabricated hotel names detected:', unrecognized, 'allowed:', allowedNames);
    return { article: null, errorDetail: `Rejected: article mentioned hotel(s) not in the real evidence list: ${unrecognized.join(', ')}` };
  }

  return { article, errorDetail: null };
}

// Same real-evidence-only article generation as generateArticle, restaurant-flavored.
async function generateRestaurantArticle(openaiKey: string, destination: { city: string; country: string }, restaurantIds: string[], supabase: any) {
  const { data: sources } = await supabase
    .from('restaurant_sources')
    .select('restaurant_id, snippet, raw_text, source_url, restaurants(name, address, website_url, booking_url)')
    .in('restaurant_id', restaurantIds)
    .eq('source_type', 'google');

  if (!sources || sources.length === 0) return { article: null, errorDetail: 'No restaurant_sources rows found for discovered restaurant IDs' };

  const allowedNames: string[] = sources.map((s: any) => s.restaurants?.name).filter(Boolean);
  const evidenceBlock = sources.map((s: any, i: number) =>
    `Restaurant ${i + 1}: ${s.restaurants?.name}\nAddress: ${s.restaurants?.address || 'N/A'}\nReal Google review excerpt: "${s.raw_text}"`
  ).join('\n\n');
  const allowedNamesList = allowedNames.map((n, i) => `${i + 1}. ${n}`).join('\n');

  const prompt = `You are writing a factual travel guide article for a food-allergy travel website. You may ONLY use the real restaurants and real review excerpts provided below — do not invent restaurants, quotes, or reviewer names. Do not attribute quotes to specific reviewer names (say "one guest wrote" instead).

THE ONLY RESTAURANTS YOU ARE ALLOWED TO NAME ANYWHERE IN THIS ARTICLE (including the introduction and conclusion — do not name any other restaurant, even a real, famous one you know from training data):
${allowedNamesList}

Destination: ${destination.city}, ${destination.country}

Real evidence (from actual Google reviews):
${evidenceBlock}

Write a JSON object with this exact shape, no markdown fences:
{
  "title": "SEO title 55-65 chars mentioning ${destination.city} and food allergies",
  "slug": "lowercase-hyphenated-slug",
  "meta_description": "150-160 char meta description",
  "focus_keyword": "primary keyword phrase",
  "related_keywords": ["keyword1", "keyword2", "keyword3"],
  "content_markdown": "full article in Markdown, 500-800 words: intro, a section per restaurant referencing its real review excerpt (paraphrase or quote it directly, never invent new claims beyond what the excerpt supports), a short practical tips section that tells readers to confirm their allergy needs directly with the restaurant before booking or visiting, and a conclusion. The conclusion must only reference restaurants from the allowed list above. Start with a 2-3 sentence opening paragraph (under 80 words, naming the city) that directly answers where travelers with food allergies can eat there. Use one ## heading per restaurant, containing its exact name. Do NOT include any links or URLs anywhere (the site adds booking links itself). Never promise safety (no \"100% safe\", \"guaranteed\", \"risk-free\"): report only what the guest excerpt says. Never call a place, meal, menu or kitchen \"safe\" in your own words (title and meta_description included): the word may only appear inside a direct guest quote.",
  "restaurants_mentioned": ["every restaurant name you named anywhere in content_markdown, including the conclusion — must be an exact or near-exact match to names from the allowed list above"]
}`;

  // Up to 2 attempts: gpt-4o-mini occasionally corrupts the title (see
  // looksMalformedTitle) — worth one free regeneration before falling back
  // to a deterministic title further down, since a retry usually produces a
  // clean one and the rest of the article is unaffected either way.
  let article: any = null;
  let errorDetail: string | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    // Bounded (2026-12-17): one hung OpenAI call ran the whole function into
    // its 150s idle timeout and nothing was published that day.
    if (remainingMs() < 60_000) { errorDetail = 'not enough run time left for article generation'; break; }
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      signal: AbortSignal.timeout(Math.min(45_000, remainingMs() - 50_000)),
      method: "POST",
      headers: { "Authorization": `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text();
      console.error('OpenAI API error:', res.status, bodyText);
      errorDetail = `OpenAI API ${res.status}: ${bodyText.slice(0, 300)}`;
      article = null;
      break;
    }

    const data = await res.json();
    const raw = data.choices?.[0]?.message?.content || "";
    try {
      article = JSON.parse(raw.replace(/```json\s*/g, '').replace(/```\s*/g, ''));
      errorDetail = null;
    } catch (e) {
      console.error('Failed to parse article JSON:', e, raw.slice(0, 300));
      errorDetail = `JSON parse failed: ${String(e)}. Raw: ${raw.slice(0, 300)}`;
      article = null;
      break;
    }

    if (!looksMalformedTitle(article?.title)) break;
    console.log(`Regenerating restaurant article — malformed-looking title on attempt ${attempt + 1}: "${article?.title}"`);
  }

  if (!article) {
    return { article: null, errorDetail: errorDetail || 'Unknown error generating article' };
  }

  if (looksMalformedTitle(article.title)) {
    console.log(`Title still malformed after retry, applying a safe fallback. Was: "${article.title}"`);
    article.title = `${destination.city}: A Food-Allergy-Friendly Restaurant Guide`;
  }

  const normalizeName = (s: string) => s.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalizedAllowed = allowedNames.map(normalizeName);
  const mentioned: string[] = Array.isArray(article.restaurants_mentioned) ? article.restaurants_mentioned : [];
  const unrecognized = mentioned.filter((m) => {
    const norm = normalizeName(String(m));
    return !normalizedAllowed.some((allowed) => norm.includes(allowed) || allowed.includes(norm));
  });

  if (unrecognized.length > 0) {
    console.error('Fabricated restaurant names detected:', unrecognized, 'allowed:', allowedNames);
    return { article: null, errorDetail: `Rejected: article mentioned restaurant(s) not in the real evidence list: ${unrecognized.join(', ')}` };
  }

  return { article, errorDetail: null };
}

// ==========================================
// PRE-PUBLISH QUALITY GATE (see quality.ts)
// ==========================================
// A new article is scored before it goes live. Passed → published exactly as
// before. Failed (score under threshold, or any blocker such as an allergen
// claim the review doesn't support, a broken/invented link, or the
// fact-check being unable to run) → one automatic revision and a fresh score
// (gateWithAutoFix). Still failing → saved as status 'rejected': hidden by
// the public RLS policy ("status = 'published'"), never picked up by
// social-poster/pinterest-poster/newsletter/prerender (all filter on
// published), and counted in the Site Agent's daily summary. No person is
// asked (owner directive 2026-12-09). A rejected article can still be
// published by hand: Actions → "Article review" → approve (handleReview).
//
// Threshold: Supabase secret QUALITY_SCORE_THRESHOLD (default 80).
// Judge model: secret QUALITY_JUDGE_MODEL (default gpt-4o-mini, the model
// this pipeline already uses; one extra call per new article).

async function loadEntities(supabase: any, contentType: 'hotel' | 'restaurant', ids: string[]): Promise<{ entities: Entity[]; city: string | null }> {
  if (!ids?.length) return { entities: [], city: null };
  const table = contentType === 'hotel' ? 'hotels' : 'restaurants';
  const sourcesTable = contentType === 'hotel' ? 'hotel_sources' : 'restaurant_sources';
  const idCol = contentType === 'hotel' ? 'hotel_id' : 'restaurant_id';
  const [{ data: rows }, { data: sources }] = await Promise.all([
    supabase.from(table).select('id, name, city, booking_url, website_url').in('id', ids),
    // Same evidence generateArticle/generateRestaurantArticle write from.
    supabase.from(sourcesTable).select(`${idCol}, raw_text`).in(idCol, ids).eq('source_type', 'google'),
  ]);
  const evidenceById = new Map<string, string[]>();
  for (const s of sources || []) {
    const list = evidenceById.get(s[idCol]) || [];
    if (s.raw_text) list.push(String(s.raw_text));
    evidenceById.set(s[idCol], list);
  }
  const entities: Entity[] = (rows || []).map((r: any) => ({
    name: r.name,
    booking_url: r.booking_url,
    website_url: r.website_url,
    evidence: (evidenceById.get(r.id) || []).join(' / ') || '(no stored review excerpt)',
  }));
  return { entities, city: rows?.[0]?.city ?? null };
}

function qualityThreshold(): number {
  const raw = Number(Deno.env.get('QUALITY_SCORE_THRESHOLD'));
  return Number.isFinite(raw) && raw > 0 && raw <= 100 ? raw : DEFAULT_QUALITY_THRESHOLD;
}

async function runQualityGate(
  supabase: any,
  article: any,
  contentType: 'hotel' | 'restaurant',
  ids: string[],
  city: string,
  openaiKey: string | undefined,
): Promise<QualityReport> {
  const { entities } = await loadEntities(supabase, contentType, ids);
  const report = await scoreArticle({
    article: { title: article.title, meta_description: article.meta_description, content_markdown: article.content_markdown },
    contentType,
    entities,
    city,
    openaiKey,
    judgeModel: Deno.env.get('QUALITY_JUDGE_MODEL') || 'gpt-4o-mini',
    threshold: qualityThreshold(),
  });
  console.log(`Quality gate for "${article.slug}":\n${summarize(report)}`);
  return report;
}

// Owner directive 2026-12-09: "don't involve me in the process". So a failed
// article doesn't wait for a person: it gets ONE automatic revision (the
// model rewrites it against the fact-check's own list of problems), then is
// scored again from scratch. Passes → published. Still fails → saved as
// 'rejected' (never public, never posted), and the city gets a fresh attempt
// on a later rotation. Links written inside the text are unwrapped before
// the first score (deterministic: the generator is told never to write any,
// and the ones it writes are invented, see quality.ts).
type GateResult = { article: any; report: QualityReport; revised: boolean; firstReport?: QualityReport; ids: string[]; droppedPlaces?: string[] };

async function gateWithAutoFix(
  supabase: any,
  article: any,
  contentType: 'hotel' | 'restaurant',
  ids: string[],
  city: string,
  openaiKey: string | undefined,
): Promise<GateResult> {
  const r = await reviseOnce(supabase, article, contentType, ids, city, openaiKey);
  const result: GateResult = { ...r, ids };
  if (r.report.passed || !openaiKey) return result;
  return await dropBlockedPlaces(supabase, result, contentType, city, openaiKey);
}

// Still failing after the revision, and every blocker points at specific
// places: take those places out (their section and any sentence naming
// them) and score the shorter article again from scratch. Only when at
// least MIN_PLACES_AFTER_DROP places stay, the same minimum a city needs
// to get an article at all. Removing text only removes claims, so this
// can't add anything the evidence doesn't support; the re-score is the
// full gate (fact-check included) on the remaining places only.
const MIN_PLACES_AFTER_DROP = 3;
async function dropBlockedPlaces(
  supabase: any,
  result: GateResult,
  contentType: 'hotel' | 'restaurant',
  city: string,
  openaiKey: string,
): Promise<GateResult> {
  if (remainingMs() < 45_000) return result;
  const table = contentType === 'hotel' ? 'hotels' : 'restaurants';
  const { data: rows } = await supabase.from(table).select('id, name').in('id', result.ids);
  const { entities } = await loadEntities(supabase, contentType, result.ids);
  const blamed = placesBlamedByBlockers(result.report, entities);
  if (!blamed?.length) return result;
  const keepIds = (rows || []).filter((row: any) => !blamed.includes(row.name)).map((row: any) => row.id);
  if (keepIds.length < MIN_PLACES_AFTER_DROP || keepIds.length === result.ids.length) return result;

  const trimmed = { ...result.article, content_markdown: dropPlaceSections(result.article.content_markdown, blamed) };
  const report = await runQualityGate(supabase, trimmed, contentType, keepIds, city, openaiKey);
  console.log(`Dropped ${blamed.join(', ')} from "${trimmed.slug}": ${result.report.score} → ${report.score}, ${report.passed ? 'passed' : 'still failing'}`);
  if (!report.passed) return result;
  return { article: trimmed, report, revised: true, firstReport: result.firstReport ?? result.report, ids: keepIds, droppedPlaces: blamed };
}

async function reviseOnce(
  supabase: any,
  article: any,
  contentType: 'hotel' | 'restaurant',
  ids: string[],
  city: string,
  openaiKey: string | undefined,
): Promise<{ article: any; report: QualityReport; revised: boolean; firstReport?: QualityReport }> {
  article = { ...article, content_markdown: stripInlineLinks(article.content_markdown) };
  const first = await runQualityGate(supabase, article, contentType, ids, city, openaiKey);
  // Nothing to revise against if the fact-check itself couldn't run: fail closed.
  if (first.passed || !openaiKey || first.blockers.some((b) => b.code === 'judge-unavailable')) {
    return { article, report: first, revised: false };
  }

  // The revision + second score take ~30-60s; skip them when the run
  // couldn't finish in time (the article is then saved as rejected).
  if (remainingMs() < 70_000) {
    console.log(`Skipping auto-revision for "${article.slug}": ${Math.round(remainingMs() / 1000)}s left in this run`);
    return { article, report: first, revised: false };
  }
  const { entities } = await loadEntities(supabase, contentType, ids);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      signal: AbortSignal.timeout(Math.min(35_000, remainingMs() - 35_000)),
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: buildRevisionPrompt(article, entities, city, first) }],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const rev = JSON.parse(String(data?.choices?.[0]?.message?.content || '').replace(/```json\s*/g, '').replace(/```\s*/g, ''));
    if (!rev?.content_markdown) throw new Error('revision returned no content_markdown');

    // Same fabricated-place guard as generateArticle: reject the revision
    // outright if it names a place we never gave it.
    const normalizeName = (x: string) => x.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const allowed = entities.map((e) => normalizeName(e.name));
    const named: string[] = Array.isArray(rev.places_mentioned) ? rev.places_mentioned : [];
    const unknown = named.filter((m) => { const n = normalizeName(String(m)); return !allowed.some((a) => n.includes(a) || a.includes(n)); });
    if (unknown.length) throw new Error(`revision named places not in the evidence: ${unknown.join(', ')}`);

    const revised = {
      ...article,
      title: typeof rev.title === 'string' && rev.title.trim().length >= 20 && !looksMalformedTitle(rev.title) ? rev.title.trim() : article.title,
      meta_description: typeof rev.meta_description === 'string' && rev.meta_description.trim() ? rev.meta_description.trim() : article.meta_description,
      content_markdown: stripInlineLinks(String(rev.content_markdown)),
    };
    const second = await runQualityGate(supabase, revised, contentType, ids, city, openaiKey);
    console.log(`Auto-revision for "${article.slug}": ${first.score} → ${second.score}, ${second.passed ? 'passed' : 'still failing'}`);
    return { article: revised, report: second, revised: true, firstReport: first };
  } catch (err) {
    console.error(`Auto-revision failed for "${article.slug}":`, describeError(err));
    return { article, report: first, revised: false };
  }
}

async function recordQualityCheck(supabase: any, slug: string, report: QualityReport, decision: string) {
  const { data: row } = await supabase.from('seo_articles').select('id').eq('slug', slug).maybeSingle();
  const { error } = await supabase.from('article_quality_checks').insert({
    article_id: row?.id ?? null,
    slug,
    score: report.score,
    threshold: report.threshold,
    passed: report.passed,
    decision,
    report,
  });
  if (error) console.error('Failed to record quality check (non-fatal):', error.message);
}

// Never let a held draft overwrite a live article that happens to share its
// slug (the save is an upsert on slug).
async function slugIsLive(supabase: any, slug: string): Promise<boolean> {
  const { data } = await supabase.from('seo_articles').select('status').eq('slug', slug).maybeSingle();
  return data?.status === 'published';
}

function heldSummary(slug: string, title: string, contentType: string, city: string, report: QualityReport, contentMarkdown: string) {
  return {
    slug, title, contentType, city,
    // Kept in the run's job summary so a rejected draft can still be read.
    contentMarkdown: (contentMarkdown || '').slice(0, 20000),
    score: report.score,
    threshold: report.threshold,
    blockers: report.blockers.map((b) => b.message),
    findings: (['allergen', 'links', 'structure'] as const).flatMap((p) => report.parts[p].findings.map((f) => `${f.points ?? ''} ${f.message}`.trim())),
    parts: {
      allergen: `${report.parts.allergen.score}/${report.parts.allergen.max}`,
      links: `${report.parts.links.score}/${report.parts.links.max}`,
      structure: `${report.parts.structure.score}/${report.parts.structure.max}`,
    },
  };
}

// { action: 'review', slug, decision: 'approve' | 'reject' } — manual
// override from .github/workflows/article-review.yml. Only acts on articles
// the gate kept off the site ('rejected', or legacy 'pending_review').
async function handleReview(supabase: any, body: any): Promise<Response> {
  const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
  const decision = body?.decision;
  if (!slug || (decision !== 'approve' && decision !== 'reject')) return json({ error: 'slug and decision (approve|reject) required' }, 400);

  const { data: art } = await supabase.from('seo_articles').select('id, slug, title, status, content_type').eq('slug', slug).maybeSingle();
  if (!art) return json({ error: `No article with slug ${slug}` }, 404);
  if (art.status !== 'pending_review' && art.status !== 'rejected') return json({ error: `Article ${slug} is ${art.status}, not rejected/pending_review` }, 409);

  const now = new Date().toISOString();
  const update = decision === 'approve'
    ? { status: 'published', published_at: now, updated_at: now }
    : { status: 'rejected', updated_at: now };
  const { error } = await supabase.from('seo_articles').update(update).eq('id', art.id).in('status', ['pending_review', 'rejected']);
  if (error) return json({ error: error.message }, 500);

  await supabase.from('article_quality_checks').insert({
    article_id: art.id, slug, decision: decision === 'approve' ? 'approved' : 'rejected', passed: null, score: null, threshold: null, report: null,
  });
  const basePath = art.content_type === 'restaurant' ? 'restaurants' : 'destinations';
  return json({ ok: true, slug, decision, status: update.status, url: `https://www.allergy-free-travel.com/${basePath}/${slug}/` });
}

// { action: 'score', slug } — dry run of the gate against any existing
// article (no writes). For calibrating the threshold and testing the judge.
async function handleScore(supabase: any, body: any, openaiKey: string | undefined): Promise<Response> {
  const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  const slug = typeof body?.slug === 'string' ? body.slug.trim() : '';
  if (!slug) return json({ error: 'slug required' }, 400);
  const { data: art } = await supabase.from('seo_articles')
    .select('slug, title, meta_description, content_markdown, content_type, hotel_ids, restaurant_ids').eq('slug', slug).maybeSingle();
  if (!art) return json({ error: `No article with slug ${slug}` }, 404);
  const contentType = art.content_type === 'restaurant' ? 'restaurant' : 'hotel';
  const ids = (contentType === 'hotel' ? art.hotel_ids : art.restaurant_ids) || [];
  const { city } = await loadEntities(supabase, contentType, ids);
  const report = await runQualityGate(supabase, art, contentType, ids, city || '', openaiKey);
  return json({ slug, summary: summarize(report), report });
}

// ==========================================
// MAIN HANDLER
// ==========================================
// Never publish a brand-new article for a city with fewer than this many
// hotels/restaurants that have real, currently-valid allergy evidence —
// user directive 2026-10-01, after a negation-detection classifier bug
// left dozens of articles stuck at 1-2 "hotels" for weeks (see
// CHANGELOG). Growing an already-published article by merging in newly
// discovered hotels/restaurants is still fine at any count — this gate
// only blocks *creating* a new thin article in the first place.
const MIN_FOR_NEW_ARTICLE = 3;

// Run deadline (2026-12-17). Supabase ends a request after 150s without a
// response (17 Dec: one slow OpenAI call -> HTTP 504, no article). Every slow
// step checks remainingMs() and stops early, so the run always answers
// (and records what happened) before that limit. Set at the start of each
// request in serve().
const RUN_BUDGET_MS = 135_000;
let runDeadline = Date.now() + RUN_BUDGET_MS;
function remainingMs(): number {
  return runDeadline - Date.now();
}

// ==========================================
// NEW ARTICLE: generate → hero photo → quality gate → save (published or
// rejected) → Pinterest. Shared by the discovery loop (hotel + restaurant)
// and the backlog fallback below; extracted 2026-12-16 so both paths go
// through exactly the same gateWithAutoFix() and save logic.
// ==========================================
type ArticleCtx = {
  supabase: any;
  openaiKey: string;
  unsplashKey?: string;
  pixabayKey?: string;
  pinterest?: { clientId: string; clientSecret: string; boardId: string } | null;
};

async function createArticle(
  ctx: ArticleCtx,
  contentType: 'hotel' | 'restaurant',
  destination: { city: string; country: string },
  ids: string[],
  source: 'discovery' | 'backlog' = 'discovery',
): Promise<any> {
  const { supabase, openaiKey } = ctx;
  const { data: contentLog } = await supabase
    .from('pipeline_log')
    .insert({ run_type: 'content_generation', status: 'running' })
    .select('id')
    .single();

  try {
    const { article, errorDetail } = contentType === 'hotel'
      ? await generateArticle(openaiKey, destination, ids, supabase)
      : await generateRestaurantArticle(openaiKey, destination, ids, supabase);

    if (!article?.slug || !article?.content_markdown) {
      await supabase.from('pipeline_log').update({
        status: 'error', error_message: errorDetail || 'AI did not return a valid article', finished_at: new Date().toISOString(),
      }).eq('id', contentLog.id);
      return null;
    }

    // A real photo of the top-evidenced place, sourced from its own website
    // (never Google Places, see fetchBusinessWebsitePhoto), else a
    // destination photo from Unsplash/Pixabay.
    let heroImageUrl: string | null = null;
    let heroImageCredit: string | null = null;
    const lead = await pickLeadEntity(supabase, contentType === 'hotel' ? 'hotels' : 'restaurants', ids);
    const businessPhoto = lead ? await fetchBusinessWebsitePhoto(lead.website_url, lead.name) : null;
    if (businessPhoto) {
      heroImageUrl = businessPhoto.url;
      heroImageCredit = businessPhoto.credit;
    } else {
      const photo = await fetchDestinationPhoto(destination.city, ctx.unsplashKey, ctx.pixabayKey);
      if (photo) {
        heroImageUrl = photo.url;
        heroImageCredit = photo.credit;
      }
    }

    const gate = await gateWithAutoFix(supabase, article, contentType, ids, destination.city, openaiKey);
    const quality = gate.report;
    // The hero photo came from the lead place's own website; if that place
    // was dropped from the article, use a destination photo instead.
    if (businessPhoto && lead && gate.droppedPlaces?.includes(lead.name)) {
      const photo = await fetchDestinationPhoto(destination.city, ctx.unsplashKey, ctx.pixabayKey);
      heroImageUrl = photo?.url ?? null;
      heroImageCredit = photo?.credit ?? null;
    }
    Object.assign(article, { title: gate.article.title, meta_description: gate.article.meta_description, content_markdown: gate.article.content_markdown });
    const held = !quality.passed;
    if (held && await slugIsLive(supabase, article.slug)) {
      throw new Error(`Rejected article's slug "${article.slug}" belongs to a live article — not saved (score ${quality.score})`);
    }

    const { error: insertErr } = await supabase.from('seo_articles').upsert({
      title: article.title,
      slug: article.slug,
      meta_description: article.meta_description,
      focus_keyword: article.focus_keyword,
      related_keywords: article.related_keywords || [],
      content_markdown: article.content_markdown,
      content_type: contentType,
      ...(contentType === 'hotel' ? { hotel_ids: gate.ids } : { restaurant_ids: gate.ids }),
      word_count: article.content_markdown.split(/\s+/).length, // after any auto-revision
      status: held ? 'rejected' : 'published',
      ai_generated: true,
      hero_image_url: heroImageUrl,
      hero_image_credit: heroImageCredit,
      published_at: held ? null : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: 'slug' });

    if (insertErr) throw insertErr;
    if (gate.firstReport) await recordQualityCheck(supabase, article.slug, gate.firstReport, 'revised');
    await recordQualityCheck(supabase, article.slug, quality, held ? 'auto_rejected' : 'published');

    if (held) {
      await supabase.from('pipeline_log').update({
        status: 'success', articles_created: 0,
        error_message: `Not published (failed quality check${gate.revised ? ' after one automatic revision' : ''}): score ${quality.score}/${quality.threshold}${quality.blockers.length ? `, ${quality.blockers.length} blocker(s)` : ''}`,
        finished_at: new Date().toISOString(),
      }).eq('id', contentLog.id);
      return { slug: article.slug, title: article.title, source, rejectedByQualityCheck: heldSummary(article.slug, article.title, contentType, destination.city, quality, article.content_markdown) };
    }

    // heroImageUrl is a business-website or Unsplash/Pixabay photo, never
    // Google Places, so it's off-site-safe for Pinterest as-is.
    if (ctx.pinterest) {
      await publishToPinterest(supabase, ctx.pinterest.clientId, ctx.pinterest.clientSecret, ctx.pinterest.boardId, {
        title: article.title,
        description: article.meta_description,
        slug: article.slug,
        basePath: contentType === 'hotel' ? 'destinations' : 'restaurants',
        imageUrl: heroImageUrl,
      });
    }

    await supabase.from('pipeline_log').update({
      status: 'success', articles_created: 1,
      error_message: source === 'backlog' ? `Published from stored evidence (no Google calls): ${destination.city}` : null,
      finished_at: new Date().toISOString(),
    }).eq('id', contentLog.id);
    return { slug: article.slug, title: article.title, qualityScore: quality.score, source };
  } catch (err) {
    await supabase.from('pipeline_log').update({
      status: 'error', error_message: describeError(err), finished_at: new Date().toISOString(),
    }).eq('id', contentLog.id);
    return null;
  }
}

// ==========================================
// BACKLOG FALLBACK — at least one new article a day (owner, 2026-12-16)
// ==========================================
// Publishing stopped 2026-12-13..16 because the Google budget guard above
// skipped discovery and the run ended with no article and a green check.
// The database already holds real Google-review evidence for cities that
// never got an article of their own (e.g. Zagreb and Sofia restaurants,
// found in November). When a run would end without a new published
// article (budget reached, or every attempted city came up empty), one is
// written from that stored evidence instead. It makes NO Google calls
// (only OpenAI, like any article), uses the same MIN_FOR_NEW_ARTICLE rule
// and the same gateWithAutoFix() quality gate, so nothing is published
// that the normal path wouldn't publish.
//
// A city qualifies when it has a real country (rows without one are
// legacy user-search entries whose "city" is often a country or a typo),
// at least MIN_FOR_NEW_ARTICLE places with a current allergy_score AND a
// stored Google review excerpt, no place of the city in any non-rejected
// article of the same type, and no article rejected for it in the last
// 14 days (don't retry the same failure daily). Largest evidence pool
// first. Up to 2 cities are tried per run.
const BACKLOG_MAX_TRIES = 2;
const BACKLOG_REJECT_COOLDOWN_DAYS = 14;

async function fetchAll(supabase: any, table: string, columns: string, filter?: (q: any) => any): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    let q = supabase.from(table).select(columns).range(from, from + 999);
    if (filter) q = filter(q);
    const { data, error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

async function findBacklogCities(
  supabase: any,
  contentType: 'hotel' | 'restaurant',
): Promise<{ city: string; country: string; ids: string[] }[]> {
  const table = contentType === 'hotel' ? 'hotels' : 'restaurants';
  const sourcesTable = contentType === 'hotel' ? 'hotel_sources' : 'restaurant_sources';
  const idCol = contentType === 'hotel' ? 'hotel_id' : 'restaurant_id';
  const idsCol = contentType === 'hotel' ? 'hotel_ids' : 'restaurant_ids';
  const norm = (x: unknown) => String(x || '').trim().toLowerCase();

  const [places, articles] = await Promise.all([
    fetchAll(supabase, table, 'id, city, country, address, allergy_score, active'),
    // Every article, whatever its content_type: older rows may lack one.
    fetchAll(supabase, 'seo_articles', `status, updated_at, ${idsCol}`),
  ]);

  const cooldown = Date.now() - BACKLOG_REJECT_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const blockedIds = new Set<string>();
  for (const a of articles) {
    const recentReject = a.status === 'rejected' && new Date(a.updated_at).getTime() > cooldown;
    if (a.status !== 'rejected' || recentReject) for (const id of a[idsCol] || []) blockedIds.add(id);
  }

  const byCity = new Map<string, { city: string; country: string; ids: string[]; blocked: boolean }>();
  for (const p of places) {
    const key = norm(p.city);
    if (!key) continue;
    const g = byCity.get(key) || { city: String(p.city).trim(), country: '', ids: [], blocked: false };
    if (blockedIds.has(p.id)) g.blocked = true;
    if (p.allergy_score !== null && p.active !== false && p.country && norm(p.country) !== key && !isInAnotherCountry(p.address, p.country)) {
      g.ids.push(p.id);
      g.country = g.country || String(p.country).trim();
    }
    byCity.set(key, g);
  }

  const candidates = [...byCity.values()]
    .filter((g) => !g.blocked && g.country && g.ids.length >= MIN_FOR_NEW_ARTICLE)
    .sort((a, b) => b.ids.length - a.ids.length);

  // Keep only places that have a stored Google review excerpt: that is the
  // evidence the article is written from and fact-checked against.
  const out: { city: string; country: string; ids: string[] }[] = [];
  for (const c of candidates) {
    const { data: src } = await supabase.from(sourcesTable).select(idCol).in(idCol, c.ids).eq('source_type', 'google');
    const withEvidence = [...new Set((src || []).map((r: any) => r[idCol]))] as string[];
    if (withEvidence.length >= MIN_FOR_NEW_ARTICLE) out.push({ city: c.city, country: c.country, ids: withEvidence });
    if (out.length >= BACKLOG_MAX_TRIES * 2) break;
  }
  return out;
}

async function cityHasArticle(supabase: any, contentType: 'hotel' | 'restaurant', city: string): Promise<boolean> {
  const table = contentType === 'hotel' ? 'hotels' : 'restaurants';
  const idsCol = contentType === 'hotel' ? 'hotel_ids' : 'restaurant_ids';
  const { data: places } = await supabase.from(table).select('id').eq('city', city).limit(1000);
  const ids = (places || []).map((p: any) => p.id);
  if (!ids.length) return false;
  const { data: existing } = await supabase
    .from('seo_articles')
    .select('id')
    .in('status', ['published', 'pending_review'])
    .overlaps(idsCol, ids)
    .limit(1);
  return (existing || []).length > 0;
}

async function publishFromBacklog(ctx: ArticleCtx, preferred: 'hotel' | 'restaurant', maxTries = BACKLOG_MAX_TRIES): Promise<{ article: any; rejected: any[]; tried: string[] }> {
  const tried: string[] = [];
  const rejected: any[] = [];
  const types: ('hotel' | 'restaurant')[] = preferred === 'hotel' ? ['hotel', 'restaurant'] : ['restaurant', 'hotel'];
  for (const type of types) {
    let cities: { city: string; country: string; ids: string[] }[] = [];
    try {
      cities = await findBacklogCities(ctx.supabase, type);
    } catch (e) {
      console.log(`Backlog lookup failed for ${type}: ${describeError(e)}`);
      continue;
    }
    for (const c of cities) {
      if (tried.length >= maxTries) return { article: null, rejected, tried };
      // A new article takes ~40-90s; don't start one that can't finish.
      if (remainingMs() < 90_000) {
        console.log(`Backlog: ${Math.round(remainingMs() / 1000)}s left, not starting another article this run`);
        return { article: null, rejected, tried };
      }
      tried.push(`${type}: ${c.city}, ${c.country} (${c.ids.length})`);
      console.log(`Backlog fallback — ${type} article for ${c.city}, ${c.country} from ${c.ids.length} stored place(s), no Google calls`);
      const result = await createArticle(ctx, type, { city: c.city, country: c.country }, c.ids, 'backlog');
      if (result?.qualityScore !== undefined) return { article: { ...result, contentType: type, city: c.city }, rejected, tried };
      // Rejected by the quality gate (or generation failed): next city.
      if (result?.rejectedByQualityCheck) rejected.push(result.rejectedByQualityCheck);
    }
  }
  return { article: null, rejected, tried };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  // This function makes paid API calls (Google Maps, OpenAI) and writes to
  // production tables — it's meant to be triggered only by the scheduled
  // GitHub Action, not by anyone who finds the URL. verify_jwt is off because
  // the workflow authenticates with the public anon key (committed in .env,
  // bundled into every visitor's browser), which doesn't gate access at all,
  // so this checks a separate shared secret the workflow sends explicitly.
  runDeadline = Date.now() + RUN_BUDGET_MS;
  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
  const openaiKey = Deno.env.get('OPENAI_API_KEY');
  const unsplashKey = Deno.env.get('UNSPLASH_ACCESS_KEY');
  const pinterestClientId = Deno.env.get('PINTEREST_CLIENT_ID');
  const pinterestClientSecret = Deno.env.get('PINTEREST_CLIENT_SECRET');
  const pinterestBoardId = Deno.env.get('PINTEREST_BOARD_ID');
  const pixabayKey = Deno.env.get('PIXABAY_API_KEY');

  if (!supabaseUrl || !supabaseKey || !apiKey) {
    return new Response(JSON.stringify({ error: 'Missing required environment configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    // Optional manual override (e.g. { "city": "Dublin", "country": "Ireland",
    // "contentType": "restaurant" }) to re-check a specific destination on
    // demand instead of following the rotation — used for re-verifying a
    // destination that already has hotels/restaurants or an article.
    let destination: { city: string; country: string } | undefined;
    let manualOverride = false;
    let refreshPlaces = false;
    let contentType: 'hotel' | 'restaurant' = 'hotel';
    let contentTypeOverride = false;
    let body: any = null;
    try {
      body = await req.json();
      if (body?.city && body?.country) { destination = { city: body.city, country: body.country }; manualOverride = true; }
      if (body?.contentType === 'restaurant' || body?.contentType === 'hotel') { contentType = body.contentType; contentTypeOverride = true; }
      // Pays again for places already in place_checks (explicit refresh only).
      if (body?.refreshPlaces === true) refreshPlaces = true;
    } catch {
      // no/invalid JSON body — fall through to the normal rotation
    }

    // Review actions (quality gate). Publishing an article is a real change,
    // so unlike the discovery run these refuse to work at all when
    // CRON_SHARED_SECRET isn't configured (fail closed).
    if (body?.action === 'review' || body?.action === 'score') {
      if (!cronSecret) {
        return new Response(JSON.stringify({ error: 'CRON_SHARED_SECRET must be set for review actions' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      return body.action === 'review' ? await handleReview(supabase, body) : await handleScore(supabase, body, openaiKey);
    }

    // Alternates hotel/restaurant runs (rather than doing both every run) to
    // keep the combined content velocity roughly where it was before
    // restaurants existed, instead of doubling the Google Places/OpenAI
    // spend on every single run. Skipped when the caller explicitly asked
    // for a specific contentType (e.g. testing/backfilling one type).
    if (!contentTypeOverride) {
      const [{ count: hotelRunCount }, { count: restaurantRunCount }] = await Promise.all([
        supabase.from('pipeline_log').select('*', { count: 'exact', head: true }).eq('run_type', 'hotel_discovery'),
        supabase.from('pipeline_log').select('*', { count: 'exact', head: true }).eq('run_type', 'restaurant_discovery'),
      ]);
      contentType = ((hotelRunCount || 0) + (restaurantRunCount || 0)) % 2 === 0 ? 'hotel' : 'restaurant';
    }

    const discoveryRunType = contentType === 'hotel' ? 'hotel_discovery' : 'restaurant_discovery';

    let baseCount = 0;
    if (!manualOverride) {
      const { count } = await supabase
        .from('pipeline_log')
        .select('*', { count: 'exact', head: true })
        .eq('run_type', discoveryRunType);
      baseCount = count || 0;
    }

    // Hard monthly budget ceiling, checked once before any live Google call
    // this run would make — the shared ₪100/month ceiling (owner, see
    // isMonthlyBudgetExceeded's comment above). Fails closed: if the budget
    // can't be verified, no discovery runs rather than letting Google calls
    // go unaccounted for.
    const earlyRejected: any[] = [];
    const articleCtx: ArticleCtx = {
      supabase,
      openaiKey: openaiKey || '',
      unsplashKey,
      pixabayKey,
      pinterest: pinterestClientId && pinterestClientSecret && pinterestBoardId
        ? { clientId: pinterestClientId, clientSecret: pinterestClientSecret, boardId: pinterestBoardId }
        : null,
    };

    // Stored evidence first (owner, 2026-12-17: keep Google spend low). If a
    // city with enough stored evidence exists, today's article comes from it
    // and this run makes no Google calls at all. One try only, so a
    // rejected attempt still leaves time for discovery within the
    // function's time limit.
    if (!manualOverride && openaiKey) {
      const first = await publishFromBacklog(articleCtx, contentType, 1);
      if (first.article) {
        return new Response(JSON.stringify({
          contentType,
          backlog: first,
          backlogFirst: true,
          newArticlePublished: true,
          rejectedByQualityCheck: first.rejected,
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
      earlyRejected.push(...first.rejected);
    }

    if (await isMonthlyBudgetExceeded(supabase)) {
      console.log('🛑 Monthly Google API budget reached — skipping discovery this run');
      // Discovery is off, but the day still gets an article if stored
      // evidence allows one (no Google calls, see publishFromBacklog).
      const backlog = !manualOverride && openaiKey
        ? await publishFromBacklog(articleCtx, contentType)
        : { article: null, rejected: [], tried: [] as string[] };
      return new Response(JSON.stringify({
        error: 'Monthly Google API budget reached, skipping discovery',
        budgetLimitReached: true,
        contentType,
        backlog,
        newArticlePublished: !!backlog.article,
        rejectedByQualityCheck: [...earlyRejected, ...backlog.rejected],
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // A single city with zero allergy-relevant reviews on a given day
    // shouldn't mean skipping this run's article entirely — try the next
    // city in rotation instead, up to a bounded number of attempts (manual
    // overrides stay single-shot: the caller asked for that one city).
    // Bumped 5→8 2026-10-02 alongside TARGET_SUCCESSFUL_CITIES below, so
    // there's enough slack to reach 2 successful cities even if a couple in
    // the rotation yield nothing.
    // Lowered 8→4 2026-12-17 (owner: keep Google spend low).
    const MAX_ATTEMPTS = manualOverride ? 1 : 4;
    // Try to come away with more than one city's worth of fresh real
    // evidence per run instead of stopping the moment the first city in
    // rotation finds anything at all — user asked to maximize daily output.
    // Kept modest (not unbounded) so the shared Google budget doesn't
    // exhaust itself in the first week of the month; manual overrides stay
    // single-shot (the caller asked for exactly one city).
    // Lowered 2→1 2026-12-17 (owner: one article a day, Google spend as low
    // as possible within the ₪100 monthly budget).
    const TARGET_SUCCESSFUL_CITIES = 1;

    // MIN_FOR_NEW_ARTICLE (module level, above serve) gates new articles.
    const attemptedDestinations: string[] = [];
    const results: any[] = [];

    // Weekly feedback loop (2026-12-09): weekly-content-plan picks cities
    // from GA4 + Search Console every Monday (content_plan_weekly). Those
    // are tried FIRST, each once per week, then the normal rotation. Same
    // MAX_ATTEMPTS and budget guard as before, so spend doesn't change; only
    // the order does. No plan from the last 14 days = rotation only, as
    // before. Manual overrides ignore the plan.
    let planId: string | null = null;
    let planTried: any[] = [];
    let planCities: { city: string; country: string; reasons?: string[] }[] = [];
    const planCitiesUsed: string[] = [];
    if (!manualOverride) {
      try {
        const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const { data: plan } = await supabase
          .from('content_plan_weekly')
          .select('id, hotel_cities, restaurant_cities, tried_cities')
          .gte('week_start', since)
          .order('week_start', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (plan) {
          planId = plan.id;
          planTried = Array.isArray(plan.tried_cities) ? plan.tried_cities : [];
          const tried = new Set(planTried.map((t: any) => `${t?.type}|${String(t?.city || '').toLowerCase()}`));
          const list = (contentType === 'hotel' ? plan.hotel_cities : plan.restaurant_cities) || [];
          planCities = (list as any[]).filter((c) => c?.city && c?.country && !tried.has(`${contentType}|${String(c.city).toLowerCase()}`));
        }
      } catch (e) {
        console.log(`Weekly plan unavailable, using rotation only: ${describeError(e)}`);
      }
    }
    let rotationIdx = 0;

    for (let attempt = 0; attempt < MAX_ATTEMPTS && results.length < TARGET_SUCCESSFUL_CITIES; attempt++) {
      if (remainingMs() < 100_000) {
        console.log(`Discovery: ${Math.round(remainingMs() / 1000)}s left, no further attempts this run`);
        break;
      }
      if (!manualOverride) {
        // Spend Google calls only where a NEW article can come out (owner,
        // 2026-12-19: one new article a day within a tight budget). On 19.12
        // two of three paid attempts went to cities that already had a
        // guide (Rome, San Francisco) and only added places to it. Cities
        // whose guide of this type already exists are skipped here, before
        // any Google call; skipping doesn't use up an attempt.
        let picked = false;
        for (let skip = 0; skip < 60 && !picked; skip++) {
          const fromPlan = planCities.shift();
          if (fromPlan && planId) {
            destination = { city: fromPlan.city, country: fromPlan.country };
            planCitiesUsed.push(fromPlan.city);
            planTried = [...planTried, { type: contentType, city: fromPlan.city, at: new Date().toISOString() }];
            await supabase.from('content_plan_weekly').update({ tried_cities: planTried }).eq('id', planId);
            console.log(`Weekly plan pick: ${fromPlan.city} (${(fromPlan.reasons || []).join('; ')})`);
          } else {
            destination = DESTINATIONS[(baseCount + rotationIdx) % DESTINATIONS.length];
            rotationIdx++;
          }
          if (await cityHasArticle(supabase, contentType, destination!.city)) {
            console.log(`Skipping ${destination!.city}: it already has a ${contentType} guide (no Google calls spent)`);
            continue;
          }
          picked = true;
        }
        if (!picked) {
          console.log('No city without a guide found in the plan or rotation this run');
          break;
        }
      }
      console.log(`Pipeline run — ${contentType} — destination: ${destination!.city}, ${destination!.country} (attempt ${attempt + 1}/${MAX_ATTEMPTS}, ${results.length}/${TARGET_SUCCESSFUL_CITIES} cities so far)`);
      attemptedDestinations.push(`${destination!.city}, ${destination!.country}`);

      const { data: discoveryLog } = await supabase
        .from('pipeline_log')
        .insert({ run_type: discoveryRunType, status: 'running' })
        .select('id')
        .single();

      let discovery: Awaited<ReturnType<typeof discoverHotels>> | Awaited<ReturnType<typeof discoverRestaurants>>;
      try {
        discovery = contentType === 'hotel'
          ? await discoverHotels(supabase, apiKey, destination!, { refreshPlaces })
          : await discoverRestaurants(supabase, apiKey, destination!, { refreshPlaces });
        await supabase.from('pipeline_log').update({
          status: 'success',
          hotels_found: discovery.candidatesFound,
          hotels_added: discovery.discovered.length,
          finished_at: new Date().toISOString(),
        }).eq('id', discoveryLog.id);
        console.log(`Places: ${discovery.skippedChecked} already checked (no charge), ${discovery.googleCalls} paid calls, ${discovery.freeSearchCalls} free ID-only searches (search API: ${discovery.searchApi})`);
        // Logged under its own mode so the shared budget guard (here and in
        // hotel-search/restaurants-search/discover-city) can actually see
        // this run's real spend — previously this function made real billed
        // Google calls with zero visibility in search_log at all.
        await supabase.from('search_log').insert({
          search_id: `content-pipeline-${Date.now()}`,
          destination: destination!.city,
          allergies: [],
          mode: 'content_pipeline',
          google_calls_count: discovery.googleCalls,
          results_returned: discovery.discovered.length,
          cache_hit: false,
          duration_ms: 0,
        });
      } catch (err) {
        await supabase.from('pipeline_log').update({
          status: 'error', error_message: describeError(err), finished_at: new Date().toISOString(),
        }).eq('id', discoveryLog.id);
        throw err;
      }

      if (discovery.discovered.length === 0) {
        if (await isMonthlyBudgetExceeded(supabase)) {
          console.log('🛑 Monthly Google API budget reached mid-retry — stopping further attempts this run');
          break;
        }
        continue;
      }

      let thisArticleResult: any = null;

      if (contentType === 'hotel') {
      const newHotelIds = (discovery.discovered as { hotelId: string }[]).map(d => d.hotelId);

      // Does a published article already cover this destination? Detected by
      // checking whether any published article's hotel_ids overlaps with any
      // hotel we've ever recorded for this city — not just this run's finds,
      // since a previous run may have discovered a different subset.
      const { data: cityHotelsRows } = await supabase.from('hotels').select('id, address, allergy_score').eq('city', destination.city);
      // By country too, not only by city name (see country.ts).
      const cityHotels = (cityHotelsRows || []).filter((p: any) => !isInAnotherCountry(p.address, destination!.country));
      const cityHotelIds = (cityHotels || []).map((h: any) => h.id);
      // Only hotels with a real, currently-valid score count toward the new-
      // article minimum — a hotel whose only evidence failed re-verification
      // (allergy_score nulled) must not silently pad a new article back up
      // to the threshold.
      const cityValidHotelIds = (cityHotels || []).filter((h: any) => h.allergy_score !== null).map((h: any) => h.id);

      // A pending_review article (only created by hand now) counts as
      // existing: new hotels merge into it. A 'rejected' one (failed the
      // quality gate) does not, so the city gets a fresh attempt.
      let existingArticle: { id: string; slug: string; title: string; hotel_ids: string[] } | null = null;
      if (cityHotelIds.length > 0) {
        const { data: existing } = await supabase
          .from('seo_articles')
          .select('id, slug, title, hotel_ids')
          .in('status', ['published', 'pending_review'])
          .eq('content_type', 'hotel')
          .overlaps('hotel_ids', cityHotelIds)
          .limit(1)
          .maybeSingle();
        existingArticle = existing;
      }

      if (existingArticle) {
        // Real hotels the automated classifier has already surfaced evidence
        // for exist on this page — add any newly-discovered ones to the same
        // article's hotel_ids rather than writing a second, separate article
        // for the same city. The article page renders hotel cards live from
        // hotel_ids (real name/address/review/allergy-score each time), so
        // this alone is enough for the new hotel to appear with real evidence
        // — no need to regenerate the AI-written prose.
        const mergedHotelIds = [...new Set([...(existingArticle.hotel_ids || []), ...newHotelIds])];
        const addedCount = mergedHotelIds.length - (existingArticle.hotel_ids || []).length;

        if (addedCount > 0) {
          const { error: updateErr } = await supabase
            .from('seo_articles')
            .update({ hotel_ids: mergedHotelIds, updated_at: new Date().toISOString() })
            .eq('id', existingArticle.id);

          await supabase.from('pipeline_log').insert({
            run_type: 'content_generation',
            status: updateErr ? 'error' : 'success',
            articles_updated: updateErr ? 0 : 1,
            error_message: updateErr ? updateErr.message : null,
            finished_at: new Date().toISOString(),
          });

          if (!updateErr) thisArticleResult = { slug: existingArticle.slug, title: existingArticle.title, updated: true, hotelsAdded: addedCount };
        } else {
          console.log(`No new hotels for existing article "${existingArticle.slug}" — all ${newHotelIds.length} discovered hotel(s) already linked.`);
        }
      } else if (cityValidHotelIds.length < MIN_FOR_NEW_ARTICLE) {
        // Real evidence exists (this run found at least 1), but not enough
        // to clear the minimum for a brand-new article yet — leave it in
        // the hotels/hotel_sources tables for a future run (this city's own
        // next rotation turn, or a fresh discover-city pass) to pick up
        // and combine with. Never publish a thin 1-2-hotel article hoping
        // to backfill it later.
        console.log(`Below the ${MIN_FOR_NEW_ARTICLE}-hotel minimum for a new article in ${destination.city} — have ${cityValidHotelIds.length} real hotel(s) so far, holding off.`);
      } else if (openaiKey) {
        // Combines this run's fresh finds with any real hotels already
        // recorded for this city from earlier runs, so a city that cleared
        // the minimum cumulatively (not in a single pass) still gets every
        // valid hotel in its first published version, not just today's.
        thisArticleResult = await createArticle(articleCtx, 'hotel', destination!, cityValidHotelIds);
      }

      results.push({
        destination: `${destination!.city}, ${destination!.country}`,
        hotelsFound: discovery.candidatesFound,
        hotelsWithEvidence: discovery.discovered.length,
        article: thisArticleResult,
      });
    } else if (contentType === 'restaurant') {
      const newRestaurantIds = (discovery.discovered as { restaurantId: string }[]).map(d => d.restaurantId);

      const { data: cityRestaurantsRows } = await supabase.from('restaurants').select('id, address, allergy_score').eq('city', destination.city);
      // By country too, not only by city name (see country.ts).
      const cityRestaurants = (cityRestaurantsRows || []).filter((p: any) => !isInAnotherCountry(p.address, destination!.country));
      const cityRestaurantIds = (cityRestaurants || []).map((r: any) => r.id);
      const cityValidRestaurantIds = (cityRestaurants || []).filter((r: any) => r.allergy_score !== null).map((r: any) => r.id);

      let existingArticle: { id: string; slug: string; title: string; restaurant_ids: string[] } | null = null;
      if (cityRestaurantIds.length > 0) {
        const { data: existing } = await supabase
          .from('seo_articles')
          .select('id, slug, title, restaurant_ids')
          .in('status', ['published', 'pending_review'])
          .eq('content_type', 'restaurant')
          .overlaps('restaurant_ids', cityRestaurantIds)
          .limit(1)
          .maybeSingle();
        existingArticle = existing;
      }

      if (existingArticle) {
        const mergedRestaurantIds = [...new Set([...(existingArticle.restaurant_ids || []), ...newRestaurantIds])];
        const addedCount = mergedRestaurantIds.length - (existingArticle.restaurant_ids || []).length;

        if (addedCount > 0) {
          const { error: updateErr } = await supabase
            .from('seo_articles')
            .update({ restaurant_ids: mergedRestaurantIds, updated_at: new Date().toISOString() })
            .eq('id', existingArticle.id);

          await supabase.from('pipeline_log').insert({
            run_type: 'content_generation',
            status: updateErr ? 'error' : 'success',
            articles_updated: updateErr ? 0 : 1,
            error_message: updateErr ? updateErr.message : null,
            finished_at: new Date().toISOString(),
          });

          if (!updateErr) thisArticleResult = { slug: existingArticle.slug, title: existingArticle.title, updated: true, restaurantsAdded: addedCount };
        } else {
          console.log(`No new restaurants for existing article "${existingArticle.slug}" — all ${newRestaurantIds.length} discovered restaurant(s) already linked.`);
        }
      } else if (cityValidRestaurantIds.length < MIN_FOR_NEW_ARTICLE) {
        console.log(`Below the ${MIN_FOR_NEW_ARTICLE}-restaurant minimum for a new article in ${destination.city} — have ${cityValidRestaurantIds.length} real restaurant(s) so far, holding off.`);
      } else if (openaiKey) {
        thisArticleResult = await createArticle(articleCtx, 'restaurant', destination!, cityValidRestaurantIds);
      }

      results.push({
        destination: `${destination!.city}, ${destination!.country}`,
        hotelsFound: discovery.candidatesFound,
        hotelsWithEvidence: discovery.discovered.length,
        article: thisArticleResult,
      });
    }

      if (results.length < TARGET_SUCCESSFUL_CITIES && await isMonthlyBudgetExceeded(supabase)) {
        console.log('🛑 Monthly Google API budget reached — stopping further attempts this run');
        break;
      }
    }

    // At least one new article a day (owner, 2026-12-16): if discovery
    // produced no new published article (every city empty, below the
    // minimum, merged into an existing article, or rejected), write one
    // from stored evidence instead. No Google calls.
    let backlog: { article: any; rejected: any[]; tried: string[] } | null = null;
    const publishedNew = results.some((r: any) => r.article?.qualityScore !== undefined && !r.article?.updated);
    if (!publishedNew && !manualOverride && openaiKey) {
      backlog = await publishFromBacklog(articleCtx, contentType);
    }

    return new Response(JSON.stringify({
      contentType,
      attemptedDestinations,
      planCitiesUsed,
      citiesProcessed: results.length,
      processed: results,
      backlog,
      newArticlePublished: publishedNew || !!backlog?.article,
      // Read by content-pipeline.yml for the Site Agent's daily summary.
      rejectedByQualityCheck: [
        ...earlyRejected,
        ...results.map((r: any) => r.article?.rejectedByQualityCheck).filter(Boolean),
        ...(backlog?.rejected || []),
      ],
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error('Pipeline error:', error);
    return new Response(JSON.stringify({ error: 'Pipeline run failed', message: describeError(error) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
