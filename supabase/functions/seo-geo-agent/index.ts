import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  SITE_URL, auditPageHtml, auditRobots, auditSitemap, auditLlmsTxt, parseSitemap,
  findDuplicates, rankFixes, type PageAudit, type Issue,
} from "./analyze.ts";
import { getGscAccessToken, inspectUrl, listSitemaps, type Inspection, type SitemapStatus } from "./gsc.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// SEO + GEO agent, one step of the Site Agent (site-agent.yml). Two modes:
//  - daily  (after the day's publish): audit the site-level files and the
//    articles published/updated in the last `days`, follow every article from
//    "published" to "indexed" with the read-only URL Inspection API
//    (seo_index_status), and ping IndexNow for the new/updated URLs.
//  - weekly (Monday reports run, after gsc-report): the full crawl below,
//    ranked by real Search Console impressions, plus a re-check of pages that
//    were indexed longest ago so a page dropping out of Google is noticed.
// Every run's full JSON goes to seo_audit_runs; pipeline_log gets a one-line
// summary (run_type seo_geo_daily / seo_geo_audit).
//
// Report-only by design, same posture as gsc-report:
//  - crawls ONLY our own public site (no paid APIs → zero impact on the
//    Google Places / Tripadvisor cost ceilings in CLAUDE.md);
//  - never writes to seo_articles or changes live content (the
//    no-fabrication policy: it reports problems, a human/PR fixes them);
//  - the one outward action, IndexNow (tells Bing/Yandex/others which URLs
//    changed), is OFF unless the caller asks for it AND INDEXNOW_KEY is
//    configured AND the key file is verifiably served from our own domain.
// Findings are ranked by real Search Console impressions (from the
// seo_search_console_snapshots table gsc-report fills) so the first item is
// the fix that sits on the most actual traffic.

const UA = 'AllergyFreeTravel-SEO-Agent/1.0 (+https://www.allergy-free-travel.com/)';
const DEFAULT_MAX_PAGES = 40;   // 150s Edge Function idle limit — keep the crawl bounded
const CONCURRENCY = 6;
const FETCH_TIMEOUT_MS = 12_000;

async function fetchText(url: string, redirect: RequestRedirect = 'follow'): Promise<{ status: number; text: string; location?: string }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html,*/*' }, redirect, signal: ctrl.signal });
    return { status: res.status, text: await res.text(), location: res.headers.get('location') || undefined };
  } finally {
    clearTimeout(t);
  }
}

async function auditPage(url: string): Promise<PageAudit> {
  try {
    // redirect:'manual' on purpose — a sitemap URL that redirects is itself
    // a defect (the exact 2026-09-07 canonical/redirect bug in CHANGELOG.md).
    const res = await fetchText(url, 'manual');
    if (res.status >= 300 && res.status < 400) {
      return { url, status: res.status, score: 0, stats: null, issues: [{ severity: 'critical', code: 'sitemap-url-redirects', engine: 'all', message: `Sitemap URL returns ${res.status} → ${res.location}. Sitemap/canonical URLs must resolve with 200.` }] };
    }
    if (res.status !== 200) {
      return { url, status: res.status, score: 0, stats: null, issues: [{ severity: 'critical', code: 'http-error', engine: 'all', message: `HTTP ${res.status}.` }] };
    }
    return auditPageHtml(url, res.text, res.status);
  } catch (err) {
    return { url, status: 0, score: 0, stats: null, issues: [{ severity: 'critical', code: 'fetch-failed', engine: 'all', message: `Fetch failed: ${err instanceof Error ? err.message : String(err)}` }] };
  }
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

// IndexNow: public protocol (Bing, Yandex, Naver, Seznam…). The key is NOT
// a secret by design — it must be publicly served at keyLocation so the
// engine can verify we own the host. We verify that ourselves first and
// skip (rather than fail) if it isn't set up yet.
async function submitIndexNow(urls: string[]): Promise<{ status: string; submitted: number; detail?: string }> {
  const key = Deno.env.get('INDEXNOW_KEY');
  if (!key) return { status: 'skipped', submitted: 0, detail: 'INDEXNOW_KEY secret not set' };
  const keyLocation = `${SITE_URL}/${key}.txt`;
  try {
    const check = await fetchText(keyLocation);
    if (check.status !== 200 || check.text.trim() !== key) {
      return { status: 'skipped', submitted: 0, detail: `key file at ${keyLocation} not served correctly (HTTP ${check.status}) — deploy public/${key}.txt first` };
    }
  } catch (err) {
    return { status: 'skipped', submitted: 0, detail: `key file check failed: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (urls.length === 0) return { status: 'skipped', submitted: 0, detail: 'no URLs changed in the window' };
  const res = await fetch('https://api.indexnow.org/IndexNow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(SITE_URL).host, key, keyLocation, urlList: urls.slice(0, 100) }),
  });
  // 200/202 = accepted. Anything else is reported, never retried blindly.
  return res.status === 200 || res.status === 202
    ? { status: 'submitted', submitted: Math.min(urls.length, 100) }
    : { status: 'failed', submitted: 0, detail: `IndexNow HTTP ${res.status}` };
}


// Follows each published article until Google reports it indexed, using the
// read-only URL Inspection API (quota: 2,000 inspections/day per property;
// we use at most ~80). Already-indexed pages are skipped, except the weekly
// run re-checks the ones checked longest ago to catch pages dropping out.
// Missing credentials make this "skipped", never a failed run.
//
// Order (fixed 2026-12-12): never-inspected articles first, then the ones
// inspected longest ago. It used to be "newest published first, max 25", and
// the ~50 known not-indexed guides (re-inspected every day) filled those 25
// slots, so 43 of 158 published guides had never been inspected at all.
// deno-lint-ignore no-explicit-any
async function trackIndexing(supabase: any, articles: { url: string; publishedAt: string | null }[], mode: 'daily' | 'weekly') {
  const empty = { status: '', inspected: 0, indexed: 0, notIndexed: [] as Inspection[], slowToIndex: [] as { url: string; days: number; coverageState?: string }[], dropped: [] as string[], newlyIndexed: [] as string[], neverInspected: 0 };
  const creds = Deno.env.get('GOOGLE_SEARCH_CONSOLE_CREDENTIALS');
  if (!creds) return { ...empty, status: 'skipped (GOOGLE_SEARCH_CONSOLE_CREDENTIALS not set)' };

  const { data: rows } = await supabase.from('seo_index_status').select('url, verdict, first_indexed_at, last_checked_at').limit(5000);
  const known = new Map<string, { verdict: string; first_indexed_at: string | null; last_checked_at: string }>();
  for (const r of rows || []) known.set(r.url, r);

  const recentlyChecked = (u: string) => {
    const k = known.get(u);
    return !!k && Date.now() - new Date(k.last_checked_at).getTime() < 20 * 3_600_000;
  };
  const neverInspected = articles.filter((a) => !known.has(a.url));
  const notYetIndexed = articles
    .filter((a) => known.get(a.url)?.verdict !== 'PASS' && !recentlyChecked(a.url))
    .sort((a, b) => {
      const ka = known.get(a.url), kb = known.get(b.url);
      if (!ka !== !kb) return ka ? 1 : -1;                              // never inspected first
      if (ka && kb) return ka.last_checked_at.localeCompare(kb.last_checked_at); // then oldest check
      return (b.publishedAt || '').localeCompare(a.publishedAt || '');  // newest among the new
    })
    .slice(0, mode === 'daily' ? 50 : 60);
  const recheck = mode === 'weekly'
    ? articles.filter((a) => known.get(a.url)?.verdict === 'PASS' && !recentlyChecked(a.url))
      .sort((a, b) => (known.get(a.url)!.last_checked_at).localeCompare(known.get(b.url)!.last_checked_at))
      .slice(0, 25)
    : [];
  const targets = [...notYetIndexed, ...recheck];
  if (targets.length === 0) return { ...empty, status: 'nothing to check' };

  let token: string;
  try {
    token = await getGscAccessToken(creds);
  } catch (err) {
    return { ...empty, status: `error: ${err instanceof Error ? err.message : String(err)}` };
  }

  const results = await mapLimit(targets, 5, (a) => inspectUrl(token, a.url));
  const now = new Date().toISOString();
  const out = { ...empty, neverInspected: neverInspected.length };
  const upserts = [];
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const a = targets[i];
    if (r.verdict.startsWith('ERROR')) { out.notIndexed.push(r); continue; }
    const prev = known.get(r.url);
    const pass = r.verdict === 'PASS';
    out.inspected++;
    if (pass) {
      out.indexed++;
      if (prev?.verdict !== 'PASS') out.newlyIndexed.push(r.url);
    } else {
      out.notIndexed.push(r);
      if (prev?.verdict === 'PASS') out.dropped.push(r.url);
      const ageDays = a.publishedAt ? Math.floor((Date.now() - new Date(a.publishedAt).getTime()) / 86_400_000) : 0;
      if (ageDays >= 14) out.slowToIndex.push({ url: r.url, days: ageDays, coverageState: r.coverageState });
    }
    upserts.push({
      url: r.url, verdict: r.verdict, coverage_state: r.coverageState || null, published_at: a.publishedAt,
      first_indexed_at: pass ? (prev?.first_indexed_at || now) : (prev?.first_indexed_at || null),
      last_checked_at: now,
      last_crawl_time: r.lastCrawlTime || null,
      google_canonical: r.googleCanonical || null,
    });
  }
  if (upserts.length) {
    const { error } = await supabase.from('seo_index_status').upsert(upserts, { onConflict: 'url' });
    // Until migration 20261212130000 adds last_crawl_time/google_canonical,
    // save the verdicts without them rather than losing the whole run.
    if (error && /last_crawl_time|google_canonical/.test(error.message)) {
      await supabase.from('seo_index_status').upsert(
        upserts.map(({ last_crawl_time: _c, google_canonical: _g, ...u }) => u), { onConflict: 'url' });
    }
  }
  const errors = results.length - out.inspected;
  out.status = `${out.indexed}/${out.inspected} inspected indexed, ${out.newlyIndexed.length} newly indexed, ${out.slowToIndex.length} not indexed after 14+ days, ${neverInspected.length} never inspected before this run${errors ? `, ${errors} inspection error(s)` : ''}`;
  return out;
}

export interface RequestCandidate { url: string; coverageState: string | null; publishedAt: string | null; lastCrawlTime: string | null }

// The weekly "request indexing" list for the owner. Google's Indexing API is
// not allowed for these pages, so "Request indexing" in Search Console has to
// be clicked by hand (Search Console allows roughly 10 a day). The list holds
// every published guide Google has not indexed whose LIVE page is ready: HTTP
// 200, no noindex, canonical pointing at itself. Pages that fail that check
// are listed separately as needing a fix first, not a request.
// deno-lint-ignore no-explicit-any
async function buildRequestList(supabase: any, articles: { url: string; publishedAt: string | null }[]) {
  const published = new Map(articles.map((a) => [a.url, a.publishedAt]));
  const { data: rows } = await supabase.from('seo_index_status')
    .select('*').limit(5000);
  const tracked = new Set((rows || []).map((r: { url: string }) => r.url));
  const candidates = (rows || []).filter((r: { url: string; verdict: string }) => r.verdict !== 'PASS' && published.has(r.url));
  const checks = await mapLimit(candidates, CONCURRENCY, async (r: { url: string; coverage_state: string | null; last_crawl_time: string | null }) => {
    let problem: string | null = null;
    try {
      const res = await fetchText(r.url, 'manual');
      if (res.status !== 200) problem = `HTTP ${res.status}`;
      else {
        const audit = auditPageHtml(r.url, res.text, res.status);
        const blocking = audit.issues.filter((i) => ['noindex', 'canonical-mismatch', 'canonical-missing', 'canonical-multiple'].includes(i.code));
        if (blocking.length) problem = blocking.map((i) => i.code).join(', ');
      }
    } catch (err) {
      problem = `fetch failed: ${err instanceof Error ? err.message : String(err)}`;
    }
    return { url: r.url, coverageState: r.coverage_state, publishedAt: published.get(r.url) || null, lastCrawlTime: r.last_crawl_time ?? null, problem };
  });
  // Oldest published first: they have waited longest.
  const byAge = (a: RequestCandidate, b: RequestCandidate) => (a.publishedAt || '').localeCompare(b.publishedAt || '');
  const ready: RequestCandidate[] = checks.filter((c) => !c.problem).map(({ problem: _p, ...c }) => c).sort(byAge);
  const needsFix = checks.filter((c) => c.problem).map((c) => ({ url: c.url, coverageState: c.coverageState, problem: c.problem as string }));
  return { ready, needsFix, notYetInspected: articles.filter((a) => !tracked.has(a.url)).length };
}

// Is Google reading our sitemap? Missing credentials or an API error make
// this informational, never a failed run.
async function checkSitemaps(): Promise<{ status: string; sitemaps: SitemapStatus[]; issues: Issue[] }> {
  const creds = Deno.env.get('GOOGLE_SEARCH_CONSOLE_CREDENTIALS');
  if (!creds) return { status: 'skipped (no credentials)', sitemaps: [], issues: [] };
  try {
    const sitemaps = await listSitemaps(await getGscAccessToken(creds));
    const issues: Issue[] = [];
    const ours = sitemaps.find((s) => s.path === `${SITE_URL}/sitemap.xml`);
    if (!ours) {
      issues.push({ severity: 'critical', code: 'sitemap-not-submitted', engine: 'google', message: `${SITE_URL}/sitemap.xml is not submitted in Search Console (submitted: ${sitemaps.map((s) => s.path).join(', ') || 'none'}). Submit it under Search Console -> Sitemaps.` });
    } else {
      const age = ours.lastDownloaded ? Math.floor((Date.now() - new Date(ours.lastDownloaded).getTime()) / 86_400_000) : null;
      if (age === null || age > 7) issues.push({ severity: 'warning', code: 'sitemap-not-read-recently', engine: 'google', message: `Google last downloaded sitemap.xml ${age === null ? 'never' : `${age} days ago`}. Resubmitting it in Search Console asks Google to re-read it.` });
      if (ours.errors > 0) issues.push({ severity: 'critical', code: 'sitemap-gsc-errors', engine: 'google', message: `Search Console reports ${ours.errors} error(s) in sitemap.xml.` });
    }
    return { status: ours ? `last downloaded ${ours.lastDownloaded || 'never'}` : 'not submitted', sitemaps, issues };
  } catch (err) {
    return { status: `error: ${err instanceof Error ? err.message : String(err)}`, sitemaps: [], issues: [] };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  let body: { mode?: string; max_pages?: number; submit_indexnow?: boolean; days?: number; indexnow_days?: number } = {};
  try { body = await req.json(); } catch { /* empty body is fine */ }
  const mode: 'daily' | 'weekly' = body.mode === 'daily' ? 'daily' : 'weekly';
  const maxPages = Math.min(Math.max(Number(body.max_pages) || DEFAULT_MAX_PAGES, 5), 80);
  const days = Math.min(Math.max(Number(body.days ?? body.indexnow_days) || (mode === 'daily' ? 2 : 7), 1), 30);
  const submitIndexNowFlag = body.submit_indexnow !== false;
  const runType = mode === 'daily' ? 'seo_geo_daily' : 'seo_geo_audit';

  const supabase = createClient(supabaseUrl, supabaseKey);
  // A failed log insert (e.g. pipeline_log's run_type CHECK constraint not
  // knowing a new run type, which is exactly what broke the first live run on
  // 2026-12-04) must never crash the audit itself: log only if we got an id.
  const { data: logRow, error: logError } = await supabase
    .from('pipeline_log').insert({ run_type: runType, status: 'running' }).select('id').single();
  if (logError) console.error('seo-geo-agent: pipeline_log insert failed:', logError.message);
  const finishLog = async (status: 'success' | 'error', message: string) => {
    if (!logRow?.id) return;
    await supabase.from('pipeline_log').update({
      status, error_message: message, finished_at: new Date().toISOString(),
    }).eq('id', logRow.id);
  };

  try {
    // ---- site-level files ----
    const [robotsRes, sitemapRes, llmsRes] = await Promise.all([
      fetchText(`${SITE_URL}/robots.txt`),
      fetchText(`${SITE_URL}/sitemap.xml`),
      fetchText(`${SITE_URL}/llms.txt`),
    ]);
    const siteIssues: Issue[] = [];
    if (robotsRes.status !== 200) siteIssues.push({ severity: 'critical', code: 'robots-missing', engine: 'all', message: `robots.txt returned HTTP ${robotsRes.status}.` });
    else siteIssues.push(...auditRobots(robotsRes.text));

    const entries = sitemapRes.status === 200 ? parseSitemap(sitemapRes.text) : [];
    if (sitemapRes.status !== 200) siteIssues.push({ severity: 'critical', code: 'sitemap-unreachable', engine: 'all', message: `sitemap.xml returned HTTP ${sitemapRes.status}.` });
    else siteIssues.push(...auditSitemap(entries));

    const locs = new Set(entries.map((e) => e.loc));
    siteIssues.push(...auditLlmsTxt(llmsRes.status === 200 ? llmsRes.text : null, locs));

    // ---- published articles (same URL rule as netlify/functions/sitemap.cjs) ----
    const { data: articleRows } = await supabase
      .from('seo_articles').select('slug, content_type, title, published_at, updated_at').eq('status', 'published');
    type Article = { url: string; title: string; publishedAt: string | null; changedAt: string | null };
    // deno-lint-ignore no-explicit-any
    const articles: Article[] = (articleRows || []).map((a: any) => ({
      url: `${SITE_URL}/${a.content_type === 'restaurant' ? 'restaurants' : 'destinations'}/${a.slug}/`,
      title: a.title as string,
      publishedAt: a.published_at as string | null,
      changedAt: (a.updated_at || a.published_at) as string | null,
    }));
    const cutoff = new Date(Date.now() - days * 86_400_000).toISOString();
    // The daily run starts right after publishing, before Netlify has rebuilt
    // the new page. Articles changed in the last hour are left for tomorrow's
    // run (the 2-day window still covers them), so a page that simply isn't
    // deployed yet never shows up as a 404 or gets pinged to IndexNow early.
    const settled = new Date(Date.now() - 60 * 60_000).toISOString();
    const recent = articles.filter((a) => a.changedAt && a.changedAt >= cutoff && a.changedAt <= settled);
    // A published article missing from the live sitemap is invisible to crawlers.
    if (locs.size > 0) {
      const notInSitemap = articles.filter((a) => !locs.has(a.url));
      if (notInSitemap.length) siteIssues.push({ severity: 'critical', code: 'article-not-in-sitemap', engine: 'all', message: `${notInSitemap.length} published article(s) missing from sitemap.xml: ${notInSitemap.slice(0, 3).map((a) => a.url).join(', ')}` });
    }

    // ---- real GSC impressions (latest gsc-report snapshot) ----
    const impressions = new Map<string, number>();
    const { data: latest } = await supabase
      .from('seo_search_console_snapshots').select('period_end').order('period_end', { ascending: false }).limit(1);
    if (latest?.[0]) {
      const { data: snap } = await supabase
        .from('seo_search_console_snapshots').select('page_url, impressions')
        .eq('period_end', latest[0].period_end).limit(1000);
      for (const r of snap || []) impressions.set(r.page_url, r.impressions || 0);
    }

    // ---- pick pages to audit ----
    const home = `${SITE_URL}/`;
    let targets: string[];
    if (mode === 'daily') {
      targets = [home, ...recent.map((a) => a.url)].slice(0, 15);
    } else {
      const ranked = [...entries].sort((a, b) =>
        (impressions.get(b.loc) || 0) - (impressions.get(a.loc) || 0) ||
        (b.lastmod || '').localeCompare(a.lastmod || ''));
      targets = [home, ...ranked.map((e) => e.loc).filter((u) => u !== home)].slice(0, maxPages);
    }

    // ---- indexing follow-up (runs alongside the crawl) ----
    const indexingPromise = trackIndexing(supabase, articles, mode);
    const sitemapPromise = checkSitemaps();
    const pages = await mapLimit(targets, CONCURRENCY, auditPage);
    const indexing = await indexingPromise;
    const gscSitemaps = await sitemapPromise;
    siteIssues.push(...gscSitemaps.issues);
    siteIssues.push(...findDuplicates(pages));
    if (indexing.slowToIndex.length) {
      siteIssues.push({ severity: 'warning', code: 'article-not-indexed-14d', engine: 'google', message: `${indexing.slowToIndex.length} article(s) published 14+ days ago are still not indexed by Google: ${indexing.slowToIndex.slice(0, 3).map((x) => x.url).join(', ')}` });
    }
    if (indexing.dropped.length) {
      siteIssues.push({ severity: 'critical', code: 'page-dropped-from-index', engine: 'google', message: `${indexing.dropped.length} page(s) were indexed before and are not any more: ${indexing.dropped.slice(0, 3).join(', ')}` });
    }

    // Weekly: the list of not-indexed guides that are ready for a manual
    // "Request indexing" in Search Console (after this run's inspections).
    const requestIndexing = mode === 'weekly' && !indexing.status.startsWith('skipped') && !indexing.status.startsWith('error')
      ? await buildRequestList(supabase, articles)
      : null;

    const fixes = rankFixes(pages, impressions);
    const avgScore = pages.length ? Math.round(pages.reduce((s, p) => s + p.score, 0) / pages.length) : 0;
    const count = (sev: string) => fixes.filter((f) => f.severity === sev).length + siteIssues.filter((i) => i.severity === sev).length;

    // ---- IndexNow for new/updated articles (inert until INDEXNOW_KEY is set) ----
    let indexNow: { status: string; submitted: number; detail?: string } = { status: 'not-requested', submitted: 0 };
    if (submitIndexNowFlag) indexNow = await submitIndexNow(recent.map((a) => a.url));

    const summary = `[${mode}] Audited ${pages.length} page(s)${mode === 'daily' ? ` (${recent.length} new/updated in ${days}d)` : `/${entries.length} sitemap URLs`}, avg score ${avgScore}/100. `
      + `Issue types — critical: ${count('critical')}, warning: ${count('warning')}, info: ${count('info')}. `
      + `Top fix: ${fixes[0] ? `${fixes[0].code} (${fixes[0].pagesAffected} pages)` : 'none'}. `
      + `Indexing: ${indexing.status}. Sitemap in GSC: ${gscSitemaps.status}. IndexNow: ${indexNow.status}.`
      + (requestIndexing ? ` Request indexing: ${requestIndexing.ready.length} ready, ${requestIndexing.needsFix.length} need a fix first.` : '');

    const result = {
      mode,
      summary,
      avgScore,
      pagesAudited: pages.length,
      sitemapUrls: entries.length,
      newOrUpdatedArticles: recent.map((a) => a.url),
      siteIssues,
      topFixes: fixes.slice(0, 25),
      worstPages: [...pages].sort((a, b) => a.score - b.score).slice(0, 10).map((p) => ({ url: p.url, score: p.score, issues: p.issues.map((i) => i.code) })),
      indexing,
      requestIndexing,
      gscSitemaps: { status: gscSitemaps.status, sitemaps: gscSitemaps.sitemaps },
      indexNow,
    };
    await supabase.from('seo_audit_runs').insert({ mode, summary, result });
    await finishLog('success', summary);

    return new Response(JSON.stringify(result), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (err) {
    const message = err instanceof Error ? err.message : JSON.stringify(err);
    await finishLog('error', message);
    console.error('seo-geo-agent error:', err);
    return new Response(JSON.stringify({ error: 'seo-geo-agent failed', message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
