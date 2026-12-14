# SEO + AEO/GEO knowledge file: allergy-friendly travel

Niche reference for the SEO + GEO agent (`seo-geo-agent` Edge Function and
`.claude/agents/seo-geo-agent.md`) and for anyone changing page templates or
the content pipeline. Written 2026-12-09 from the sources listed at the end.
Search guidance moves fast: re-check anything dated before acting on it.

## 1. What this niche is, in search terms

- **YMYL-adjacent.** A wrong "safe for nut allergy" claim can hurt someone.
  Google holds health-type topics to "an even higher bar for showing
  supporting information from reliable and trustworthy sources" in AI
  Overviews. In healthcare, AI Overview citations overlap with organic top-10
  results more than in most verticals (~24% vs ~17% across all industries),
  so classic ranking work still pays off for AI visibility here.
- **Our unique asset is evidence nobody else packages:** real guest review
  excerpts that mention a specific allergen, tied to a named hotel or
  restaurant in a named city. Google's AI guide asks for "a unique point of
  view"; for us that is the evidence plus the methodology, not more prose.
- **Query shapes that bring traffic** (Search Console, last 35 days, top
  pages by impressions): tools (`/allergy-translation-card/`, 1.2k
  impressions, best CTR), travel rules (`/destinations/flying-with-epipens/`,
  932), hubs (`/destinations/`, `/destinations/hotel-chains/`), then
  city + allergen guides (Athens, Cancun, San Francisco, Rome, Vienna). City
  guides sit around positions 5 to 14: many are one push from page one.
- Typical phrasing to answer directly: "allergy friendly hotels in {city}",
  "gluten free restaurants {city}", "celiac {city}", "nut allergy {city}
  restaurants", "flying with epipen {airline/country}", "allergy card in
  {language}", "all inclusive resort food allergy".

## 2. What actually moves AI-search visibility (and what doesn't)

Confirmed by Google's own AI-features guide (2026):
- No special schema, no special AI file and no special writing style is
  required for AI Overviews/AI Mode. The page must be indexed and eligible for
  a snippet. Normal SEO is the foundation.
- `llms.txt` "will neither harm nor help" in Google Search. Keep ours because
  other engines and agents read it and it costs nothing (build-time,
  `scripts/llms-txt.mjs`), but never report it as a ranking factor.
- Don't chunk content artificially or mass-produce pages to win AI answers
  (that is scaled-content abuse).

What does help, across engines:
- **Content in static HTML.** GPTBot, ClaudeBot, PerplexityBot and most AI
  fetchers don't run JavaScript. Our prerender is what makes us visible at
  all; `no-static-content` is the most important GEO check we run.
- **Crawler access, by purpose** (OpenAI's crawler docs, 2026):
  `OAI-SearchBot` = ChatGPT search results (respects robots.txt; blocking it
  removes us from ChatGPT answers), `GPTBot` = training only,
  `ChatGPT-User` = user-triggered fetch (robots.txt may not apply). A training
  opt-out is not a search opt-out. Our policy: allow all of them.
- **Answer-first structure.** One short paragraph (1-2 sentences, under ~50
  words) right under the H1 that names the city and answers the question,
  without listing every venue; one H2 per venue with its exact name;
  lists/tables for comparisons. The site renders a data-only one-line quick
  answer (count + city, plain body text, no box, no name list) on every guide
  (`src/components/QuickAnswer.tsx`) and the pipeline prompt asks for a short
  answer-first opener. The owner found the old boxed version with five names
  too long on mobile (2026-12-14).
- **Visible trust signals:** byline with a machine-readable `<time>`,
  methodology statement, outbound links to primary sources on news/rules
  pages, the "confirm with the venue" caveat.
- **Freshness, truthfully.** Update `dateModified` only when the evidence or
  facts changed.

## 3. Structured data rules for this site

| Page | Markup | Notes |
| --- | --- | --- |
| Home | `Organization`, `WebSite` | |
| Every page | `BreadcrumbList` | trailing-slash URLs |
| Hotel/restaurant guide | `Article` (+ `about` City/TouristDestination), `ItemList` of `LodgingBusiness` / `Restaurant` (name + address) | **no** `Review`/`AggregateRating` |
| Hand-curated city page | `TouristDestination` | only for real places in `destinations-list.ts` |
| Guide with a visible FAQ section | `FAQPage` built from that section | never for hidden Q&A |
| News | `NewsArticle` with dates, author, sources | |

Why no review markup: Google's review-snippet guidelines say "Don't aggregate
reviews or ratings from other websites", our excerpts come from Google and
Tripadvisor, and the old builder filled in a 5-star `ratingValue` when no
rating existed, which is fabrication. LocalBusiness self-serving reviews are
also ineligible for stars. FAQ rich results stopped showing in Google on
2026-05-07; FAQPage markup is still valid and harmless, so keep it where a
real FAQ is visible.

## 4. Writing rules for allergen content (AEO-safe and policy-safe)

- Report what the guest said, attributed ("a guest with celiac disease
  wrote..."). Never upgrade "had gluten-free options" into "celiac-safe".
- Never promise safety: no "100% safe", "guaranteed", "allergen-free
  kitchen" unless the venue itself says so and we link it.
- Name allergens explicitly (gluten/celiac, peanuts, tree nuts, dairy, egg,
  soy, sesame, shellfish, fish). These are the entities AI engines match.
- Every guide ends with "confirm directly with the hotel/restaurant".
- Medical guidance (epinephrine, reactions) links to a primary source
  (FAA/DOT/airline policy pages, national health services); we don't give
  medical advice in our own words.

## 5. Daily/weekly checks the agent runs (summary)

Page level (`supabase/functions/seo-geo-agent/analyze.ts`): indexability
(noindex/none), title/description, exactly one self-referencing trailing-slash
canonical, H1, static word count, internal links, JSON-LD validity and
required Article fields, **markup matches visible facts** (no third-party
review markup, FAQ questions visible, headline matches H1, sane dates,
Restaurant vs LodgingBusiness), visible `<time>`, answer-first intro length,
question headings, outbound citations, stale content (>12 months).
Site level: robots.txt access for each search/AI crawler, sitemap
(trailing slash, host, lastmod validity/future/uniform, duplicates, size),
llms.txt (format, trailing slash, matches sitemap).

The codex-seo checks we adopted came from its evidence discipline:
markup must match visible facts, one canonical, `none` = `noindex`,
sitemap host/lastmod validation, crawler purposes kept separate, and
"readiness is not citation". We did not adopt its scoring or packaging, and
we don't run its scripts.

## 6. Measuring AI visibility honestly

- No engine gives us citation data by API. Proxies: GA4 referrals from
  `chatgpt.com`, `perplexity.ai`, `copilot.microsoft.com`,
  `gemini.google.com`, `claude.ai`; Bing Webmaster Tools AI Performance
  (user action); manual spot-checks of fixed prompts.
- When spot-checking, record engine, exact prompt, locale, date and the URLs
  cited. Don't present a readiness score as a citation rate.

## Sources

- Google, "Optimizing your website for generative AI features on Google
  Search": https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- Google, review snippet guidelines:
  https://developers.google.com/search/docs/appearance/structured-data/review-snippet
- OpenAI, overview of OpenAI crawlers: https://developers.openai.com/api/docs/bots
- Search Engine Journal, Google drops FAQ rich results (2026):
  https://www.searchenginejournal.com/google-drops-faq-rich-results-from-search/574429/
- Search Engine Land, AI Overviews and YMYL:
  https://searchengineland.com/guide/ai-overviews-ymyl
- codex-seo (reference only, MIT): https://github.com/AgriciDaniel/codex-seo
  (`references/search-ai-agentic.md`, `technical-checks.md`,
  `schema-decisions.md`, `content-review.md`)
