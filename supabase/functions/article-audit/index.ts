// article-audit: re-runs content-pipeline's allergen fact-check (quality.ts)
// over guides that are already published and applies only safe fixes.
// Separate function so the daily publisher (content-pipeline) doesn't change.
// Called by .github/workflows/article-audit.yml with x-cron-secret.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  scoreArticle, stripInlineLinks, DEFAULT_QUALITY_THRESHOLD, allergenProblems, allergenCounts,
  buildClaimFixPrompt, parseClaimEdits, applyClaimEdits, hasConfirmReminder, CONFIRM_REMINDER_PARAGRAPH,
  type Entity, type QualityReport, type ClaimEdit,
} from "../content-pipeline/quality.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
};

function describeError(err: unknown): string {
  if (err instanceof Error) return err.message;
  try { return JSON.stringify(err); } catch { return String(err); }
}

function qualityThreshold(): number {
  const raw = Number(Deno.env.get('QUALITY_SCORE_THRESHOLD'));
  return Number.isFinite(raw) && raw > 0 && raw <= 100 ? raw : DEFAULT_QUALITY_THRESHOLD;
}

// Same as content-pipeline's loadEntities, plus stored Tripadvisor excerpts:
// a claim backed by a real Tripadvisor review is a sourced claim.
async function loadEntities(supabase: any, contentType: 'hotel' | 'restaurant', ids: string[]): Promise<{ entities: Entity[]; city: string | null }> {
  if (!ids?.length) return { entities: [], city: null };
  const table = contentType === 'hotel' ? 'hotels' : 'restaurants';
  const sourcesTable = contentType === 'hotel' ? 'hotel_sources' : 'restaurant_sources';
  const idCol = contentType === 'hotel' ? 'hotel_id' : 'restaurant_id';
  const [{ data: rows }, { data: sources }] = await Promise.all([
    supabase.from(table).select('id, name, city, booking_url, website_url').in('id', ids),
    supabase.from(sourcesTable).select(`${idCol}, raw_text`).in(idCol, ids).in('source_type', ['google', 'tripadvisor']),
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

// POST { limit?, dry_run?, slug? } — re-audit of articles that are ALREADY
// published (2026-12-10). Runs the same fact-check as the gate,
// then fixes only what is safe to fix automatically:
//   - links inside the text are unwrapped (same as stripInlineLinks for new
//     drafts; relative internal links like /destinations/x/ are kept)
//   - allergen claims the real reviews don't support are softened or
//     removed with exact sentence-level edits (applyClaimEdits), then the
//     article is fact-checked again; the edit is kept only if it reduced the
//     problems. Up to three rounds.
//   - a missing "confirm with the hotel/restaurant" reminder is appended
// Nothing is ever unpublished, and titles/meta/structure are never changed
// (reported only). Evidence includes stored Tripadvisor reviews too: a claim
// backed by a real Tripadvisor review is a sourced claim. Each article gets
// one article_quality_checks row (audit_*), which is also how the next batch
// skips articles audited in the last 30 days. Cost: OpenAI only (gpt-4o-mini,
// 2-5 calls per article); no Google/Tripadvisor calls.
async function auditOne(supabase: any, art: any, openaiKey: string, dryRun: boolean) {
  const contentType: 'hotel' | 'restaurant' = art.content_type === 'restaurant' ? 'restaurant' : 'hotel';
  const ids = (contentType === 'hotel' ? art.hotel_ids : art.restaurant_ids) || [];
  const { entities, city } = await loadEntities(supabase, contentType, ids);
  const cityName = city || '';
  const original = String(art.content_markdown || '');
  // Only touch the text when it actually has a URL (stripInlineLinks also
  // collapses runs of spaces, which would re-indent untouched nested lists).
  let md = /https?:\/\//.test(original) ? stripInlineLinks(original) : original;
  const linksRemoved = md !== original;
  const score = (content: string) => scoreArticle({
    article: { title: art.title, meta_description: art.meta_description, content_markdown: content },
    contentType, entities, city: cityName, openaiKey,
    judgeModel: Deno.env.get('QUALITY_JUDGE_MODEL') || 'gpt-4o-mini',
    threshold: qualityThreshold(),
  });
  const before = await score(md);
  if (!before.judge?.ok) {
    return { slug: art.slug, id: art.id, decision: 'audit_error', changed: false, before, after: before, edits: [] as ClaimEdit[], skipped: [] as any[], linksRemoved: false, reminderAdded: false, rounds: 0, error: (before.judge as any)?.error };
  }

  let current = before;
  const appliedAll: ClaimEdit[] = [];
  const skippedAll: any[] = [];
  let rounds = 0;
  const total = (r: QualityReport) => { const c = allergenCounts(r); return c.high * 3 + c.absolute * 3 + c.low; };
  while (rounds < 3 && total(current) > 0) {
    rounds++;
    const problems = allergenProblems(current);
    let edits: ClaimEdit[] = [];
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4o-mini', temperature: 0, response_format: { type: 'json_object' },
          messages: [{ role: 'user', content: buildClaimFixPrompt({ title: art.title, content_markdown: md }, entities, cityName, problems) }],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}`);
      const data = await res.json();
      edits = parseClaimEdits(data?.choices?.[0]?.message?.content || '', md);
    } catch (err) {
      console.error(`Audit fix request failed for ${art.slug}:`, describeError(err));
      break;
    }
    const { markdown: candidate, applied, skipped } = applyClaimEdits(md, edits);
    skippedAll.push(...skipped.map((s) => ({ find: s.edit.find.slice(0, 200), why: s.why })));
    if (!applied.length) break;
    const after = await score(candidate);
    if (!after.judge?.ok || total(after) >= total(current)) {
      skippedAll.push({ find: `(round ${rounds}: ${applied.length} edit(s))`, why: after.judge?.ok ? 'fact-check did not improve, edits discarded' : 'fact-check unavailable on re-check, edits discarded' });
      break;
    }
    md = candidate; current = after; appliedAll.push(...applied);
  }

  let reminderAdded = false;
  if (!(current.judge?.ok && current.judge.has_confirm_reminder) && !hasConfirmReminder(md)) {
    md = `${md.trimEnd()}\n\n${CONFIRM_REMINDER_PARAGRAPH}\n`;
    reminderAdded = true;
  }

  const changed = md !== original;
  const c = allergenCounts(current);
  const decision = c.high + c.absolute > 0 ? 'audit_partial' : changed ? 'audit_fixed' : 'audit_clean';
  if (changed && !dryRun) {
    const now = new Date().toISOString();
    const { error } = await supabase.from('seo_articles')
      .update({ content_markdown: md, word_count: md.split(/\s+/).filter(Boolean).length, updated_at: now })
      .eq('id', art.id).eq('status', 'published');
    if (error) throw new Error(`save failed for ${art.slug}: ${error.message}`);
  }
  return { slug: art.slug, id: art.id, decision, changed, before, after: current, edits: appliedAll, skipped: skippedAll, linksRemoved, reminderAdded, rounds };
}

async function handleAudit(supabase: any, body: any, openaiKey: string | undefined): Promise<Response> {
  const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (!openaiKey) return json({ error: 'OPENAI_API_KEY not set' }, 500);
  const limit = Math.max(1, Math.min(8, Number(body?.limit) || 4));
  const dryRun = body?.dry_run !== false;
  const cols = 'id, slug, title, meta_description, content_markdown, content_type, hotel_ids, restaurant_ids, published_at';

  let batch: any[] = [];
  let remaining = 0;
  if (typeof body?.slug === 'string' && body.slug.trim()) {
    const { data } = await supabase.from('seo_articles').select(cols).eq('slug', body.slug.trim()).eq('status', 'published').maybeSingle();
    if (!data) return json({ error: `No published article with slug ${body.slug}` }, 404);
    batch = [data];
  } else {
    const since = new Date(Date.now() - 30 * 86400000).toISOString();
    const [{ data: done }, { data: all }] = await Promise.all([
      supabase.from('article_quality_checks').select('article_id').like('decision', 'audit_%').gte('created_at', since),
      supabase.from('seo_articles').select('id').eq('status', 'published').order('published_at', { ascending: true }),
    ]);
    const doneIds = new Set((done || []).map((d: any) => d.article_id));
    const todo = (all || []).map((a: any) => a.id).filter((id: string) => !doneIds.has(id));
    remaining = Math.max(0, todo.length - limit);
    if (todo.length) {
      const { data } = await supabase.from('seo_articles').select(cols).in('id', todo.slice(0, limit));
      batch = data || [];
    }
  }

  const results = await Promise.all(batch.map(async (art) => {
    try { return await auditOne(supabase, art, openaiKey, dryRun); }
    catch (err) { return { slug: art.slug, id: art.id, decision: 'audit_error', changed: false, error: describeError(err) } as any; }
  }));

  if (!dryRun) {
    for (const r of results) {
      const { error } = await supabase.from('article_quality_checks').insert({
        article_id: r.id, slug: r.slug, score: r.after?.score ?? null, threshold: r.after?.threshold ?? null,
        passed: r.after?.passed ?? null, decision: r.decision,
        report: { audit: true, before: r.before ?? null, after: r.after ?? null, edits: r.edits ?? [], skipped: r.skipped ?? [], links_removed: !!r.linksRemoved, reminder_added: !!r.reminderAdded, rounds: r.rounds ?? 0, error: r.error ?? null },
      });
      if (error) console.error('Failed to record audit (non-fatal):', error.message);
    }
  }

  return json({
    dry_run: dryRun,
    remaining,
    changed: results.filter((r) => r.changed).length,
    results: results.map((r) => {
      const b = r.before ? allergenCounts(r.before) : null;
      const a = r.after ? allergenCounts(r.after) : null;
      return {
        slug: r.slug, decision: r.decision, changed: r.changed,
        score_before: r.before?.score ?? null, score_after: r.after?.score ?? null,
        unsupported_before: b, unsupported_after: a,
        edits: (r.edits || []).map((e: ClaimEdit) => ({ find: e.find.slice(0, 240), replace: e.replace.slice(0, 240) })),
        skipped: r.skipped || [], links_removed: !!r.linksRemoved, reminder_added: !!r.reminderAdded,
        remaining_claims: r.after?.judge?.ok ? r.after.judge.claims.filter((c: any) => !c.supported).map((c: any) => `${c.severity} [${c.entity || '-'}] ${c.claim}`) : [],
        structure: r.after ? r.after.parts.structure.findings.map((f: any) => f.message) : [],
        error: r.error,
      };
    }),
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  const json = (obj: unknown, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  // Writes to published articles: refuse to run at all without the shared
  // secret (fail closed), unlike functions that only read.
  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) return json({ error: 'Unauthorized' }, 401);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !supabaseKey) return json({ error: 'Missing configuration' }, 500);
  let body: any = {};
  try { body = await req.json(); } catch { /* defaults */ }
  try {
    return await handleAudit(createClient(supabaseUrl, supabaseKey), body, Deno.env.get('OPENAI_API_KEY'));
  } catch (err) {
    return json({ error: describeError(err) }, 500);
  }
});
