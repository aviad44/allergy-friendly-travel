import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ==========================================
// FAST MODE CONFIG — Cost-optimized
// 1 Text Search call + up to 8 Place Details (reviews only)
// ==========================================
const FAST_MODE = {
  maxDetailsToFetch: 8,      // Hard cap: never more than 8 Details calls
  targetResults: 8,          // Stop once we have 8 with allergy quotes
  maxReviewsToScan: 5,       // Per place, scan first 5 reviews
  cacheTtlDays: 30,
};

// ==========================================
// ALLERGY KEYWORD LISTS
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
  'senza glutine', 'senza lattosio', 'senza noci', 'senza uova',
  'sin gluten', 'sin lactosa', 'sin nueces',
  'sans gluten', 'sans lactose', 'sans noix',
  'glutenfrei', 'laktosefrei', 'nussfrei',
  'dietary needs', 'dietary requirements', 'special dietary',
  'gf menu', 'gf options', 'df options', 'nf options',
];

// vegan/vegetarian/plant based/plant-based deliberately NOT included here —
// a dietary *preference* claim ("great vegan food!") is not a food-*allergy*
// accommodation claim, and treating it as one let hotels with zero real
// allergy evidence pass (e.g. Hilton Lima Miraflores' "tremendous efforts to
// meet our vegetarian food requirements" — genuine, well-reviewed, zero
// allergy relevance). Fixed 2026-10-06, see TASKS.md #329.
const WEAK_TERMS = [
  'gluten', 'dairy', 'lactose', 'wheat',
  'peanut', 'peanuts', 'tree nut', 'nuts', 'almond', 'hazelnut', 'walnut',
  'pecan', 'cashew', 'pistachio', 'macadamia',
  'soy', 'soya', 'sesame',
  'shellfish', 'shrimp', 'crab', 'lobster',
  'no eggs', 'no dairy', 'no nuts', 'no shellfish', 'no seafood',
  'without nuts', 'without dairy',
  'special diet', 'dietary', 'food restrictions',
  'gf', 'df', 'vg',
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

// Added 'sick'/illness phrasing 2026-10-06, TASKS.md #329: a sentence can
// name the right allergen and still describe a real safety incident, not
// safe accommodation — "served a 100% gluten pasta and have been sick for
// the past few days" (Olivery, Tel Aviv) named "gluten" and nothing else
// disqualifying. Kept to multi-word phrases / specific-enough single words
// to avoid excluding a sentence that merely mentions illness unrelatedly.
const WARNING_PHRASES = [
  'not safe', 'unsafe', 'reaction', 'allergic reaction',
  'epipen', 'epi pen', 'anaphylaxis', 'anaphylactic',
  'have been sick', 'got sick', 'made me sick', 'made us sick', 'fell ill',
  'food poisoning', 'threw up', 'vomited', 'vomiting', 'severe reaction',
  'hospitalized', 'rushed to hospital', 'emergency room',
];

// A sentence stating an expectation/belief about what *would* happen, not a
// lived account of what actually did — "we went in with the belief that the
// kitchen would be well equipped" (1 Hotel Mayfair) named "gluten allergy"
// and nothing else disqualifying, but describes no actual outcome.
// Deliberately narrow phrase list, not a blanket "would"/"should" ban —
// those words appear constantly in genuine accounts ("they said they would
// check with the chef, and it was perfect") that must not be lost.
const ASPIRATIONAL_MARKERS = [
  'the belief that', 'we believed', 'i believed', 'we assumed', 'i assumed',
  'we were hoping', 'i was hoping', 'hoping that', 'we expected', 'i expected',
];

// Bare 'allergy'/'allergies'/'allergic'/'allergen'/'allergens' match any kind
// of allergy — dust, pet, pollen, not just food. Unlike the more specific
// STRICT_TERMS phrases above, these only count as evidence when paired with
// something that shows the allergy discussion was actually about food.
const GENERIC_ALLERGY_TERMS = ['allergy', 'allergies', 'allergic', 'allergen', 'allergens'];
const FOOD_CONTEXT_TERMS = ['food', 'meal', 'meals', 'eat', 'eating', 'ate', 'menu', 'kitchen', 'diet', 'dish', 'dishes', 'cook', 'cooked', 'chef', 'restaurant', 'dining', 'breakfast', 'lunch', 'dinner', 'buffet', 'snack'];

// Negation/absence markers — a sentence saying a place does NOT have
// something ("No gluten free options", "doesn't have vegan options",
// "disappointing... no vegan options available") matches the exact same
// STRICT_TERMS/WEAK_TERMS keywords as a genuinely positive sentence, so
// without this check it scored identically — sometimes higher. Confirmed
// live 2026-10-01 (same bug, found via hotel-search) on already-published
// hotels/restaurants.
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

// ==========================================
// TEXT HELPERS
// ==========================================
function normalize(text: string): string {
  return text.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function findTerms(text: string, terms: string[]): string[] {
  const matches: string[] = [];
  for (const term of terms) {
    const pattern = normalize(term).replace(/\s+/g, '\\s+');
    if (new RegExp(`\\b${pattern}\\b`, 'i').test(text)) {
      matches.push(term);
    }
  }
  return matches;
}

// ==========================================
// REVIEW CLASSIFICATION & SNIPPET EXTRACTION
// ==========================================
interface ReviewSnippet {
  text: string;
  author: string;
  relativeTime: string;
  hasAllergyMention: boolean;
  score: number;
  matchedTerms: string[];
}

// Matching happens per sentence, not across the whole review — two real
// bugs this fixes versus the old whole-text approach: (1) negation ("No
// gluten free options") used to score identically to a positive match on
// the same keywords; (2) a SAFETY_TERMS word like "careful" in one sentence
// could combine with "allergies" in a totally unrelated sentence to score a
// non-food complaint as strong allergy evidence. Same "don't match out of
// context" principle as the hasWarning exclusion, just one level deeper.
function classifyAndExtract(reviewText: string, author: string, relativeTime: string): ReviewSnippet | null {
  const positiveWords = ['great', 'excellent', 'amazing', 'delicious', 'wonderful', 'fantastic', 'recommend', 'love', 'best', 'perfect'];
  // vegan/vegetarian/plant based/plant-based deliberately NOT included here
  // either — this path has no safety-language requirement, so "great vegan
  // food!" alone would pass as allergy evidence. Fixed 2026-10-06, see
  // TASKS.md #329 and the WEAK_TERMS comment above.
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

    if (sWarning.length > 0) continue;

    const hasAnyAllergyTerm = sStrict.length > 0 || sWeak.length > 0 || sGeneric.length > 0;
    if (!hasAnyAllergyTerm) continue;

    const isSuggestionComplaint = normS.includes('recommend') && normS.includes('include');
    const isDoubleNegativePositive = DOUBLE_NEGATIVE_POSITIVES.some(p => normS.includes(p));
    const isNegated = !isDoubleNegativePositive && (NEGATION_MARKERS.some(m => normS.includes(m)) || CONTRACTION_NEGATION_REGEX.test(normS));
    const isAspirational = ASPIRATIONAL_MARKERS.some(m => normS.includes(m));
    if (isSuggestionComplaint || isNegated || isAspirational) continue;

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
  if (snippetText.length > 250) snippetText = snippetText.substring(0, 247) + '...';

  return {
    text: snippetText,
    author,
    relativeTime,
    hasAllergyMention: true,
    score: bestScore,
    matchedTerms: [...allMatchedSet].slice(0, 6),
  };
}

function findBestSnippet(reviews: any[]): ReviewSnippet | null {
  if (!reviews || reviews.length === 0) return null;

  let best: ReviewSnippet | null = null;

  for (const review of reviews.slice(0, FAST_MODE.maxReviewsToScan)) {
    const text = review.text || '';
    if (!text) continue;

    const author = review.author_name || 'Anonymous';
    const relTime = review.relative_time_description || '';

    const snippet = classifyAndExtract(text, author, relTime);
    if (snippet && (!best || snippet.score > best.score)) {
      best = snippet;
    }
  }

  return best;
}

// ==========================================
// QUERY BUILDING
// ==========================================
const allergyPhraseMap: Record<string, string> = {
  'celiac': 'celiac friendly', 'celiac disease': 'celiac friendly',
  'gluten': 'gluten free', 'peanuts': 'peanut allergy friendly',
  'peanut': 'peanut allergy friendly', 'tree nuts': 'tree nut allergy friendly',
  'nuts': 'nut allergy friendly', 'dairy': 'dairy free',
  'lactose': 'lactose free', 'eggs': 'egg free', 'egg': 'egg free',
  'soy': 'soy free', 'fish': 'fish allergy friendly',
  'shellfish': 'shellfish allergy friendly', 'sesame': 'sesame free',
  'vegan': 'vegan', 'vegetarian': 'vegetarian',
};

const allergyPriority = [
  'celiac disease', 'celiac', 'gluten', 'peanuts', 'peanut',
  'tree nuts', 'nuts', 'dairy', 'lactose', 'eggs', 'egg',
  'soy', 'fish', 'shellfish', 'sesame', 'vegan', 'vegetarian'
];

function getPrimaryPhrase(allergies: string[]): string {
  const lower = allergies.map(a => a.toLowerCase().trim());
  for (const p of allergyPriority) {
    if (lower.some(a => a.includes(p) || p.includes(a))) {
      return allergyPhraseMap[p];
    }
  }
  return 'allergy friendly';
}

// ==========================================
// GOOGLE PLACES API (Legacy — Text Search + Place Details)
// ==========================================

// Step A: Single Text Search call — cheap, returns candidates with rating/totalRatings for free
async function textSearch(query: string, apiKey: string): Promise<any[]> {
  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=restaurant&language=en&key=${apiKey}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    console.error(`❌ Text Search failed: ${data.status} — ${data.error_message || ''}`);
    return [];
  }

  return data.results || [];
}

// Step B: Place Details — ONLY reviews + url. No contact/atmosphere fields.
async function fetchReviews(placeId: string, apiKey: string): Promise<any | null> {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=reviews,url&language=en&key=${apiKey}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK' || !data.result) {
    return null;
  }

  return data.result;
}

// ==========================================
// MONTHLY BUDGET GUARD — hard ₪100/month ceiling, shared with hotel-search
// ==========================================
// Both restaurants-search and hotel-search are public, unauthenticated
// (verify_jwt=false, CORS '*') endpoints that trigger real billed Google
// Places calls on every cache miss, with no rate limiting — a handful of
// varied destination strings is enough to run up real spend. This ties both
// functions to one shared calendar-month ceiling, computed straight from
// search_log (the same table logSearch() below writes to, so there's no
// separate counter to drift out of sync). See hotel-search/index.ts for the
// full cost-model writeup this was added from — same model applies here:
// this function's Details calls request `reviews` too, so they're billed at
// the same Enterprise+Atmosphere rate, not the cheaper Basic tier.
//
// Cost model calibrated directly against the real Google Cloud Billing
// console (not guessed from public pricing pages) — see hotel-search's copy
// of this guard for the full writeup. The billing console showed ₪130
// total for ~3,558 fresh-search Google calls (hotels + restaurants
// combined) under the pre-fix regime — a blended ₪0.0342/call, not the
// ~₪0.11-0.13/call a two-tier USD public-pricing estimate implied (public
// Places API pricing pages describe the *new* tiered API; this function
// calls the *legacy* endpoints, priced differently). Re-calibrate if a
// future invoice shows it drifting.
//
// Deliberately conservative: trips at 90% of the target, and fails
// *closed* (blocks the search) if the budget can't be verified, rather than
// letting Google calls run unaccounted for.
//
// Raised ₪100→₪250/month 2026-10-02 with explicit user authorization — see
// hotel-search/index.ts's copy of this constant for the full writeup.
//
// Raised ₪250→₪450/month 2026-10-18 with explicit user authorization — see
// hotel-search/index.ts's copy of this constant for the full writeup (live
// visitor search had been completely blocked for 12 days this month).
//
// Lowered ₪450→₪150/month 2026-11-06, explicit user request — see
// hotel-search/index.ts's copy of this constant for the full writeup.
//
// Raised ₪150→₪170/month 2026-11-29, explicit user request — see
// hotel-search/index.ts's copy of this constant for the full writeup
// (live visitor search had hit its own ₪150 ceiling that week; the user
// explicitly prioritized live search over content-pipeline's separate,
// untouched ₪100 ceiling).
//
// Reset to ₪100/month 2026-11-29 (same day, follow-up message) — see
// hotel-search/index.ts's copy of this constant for the full writeup.
// Standing policy now: TOTAL Google budget across every function is
// ₪100/month; live search (this file + hotel-search) must always have
// room to run, and article generation/discovery uses a lower ₪50
// sub-ceiling that trips first, reserving the rest for search.
//
// Raised ₪100→₪120/month 2026-12-13, explicit user request — see
// hotel-search/index.ts's copy of this constant for the full writeup
// (live search had actually hit the ₪90 trip point that week — the one
// outcome the standing policy says must never happen silently). Scoped to
// search's own ceiling only, per the user's instruction; content-pipeline/
// discover-city/verify-quote's ₪50 sub-ceiling is untouched.
const MONTHLY_BUDGET_ILS = 120;
const BUDGET_SAFETY_MARGIN = 0.9;
const COST_PER_CALL_ILS = 0.0342; // calibrated from real billing, see comment above

async function isMonthlyBudgetExceeded(supabase: any): Promise<boolean> {
  try {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);

    const { data, error } = await supabase
      .from('search_log')
      .select('google_calls_count')
      // 'article_photo' = article-hero-photo's live Google photo calls, which
      // share this ₪100 ceiling (on top of their own ₪30 sub-ceiling).
      // 'content_pipeline' added 2026-10-02 — that function was making real
      // billed Google Places calls daily with zero budget visibility until
      // it was wired into this same shared ceiling (see its own copy of
      // this guard for the full writeup).
      .in('mode', ['hotels_fast', 'fast', 'article_photo', 'content_pipeline', 'quote_verify'])
      .eq('cache_hit', false)
      .gte('created_at', monthStart.toISOString());

    if (error || !data) {
      console.log('⚠️ Budget check query failed, failing closed:', error?.message);
      return true;
    }

    const totalCalls = data.reduce((sum: number, row: any) => sum + (row.google_calls_count || 0), 0);
    const costIls = totalCalls * COST_PER_CALL_ILS;

    return costIls >= MONTHLY_BUDGET_ILS * BUDGET_SAFETY_MARGIN;
  } catch (err) {
    console.log('⚠️ Budget check threw, failing closed:', err);
    return true;
  }
}

// ==========================================
// SEARCH-LEVEL CACHE (30-day TTL)
// ==========================================
// Keyed on the *primary phrase* actually used in the Google query, not the
// raw allergy list the user picked — see hotel-search/index.ts for the full
// rationale (same fix, same reasoning, both search functions share this
// pattern).
function buildCacheKey(destination: string, primaryPhrase: string): { dest: string; allg: string } {
  return {
    dest: destination.toLowerCase().trim(),
    allg: primaryPhrase.toLowerCase().trim(),
  };
}

async function getCachedSearch(supabase: any, dest: string, allg: string): Promise<any | null> {
  try {
    const { data, error } = await supabase
      .from('search_cache')
      .select('results_json, created_at')
      .eq('destination_normalized', dest)
      .eq('allergies_normalized', allg)
      .eq('mode', 'fast')
      .single();

    if (error || !data) return null;

    const age = Date.now() - new Date(data.created_at).getTime();
    if (age > FAST_MODE.cacheTtlDays * 24 * 60 * 60 * 1000) return null;

    return data.results_json;
  } catch {
    return null;
  }
}

async function setCachedSearch(supabase: any, dest: string, allg: string, payload: any, count: number): Promise<void> {
  try {
    await supabase.from('search_cache').upsert({
      destination_normalized: dest,
      allergies_normalized: allg,
      language: 'en',
      mode: 'fast',
      results_json: payload,
      google_calls_count: payload.googleCallsCount || 1,
      results_returned: count,
      created_at: new Date().toISOString(),
    }, { onConflict: 'destination_normalized,allergies_normalized,language,mode' });
  } catch (err) {
    console.log('⚠️ Cache write error:', err);
  }
}

// ==========================================
// LOGGING
// ==========================================
async function logSearch(supabase: any, searchId: string, destination: string, allergies: string[], googleCalls: number, resultsReturned: number, cacheHit: boolean, durationMs: number): Promise<void> {
  try {
    await supabase.from('search_log').insert({
      search_id: searchId, destination, allergies,
      mode: 'fast', google_calls_count: googleCalls,
      results_returned: resultsReturned, cache_hit: cacheHit, duration_ms: durationMs,
    });
  } catch (err) {
    console.log('⚠️ Log write error:', err);
  }
}

// ==========================================
// RESULT TYPE (matches frontend RestaurantInfo)
// ==========================================
interface PlaceResult {
  name: string;
  address: string;
  rating: number | null;
  totalRatings: number | null;
  mapsUrl: string;
  reviewSnippet: ReviewSnippet | null;
  confidenceLevel: 'high' | 'medium' | 'low';
  evidenceStatus: 'evidence_found' | 'no_evidence' | 'insufficient_evidence';
  placeId: string;
  tripadvisorRating?: number | null;
  tripadvisorReviewCount?: number | null;
  tripadvisorUrl?: string | null;
  tripadvisorReview?: { text: string; author: string; url: string } | null;
}

// ==========================================
// DB FALLBACK — reuse already-verified evidence when the live scan finds nothing
// ==========================================
// Mirrors hotel-search/index.ts's fetchDbFallback — see its comment for the
// full rationale (confirmed live 2026-10-21: a live scan can come back
// empty purely because this one scan's limited review sample missed it,
// even though real evidence for the same place already exists in
// restaurants/restaurant_sources from earlier discovery). Only used when
// the live scan's results are empty. Matches on city OR country, since
// `destination` is free text a visitor might type as either.
async function fetchDbFallback(supabase: any, destination: string, limit = FAST_MODE.targetResults): Promise<PlaceResult[]> {
  try {
    const dest = destination.trim();
    const [byCity, byCountry] = await Promise.all([
      supabase.from('restaurants')
        .select('id, name, address, allergy_score')
        .ilike('city', dest).eq('active', true).not('allergy_score', 'is', null)
        .order('allergy_score', { ascending: false }).limit(limit),
      supabase.from('restaurants')
        .select('id, name, address, allergy_score')
        .ilike('country', dest).eq('active', true).not('allergy_score', 'is', null)
        .order('allergy_score', { ascending: false }).limit(limit),
    ]);

    const seen = new Set<string>();
    const rows = [...(byCity.data || []), ...(byCountry.data || [])].filter((r: any) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    }).slice(0, limit);

    if (rows.length === 0) return [];

    const ids = rows.map((r: any) => r.id);
    const { data: sources } = await supabase
      .from('restaurant_sources')
      .select('restaurant_id, snippet, source_url, allergy_score')
      .in('restaurant_id', ids);

    const bestSourceByPlace = new Map<string, any>();
    for (const s of sources || []) {
      const cur = bestSourceByPlace.get(s.restaurant_id);
      if (!cur || (s.allergy_score || 0) > (cur.allergy_score || 0)) bestSourceByPlace.set(s.restaurant_id, s);
    }

    return rows.map((r: any) => {
      const src = bestSourceByPlace.get(r.id);
      const score = (r.allergy_score ?? 0) / 5;
      let confidenceLevel: 'high' | 'medium' | 'low' = 'low';
      if (score >= 0.7) confidenceLevel = 'high';
      else if (score >= 0.5) confidenceLevel = 'medium';

      return {
        name: r.name,
        address: r.address || '',
        rating: null,
        totalRatings: null,
        mapsUrl: src?.source_url || `https://www.google.com/maps/search/${encodeURIComponent(`${r.name} ${destination}`)}`,
        reviewSnippet: src ? {
          text: src.snippet,
          author: 'Verified guest review',
          relativeTime: '',
          hasAllergyMention: true,
          score,
          matchedTerms: [],
        } : null,
        confidenceLevel,
        evidenceStatus: 'evidence_found',
        placeId: '',
      } as PlaceResult;
    });
  } catch (err) {
    console.log('⚠️ DB fallback query error:', err);
    return [];
  }
}

// Enriches only the single top-ranked result with a real Tripadvisor
// rating + review excerpt (via the tripadvisor-reviews function, which
// owns its own cache and hard budget ceiling). Deliberately scoped to
// just the top result, not the whole list — see hotel-search's copy of
// this comment for the cost math (~400 distinct new places/month
// site-wide vs. one lookup per unique destination search).
async function enrichTopResultWithTripadvisor(
  results: PlaceResult[],
  city: string,
  category: 'hotel' | 'restaurant',
  supabaseUrl: string,
): Promise<void> {
  if (results.length === 0) return;
  const top = results[0];
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/tripadvisor-reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: top.name, city, category }),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data?.available) {
      top.tripadvisorRating = data.rating ?? null;
      top.tripadvisorReviewCount = data.reviewCount ?? null;
      top.tripadvisorUrl = data.tripadvisorUrl ?? null;
      top.tripadvisorReview = data.reviews?.[0] ?? null;
    }
  } catch (err) {
    console.error('Tripadvisor enrichment failed (non-fatal):', err);
  }
}

// ==========================================
// MAIN HANDLER
// ==========================================
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  const searchId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    const { destination, allergies, mode = 'fast' } = await req.json();

    console.log(`🔍 [${searchId}] dest="${destination}", allergies=${JSON.stringify(allergies)}`);

    if (!destination) {
      return new Response(JSON.stringify({ error: 'Destination is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const apiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
    if (!apiKey) {
      return new Response(JSON.stringify({ error: 'API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

    const allergiesArray = Array.isArray(allergies) ? allergies : [];
    const primaryPhrase = getPrimaryPhrase(allergiesArray);
    const queryPhrase = `${primaryPhrase} restaurants in ${destination}`;
    const fallbackUrl = `https://www.google.com/maps/search/${encodeURIComponent(queryPhrase)}`;

    // ---- STEP 1: Search-level cache ----
    const { dest: cDest, allg: cAllg } = buildCacheKey(destination, primaryPhrase);

    if (supabase) {
      const cached = await getCachedSearch(supabase, cDest, cAllg);
      if (cached) {
        const dur = Date.now() - startTime;
        console.log(`✅ [${searchId}] CACHE HIT — ${cached.places?.length || 0} results in ${dur}ms`);
        await logSearch(supabase, searchId, destination, allergiesArray, 0, cached.places?.length || 0, true, dur);

        return new Response(JSON.stringify({
          destination, mode: 'fast', queryPhrase: primaryPhrase,
          places: cached.places || [],
          totalCandidates: cached.places?.length || 0, detailsFetched: 0,
          stats: { evidenceFound: (cached.places || []).length, cacheHits: (cached.places || []).length, totalTimeMs: dur },
          expandSearchAvailable: false, fallbackUrl,
        }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      }
    }

    // ---- STEP 1.5: Hard monthly budget ceiling ----
    // No Supabase means no way to verify or track spend at all — fail
    // closed rather than let Google calls run unaccounted for (see
    // isMonthlyBudgetExceeded's comment above).
    if (!supabase || await isMonthlyBudgetExceeded(supabase)) {
      console.log(`🛑 [${searchId}] Monthly Google API budget reached — skipping live search`);
      return new Response(JSON.stringify({
        destination, mode: 'fast', queryPhrase: primaryPhrase,
        places: [], totalCandidates: 0, detailsFetched: 0,
        stats: { evidenceFound: 0, totalTimeMs: Date.now() - startTime },
        expandSearchAvailable: false, fallbackUrl, budgetLimitReached: true,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ---- STEP 2: Single Text Search call ----
    console.log(`🌐 [${searchId}] Text Search: "${queryPhrase}"`);
    const candidates = await textSearch(queryPhrase, apiKey);
    let googleCalls = 1;

    console.log(`📊 [${searchId}] ${candidates.length} candidates`);

    // ---- STEP 3: Fetch reviews for top candidates, early stop at 8 results ----
    const results: PlaceResult[] = [];
    let detailsFetched = 0;

    // Process up to 20 candidates but stop fetching details at 8
    for (const candidate of candidates) {
      if (results.length >= FAST_MODE.targetResults) {
        console.log(`✅ [${searchId}] Early stop: ${results.length} results with allergy quotes`);
        break;
      }
      if (detailsFetched >= FAST_MODE.maxDetailsToFetch) {
        console.log(`🛑 [${searchId}] Details cap reached: ${detailsFetched}`);
        break;
      }

      // Fetch only reviews + url
      const details = await fetchReviews(candidate.place_id, apiKey);
      detailsFetched++;
      googleCalls++;

      const reviews = details?.reviews || [];
      const snippet = findBestSnippet(reviews);

      if (!snippet) continue; // No allergy evidence — skip

      let confidenceLevel: 'high' | 'medium' | 'low' = 'low';
      if (snippet.score >= 0.7) confidenceLevel = 'high';
      else if (snippet.score >= 0.5) confidenceLevel = 'medium';

      results.push({
        name: candidate.name,
        address: candidate.formatted_address || '',
        rating: candidate.rating ?? null,
        totalRatings: candidate.user_ratings_total ?? null,
        mapsUrl: details?.url || `https://www.google.com/maps/place/?q=place_id:${candidate.place_id}`,
        reviewSnippet: snippet,
        confidenceLevel,
        evidenceStatus: 'evidence_found',
        placeId: candidate.place_id,
      });
    }

    // ---- STEP 3.5: DB fallback when the live scan found no real evidence ----
    // See fetchDbFallback's comment above — same fix as hotel-search, kept
    // consistent across both live search endpoints.
    if (results.length === 0 && supabase) {
      const fallback = await fetchDbFallback(supabase, destination);
      if (fallback.length > 0) {
        results.push(...fallback);
        console.log(`♻️ [${searchId}] DB fallback: ${fallback.length} already-verified restaurant(s) for "${destination}"`);
      }
    }

    // Sort by confidence
    results.sort((a, b) => {
      const sa = a.reviewSnippet?.score || 0;
      const sb = b.reviewSnippet?.score || 0;
      if (sb !== sa) return sb - sa;
      return (b.rating || 0) - (a.rating || 0);
    });

    if (supabaseUrl) {
      await enrichTopResultWithTripadvisor(results, destination, 'restaurant', supabaseUrl);
    }

    const dur = Date.now() - startTime;

    // ---- STEP 4: Cache & log ----
    // Cache regardless of result count — see the candidates.length===0 case
    // above for why (a zero-result search that isn't cached repeats its full
    // cost every time it's searched again, for the same "nothing found"
    // answer).
    const cachePayload = { places: results, queryPhrase: primaryPhrase, googleCallsCount: googleCalls };
    if (supabase) {
      await setCachedSearch(supabase, cDest, cAllg, cachePayload, results.length);
      await logSearch(supabase, searchId, destination, allergiesArray, googleCalls, results.length, false, dur);
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`💰 [${searchId}] COST LOG`);
    console.log(`   googleCalls=${googleCalls} (1 text + ${detailsFetched} details)`);
    console.log(`   resultsReturned=${results.length}`);
    console.log(`   cacheHit=false`);
    console.log(`   durationMs=${dur}`);
    console.log(`${'='.repeat(50)}\n`);

    return new Response(JSON.stringify({
      destination, mode: 'fast', queryPhrase: primaryPhrase,
      places: results,
      totalCandidates: candidates.length, detailsFetched,
      stats: { evidenceFound: results.length, cacheHits: 0, totalTimeMs: dur },
      expandSearchAvailable: results.length < 3, fallbackUrl,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error(`💥 [${searchId}] Error:`, error);
    return new Response(JSON.stringify({
      error: 'An error occurred while searching for restaurants',
      fallbackUrl: 'https://www.google.com/maps/search/allergy+friendly+restaurants',
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
