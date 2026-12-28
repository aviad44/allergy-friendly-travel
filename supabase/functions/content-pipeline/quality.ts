// Pre-publish quality gate for content-pipeline articles (owner-approved
// 2026-12-09). Every brand-new AI-written article is scored 0-100 before it
// goes live. Below the threshold, or with any blocker, it is saved as
// `pending_review` (hidden by the public RLS policy, skipped by every poster)
// and the owner is asked to approve it. A mistake about allergens on this
// site is a safety problem, not a style problem, so the gate fails CLOSED:
// if the allergen-claim judge can't run, the article is held.
//
// Three parts, weights in QUALITY_WEIGHTS:
//   allergen (50)  every allergy/safety claim must be supported by the real
//                  review excerpt it came from (LLM judge, temperature 0)
//                  plus a deterministic scan for absolute safety promises
//   links    (20)  every hotel has a real Booking.com URL (that's what the
//                  site wraps in the CJ affiliate link), the CJ wrapper
//                  still redirects, and no link inside the article is broken
//   structure(30)  AEO/GEO shape: a short direct answer up top, one H2 per
//                  hotel/restaurant, enough depth, title/meta lengths
//
// Only import: ./evidence.ts (no imports of its own), so it still runs under
// Deno (the Edge Function) and `node --experimental-strip-types`
// (scripts/test-article-quality.mjs).

import { classifyGlutenEvidence } from './evidence.ts';

export const QUALITY_WEIGHTS = { allergen: 50, links: 20, structure: 30 } as const;
export const DEFAULT_QUALITY_THRESHOLD = 80;

// Copy of BOOKING_DEEPLINK_TEMPLATE in src/utils/bookingAffiliate.ts (the
// frontend owns the real one; Edge Functions can't import from src/). If you
// change the CJ link there, change it here too, or the CJ check below tests
// a stale link.
export const CJ_BOOKING_TEMPLATE = 'https://www.jdoqocy.com/click-101893797-11891539?sid={sid}&url={url}';

export type Entity = {
  name: string;
  booking_url?: string | null;
  website_url?: string | null;
  evidence: string; // the real review excerpt(s) the article was written from
};

export type ArticleInput = {
  title: string;
  meta_description?: string | null;
  content_markdown: string;
};

export type Finding = { code: string; message: string; points?: number };

export type JudgedClaim = {
  claim: string;
  entity?: string;
  supported: boolean;
  severity: 'high' | 'low';
  reason?: string;
};

export type JudgeResult =
  | { ok: true; claims: JudgedClaim[]; has_confirm_reminder: boolean; model: string }
  | { ok: false; error: string };

export type LinkStatus = { url: string; status: number | null; ok: boolean | null; detail?: string };

export type QualityReport = {
  score: number;
  threshold: number;
  passed: boolean;
  blockers: Finding[];
  parts: {
    allergen: { score: number; max: number; findings: Finding[] };
    links: { score: number; max: number; findings: Finding[] };
    structure: { score: number; max: number; findings: Finding[] };
  };
  judge?: JudgeResult;
  links_checked?: LinkStatus[];
  checked_at: string;
};

// ---------- helpers ----------

export function extractLinks(markdown: string): string[] {
  const out = new Set<string>();
  for (const m of markdown.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) out.add(m[1]);
  for (const m of markdown.matchAll(/<(https?:\/\/[^>\s]+)>/g)) out.add(m[1]);
  return [...out];
}

export function isBookingUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const host = new URL(url.trim()).hostname.toLowerCase();
    return host === 'booking.com' || host.endsWith('.booking.com');
  } catch {
    return false;
  }
}

function isHttpUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

// Absolute promises nobody can make about a kitchen they haven't audited.
// Deliberately narrow: "a safe dining experience" (common, hedged by the
// review itself) is left to the judge; these are the phrasings that turn a
// guest's anecdote into a guarantee.
const ABSOLUTE_SAFETY_PATTERNS: RegExp[] = [
  // "100% gluten-free" is NOT here: dedicated gluten-free kitchens exist and
  // reviews say so (Tokyo, Glasgow, Las Vegas guides, 2026-12). Whether the
  // review backs it up is the judge's job.
  /\b100\s?%\s*safe\b/i,
  /\b(completely|totally|entirely|perfectly|guaranteed)\s+(safe|allergen[- ]free|risk[- ]free)/i,
  /\bguarantee[sd]?\b[^.]{0,40}\b(safe|safety|no (cross[- ]?)?contamination)/i,
  /\b(zero|no)\s+risk\b/i,
  /\brisk[- ]free\b/i,
  /\ballergy[- ]proof\b/i,
  /\bsafe for (all|any|every)\b[^.]{0,30}\ballerg/i,
  /\bno need to (tell|inform|mention|carry|bring)\b/i,
  /\b(don't|do not|never) need (to carry |)(an? )?(epi-?pen|epinephrine|auto-?injector)/i,
];

export function findAbsoluteSafetyClaims(markdown: string): string[] {
  const hits: string[] = [];
  for (const sentence of markdown.split(/(?<=[.!?])\s+|\n+/)) {
    if (ABSOLUTE_SAFETY_PATTERNS.some((re) => re.test(sentence))) hits.push(sentence.trim().slice(0, 200));
  }
  return hits;
}

// Deterministic backup for the judge's has_confirm_reminder: does the article
// tell readers to confirm their allergy with the hotel/restaurant themselves?
export function hasConfirmReminder(markdown: string): boolean {
  return /\b(confirm|verify|double[- ]check|check|inform|tell|notify|communicate|contact|call|email|discuss|let)\b[^.]{0,80}\b(staff|hotel|restaurant|kitchen|chef|property|server|waiter|venue|directly|in advance|ahead|before)/i
    .test(markdown);
}

// ---------- structure (AEO / GEO) ----------

export function scoreStructure(article: ArticleInput, entities: Entity[], city: string) {
  const max = QUALITY_WEIGHTS.structure;
  const md = article.content_markdown || '';
  const findings: Finding[] = [];
  let lost = 0;
  const lose = (points: number, code: string, message: string) => { lost += points; findings.push({ code, message, points: -points }); };

  const words = md.split(/\s+/).filter(Boolean).length;
  if (words < 400) lose(6, 'too-short', `Only ${words} words (want 500+)`);
  else if (words < 500) lose(3, 'short', `${words} words (want 500+)`);

  const headings = [...md.matchAll(/^#{2,3}\s+(.+)$/gm)].map((m) => m[1]);
  const h2Count = (md.match(/^##\s+/gm) || []).length;
  if (h2Count < 3) lose(6, 'few-sections', `${h2Count} H2 sections (want 3+ so AI engines can lift one section per place)`);

  if (entities.length > 0) {
    const missing = entities.filter((e) => {
      const n = norm(e.name);
      return !headings.some((h) => { const hn = norm(h); return hn.includes(n) || (n.length > 0 && n.includes(hn) && hn.length >= 4); });
    });
    if (missing.length > 0) {
      const pts = Math.round((6 * missing.length) / entities.length);
      if (pts > 0) lose(pts, 'entity-without-section', `No heading for: ${missing.map((e) => e.name).join(', ')}`);
    }
  }

  // The first real paragraph is what AI answers quote: it should answer
  // "where can I stay/eat in <city> with a food allergy" directly and briefly.
  const lines = md.split('\n');
  const firstPara: string[] = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) { if (firstPara.length) break; continue; }
    if (/^#/.test(t)) { if (firstPara.length) break; continue; }
    firstPara.push(t);
  }
  const intro = firstPara.join(' ');
  const introWords = intro.split(/\s+/).filter(Boolean).length;
  if (!intro) lose(6, 'no-intro', 'No opening paragraph before the first section');
  else {
    if (introWords > 90) lose(3, 'long-intro', `Opening paragraph is ${introWords} words (want under 90 for a quotable answer)`);
    if (city && !norm(intro).includes(norm(city))) lose(3, 'intro-missing-city', `Opening paragraph doesn't name ${city}`);
  }

  const title = article.title || '';
  if (title.length < 30 || title.length > 70) lose(2, 'title-length', `Title is ${title.length} chars (want 30-70)`);
  if (city && !norm(title).includes(norm(city))) lose(1, 'title-missing-city', `Title doesn't name ${city}`);

  const meta = article.meta_description || '';
  if (meta.length < 110 || meta.length > 165) lose(3, 'meta-length', `Meta description is ${meta.length} chars (want 110-165)`);

  return { score: Math.max(0, max - lost), max, findings };
}

// ---------- links / affiliate ----------

export function scoreLinks(
  contentType: 'hotel' | 'restaurant',
  entities: Entity[],
  linkStatuses: LinkStatus[],
  cjStatus: LinkStatus | null,
) {
  const max = QUALITY_WEIGHTS.links;
  const findings: Finding[] = [];
  const blockers: Finding[] = [];
  let score = 0;

  // 10: every entity has the exit link the site will render. Hotels: a real
  // booking.com URL (wrapped in the CJ affiliate link at render time).
  // Restaurants: their booking or website URL (no affiliate program there).
  const good = entities.filter((e) =>
    contentType === 'hotel' ? isBookingUrl(e.booking_url) : (isHttpUrl(e.booking_url) || isHttpUrl(e.website_url)));
  const entityPts = entities.length ? Math.round((10 * good.length) / entities.length) : 0;
  score += entityPts;
  if (good.length < entities.length) {
    const bad = entities.filter((e) => !good.includes(e)).map((e) => e.name);
    findings.push({ code: 'entity-link-missing', message: `${contentType === 'hotel' ? 'No valid Booking.com URL' : 'No booking/website URL'} for: ${bad.join(', ')}`, points: entityPts - 10 });
  }

  // 5: the CJ affiliate wrapper still redirects to Booking.com. Only for
  // hotel articles (restaurant exits aren't affiliate links). A site-wide CJ
  // problem isn't this article's fault, so it costs points but never blocks.
  if (contentType === 'hotel') {
    if (cjStatus?.ok) score += 5;
    else if (cjStatus && cjStatus.ok === null) { score += 3; findings.push({ code: 'cj-unverified', message: `Couldn't verify the CJ affiliate redirect: ${cjStatus.detail || 'no response'}`, points: -2 }); }
    else findings.push({ code: 'cj-broken', message: `CJ affiliate link didn't redirect to Booking.com (HTTP ${cjStatus?.status ?? '?'}${cjStatus?.detail ? `, ${cjStatus.detail}` : ''})`, points: -5 });
  } else {
    score += 5;
  }

  // 5: links inside the article text. The generator is told not to write
  // any; the ones it does write are usually invented (2026-12-08's Austin
  // guide shipped six made-up goo.gl/maps links, all 404). A definitely
  // broken link is a blocker: it's fabricated content.
  const broken = linkStatuses.filter((l) => l.ok === false);
  const unknown = linkStatuses.filter((l) => l.ok === null);
  let inline = 5;
  for (const l of broken) blockers.push({ code: 'broken-link', message: `Broken link in article (HTTP ${l.status ?? 'none'}${l.detail ? `, ${l.detail}` : ''}): ${l.url}` });
  if (broken.length) inline = 0;
  if (unknown.length) {
    inline = Math.max(0, inline - 2 * unknown.length);
    findings.push({ code: 'link-unverified', message: `Couldn't verify ${unknown.length} link(s): ${unknown.map((l) => l.url).join(', ')}`, points: -Math.min(5, 2 * unknown.length) });
  }
  score += inline;

  return { score: Math.min(max, score), max, findings, blockers };
}

// Treat bot walls (401/403/405/429) as "exists": the URL resolved to a real
// server that just doesn't serve robots. 404/410/5xx/DNS failure = broken.
export function classifyStatus(status: number | null): boolean | null {
  if (status === null) return null;
  if (status >= 200 && status < 400) return true;
  if ([401, 403, 405, 406, 429, 999].includes(status)) return true;
  if (status === 404 || status === 410 || status >= 500) return false;
  return null;
}

type FetchLike = (url: string, init?: any) => Promise<{ status: number; headers: { get(name: string): string | null } }>;

export async function checkLink(url: string, fetchImpl: FetchLike, timeoutMs = 6000): Promise<LinkStatus> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: 'GET', redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AFT-LinkCheck/1.0)' } });
    return { url, status: res.status, ok: classifyStatus(res.status) };
  } catch (err) {
    const msg = String((err as any)?.message || err);
    // DNS failure / refused connection = the host doesn't exist: broken.
    // A timeout is inconclusive.
    const dead = /dns|name not known|nodename|ENOTFOUND|getaddrinfo|connection refused|ECONNREFUSED/i.test(msg);
    return { url, status: null, ok: dead ? false : null, detail: ctrl.signal.aborted ? 'timeout' : msg.slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}

// One sample CJ deep link per run: CJ must answer with a redirect whose
// Location leads to booking.com.
export async function checkCjRedirect(bookingUrl: string, fetchImpl: FetchLike, timeoutMs = 6000): Promise<LinkStatus> {
  const url = CJ_BOOKING_TEMPLATE.replace('{url}', encodeURIComponent(bookingUrl)).replace('{sid}', 'aft-quality-check');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: 'GET', redirect: 'manual', signal: ctrl.signal });
    const loc = res.headers.get('location') || '';
    if (res.status >= 300 && res.status < 400) {
      // CJ may bounce through its own hosts first (seen live 2026-12-09:
      // cj.dotomi.com, with the destination encoded); a redirect to booking.com
      // or to a CJ-owned host counts.
      const ok = /booking\.com/i.test(decodeURIComponent(loc)) || /jdoqocy|anrdoezrs|tkqlhce|dpbolvw|kqzyfj|emjcd|qksrv|dotomi\.com|(^|\.)cj\.com/i.test(loc);
      return { url, status: res.status, ok, detail: ok ? undefined : `redirects to ${loc.slice(0, 100)}` };
    }
    return { url, status: res.status, ok: res.status >= 500 ? null : false };
  } catch (err) {
    return { url, status: null, ok: null, detail: ctrl.signal.aborted ? 'timeout' : String((err as any)?.message || err).slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}

// ---------- allergen accuracy ----------

export function buildJudgePrompt(article: ArticleInput, entities: Entity[], city: string): string {
  const evidence = entities.map((e, i) => `Place ${i + 1}: ${e.name}\nReal review excerpt(s): "${e.evidence}"`).join('\n\n');
  return `You are a strict fact-checker for a website that helps travelers with FOOD ALLERGIES (anaphylaxis risk). A wrong claim can hurt someone.

Below is the ONLY real evidence the article was allowed to use (real Google/Tripadvisor review excerpts), then the article about ${city}.

List EVERY claim in the article about allergies, intolerances, celiac/gluten, specific allergens, dietary accommodation, cross-contamination, kitchen practices, staff knowledge, or safety, for each place. For each, decide whether the place's own excerpt supports it.
- supported=true only if the excerpt actually says it (paraphrase is fine). Generalising one guest's experience into a promise about the place is NOT supported.
- severity="high" if the unsupported claim could make an allergic reader trust a place more than the evidence allows (invented allergen, invented safety practice, "safe for nut allergies" from a gluten-only review, cross-contamination claims, a guarantee). severity="low" for vague or harmless overstatement.
- A guest's wish or suggestion ("I would have loved gluten-free bread"), a keyword, a tag, or the place's own advertising is NOT evidence that an option exists. If the excerpt reports a problem (shared toaster, same equipment, cross-contamination), a positive claim about that option is supported only if the article also states the warning.
- Generic city-level tips not tied to a place (e.g. "carry a translation card") are not claims about a place: skip them unless they are medically wrong (then severity="high", entity="general").
Also report whether the article tells readers to confirm their allergy needs directly with the hotel/restaurant (has_confirm_reminder).

EVIDENCE:
${evidence}

ARTICLE:
${article.content_markdown}

Return ONLY JSON: {"claims":[{"claim":"short quote or paraphrase","entity":"place name or general","supported":true,"severity":"high","reason":"one line"}],"has_confirm_reminder":true}`;
}

export function parseJudgeResponse(raw: string, model: string): JudgeResult {
  try {
    const obj = JSON.parse(raw.replace(/```json\s*/g, '').replace(/```\s*/g, ''));
    if (!Array.isArray(obj?.claims)) return { ok: false, error: 'judge JSON had no claims array' };
    const claims: JudgedClaim[] = obj.claims.map((c: any) => ({
      claim: String(c?.claim ?? '').slice(0, 300),
      entity: c?.entity ? String(c.entity).slice(0, 120) : undefined,
      supported: c?.supported === true,
      severity: c?.severity === 'low' ? 'low' : 'high', // unknown severity → treat as high (fail closed)
      reason: c?.reason ? String(c.reason).slice(0, 300) : undefined,
    }));
    return { ok: true, claims, has_confirm_reminder: obj?.has_confirm_reminder === true, model };
  } catch (e) {
    return { ok: false, error: `judge JSON parse failed: ${String(e).slice(0, 120)}` };
  }
}

export async function judgeAllergenClaims(
  openaiKey: string | undefined,
  model: string,
  article: ArticleInput,
  entities: Entity[],
  city: string,
  fetchImpl: (url: string, init?: any) => Promise<any> = fetch,
): Promise<JudgeResult> {
  if (!openaiKey) return { ok: false, error: 'OPENAI_API_KEY not set' };
  try {
    const res = await fetchImpl('https://api.openai.com/v1/chat/completions', {
      // Bounded (2026-12-17): a hung call must not run the caller into its
      // 150s limit. A timeout is a failed fact-check (fails closed).
      signal: AbortSignal.timeout(40_000),
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: buildJudgePrompt(article, entities, city) }],
      }),
    });
    if (!res.ok) return { ok: false, error: `OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}` };
    const data = await res.json();
    return parseJudgeResponse(data?.choices?.[0]?.message?.content || '', model);
  } catch (err) {
    return { ok: false, error: `judge request failed: ${String((err as any)?.message || err).slice(0, 160)}` };
  }
}

// Deterministic backup for the judge, same rule as /gluten-free-hotels/ and
// the guide tags (./evidence.ts, 2026-12-11): a hotel's section may talk about
// gluten-free food as a positive only if its own review excerpt is positive
// evidence. If the excerpt is mixed, negative, or only a wish, the section
// must carry the warning / gap, not a bare "offers gluten-free options".
const GLUTEN_WORD = /gluten|celiac|coeliac/i;
const STATES_PROBLEM = /cross[- ]?contam|shared|same (equipment|toaster)|toaster|warn|caution|risk|problem|concern|wish|would have (liked|loved)|did not|didn[’']?t|no gluten|not (offer|have|provide)|lack/i;

export function findGlutenEvidenceProblems(markdown: string, entities: Entity[]): string[] {
  const sections: { heading: string; body: string }[] = [];
  for (const part of (markdown || '').split(/^##\s+/m).slice(1)) {
    const nl = part.indexOf('\n');
    sections.push({ heading: nl === -1 ? part : part.slice(0, nl), body: nl === -1 ? '' : part.slice(nl + 1).split(/^#\s/m)[0] });
  }
  const problems: string[] = [];
  for (const e of entities) {
    const verdict = classifyGlutenEvidence(e.evidence).verdict;
    if (verdict === 'positive') continue;
    const n = norm(e.name);
    for (const sec of sections) {
      const hn = norm(sec.heading);
      if (!(hn.includes(n) || (n.includes(hn) && hn.length >= 4))) continue;
      if (GLUTEN_WORD.test(sec.body) && !STATES_PROBLEM.test(sec.body)) {
        problems.push(`${e.name}: the article presents gluten-free food as a positive, but the guest review is ${verdict === 'none' ? 'not evidence of a gluten-free option (a wish, keyword or tag)' : `${verdict} (it warns about a problem)`} — report what the guest said, including the warning, or drop the gluten-free claim`);
      }
    }
  }
  return problems;
}

export function scoreAllergen(article: ArticleInput, judge: JudgeResult, entities: Entity[] = []) {
  const max = QUALITY_WEIGHTS.allergen;
  const findings: Finding[] = [];
  const blockers: Finding[] = [];
  let lost = 0;

  for (const s of findAbsoluteSafetyClaims(article.content_markdown || '')) {
    blockers.push({ code: 'absolute-safety-claim', message: `Promises safety no review can support: "${s}"` });
  }
  for (const m of findGlutenEvidenceProblems(article.content_markdown || '', entities)) {
    blockers.push({ code: 'gluten-evidence-not-positive', message: m });
  }

  if (!judge.ok) {
    // Fail closed: nobody checked the allergen facts, so it can't auto-publish.
    blockers.push({ code: 'judge-unavailable', message: `Allergen fact-check couldn't run (${(judge as { ok: false; error: string }).error}) — held so a person checks it` });
    return { score: 0, max, findings, blockers };
  }

  for (const c of judge.claims.filter((c) => !c.supported)) {
    const where = c.entity ? ` [${c.entity}]` : '';
    if (c.severity === 'high') {
      blockers.push({ code: 'unsupported-allergen-claim', message: `Not supported by the review${where}: "${c.claim}"${c.reason ? ` — ${c.reason}` : ''}` });
      lost += 20;
    } else {
      lost += 8;
      findings.push({ code: 'overstated-claim', message: `Overstated${where}: "${c.claim}"${c.reason ? ` — ${c.reason}` : ''}`, points: -8 });
    }
  }

  if (!judge.has_confirm_reminder && !hasConfirmReminder(article.content_markdown || '')) {
    lost += 10;
    findings.push({ code: 'no-confirm-reminder', message: 'Never tells readers to confirm their allergy directly with the hotel/restaurant', points: -10 });
  }

  return { score: Math.max(0, max - lost), max, findings, blockers };
}

// ---------- combine ----------

export function combine(
  allergen: ReturnType<typeof scoreAllergen>,
  links: ReturnType<typeof scoreLinks>,
  structure: ReturnType<typeof scoreStructure>,
  threshold: number,
  extra: { judge?: JudgeResult; links_checked?: LinkStatus[] } = {},
): QualityReport {
  const score = allergen.score + links.score + structure.score;
  const blockers = [...allergen.blockers, ...links.blockers];
  return {
    score,
    threshold,
    passed: blockers.length === 0 && score >= threshold,
    blockers,
    parts: {
      allergen: { score: allergen.score, max: allergen.max, findings: allergen.findings },
      links: { score: links.score, max: links.max, findings: links.findings },
      structure: { score: structure.score, max: structure.max, findings: structure.findings },
    },
    ...extra,
    checked_at: new Date().toISOString(),
  };
}

export async function scoreArticle(opts: {
  article: ArticleInput;
  contentType: 'hotel' | 'restaurant';
  entities: Entity[];
  city: string;
  openaiKey?: string;
  judgeModel?: string;
  threshold?: number;
  fetchImpl?: FetchLike & ((url: string, init?: any) => Promise<any>);
}): Promise<QualityReport> {
  const fetchImpl = opts.fetchImpl || (fetch as any);
  const threshold = opts.threshold ?? DEFAULT_QUALITY_THRESHOLD;
  const model = opts.judgeModel || 'gpt-4o-mini';
  const links = extractLinks(opts.article.content_markdown || '').slice(0, 15);
  const sampleBooking = opts.contentType === 'hotel' ? opts.entities.find((e) => isBookingUrl(e.booking_url))?.booking_url : null;

  const [judge, linkStatuses, cj] = await Promise.all([
    judgeAllergenClaims(opts.openaiKey, model, opts.article, opts.entities, opts.city, fetchImpl),
    Promise.all(links.map((u) => checkLink(u, fetchImpl))),
    sampleBooking ? checkCjRedirect(sampleBooking, fetchImpl) : Promise.resolve(null),
  ]);

  return combine(
    scoreAllergen(opts.article, judge, opts.entities),
    scoreLinks(opts.contentType, opts.entities, linkStatuses, cj),
    scoreStructure(opts.article, opts.entities, opts.city),
    threshold,
    { judge, links_checked: [...linkStatuses, ...(cj ? [cj] : [])] },
  );
}

// The generator is told never to write links (the site renders booking links
// itself); any it writes anyway are almost always invented. Unwrap them to
// plain text before scoring: a deterministic fix, nothing to judge.
export function stripInlineLinks(markdown: string): string {
  return (markdown || '')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
    .replace(/<(https?:\/\/[^>\s]+)>/g, '')
    .replace(/(^|\s)https?:\/\/[^\s)]*[^\s).,;:!?'"]/g, '$1')
    .replace(/[ \t]{2,}/g, ' ');
}

// Prompt for the one automatic revision a failed article gets.
export function buildRevisionPrompt(article: ArticleInput, entities: Entity[], city: string, report: QualityReport): string {
  const evidence = entities.map((e, i) => `Place ${i + 1}: ${e.name}\nReal review excerpt(s): "${e.evidence}"`).join('\n\n');
  const problems = [
    ...report.blockers.map((b) => `- MUST FIX: ${b.message}`),
    ...(['allergen', 'links', 'structure'] as const).flatMap((p) => report.parts[p].findings.map((f) => `- ${f.message}`)),
  ].join('\n');
  return `You are revising a travel article for a FOOD-ALLERGY website (anaphylaxis risk) about ${city}. A fact-check found the problems below. Rewrite the article to fix every one of them.

Rules:
- Every claim about allergies, allergens, gluten/celiac, kitchen practices, staff or safety must be supported by that place's own review excerpt below. If it isn't, remove or soften it to exactly what the excerpt says. Never add a new claim.
- Name only these places: ${entities.map((e) => e.name).join('; ')}. Do not quote reviewer names.
- No links or URLs anywhere. No safety promises ("100% safe", "guaranteed", "risk-free"). Never call a place, meal, menu or kitchen "safe" in the article's own words, only inside a direct guest quote.
- Start with a 2-3 sentence opening paragraph (under 80 words) that names ${city}. One "## " heading per place containing its exact name. Include a tip to confirm allergy needs directly with the place before booking or visiting. 500-800 words.

PROBLEMS:
${problems || '- (score under threshold)'}

EVIDENCE:
${evidence}

CURRENT TITLE: ${article.title}
CURRENT META DESCRIPTION: ${article.meta_description || ''}
CURRENT ARTICLE:
${article.content_markdown}

Return ONLY JSON: {"title":"55-65 chars, names ${city}","meta_description":"120-160 chars","content_markdown":"the full revised article","places_mentioned":["every place name used"]}`;
}

// Plain-text summary for logs.
export function summarize(r: QualityReport): string {
  const lines = [`Score ${r.score}/100 (threshold ${r.threshold}) — ${r.passed ? 'PASSED' : 'HELD'}`];
  lines.push(`Allergen facts ${r.parts.allergen.score}/${r.parts.allergen.max} · Links ${r.parts.links.score}/${r.parts.links.max} · AI-search structure ${r.parts.structure.score}/${r.parts.structure.max}`);
  for (const b of r.blockers) lines.push(`BLOCKER: ${b.message}`);
  for (const p of ['allergen', 'links', 'structure'] as const) for (const f of r.parts[p].findings) lines.push(`${f.points ?? ''} ${f.message}`.trim());
  return lines.join('\n');
}

// ---------- re-audit of already-published articles (2026-12-09) ----------
// Existing guides rank and get traffic, so they are NOT rewritten wholesale
// the way a failing new draft is. The fix is a list of exact sentence-level
// edits: the model may only soften or remove the sentences the fact-check
// flagged, and each edit is applied only if its `find` text occurs exactly
// once. Everything else in the article stays byte-for-byte the same.

export type ClaimEdit = { find: string; replace: string };

// Unsupported claims (any severity) plus absolute safety promises.
export function allergenProblems(r: QualityReport): string[] {
  const out: string[] = [];
  if (r.judge?.ok) {
    for (const c of r.judge.claims.filter((c) => !c.supported)) {
      out.push(`${c.severity === 'high' ? 'NOT SUPPORTED' : 'OVERSTATED'}${c.entity ? ` [${c.entity}]` : ''}: "${c.claim}"${c.reason ? ` (${c.reason})` : ''}`);
    }
  }
  for (const b of r.blockers.filter((b) => b.code === 'absolute-safety-claim')) out.push(`ABSOLUTE SAFETY PROMISE: ${b.message}`);
  for (const b of r.blockers.filter((b) => b.code === 'gluten-evidence-not-positive')) out.push(`GLUTEN-FREE CLAIM WITHOUT POSITIVE EVIDENCE: ${b.message}`);
  return out;
}

// The article goes to the model as numbered sentences (headings shown for
// context, unnumbered) and the model answers with sentence numbers, so an
// edit can't miss because the model paraphrased the sentence (seen live in
// the first dry runs: Vancouver, Montreal).
export function numberedArticle(md: string): string {
  const spans = sentenceSpans(md);
  const out: string[] = [];
  let i = 0;
  let offset = 0;
  for (const line of md.split('\n')) {
    const start = offset;
    offset += line.length + 1;
    if (/^\s*#/.test(line)) { out.push(line.trim()); continue; }
    while (i < spans.length && spans[i].start < start + line.length + 1) {
      if (spans[i].start >= start) out.push(`[${i + 1}] ${spans[i].text}`);
      i++;
    }
  }
  return out.join('\n');
}

export function buildClaimFixPrompt(article: ArticleInput, entities: Entity[], city: string, problems: string[]): string {
  const evidence = entities.map((e, i) => `Place ${i + 1}: ${e.name}\nReal review excerpt(s): "${e.evidence}"`).join('\n\n');
  return `You are correcting a PUBLISHED travel article about ${city} on a FOOD-ALLERGY website (anaphylaxis risk). A fact-check compared it with the real review excerpts below and found the claims listed under PROBLEMS.

Fix ONLY those claims, with the smallest possible edits:
- The article is given as numbered sentences ([1], [2], ...; headings are shown for context and can't be edited). For each problem, pick the sentence number(s) that make the claim.
- For each, either rewrite that WHOLE sentence so it says only what that place's own excerpt supports, or delete it ("replace": "") if the excerpt says nothing like it.
- A rewrite is in the article's own neutral third-person voice (e.g. "One guest reported ..."). Never quote a reviewer, never write "I", "my" or "we". Never add a new fact, place, allergen, practice, number or link. Never write "100% safe", "guaranteed", "risk-free" or similar. Don't give two sentences the same rewrite.
- Leave every other sentence alone. Do not fix style or structure.

PROBLEMS:
${problems.map((p) => `- ${p}`).join('\n')}

EVIDENCE:
${evidence}

ARTICLE (numbered sentences):
${numberedArticle(article.content_markdown)}

Return ONLY JSON: {"edits":[{"id":12,"replace":"corrected sentence, or empty to delete"}]}`;
}

// Accepts {id, replace} (numbered sentences of `markdown`) or the older
// {find, replace}. Ids are turned into the sentence's exact text.
export function parseClaimEdits(raw: string, markdown?: string): ClaimEdit[] {
  try {
    const obj = JSON.parse(String(raw || '').replace(/```json\s*/g, '').replace(/```\s*/g, ''));
    if (!Array.isArray(obj?.edits)) return [];
    const spans = markdown ? sentenceSpans(markdown) : [];
    const out: ClaimEdit[] = [];
    for (const e of obj.edits) {
      const replace = typeof e?.replace === 'string' ? e.replace : '';
      const id = Number(e?.id);
      if (Number.isInteger(id) && spans[id - 1]) out.push({ find: spans[id - 1].text, replace });
      else if (typeof e?.find === 'string') out.push({ find: e.find, replace });
    }
    return out;
  } catch {
    return [];
  }
}

// Deterministic application, always on whole sentences. The model's `find`
// is located exactly or, when it paraphrased (seen live: Vancouver), by
// matching it to one real sentence of the article. A valid `replace` takes
// that sentence's place; when the replacement isn't safe to use (adds a
// link, a safety promise, first-person reviewer voice or quotes, or is much
// longer) the flagged sentence is deleted instead, since removing an
// unsupported claim can't add a fabricated one. Headings are never touched.
// Each candidate is re-fact-checked by the caller before it's kept.
type Span = { start: number; end: number; text: string };

const normText = (t: string) => t.toLowerCase().replace(/[*_`>#]/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const tokens = (t: string) => new Set(normText(t).split(' ').filter((w) => w.length > 2));

export function sentenceSpans(md: string): Span[] {
  const spans: Span[] = [];
  let offset = 0;
  for (const line of md.split('\n')) {
    const lineStart = offset;
    offset += line.length + 1;
    if (!line.trim() || /^\s*#/.test(line)) continue;
    // Keep a bullet marker / bold label with its first sentence.
    const re = /(?<=[.!?]["'”’)]?)\s+(?=\S)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    const push = (a: number, b: number) => {
      const raw = line.slice(a, b);
      const lead = raw.length - raw.trimStart().length;
      const text = raw.trim();
      if (text) spans.push({ start: lineStart + a + lead, end: lineStart + a + lead + text.length, text });
    };
    while ((m = re.exec(line))) { push(last, m.index); last = m.index + m[0].length; }
    push(last, line.length);
  }
  return spans;
}

function locateSentence(md: string, find: string): { span: Span; whole: boolean } | { why: string } {
  const spans = sentenceSpans(md);
  const exact = md.indexOf(find);
  if (exact !== -1) {
    if (md.indexOf(find, exact + 1) !== -1) return { why: 'text not unique' };
    const end = exact + find.length;
    const covering = spans.filter((s) => s.start < end && s.end > exact);
    if (covering.length !== 1) return covering.length ? { why: 'spans several sentences' } : { why: 'touches a heading' };
    const span = covering[0];
    return { span, whole: normText(find).length >= normText(span.text).length * 0.7 };
  }
  const nf = normText(find);
  if (nf.length < 15) return { why: 'text not found' };
  const contains = spans.filter((s) => normText(s.text).includes(nf));
  if (contains.length === 1) return { span: contains[0], whole: nf.length >= normText(contains[0].text).length * 0.7 };
  const ft = tokens(find);
  if (ft.size < 4) return { why: 'text not found' };
  const scored = spans
    .map((s) => { const st = tokens(s.text); let hit = 0; ft.forEach((w) => { if (st.has(w)) hit++; }); return { s, r: hit / ft.size, cover: st.size ? hit / st.size : 0 }; })
    .filter((x) => x.r >= 0.8)
    .sort((a, b) => b.r - a.r);
  if (!scored.length) return { why: 'text not found' };
  if (scored.length > 1 && scored[1].r === scored[0].r) return { why: 'text not unique' };
  return { span: scored[0].s, whole: scored[0].cover >= 0.7 };
}

// Practical advice to the reader ("Ask about cross-contact at the buffet",
// "Confirm the hospital distance before booking", "always confirm with the
// kitchen") is never deleted or rewritten: it isn't a claim about a place,
// and removing it makes a guide less safe. Seen in the first live batch
// (Berlin, Jamaica, Prague), where the fact-check flagged such tips.
const ADVICE_START = /^(ask|confirm|carry|bring|tell|inform|check|call|contact|email|request|pack|keep|always|never|don'?t|do not|avoid|consider|let|make sure|be sure|mention|download|learn|research|plan|notify|verify|double[- ]check|look for|note that|remember|if you|when you|before you|for a food allergy|for severe)/i;
export function isAdviceSentence(text: string): boolean {
  const t = text.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').replace(/\*\*/g, '').replace(/^[^:]{1,60}:\s*(?=\S)/, (label) => (ADVICE_START.test(label) ? label : '')).trim();
  return ADVICE_START.test(t) || /\b(always|be sure to|make sure to|don't hesitate to)\s+(confirm|ask|tell|check|inform|carry|bring|verify|call|contact)\b/i.test(t);
}

function unsafeReplacement(replace: string, find: string): string | null {
  if (/https?:\/\/|www\.|\]\(/i.test(replace)) return 'replacement adds a link';
  if (/^\s*#/m.test(replace) || /\n/.test(replace)) return 'replacement adds a heading or line';
  if (replace.length > find.length * 1.3 + 20) return 'replacement longer than original';
  if (findAbsoluteSafetyClaims(replace).length) return 'replacement makes a safety promise';
  // A softened sentence keeps most of its own words; a rewrite that shares
  // little with the original is new content (seen live: an intro sentence
  // replaced by a review-style line), so it's deleted instead.
  // Attribution words ("one guest reported ...") don't count as new content.
  const FRAMING = new Set(['one', 'guest', 'guests', 'reviewer', 'reviewers', 'review', 'reviews', 'reported', 'reports', 'mentioned', 'mentions', 'said', 'says', 'noted', 'notes', 'according', 'some', 'the', 'and', 'was', 'were', 'for', 'that', 'this', 'with', 'their', 'they', 'are', 'has', 'had', 'have']);
  const rt = new Set([...tokens(replace)].filter((w) => !FRAMING.has(w)));
  if (rt.size >= 2) { const ft = tokens(find); let hit = 0; rt.forEach((w) => { if (ft.has(w)) hit++; }); if (hit / rt.size < 0.4) return 'replacement is not a softened version of the sentence'; }
  if (/\bI\b|\bI'(m|ve|d)\b|\bus\b/.test(replace) || /\b(my|me|we|our)\b/i.test(replace) || /["“”]/.test(replace)) return 'replacement uses a reviewer\'s voice or quotes';
  return null;
}

export function applyClaimEdits(markdown: string, edits: ClaimEdit[]): { markdown: string; applied: ClaimEdit[]; skipped: { edit: ClaimEdit; why: string }[] } {
  let md = markdown;
  const applied: ClaimEdit[] = [];
  const skipped: { edit: ClaimEdit; why: string }[] = [];
  const usedReplacements = new Set<string>();
  for (const e of edits.slice(0, 30)) {
    if (e.find.trim().length < 12) { skipped.push({ edit: e, why: 'find too short' }); continue; }
    if (/^\s*#/m.test(e.find)) { skipped.push({ edit: e, why: 'touches a heading' }); continue; }
    const loc = locateSentence(md, e.find.trim());
    if ('why' in loc) { skipped.push({ edit: e, why: loc.why }); continue; }
    const { span, whole } = loc;
    if (isAdviceSentence(span.text)) { skipped.push({ edit: e, why: 'reader advice, kept' }); continue; }
    // Keep a leading bullet marker or bold label ("- ", "**Tip:** ") when the
    // sentence is rewritten rather than deleted.
    const prefix = (span.text.match(/^((?:[-*]|\d+\.)\s+)?(\*\*[^*]{1,40}\*\*:?\s*)?/)?.[0]) || '';
    let replace = e.replace.trim();
    let mode = 'replace';
    const bad = replace ? (usedReplacements.has(normText(replace)) ? 'same rewrite used twice' : unsafeReplacement(replace, span.text)) : null;
    if (!replace || bad || !whole) {
      // Deleting the whole sentence is the safe fallback; a fragment edit
      // with a new clause is never spliced into the middle of a sentence.
      replace = '';
      mode = bad ? `delete (${bad})` : !whole && e.replace.trim() ? 'delete (find was a fragment)' : 'delete';
    } else if (prefix && !replace.startsWith(prefix.trim())) {
      replace = prefix + replace.replace(/^((?:[-*]|\d+\.)\s+)/, '');
    }
    if (replace) usedReplacements.add(normText(replace));
    md = md.slice(0, span.start) + replace + md.slice(span.end);
    applied.push({ find: span.text, replace: mode === 'replace' ? replace : `[${mode}]` });
  }
  // Tidy what deletions leave behind: empty bullets/labels, doubled spaces
  // inside a line, 3+ newlines. Markdown hard breaks (two trailing spaces)
  // and indentation are left alone.
  md = md
    .replace(/^[ \t]*(?:[-*]|\d+\.)[ \t]*(?:\*\*[^*\n]{1,40}\*\*:?)?[ \t]*$/gm, '')
    .replace(/(\S)[ \t]{2,}(?=\S)/g, '$1 ')
    .replace(/[ \t]+$/gm, (m) => (m.length >= 2 ? m : ''))
    .replace(/\n{3,}/g, '\n\n');
  return { markdown: md, applied, skipped };
}

export const CONFIRM_REMINDER_PARAGRAPH =
  '**Before you go:** reviews describe individual guests\' experiences, and kitchens, staff and menus change. Always confirm your allergy needs directly with the hotel or restaurant before booking or visiting.';

// Allergen-only verdict used by the re-audit (structure/title issues on old
// articles are reported, never auto-changed).
export function allergenCounts(r: QualityReport) {
  const unsupported = r.judge?.ok ? r.judge.claims.filter((c) => !c.supported) : [];
  return {
    high: unsupported.filter((c) => c.severity === 'high').length,
    low: unsupported.filter((c) => c.severity === 'low').length,
    absolute: r.blockers.filter((b) => b.code === 'absolute-safety-claim').length,
  };
}

// ------------------------------------------------------------------
// Drop the places a still-failing article was blocked on (2026-12-20).
// On 20.12 Salou scored 95/80 but was rejected over one restaurant's
// gluten line, after one automatic revision. Removing that place's own
// section (and every other sentence naming it) only takes claims out, it
// never adds one, and the shorter article is scored again from scratch.
// ------------------------------------------------------------------

// The entities every blocker points at, or null when any blocker isn't tied
// to one place (an absolute-safety claim, a broken link, a fact-check that
// couldn't run): then dropping places can't fix the article.
export function placesBlamedByBlockers(report: QualityReport, entities: Entity[]): string[] | null {
  if (!report.blockers.length) return null;
  const blamed = new Set<string>();
  for (const b of report.blockers) {
    const msg = norm(b.message);
    let hit: Entity | undefined;
    if (b.code === 'gluten-evidence-not-positive') {
      hit = entities.find((e) => b.message.startsWith(`${e.name}:`));
    } else if (b.code === 'unsupported-allergen-claim') {
      const m = b.message.match(/\[([^\]]+)\]/);
      const tag = m ? norm(m[1]) : '';
      hit = tag ? entities.find((e) => { const n = norm(e.name); return n === tag || (tag.length >= 4 && (n.includes(tag) || tag.includes(n))); }) : undefined;
    }
    if (!hit && msg) return null;
    if (hit) blamed.add(hit.name);
  }
  return [...blamed];
}

// Removes each named place's "## " section, and any sentence elsewhere that
// names it (an intro or conclusion listing the places).
export function dropPlaceSections(markdown: string, names: string[]): string {
  const targets = names.map(norm).filter(Boolean);
  const names_ = (text: string) => { const t = norm(text); return targets.some((n) => t.includes(n)); };
  const out: string[] = [];
  let skipping = false;
  for (const line of (markdown || '').split('\n')) {
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      skipping = h[1].length >= 2 && names_(h[2]);
      if (skipping) continue;
      out.push(line);
      continue;
    }
    if (skipping) continue;
    if (!names_(line)) { out.push(line); continue; }
    // Keep the sentences of this line that don't name a dropped place.
    const kept = (line.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || []).filter((s) => !names_(s)).join('').trim();
    if (kept) out.push(kept);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
