import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ==========================================
// PINTEREST BACKLOG SWEEP
// ==========================================
// content-pipeline already pins each article the moment it's first
// published (see publishToPinterest there) — that keeps fresh content
// timely, which matters for Pinterest since its own search surfaces new
// pins on relevance signals fast. But that's fire-and-forget: it never
// retried a failure, and every article published before Pinterest was wired
// up (or before PINTEREST_* secrets existed) was never pinned at all —
// deliberately different from social-poster's Facebook/Instagram sweep,
// which by design only ever chases the newest article and never touches
// backlog. Pinterest content has long-tail value (a pin from months ago can
// still surface in search), so unlike FB/IG it's worth working through the
// backlog — just gradually, oldest first, so a burst of decades-old-looking
// activity doesn't look like spam and Trial-tier rate limits aren't an
// issue.
const BATCH_SIZE = 3;

// Google Places Photos (restaurant guides' hero image, when Unsplash/Pixabay
// didn't have to be used) are licensed for showing a specific place's own
// photo in the context of Places API results — not for exporting to an
// unrelated third party (Pinterest) as standalone marketing content, and
// Google's terms require the contributor attribution to appear "alongside
// the photo", which a pin's title/description never carried. Unsplash/
// Pixabay's licenses explicitly permit this kind of redistribution, so this
// sweep simply skips an article whose only image is Google-sourced (see the
// query filter below) rather than pinning something we can't legally
// redistribute. Unlike social-poster, this doesn't fetch a substitute photo
// for the pin — a reasonable future improvement, not done here to keep this
// fix scoped to "never pin a non-social-safe image".
function isGooglePlacesPhotoUrl(url?: string | null): boolean {
  if (!url) return false;
  return /maps\.googleapis\.com\/maps\/api\/place\/photo/i.test(url);
}

async function refreshAccessToken(supabase: any, clientId: string, clientSecret: string): Promise<string | null> {
  const { data: authRow, error: authErr } = await supabase
    .from('pinterest_auth')
    .select('refresh_token')
    .eq('id', true)
    .single();
  if (authErr || !authRow) {
    console.error('Pinterest: no stored refresh token:', authErr?.message);
    return null;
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
    console.error('Pinterest: token refresh failed:', tokenRes.status, await tokenRes.text());
    return null;
  }
  const tokenData = await tokenRes.json();
  const accessToken: string | undefined = tokenData.access_token;
  const newRefreshToken: string | undefined = tokenData.refresh_token;
  if (!accessToken) {
    console.error('Pinterest: token refresh returned no access_token');
    return null;
  }

  if (newRefreshToken && newRefreshToken !== authRow.refresh_token) {
    const { error: updateErr } = await supabase
      .from('pinterest_auth')
      .update({ refresh_token: newRefreshToken, updated_at: new Date().toISOString() })
      .eq('id', true);
    if (updateErr) console.error('Pinterest: failed to persist rotated refresh token:', updateErr.message);
  }

  return accessToken;
}

async function createPin(accessToken: string, boardId: string, params: { title: string; description: string; link: string; imageUrl: string }, apiBase = 'https://api.pinterest.com'): Promise<{ ok: boolean; detail: string }> {
  const res = await fetch(`${apiBase}/v5/pins`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      board_id: boardId,
      title: params.title.slice(0, 100),
      description: params.description.slice(0, 500),
      link: params.link,
      media_source: { source_type: 'image_url', url: params.imageUrl },
    }),
  });
  const detail = await res.text();
  return { ok: res.ok, detail };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  // Same posture as social-poster: meant to be triggered only by the
  // scheduled GitHub Action, gated by a shared secret since the anon key
  // alone (public, bundled client-side) doesn't restrict access.
  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  // Diagnostic-only mode, never run on schedule (only via a manual
  // workflow_dispatch input — see pinterest-poster.yml): Pinterest's
  // Standard Access upgrade form requires a demo video of the app actually
  // creating a Pin, but production pin creation is exactly what's blocked
  // on our current Trial tier ("Apps with Trial access may not create Pins
  // in production... use API Sandbox instead" — the same error every real
  // run has hit). This posts one clearly-labeled test pin to Pinterest's
  // Sandbox API instead, to confirm our existing OAuth credentials actually
  // work there *before* recording the demo video around it. Deliberately
  // never touches seo_articles/posted_to_pinterest_at — completely
  // independent of the real backlog sweep below.
  let sandboxTest = false;
  // Read-only: lists the account's boards and counts pins that link to our
  // site, to confirm Pinterest's RSS auto-publish (scripts/pinterest-feed.mjs)
  // is creating pins. Trial access allows reads. Creates nothing.
  let feedCheck = false;
  try {
    const body = await req.json().catch(() => ({}));
    sandboxTest = body?.sandboxTest === true;
    feedCheck = body?.feedCheck === true;
  } catch {
    // no body sent — default false, same as the normal scheduled run
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const clientId = Deno.env.get('PINTEREST_CLIENT_ID');
  const clientSecret = Deno.env.get('PINTEREST_CLIENT_SECRET');
  const boardId = Deno.env.get('PINTEREST_BOARD_ID');

  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
  if (!clientId || !clientSecret || !boardId) {
    return new Response(JSON.stringify({ error: 'Missing PINTEREST_CLIENT_ID/PINTEREST_CLIENT_SECRET/PINTEREST_BOARD_ID' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  if (feedCheck) {
    const accessToken = await refreshAccessToken(supabase, clientId, clientSecret);
    if (!accessToken) {
      return new Response(JSON.stringify({ error: 'Could not obtain Pinterest access token' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const get = async (path: string) => {
      const r = await fetch(`https://api.pinterest.com/v5${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
      return { ok: r.ok, status: r.status, json: await r.json().catch(() => ({})) };
    };
    const boardsRes = await get('/boards?page_size=100');
    const boards: any[] = [];
    for (const b of (boardsRes.json?.items || [])) {
      let sitePins = 0;
      let newest: string | null = null;
      let bookmark: string | null = null;
      let pages = 0;
      do {
        const pr = await get(`/boards/${b.id}/pins?page_size=100${bookmark ? `&bookmark=${bookmark}` : ''}`);
        for (const p of (pr.json?.items || [])) {
          if (/allergy-free-travel\.com/i.test(String(p.link || ''))) {
            sitePins++;
            if (!newest || String(p.created_at) > newest) newest = String(p.created_at);
          }
        }
        bookmark = pr.json?.bookmark || null;
        pages++;
      } while (bookmark && pages < 5);
      boards.push({ name: b.name, privacy: b.privacy, pin_count: b.pin_count, site_pins: sitePins, newest_site_pin: newest });
    }
    const result = { feedCheck: true, boards_status: boardsRes.status, boards };
    await supabase.from('pipeline_log').insert({
      run_type: 'pinterest_post', status: boardsRes.ok ? 'success' : 'error',
      error_message: `FEED CHECK: ${JSON.stringify(result)}`, finished_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify(result), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  if (sandboxTest) {
    const accessToken = await refreshAccessToken(supabase, clientId, clientSecret);
    if (!accessToken) {
      await supabase.from('pipeline_log').insert({
        run_type: 'pinterest_post', status: 'error',
        error_message: 'SANDBOX TEST: could not obtain Pinterest access token', finished_at: new Date().toISOString(),
      });
      return new Response(JSON.stringify({ error: 'Could not obtain Pinterest access token' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const pinResult = await createPin(accessToken, boardId, {
      title: 'Sandbox connectivity test',
      description: 'Automated test pin from allergy-free-travel.com, verifying Pinterest Sandbox API access ahead of a Standard Access demo video. Safe to ignore/delete.',
      link: 'https://www.allergy-free-travel.com/',
      imageUrl: 'https://www.allergy-free-travel.com/assets/og/allergy-translation-card.png',
    }, 'https://api-sandbox.pinterest.com');

    await supabase.from('pipeline_log').insert({
      run_type: 'pinterest_post',
      status: pinResult.ok ? 'success' : 'error',
      error_message: `SANDBOX TEST: ${pinResult.ok ? 'pin created successfully' : 'failed'} — ${pinResult.detail}`,
      finished_at: new Date().toISOString(),
    });

    return new Response(JSON.stringify({ sandboxTest: true, ok: pinResult.ok, detail: pinResult.detail }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const { data: articles, error: fetchErr } = await supabase
    .from('seo_articles')
    .select('id, title, meta_description, slug, content_type, hero_image_url')
    .eq('status', 'published')
    .is('posted_to_pinterest_at', null)
    .not('hero_image_url', 'is', null) // Pinterest requires an image
    .not('hero_image_url', 'ilike', '%maps.googleapis.com/maps/api/place/photo%') // never a non-social-safe image (see isGooglePlacesPhotoUrl)
    .order('published_at', { ascending: true }) // oldest first — working through the backlog
    .limit(BATCH_SIZE);

  if (fetchErr) {
    const message = fetchErr.message || JSON.stringify(fetchErr);
    await supabase.from('pipeline_log').insert({
      run_type: 'pinterest_post', status: 'error', error_message: message, finished_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify({ error: 'pinterest-poster failed', message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  if (!articles || articles.length === 0) {
    console.log('Pinterest backlog sweep: nothing to post — caught up.');
    await supabase.from('pipeline_log').insert({
      run_type: 'pinterest_post', status: 'success', error_message: 'Backlog caught up — no unposted articles', finished_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify({ message: 'Backlog caught up' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const accessToken = await refreshAccessToken(supabase, clientId, clientSecret);
  if (!accessToken) {
    await supabase.from('pipeline_log').insert({
      run_type: 'pinterest_post', status: 'error', error_message: 'Could not obtain Pinterest access token', finished_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify({ error: 'Could not obtain Pinterest access token' }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const results: Array<{ slug: string; ok: boolean; detail?: string }> = [];

  for (const article of articles) {
    // Defense in depth: the query above already excludes these, but skip
    // again here in case that filter is ever loosened or bypassed — this
    // sweep must never pin a non-social-safe image (see the note above).
    if (isGooglePlacesPhotoUrl(article.hero_image_url)) {
      console.log(`Pinterest: skipping "${article.slug}" — hero image is a Google Places Photo, not social-safe`);
      results.push({ slug: article.slug, ok: false, detail: 'Skipped: Google Places Photo is not licensed for Pinterest redistribution' });
      continue;
    }

    const basePath = article.content_type === 'restaurant' ? 'restaurants' : 'destinations';
    const link = `https://www.allergy-free-travel.com/${basePath}/${article.slug}/`;

    const pinResult = await createPin(accessToken, boardId, {
      title: article.title,
      description: article.meta_description || article.title,
      link,
      imageUrl: article.hero_image_url,
    });

    if (pinResult.ok) {
      await supabase.from('seo_articles').update({ posted_to_pinterest_at: new Date().toISOString() }).eq('id', article.id);
      console.log(`✅ Pinterest: pinned "${article.slug}"`);
      results.push({ slug: article.slug, ok: true });
    } else {
      console.error(`❌ Pinterest: failed to pin "${article.slug}":`, pinResult.detail);
      results.push({ slug: article.slug, ok: false, detail: pinResult.detail });
    }
  }

  const pinnedCount = results.filter((r) => r.ok).length;
  await supabase.from('pipeline_log').insert({
    run_type: 'pinterest_post',
    status: pinnedCount > 0 ? 'success' : 'error',
    error_message: `Pinned ${pinnedCount}/${results.length}: ${JSON.stringify(results)}`,
    finished_at: new Date().toISOString(),
  });

  return new Response(JSON.stringify({ pinned: pinnedCount, total: results.length, results }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
});
