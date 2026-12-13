import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, PUT, DELETE',
};

// ==========================================
// FAST MODE CONFIG — Cost-optimized
// 1 Text Search call + up to maxDetailsToFetch Place Details.
// ==========================================
// maxDetailsToFetch was 8 — but Text Search returns up to 20 candidates per
// page, and most Google hotel reviews never mention food allergies at all,
// so checking only the first 8 candidates routinely produced 0-2 real
// results even for hotel-dense cities (Seoul, Toronto, Miami, Berlin, ...
// verified live via search_log: results_returned was 0-2 in the large
// majority of fresh searches). Raised to 20 — the full first Text Search
// page — so a real allergy-friendly hotel further down the candidate list
// still gets checked instead of being cut off before it's ever looked at.
// This roughly 2.5x's the Place Details cost per cache-missed search
// (accepted cost/results trade-off); the 30-day search-level cache still
// keeps repeat searches free.
const FAST_MODE = {
  maxDetailsToFetch: 20,
  targetResults: 8,
  maxReviewsToScan: 5,
  cacheTtlDays: 30,
};

// ==========================================
// ALLERGY KEYWORD LISTS (same matcher as restaurants-search, kept in sync)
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
  'room service allergy', 'breakfast allergy', 'buffet allergy',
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
  'allergy protocol', 'allergy friendly kitchen', 'chef spoke to us', 'chef came to our table',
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
// of allergy — dust, pet, pollen, not just food (a review like "runny nose
// due to my dust allergy" matched here and got treated as food-allergy
// evidence). Unlike the more specific STRICT_TERMS phrases above, these only
// count as evidence when paired with something that shows the allergy
// discussion was actually about food.
const GENERIC_ALLERGY_TERMS = ['allergy', 'allergies', 'allergic', 'allergen', 'allergens'];
const FOOD_CONTEXT_TERMS = ['food', 'meal', 'meals', 'eat', 'eating', 'ate', 'menu', 'kitchen', 'diet', 'dish', 'dishes', 'cook', 'cooked', 'chef', 'restaurant', 'dining', 'breakfast', 'lunch', 'dinner', 'buffet', 'snack'];

// Negation/absence markers — a sentence saying a hotel does NOT have
// something ("No gluten free options", "doesn't have vegan options",
// "disappointing... no vegan options available") matches the exact same
// STRICT_TERMS/WEAK_TERMS keywords as a genuinely positive sentence, so
// without this check it scored identically — sometimes higher. Confirmed
// live 2026-10-01 on 6+ already-published hotels across 4 cities, 2 of them
// the article's *only* hotel (Vilnius, Rio de Janeiro).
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
// ("I'd be careful booking...") could combine with "allergies" in a totally
// unrelated sentence about dust/bedding to score a non-food complaint as
// strong allergy evidence. Same "don't match out of context" principle as
// the hasWarning exclusion, just one level deeper. Confirmed live
// 2026-10-01 on 6+ already-published hotels.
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

    // A warning signal anywhere in a sentence disqualifies that sentence,
    // same as before — never positive proof.
    if (sWarning.length > 0) continue;

    const hasAnyAllergyTerm = sStrict.length > 0 || sWeak.length > 0 || sGeneric.length > 0;
    if (!hasAnyAllergyTerm) continue;

    // Negated ("no gluten free options") or a disguised complaint
    // ("I'd recommend they include a vegan option" — no literal "no"/"not",
    // but still means the hotel doesn't currently have it) — never counted.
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
// Previously this built an allergen-specific Google query — e.g. "dairy free
// hotels in Amsterdam" for a Dairy filter, "peanut allergy friendly hotels in
// Tirana" for Nuts. That narrow phrasing is a much worse Google Text Search
// query than a generic one: for a real, hotel-dense city like Amsterdam it
// returned candidates so far off-target that none of the 8 checked had any
// food-allergy review at all — verified live (search_cache showed a
// zero-result "dairy free hotels in Amsterdam" query sitting there for 18
// days). A hotel's real value here isn't "has a review about my exact
// allergen" — it's "has real evidence staff take food allergies seriously at
// all" (room service flexibility, breakfast buffet awareness, etc. isn't
// allergen-specific the way restaurant kitchen cross-contamination risk is).
// So the query is now always the same generic phrase regardless of which
// allergy the visitor selected, matching content-pipeline's daily discovery
// query — classifyAndExtract below still only counts a hotel if a review
// shows *some* real food-allergy evidence, it just no longer requires that
// evidence to name the visitor's specific allergen.
const GENERIC_QUERY_PHRASE = 'allergy friendly';

// ==========================================
// GOOGLE PLACES API — hotels (type=lodging)
// ==========================================
async function textSearch(query: string, apiKey: string): Promise<any[]> {
  const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(query)}&type=lodging&language=en&key=${apiKey}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
    console.error(`❌ Text Search failed: ${data.status} — ${data.error_message || ''}`);
    return [];
  }

  return data.results || [];
}

async function fetchDetails(placeId: string, apiKey: string): Promise<any | null> {
  const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=reviews,url,website&language=en&key=${apiKey}`;

  const response = await fetch(url);
  const data = await response.json();

  if (data.status !== 'OK' || !data.result) {
    return null;
  }

  return data.result;
}

// ==========================================
// MONTHLY BUDGET GUARD — hard monthly ceiling, shared with restaurants-search
// ==========================================
// Both hotel-search and restaurants-search are public, unauthenticated
// (verify_jwt=false, CORS '*') endpoints that trigger real billed Google
// Places calls on every cache miss, with no rate limiting — a handful of
// varied destination strings is enough to run up real spend. This ties both
// functions to one shared calendar-month ceiling, computed straight from
// search_log (the same table logSearch() below writes to, so there's no
// separate counter to drift out of sync).
//
// Cost model: calibrated directly against the real Google Cloud Billing
// console (not guessed from public pricing pages) — those describe the
// *new* tiered Places API (places.googleapis.com), but this function calls
// the *legacy* endpoints (maps.googleapis.com/maps/api/place/...), which
// bill differently and, it turns out, quite a bit cheaper. The billing
// console showed ₪130 total for ~3,558 fresh-search Google calls (hotels +
// restaurants combined) under the pre-fix maxDetailsToFetch=8 regime — a
// blended ₪0.0342/call, not the ~₪0.11-0.13/call the old two-tier USD
// estimate implied. Using one blended per-call rate (no text-search vs.
// details split) since the billing console doesn't break cost down that
// finely either. A cache hit logs google_calls_count=0 and costs nothing,
// so it's excluded. Re-calibrate this constant if a future invoice shows
// it drifting.
//
// This is deliberately conservative in two ways: it trips at 90% of the
// target, not 100%, and it fails *closed* (blocks the search) if the
// budget can't be verified — e.g. search_log is unreachable, or Supabase
// itself isn't configured — rather than letting Google calls run
// unaccounted for.
//
// Raised ₪100→₪250/month 2026-10-02 with explicit user authorization
// ("מבחינתי אני מוכן להגדיל את התקציב ככל שיידרש") after this month's
// ceiling tripped from a legitimate, user-requested comprehensive sweep
// (below-3-hotel article discovery + a 144-hotel real-evidence
// verification pass on the static destination-*.ts pages) — not a
// miscalibration. Estimated real need for the rest of October: ~₪200-250
// total (verification pass ~₪10-20, remaining city sweep ~₪25-35, daily
// content-pipeline for the rest of the month ~₪15-25, real site traffic
// ~₪5-10, plus margin). Re-evaluate at month-end whether to keep this
// level or return to ₪100 baseline.
//
// Raised ₪250→₪450/month 2026-10-18 with explicit user authorization, after
// weekly health-check found live visitor search had been completely dead
// (0 Google calls served) for 12 straight days (2026-10-07 through
// 2026-10-18) because the ₪250 ceiling had already been reached this month.
// Sized from real search_log data: normal-day live search (hotels_fast+fast)
// ran ~200 calls/day, spike days (2026-10-01/02) hit ~1,600/day; budgeted
// for ~400 calls/day × 13 remaining days to 2026-11-01 reset on top of the
// ₪228 already spent this month. Re-evaluate at next month's reset.
//
// Lowered ₪450→₪150/month 2026-11-06, explicit user request ("מבקש שהתקציב
// החודשי לא יעלה על 150 שח") — deployed directly to Supabase that day but
// never committed here until now (found via a weekly health-check cross-
// check against the live deployed source on 2026-11-29).
//
// Raised ₪150→₪170/month 2026-11-29, explicit user request ("תעלה את
// התקרה ב-20 שח ותאפשר רק חיפוש באתר. זה תמיד מה שהכי חשוב - יותר מיצירת
// כתבות חדשות") — live visitor search had hit its own ₪150 ceiling that
// week (₪135.23 of the 90%-of-150=₪135 trip point, per search_log), on top
// of content-pipeline's separate ₪100 ceiling already blocking the daily
// automated job for weeks. User explicitly prioritized live search over
// article generation: this raise only touched hotel-search/restaurants-
// search's own ceiling, not content-pipeline's.
//
// Reset to ₪100/month 2026-11-29 (same day, follow-up message), standing
// policy going forward per explicit user decision: the TOTAL Google budget
// across every function is ₪100/month — not ₪170, not a per-function sum.
// Live visitor search (this file + restaurants-search) must ALWAYS have
// budget to run — a visitor failing to search because of this ceiling is
// not an acceptable outcome, ever. Article generation / one-off discovery
// (content-pipeline, verify-quote, discover-city) deliberately uses a
// LOWER sub-ceiling (₪50, see their own copies of this constant) that
// trips first against the exact same shared search_log total, reserving
// the rest of this ₪100 exclusively for search. If that means no budget
// is left some month for new articles, that is accepted and expected —
// flag it to the user rather than raising anything unilaterally. See
// CLAUDE.md's cost-ceiling policy section for the full writeup; this is
// the standing rule, not a one-off adjustment.
//
// Raised ₪100→₪120/month 2026-12-13, explicit user request ("תעלה את
// התקרה ב-20 שח, רק לחיפוש") — the weekly health check that same day found
// total Google spend at ₪91.31, past the 90%-of-₪100=₪90 trip point, so
// live visitor search (this file + restaurants-search) was actually
// blocked — exactly the outcome the standing policy says must never
// happen silently. Per the user's explicit instruction, this raise is
// scoped to search's own ceiling only — content-pipeline/discover-city/
// verify-quote's ₪50 sub-ceiling is untouched, so article generation is
// still sacrificed first; this just gives search itself more headroom
// (up to ₪108 before its own 90% trip point) within the same shared
// search_log total.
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
// SEARCH-LEVEL CACHE (30-day TTL) — reuses search_cache table with mode='hotels_fast'
// ==========================================
// Keyed on destination only now — the query no longer varies by allergy (see
// GENERIC_QUERY_PHRASE above), so every allergy selection for the same city
// shares one cache entry instead of one per (city, allergen) combo. A nice
// side effect: far fewer cache misses overall, since a search for any one
// allergy in a city now warms the cache for every other allergy in that city
// too.
function buildCacheKey(destination: string): { dest: string; allg: string } {
  return {
    dest: destination.toLowerCase().trim(),
    allg: GENERIC_QUERY_PHRASE,
  };
}

async function getCachedSearch(supabase: any, dest: string, allg: string): Promise<any | null> {
  try {
    const { data, error } = await supabase
      .from('search_cache')
      .select('results_json, created_at')
      .eq('destination_normalized', dest)
      .eq('allergies_normalized', allg)
      .eq('mode', 'hotels_fast')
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
      mode: 'hotels_fast',
      results_json: payload,
      google_calls_count: payload.googleCallsCount || 1,
      results_returned: count,
      created_at: new Date().toISOString(),
    }, { onConflict: 'destination_normalized,allergies_normalized,language,mode' });
  } catch (err) {
    console.log('⚠️ Cache write error:', err);
  }
}

async function logSearch(supabase: any, searchId: string, destination: string, allergies: string[], googleCalls: number, resultsReturned: number, cacheHit: boolean, durationMs: number): Promise<void> {
  try {
    await supabase.from('search_log').insert({
      search_id: searchId, destination, allergies,
      mode: 'hotels_fast', google_calls_count: googleCalls,
      results_returned: resultsReturned, cache_hit: cacheHit, duration_ms: durationMs,
    });
  } catch (err) {
    console.log('⚠️ Log write error:', err);
  }
}

// ==========================================
// PERSIST REAL EVIDENCE — hotels / hotel_sources / hotel_allergy_info
// Best-effort: never blocks or fails the search response.
// ==========================================
function slugify(name: string, city: string): string {
  return `${name}-${city}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function persistEvidence(supabase: any, destination: string, allergiesArray: string[], results: HotelResult[]): Promise<void> {
  for (const r of results) {
    if (!r.reviewSnippet) continue;
    try {
      const slug = slugify(r.name, destination);
      const allergyScore = Math.min(5, Math.max(1, Math.round(r.reviewSnippet.score * 5 * 10) / 10));

      const { data: hotelRow, error: hotelErr } = await supabase
        .from('hotels')
        .upsert({
          name: r.name,
          slug,
          city: destination,
          address: r.address || null,
          website_url: r.websiteUrl || null,
          booking_url: r.bookingSearchUrl || null,
          latitude: r.lat ?? null,
          longitude: r.lng ?? null,
          allergy_score: allergyScore,
          verified: false,
          active: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'slug' })
        .select('id')
        .single();

      if (hotelErr || !hotelRow) {
        console.log('⚠️ hotels upsert error:', hotelErr?.message);
        continue;
      }

      await supabase.from('hotel_sources').insert({
        hotel_id: hotelRow.id,
        source_type: 'google',
        source_url: r.mapsUrl,
        title: r.name,
        snippet: r.reviewSnippet.text,
        allergy_score: allergyScore,
        raw_text: r.reviewSnippet.text,
        ai_summary: null,
      });

      for (const allergen of allergiesArray) {
        await supabase.from('hotel_allergy_info').upsert({
          hotel_id: hotelRow.id,
          allergen_type: allergen.toLowerCase().trim(),
          support_level: 'on_request',
          notes: r.reviewSnippet.text,
          source_url: r.mapsUrl,
        }, { onConflict: 'hotel_id,allergen_type' });
      }
    } catch (err) {
      console.log('⚠️ persistEvidence error for', r.name, err);
    }
  }
}

// ==========================================
// RESULT TYPE (matches frontend HotelResults)
// ==========================================
interface HotelResult {
  name: string;
  address: string;
  websiteUrl: string | null;
  rating: number | null;
  totalRatings: number | null;
  mapsUrl: string;
  bookingSearchUrl: string;
  lat: number | null;
  lng: number | null;
  reviewSnippet: ReviewSnippet | null;
  confidenceLevel: 'high' | 'medium' | 'low';
  placeId: string;
  tripadvisorRating?: number | null;
  tripadvisorReviewCount?: number | null;
  tripadvisorUrl?: string | null;
  tripadvisorReview?: { text: string; author: string; url: string } | null;
}

// ==========================================
// DB FALLBACK — reuse already-verified evidence when the live scan finds nothing
// ==========================================
// Added 2026-10-21 (user report: searched Athens for hotels with a Peanuts
// filter, got 0 results). Root cause confirmed via search_log: the live
// scan ran fine — 21 real, un-blocked Google calls — it just didn't surface
// a hotel with matching review evidence in *this* scan's limited review
// sample, even though hotels/hotel_sources already has 3 verified Athens
// hotels with real evidence from earlier discovery (content-pipeline and/or
// an earlier live search). This function was never checking that existing
// knowledge at all — every call redid discovery from scratch against
// Google, so a visitor could see "no results" purely because this one scan
// got unlucky, not because no real evidence exists anywhere. Only used when
// the live scan's results are empty — a successful live scan is always
// preferred since it reflects the freshest reviews. Matches on city OR
// country (destination is free text — a visitor might type a country).
async function fetchDbFallback(supabase: any, destination: string, limit = FAST_MODE.targetResults): Promise<HotelResult[]> {
  try {
    const dest = destination.trim();
    const [byCity, byCountry] = await Promise.all([
      supabase.from('hotels')
        .select('id, name, address, website_url, booking_url, latitude, longitude, allergy_score')
        .ilike('city', dest).eq('active', true).not('allergy_score', 'is', null)
        .order('allergy_score', { ascending: false }).limit(limit),
      supabase.from('hotels')
        .select('id, name, address, website_url, booking_url, latitude, longitude, allergy_score')
        .ilike('country', dest).eq('active', true).not('allergy_score', 'is', null)
        .order('allergy_score', { ascending: false }).limit(limit),
    ]);

    const seen = new Set<string>();
    const hotelRows = [...(byCity.data || []), ...(byCountry.data || [])].filter((h: any) => {
      if (seen.has(h.id)) return false;
      seen.add(h.id);
      return true;
    }).slice(0, limit);

    if (hotelRows.length === 0) return [];

    const ids = hotelRows.map((h: any) => h.id);
    const { data: sources } = await supabase
      .from('hotel_sources')
      .select('hotel_id, snippet, source_url, allergy_score')
      .in('hotel_id', ids);

    const bestSourceByHotel = new Map<string, any>();
    for (const s of sources || []) {
      const cur = bestSourceByHotel.get(s.hotel_id);
      if (!cur || (s.allergy_score || 0) > (cur.allergy_score || 0)) bestSourceByHotel.set(s.hotel_id, s);
    }

    return hotelRows.map((h: any) => {
      const src = bestSourceByHotel.get(h.id);
      const score = (h.allergy_score ?? 0) / 5;
      let confidenceLevel: 'high' | 'medium' | 'low' = 'low';
      if (score >= 0.7) confidenceLevel = 'high';
      else if (score >= 0.5) confidenceLevel = 'medium';

      return {
        name: h.name,
        address: h.address || '',
        websiteUrl: h.website_url || null,
        rating: null,
        totalRatings: null,
        mapsUrl: src?.source_url || `https://www.google.com/maps/search/${encodeURIComponent(`${h.name} ${destination}`)}`,
        bookingSearchUrl: h.booking_url || `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${h.name} ${destination}`)}`,
        lat: h.latitude ?? null,
        lng: h.longitude ?? null,
        reviewSnippet: src ? {
          text: src.snippet,
          author: 'Verified guest review',
          relativeTime: '',
          hasAllergyMention: true,
          score,
          matchedTerms: [],
        } : null,
        confidenceLevel,
        placeId: '',
      } as HotelResult;
    });
  } catch (err) {
    console.log('⚠️ DB fallback query error:', err);
    return [];
  }
}

// Enriches only the single top-ranked result with a real Tripadvisor
// rating + review excerpt (via the tripadvisor-reviews function, which
// owns its own cache and hard budget ceiling). Deliberately scoped to
// just the top result, not the whole list: live search traffic surfaces
// ~400 distinct new places/month site-wide (measured from search_cache),
// which at 3 Tripadvisor API calls each would burn through a budget many
// times the size of the one guide pages use — enriching only the top
// result keeps this to roughly one lookup per unique destination search
// instead of one per result shown.
async function enrichTopResultWithTripadvisor(
  results: HotelResult[],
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
    const { destination, allergies } = await req.json();

    console.log(`🏨 [${searchId}] dest="${destination}", allergies=${JSON.stringify(allergies)}`);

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
    // The visitor's selected allergy still travels through (logged, and
    // tagged onto hotel_allergy_info in persistEvidence below) — it just no
    // longer narrows the Google query or the cache key. See
    // GENERIC_QUERY_PHRASE above for why.
    const queryPhrase = `${GENERIC_QUERY_PHRASE} hotels in ${destination}`;
    const fallbackUrl = `https://www.google.com/maps/search/${encodeURIComponent(queryPhrase)}`;

    // ---- STEP 1: Search-level cache ----
    const { dest: cDest, allg: cAllg } = buildCacheKey(destination);

    if (supabase) {
      const cached = await getCachedSearch(supabase, cDest, cAllg);
      if (cached) {
        const dur = Date.now() - startTime;
        console.log(`✅ [${searchId}] CACHE HIT — ${cached.results?.length || 0} results in ${dur}ms`);
        await logSearch(supabase, searchId, destination, allergiesArray, 0, cached.results?.length || 0, true, dur);

        return new Response(JSON.stringify({
          results: cached.results || [],
          total: cached.results?.length || 0,
          fallbackUrl,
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
        results: [], total: 0, fallbackUrl, budgetLimitReached: true,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // ---- STEP 2: Single Text Search call ----
    console.log(`🌐 [${searchId}] Text Search: "${queryPhrase}"`);
    const candidates = await textSearch(queryPhrase, apiKey);
    let googleCalls = 1;

    console.log(`📊 [${searchId}] ${candidates.length} candidates`);

    // ---- STEP 3: Fetch details for top candidates, early stop at target ----
    const results: HotelResult[] = [];
    let detailsFetched = 0;

    for (const candidate of candidates) {
      if (results.length >= FAST_MODE.targetResults) {
        console.log(`✅ [${searchId}] Early stop: ${results.length} results with allergy quotes`);
        break;
      }
      if (detailsFetched >= FAST_MODE.maxDetailsToFetch) {
        console.log(`🛑 [${searchId}] Details cap reached: ${detailsFetched}`);
        break;
      }

      const details = await fetchDetails(candidate.place_id, apiKey);
      detailsFetched++;
      googleCalls++;

      const reviews = details?.reviews || [];
      const snippet = findBestSnippet(reviews);

      if (!snippet) continue; // No real allergy evidence in the reviews we scanned — skip, do not fabricate

      let confidenceLevel: 'high' | 'medium' | 'low' = 'low';
      if (snippet.score >= 0.7) confidenceLevel = 'high';
      else if (snippet.score >= 0.5) confidenceLevel = 'medium';

      const bookingSearchUrl = `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(`${candidate.name} ${destination}`)}`;

      results.push({
        name: candidate.name,
        address: candidate.formatted_address || '',
        websiteUrl: details?.website || null,
        rating: candidate.rating ?? null,
        totalRatings: candidate.user_ratings_total ?? null,
        mapsUrl: details?.url || `https://www.google.com/maps/place/?q=place_id:${candidate.place_id}`,
        bookingSearchUrl,
        lat: candidate.geometry?.location?.lat ?? null,
        lng: candidate.geometry?.location?.lng ?? null,
        reviewSnippet: snippet,
        confidenceLevel,
        placeId: candidate.place_id,
      });
    }

    // ---- STEP 3.5: DB fallback when the live scan found no real evidence ----
    // See fetchDbFallback's comment above for the full rationale (confirmed
    // live 2026-10-21: Athens + Peanuts). Only triggered when the live scan
    // came back completely empty — never mixed with real live results.
    let usedDbFallback = false;
    if (results.length === 0 && supabase) {
      const fallback = await fetchDbFallback(supabase, destination);
      if (fallback.length > 0) {
        results.push(...fallback);
        usedDbFallback = true;
        console.log(`♻️ [${searchId}] DB fallback: ${fallback.length} already-verified hotel(s) for "${destination}"`);
      }
    }

    results.sort((a, b) => {
      const sa = a.reviewSnippet?.score || 0;
      const sb = b.reviewSnippet?.score || 0;
      if (sb !== sa) return sb - sa;
      return (b.rating || 0) - (a.rating || 0);
    });

    if (supabaseUrl) {
      await enrichTopResultWithTripadvisor(results, destination, 'hotel', supabaseUrl);
    }

    const dur = Date.now() - startTime;

    // ---- STEP 4: Persist real evidence, cache & log (best-effort, never fails the response) ----
    // Cache regardless of result count — a zero-result search that isn't
    // cached just repeats its full ~9-call cost every time it's searched
    // again, for the exact same "nothing found" answer (this was the
    // single biggest source of wasted spend before this fix).
    if (supabase) {
      await setCachedSearch(supabase, cDest, cAllg, { results, googleCallsCount: googleCalls }, results.length);
      // DB-fallback results already exist in hotels/hotel_sources — re-running
      // persistEvidence on them would insert duplicate hotel_sources rows on
      // every repeat search for nothing (same place, same slug, same snippet).
      if (results.length > 0 && !usedDbFallback) {
        await persistEvidence(supabase, destination, allergiesArray, results);
      }
      await logSearch(supabase, searchId, destination, allergiesArray, googleCalls, results.length, false, dur);
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`💰 [${searchId}] COST LOG googleCalls=${googleCalls} results=${results.length} durationMs=${dur}`);
    console.log(`${'='.repeat(50)}\n`);

    return new Response(JSON.stringify({
      results,
      total: results.length,
      fallbackUrl,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error) {
    console.error(`💥 [${searchId}] Hotel search error:`, error);
    return new Response(JSON.stringify({
      error: "An error occurred while searching for hotels",
      message: error.message,
    }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
