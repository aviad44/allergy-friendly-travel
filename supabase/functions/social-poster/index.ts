import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const SITE_URL = 'https://www.allergy-free-travel.com';
const GRAPH_API_VERSION = 'v19.0';

interface UnsplashPhoto {
  url: string;
  credit: string;
}

// Unsplash returns each photo's dominant color as a hex string — a cheap way
// to estimate thumbnail brightness without downloading the actual image.
// Standard perceived-luminance weighting, scaled 0 (black) to 255 (white).
// Mirrors the same fix in content-pipeline/index.ts, which sets hero_image_url
// at article-creation time — this only runs as a rare fallback for an
// article that somehow has none yet, but kept consistent regardless.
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
// a hazy/overcast shot can average out to a numerically "bright" color while
// still reading as flat grey. Mirrors content-pipeline/index.ts.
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
// colorful" dominant color despite visibly being a sunset. Mirrors
// content-pipeline/index.ts.
function isMoodyPhoto(desc?: string | null): boolean {
  if (!desc) return false;
  return /sunset|sunrise|dusk|night|dark|silhouette|twilight|storm|foggy|fog|overcast|gloomy/i.test(desc);
}

function photoScore(p: any): number {
  return hexBrightness(p.color) + hexSaturation(p.color);
}

function pickBestPhoto(results: any[]): any | null {
  if (results.length === 0) return null;
  const clean = results.filter((p) => !isMoodyPhoto(p.alt_description));
  const pool = clean.length > 0 ? clean : results;
  return pool.reduce((best, p) => (photoScore(p) > photoScore(best) ? p : best), pool[0]);
}

async function fetchUnsplashCandidates(query: string, accessKey: string): Promise<any[]> {
  const searchRes = await fetch(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=10&orientation=landscape&content_filter=high`,
    { headers: { Authorization: `Client-ID ${accessKey}` } }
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
    await fetch(`${photo.links.download_location}&client_id=${accessKey}`);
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
      `https://pixabay.com/api/?key=${apiKey}&q=${encodeURIComponent(query)}&image_type=photo&orientation=horizontal&safesearch=true&per_page=3`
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
// Queries both "{city} skyline" and plain "{city}" and merges the results
// before picking, same as content-pipeline/index.ts — a single "skyline"
// search can be thin for some cities and skew heavily toward dusk/sunset
// shots, while a plain city-name search tends to surface daytime
// street/landmark photos "skyline" alone misses.
async function fetchDestinationPhoto(city: string, unsplashKey?: string, pixabayKey?: string): Promise<UnsplashPhoto | null> {
  if (unsplashKey) {
    try {
      const [skylineResults, cityResults] = await Promise.all([
        fetchUnsplashCandidates(`${city} skyline`, unsplashKey),
        fetchUnsplashCandidates(city, unsplashKey),
      ]);
      const seen = new Set<string>();
      const merged = [...skylineResults, ...cityResults].filter((p: any) => {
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

// UTM tagging (2026-12-09): every site link in a Facebook/Instagram post
// carries utm_* params so GA4 can tell which post drove a visit and which
// visits went on to click a Booking (CJ) link (hotel_booking_click).
//   utm_source   facebook | instagram
//   utm_medium   social
//   utm_campaign social_post (first post of an article) | social_boost
//                (weekly-plan re-promotion on Wed/Sat)
//   utm_content  the post's UTC date, YYYY-MM-DD
// Article = GA4 landingPage, so source + campaign + content + landing page
// identify one post. ga4-report and weekly-content-plan read these back.
// The URL keeps its trailing slash (the host 301s slashless paths, see
// CLAUDE.md) so the tagged landing page is the canonical one.
const SOCIAL_UTM_MEDIUM = 'social';
// Seasonal campaign: UTC date -> slug re-promoted that day (see the handler).
// Christmas 2026: the Christmas-market / holiday-season guides, refreshed for
// 2026, one a day in the run-up to Christmas. Past dates are inert.
export const SEASONAL_BOOSTS: Record<string, string> = {
  '2026-12-13': 'vienna-christmas-markets-allergy-friendly-hotels',
  '2026-12-14': 'new-york-holiday-season-allergy-friendly-hotels',
  '2026-12-15': 'cologne-christmas-markets-allergy-friendly-hotels',
  '2026-12-16': 'montreal-christmas-market-allergy-friendly-hotel',
  '2026-12-17': 'strasbourg-christmas-market-allergy-friendly-hotel',
  '2026-12-18': 'innsbruck-christmas-markets-allergy-friendly-hotels',
  '2026-12-19': 'boston-holiday-season-allergy-friendly-hotel',
};

function trackedArticleUrl(articleUrl: string, platform: 'facebook' | 'instagram', campaign: 'social_post' | 'social_boost', date = new Date()): string {
  const params = new URLSearchParams({
    utm_source: platform,
    utm_medium: SOCIAL_UTM_MEDIUM,
    utm_campaign: campaign,
    utm_content: date.toISOString().slice(0, 10),
  });
  return `${articleUrl}${articleUrl.includes('?') ? '&' : '?'}${params.toString()}`;
}

// Instagram growth (2026-12-10). Instagram allows at most 5 hashtags per post
// since Dec 2025, and caption links aren't clickable there. So:
//   - exactly 5 hashtags: 2 niche anchors, 1 diet tag matched to the article,
//     1 destination tag, 1 tag that leading allergy/celiac accounts used this
//     month (weekly-content-plan -> content_plan_weekly.instagram.hashtags)
//   - Instagram caption: hook, what's inside (the real place names from the
//     article), a "save this" prompt, "link in bio" (the bio link is
//     INSTAGRAM_BIO_URL / the profile's own website) and the photo credits
//   - Facebook keeps the clickable link and gets 3 hashtags.
const ANCHOR_TAGS = ['AllergyFriendlyTravel', 'FoodAllergyTravel'];

function dietTag(text: string): string {
  if (/gluten|celiac|coeliac/i.test(text)) return 'GlutenFreeTravel';
  if (/peanut|tree nut|\bnut\b|nut-free|nut allergy/i.test(text)) return 'NutAllergy';
  if (/dairy|milk|lactose/i.test(text)) return 'DairyFree';
  return 'FoodAllergies';
}

function cityTag(city: string | null, contentType: string): string | null {
  if (!city) return null;
  const clean = city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]/g, '');
  if (clean.length < 3) return null;
  return `${clean}${contentType === 'restaurant' ? 'Food' : 'Travel'}`;
}

function buildHashtags(article: any, city: string | null, trending: string[]): string[] {
  const tags: string[] = [ANCHOR_TAGS[0], dietTag(`${article.title} ${article.meta_description || ''}`)];
  const ct = cityTag(city, article.content_type);
  if (ct) tags.push(ct);
  tags.push(ANCHOR_TAGS[1]);
  const have = new Set(tags.map((t) => t.toLowerCase()));
  const trend = trending.find((t) => /^[a-z0-9_]{4,30}$/i.test(t) && !have.has(t.toLowerCase()));
  if (trend) tags.push(trend);
  else {
    // No research data (Business Discovery not approved yet): rotate a few
    // established niche tags by day so posts don't all carry the same five.
    const rotation = ['CeliacTravel', 'AllergyMom', 'FoodAllergyAwareness', 'GlutenFreeEats', 'NutFreeTravel', 'TravelWithAllergies'];
    const day = Math.floor(Date.now() / 86400000);
    const pick = [0, 1, 2, 3, 4, 5].map((i) => rotation[(day + i) % rotation.length]).find((t) => !have.has(t.toLowerCase()));
    if (pick) tags.push(pick);
  }
  return tags.slice(0, 5);
}

// stayUrl (2026-12-10): restaurant guides earn no Booking clicks on their own
// (GA4: Facebook sent 208 visits in 28 days and 1 booking click). When the
// same city has a published hotel guide, the post also links straight to it,
// so a reader planning the trip lands on a page with hotels to book.
function buildFacebookCaption(title: string, metaDescription: string, articleUrl: string, tags: string[], stayUrl?: string | null, city?: string | null): string {
  const stay = stayUrl ? `\nWhere to stay${city ? ` in ${city}` : ''}: ${stayUrl}` : '';
  return `${title}\n\n${metaDescription}\n\nFull guide: ${articleUrl}${stay}\n\n${tags.slice(0, 3).map((t) => `#${t}`).join(' ')}`;
}

// The newest published hotel guide whose hotels are in `city`, or null.
async function hotelGuideForCity(supabase: any, city: string): Promise<string | null> {
  const { data: hotels } = await supabase.from('hotels').select('id').ilike('city', city.trim()).limit(200);
  const ids = (hotels || []).map((h: any) => h.id);
  if (!ids.length) return null;
  const { data: guides } = await supabase
    .from('seo_articles')
    .select('slug')
    .eq('status', 'published')
    .eq('content_type', 'hotel')
    .overlaps('hotel_ids', ids)
    .order('published_at', { ascending: false })
    .limit(1);
  return guides?.[0]?.slug ?? null;
}

function buildInstagramCaption(opts: {
  title: string; metaDescription: string; city: string | null; contentType: string;
  placeNames: string[]; username: string | null; credits: string[]; tags: string[]; slides: number;
}): string {
  const lines: string[] = [opts.title, '', opts.metaDescription];
  if (opts.placeNames.length > 0) {
    lines.push('', opts.contentType === 'restaurant' ? '🍽️ In this guide:' : '🏨 In this guide:');
    for (const n of opts.placeNames) lines.push(`• ${n}`);
  }
  lines.push('', '💬 Every pick comes with real guest reviews about their allergy experience. Always confirm with the venue before you go.');
  if (opts.slides > 1) lines.push('👉 Swipe for more of ' + (opts.city || 'the destination'));
  lines.push('📌 Save this for your trip and send it to your travel buddy.');
  lines.push(`🔗 Full guide: link in bio${opts.username ? ` (@${opts.username})` : ''}${opts.city ? `, look for "${opts.city}"` : ''}`);
  if (opts.credits.length > 0) lines.push('', `📷 ${opts.credits.join(', ')}`);
  lines.push('', opts.tags.map((t) => `#${t}`).join(' '));
  return lines.join('\n');
}

// Instagram only takes JPEG between 4:5 and 1.91:1. Unsplash serves through
// imgix, so any images.unsplash.com URL can be re-cropped to 1080x1350 (4:5
// portrait, the format that takes the most feed space). Other hosts are
// returned unchanged (single-image post only).
function instagramCrop(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname !== 'images.unsplash.com') return null;
    for (const k of ['w', 'h', 'fit', 'crop', 'fm', 'q', 'dpr', 'cs']) u.searchParams.delete(k);
    u.searchParams.set('w', '1080'); u.searchParams.set('h', '1350');
    u.searchParams.set('fit', 'crop'); u.searchParams.set('crop', 'entropy');
    u.searchParams.set('fm', 'jpg'); u.searchParams.set('q', '80');
    return u.toString();
  } catch { return null; }
}

// Up to `max` extra Unsplash photos of the destination for carousel slides.
// Same moody-photo filter and scoring as the hero pick; each used photo gets
// Unsplash's required download ping.
async function fetchCarouselPhotos(city: string, unsplashKey: string, max: number, excludeUrl?: string | null): Promise<{ url: string; name: string }[]> {
  try {
    const [a, b] = await Promise.all([
      fetchUnsplashCandidates(`${city} skyline`, unsplashKey),
      fetchUnsplashCandidates(city, unsplashKey),
    ]);
    const seen = new Set<string>();
    const exclude = excludeUrl ? excludeUrl.split('?')[0] : null;
    const pool = [...a, ...b].filter((p: any) => {
      if (!p?.id || seen.has(p.id) || isMoodyPhoto(p.alt_description)) return false;
      if (exclude && String(p.urls?.raw || '').split('?')[0] === exclude) return false;
      seen.add(p.id);
      return true;
    }).sort((x: any, y: any) => photoScore(y) - photoScore(x)).slice(0, max);
    for (const p of pool) await confirmUnsplashDownload(p, unsplashKey);
    return pool.map((p: any) => ({ url: p.urls.raw, name: p.user?.name || 'Unsplash' }));
  } catch (err) {
    console.error('Carousel photos error (non-fatal):', err);
    return [];
  }
}

function creditName(credit: string | null): string | null {
  if (!credit) return null;
  const m = credit.match(/^Photo by (.+?) on (Unsplash|Pixabay)/);
  return m ? `${m[1]} / ${m[2]}` : null;
}

// Google Places Photos are licensed for showing a specific place's own photo
// in the context of Places API results (e.g. a restaurant guide's own hero
// image, credited inline on the page) — not for exporting to an unrelated
// third party (Facebook/Instagram) as standalone marketing content, and
// Google's terms require the contributor attribution to appear "alongside
// the photo", which this poster's captions never carried for these.
// Unsplash/Pixabay's licenses explicitly permit this kind of redistribution,
// so social posts always use one of those instead, regardless of what the
// article's own hero image is (see the imageUrl resolution below).
function isGooglePlacesPhotoUrl(url?: string | null): boolean {
  if (!url) return false;
  return /maps\.googleapis\.com\/maps\/api\/place\/photo/i.test(url);
}

interface PlaceMatch {
  id: string;
  name: string;
}

// Resolves a destination name to a Facebook Place ID so posts can carry the
// same location tag a manually-created post would (e.g. "Ayia Napa, Cyprus"
// under the account name). Both the Facebook photo-post `place` param and
// Instagram's `location_id` param take this same kind of ID. Best-effort:
// Meta has restricted this search endpoint's public availability multiple
// times over the years and it may need extra Page permissions this token
// doesn't have — a failed or empty search just means the post goes out
// untagged, it never blocks the post itself.
async function findPlaceId(query: string, pageToken: string, lat?: number | null, lng?: number | null): Promise<PlaceMatch | null> {
  try {
    const params = new URLSearchParams({ type: 'place', q: query, access_token: pageToken });
    if (lat != null && lng != null) {
      params.set('center', `${lat},${lng}`);
      params.set('distance', '20000'); // city-scale radius, not street-scale
    }
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/search?${params.toString()}`);
    const data = await res.json();
    if (!res.ok || !Array.isArray(data.data) || data.data.length === 0) {
      console.error('Place search returned nothing for', query, ':', JSON.stringify(data).slice(0, 300));
      return null;
    }
    return { id: data.data[0].id, name: data.data[0].name };
  } catch (err) {
    console.error('Place search error (non-fatal):', err);
    return null;
  }
}

async function postToFacebook(pageId: string, pageToken: string, imageUrl: string, caption: string, placeId?: string | null): Promise<{ ok: boolean; detail: string }> {
  const body: Record<string, string> = { url: imageUrl, caption, access_token: pageToken };
  if (placeId) body.place = placeId;
  const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${pageId}/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const resBody = await res.json();
  if (!res.ok) {
    console.error('Facebook post failed:', resBody);
    return { ok: false, detail: JSON.stringify(resBody).slice(0, 300) };
  }
  return { ok: true, detail: JSON.stringify(resBody) };
}

// Instagram's media container is created asynchronously — Meta fetches and
// processes the image_url in the background, and publishing before that
// finishes fails with "Media ID is not available" (OAuthException code
// 9007, subcode 2207027). Confirmed live 2026-09-30: this had been silently
// blocking food-allergies-bangkok-restaurants-guide's Instagram post for 23
// days straight, since the old code published immediately after create with
// no wait. Poll the container's own status_code until it's FINISHED (or
// ERROR/EXPIRED) before publishing, same pattern Meta's own docs recommend.
async function waitForMediaReady(containerId: string, pageToken: string): Promise<{ ready: boolean; detail: string }> {
  const maxAttempts = 10;
  const delayMs = 2000;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${containerId}?fields=status_code&access_token=${pageToken}`);
    const body = await res.json();
    if (!res.ok) {
      return { ready: false, detail: `status check: ${JSON.stringify(body).slice(0, 300)}` };
    }
    if (body.status_code === 'FINISHED') return { ready: true, detail: 'FINISHED' };
    if (body.status_code === 'ERROR' || body.status_code === 'EXPIRED') {
      return { ready: false, detail: `container ${body.status_code}: ${JSON.stringify(body).slice(0, 300)}` };
    }
    // IN_PROGRESS (or PUBLISHED from a prior attempt) — wait and re-check.
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return { ready: false, detail: `still not FINISHED after ${maxAttempts * delayMs / 1000}s` };
}

async function postToInstagram(igUserId: string, pageToken: string, imageUrl: string, caption: string, placeId?: string | null): Promise<{ ok: boolean; detail: string }> {
  const mediaRequest: Record<string, string> = { image_url: imageUrl, caption, access_token: pageToken };
  if (placeId) mediaRequest.location_id = placeId;
  const createRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(mediaRequest),
  });
  const createBody = await createRes.json();
  if (!createRes.ok || !createBody.id) {
    console.error('Instagram media create failed:', createBody);
    return { ok: false, detail: `create: ${JSON.stringify(createBody).slice(0, 300)}` };
  }

  const readiness = await waitForMediaReady(createBody.id, pageToken);
  if (!readiness.ready) {
    console.error('Instagram media never became ready:', readiness.detail);
    return { ok: false, detail: `not ready: ${readiness.detail}` };
  }

  const publishRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: createBody.id, access_token: pageToken }),
  });
  const publishBody = await publishRes.json();
  if (!publishRes.ok) {
    console.error('Instagram publish failed:', publishBody);
    return { ok: false, detail: `publish: ${JSON.stringify(publishBody).slice(0, 300)}` };
  }
  return { ok: true, detail: JSON.stringify(publishBody) };
}

// Carousel: one container per slide (is_carousel_item), then a CAROUSEL
// container with the caption, then publish. 2-10 slides, all JPEG.
async function postCarouselToInstagram(igUserId: string, pageToken: string, imageUrls: string[], caption: string, placeId?: string | null): Promise<{ ok: boolean; detail: string }> {
  const children: string[] = [];
  for (const url of imageUrls) {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: url, is_carousel_item: true, access_token: pageToken }),
    });
    const body = await res.json();
    if (!res.ok || !body.id) return { ok: false, detail: `carousel item: ${JSON.stringify(body).slice(0, 300)}` };
    const ready = await waitForMediaReady(body.id, pageToken);
    if (!ready.ready) return { ok: false, detail: `carousel item not ready: ${ready.detail}` };
    children.push(body.id);
  }
  const parent: Record<string, string> = { media_type: 'CAROUSEL', children: children.join(','), caption, access_token: pageToken };
  if (placeId) parent.location_id = placeId;
  const createRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(parent),
  });
  const createBody = await createRes.json();
  if (!createRes.ok || !createBody.id) return { ok: false, detail: `carousel create: ${JSON.stringify(createBody).slice(0, 300)}` };
  const ready = await waitForMediaReady(createBody.id, pageToken);
  if (!ready.ready) return { ok: false, detail: `carousel not ready: ${ready.detail}` };
  const publishRes = await fetch(`https://graph.facebook.com/${GRAPH_API_VERSION}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: createBody.id, access_token: pageToken }),
  });
  const publishBody = await publishRes.json();
  if (!publishRes.ok) return { ok: false, detail: `carousel publish: ${JSON.stringify(publishBody).slice(0, 300)}` };
  return { ok: true, detail: JSON.stringify(publishBody) };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  // This function posts to real Facebook/Instagram accounts using stored page
  // tokens — meant to be triggered only by the scheduled GitHub Action, not
  // by anyone who finds the URL. verify_jwt is off because the workflow
  // authenticates with the public anon key (committed in .env, bundled into
  // every visitor's browser), which doesn't gate access at all, so this
  // checks a separate shared secret the workflow sends explicitly.
  const cronSecret = Deno.env.get('CRON_SHARED_SECRET');
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const unsplashKey = Deno.env.get('UNSPLASH_ACCESS_KEY');
  const pixabayKey = Deno.env.get('PIXABAY_API_KEY');
  const fbPageId = Deno.env.get('FACEBOOK_PAGE_ID');
  const fbPageToken = Deno.env.get('FACEBOOK_PAGE_ACCESS_TOKEN');
  const igUserId = Deno.env.get('INSTAGRAM_BUSINESS_ACCOUNT_ID');

  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Missing Supabase configuration' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Optional manual override: post specific articles by slug right now,
  // regardless of the oldest-first/recency-window picks below — e.g. to
  // clear one backlog article the user flagged instead of waiting for its
  // turn in the daily queue. Same shape as backfill-hero-image's `slugs`
  // override. Still safe to call on an article that's already posted on
  // one platform: the per-platform "already posted" check further down
  // skips it there and only posts the still-missing platform.
  let targetSlugs: string[] | null = null;
  try {
    const body = await req.json();
    if (Array.isArray(body?.slugs) && body.slugs.length > 0) targetSlugs = body.slugs;
  } catch {
    // no/invalid JSON body — fall through to the default oldest-first picks
  }

  // From recently-published articles only — by design. This intentionally
  // does not try to work through the backlog of older unposted articles
  // (there's a real one: most of the ~35 published articles predate this
  // automation and were never posted, and that's fine, it's a young
  // automation).
  //
  // Within that recent window, pick the OLDEST still-incomplete article for
  // *each platform independently* (not one shared "oldest incomplete on
  // either platform" pick) — this used to be a single query, which meant a
  // long backlog of articles missing only Instagram (many older guides that
  // had already posted fine to Facebook, from before Instagram catch-up
  // existed) crowded out newer articles missing Facebook specifically for a
  // week or more: at one shared pick per day, every day's "oldest
  // incomplete" happened to only need Instagram, so Facebook's own backlog
  // never got touched (confirmed live 2026-09-17: Facebook's last real post
  // was 2026-09-13 while Instagram kept posting daily in the meantime).
  // Querying per platform guarantees every run makes progress on *both*
  // backlogs, not whichever one happens to be older. (The two picks are
  // usually different articles, but can be the same one if it's missing
  // both — deduped below.) Oldest-first within the recency window still
  // keeps retrying a stuck recent article every day until it either
  // succeeds or ages out of the window, same as before.
  const RECENCY_WINDOW_DAYS = 30;
  const recencyCutoff = new Date(Date.now() - RECENCY_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const ARTICLE_COLUMNS = 'id, title, meta_description, slug, content_type, hotel_ids, restaurant_ids, hero_image_url, hero_image_credit, posted_to_facebook_at, posted_to_instagram_at, published_at';

  let articles: any[] = [];

  if (targetSlugs) {
    const { data: targeted, error: targetedErr } = await supabase
      .from('seo_articles')
      .select(ARTICLE_COLUMNS)
      .eq('status', 'published')
      .in('slug', targetSlugs);

    if (targetedErr) {
      const message = targetedErr.message || JSON.stringify(targetedErr);
      await supabase.from('pipeline_log').insert({
        run_type: 'social_post', status: 'error', error_message: message, finished_at: new Date().toISOString(),
      });
      return new Response(JSON.stringify({ error: 'social-poster failed', message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    articles = targeted || [];
  } else {
    const { data: fbCandidates, error: fbFetchErr } = await supabase
      .from('seo_articles')
      .select(ARTICLE_COLUMNS)
      .eq('status', 'published')
      .is('posted_to_facebook_at', null)
      .gte('published_at', recencyCutoff)
      .order('published_at', { ascending: true })
      .limit(1);

    const { data: igCandidates, error: igFetchErr } = await supabase
      .from('seo_articles')
      .select(ARTICLE_COLUMNS)
      .eq('status', 'published')
      .is('posted_to_instagram_at', null)
      .gte('published_at', recencyCutoff)
      .order('published_at', { ascending: true })
      .limit(1);

    const fetchErr = fbFetchErr || igFetchErr;
    if (fetchErr) {
      const message = fetchErr.message || JSON.stringify(fetchErr);
      await supabase.from('pipeline_log').insert({
        run_type: 'social_post', status: 'error', error_message: message, finished_at: new Date().toISOString(),
      });
      return new Response(JSON.stringify({ error: 'social-poster failed', message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const articlesById = new Map<string, NonNullable<typeof fbCandidates>[number]>();
    for (const a of [...(fbCandidates || []), ...(igCandidates || [])]) {
      articlesById.set(a.id, a);
    }
    articles = Array.from(articlesById.values());
  }

  // Weekly feedback loop (2026-12-09): on the plan's boost days (default
  // Wed + Sat), add ONE re-promotion of a proven article picked by
  // weekly-content-plan from GA4/Search Console (content_plan_weekly.promote).
  // On top of the normal backlog post, never instead of it. Each article is
  // re-promoted at most once per plan, and the plan skips anything boosted in
  // the last 28 days. Off switch: Supabase secret SOCIAL_BOOSTS_ENABLED=false,
  // or set the plan's boost_days to '{}'. Manual `slugs` runs never boost.
  let boostPlan: { id: string; boosts: any[] } | null = null;
  // Latest plan (last 7 days): boosts below, plus Instagram research
  // (trending hashtags, our username / bio link) for captions.
  let plan: any = null;
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { data } = await supabase
      .from('content_plan_weekly')
      .select('id, promote, boost_days, boosts, instagram')
      .gte('week_start', since)
      .order('week_start', { ascending: false })
      .limit(1)
      .maybeSingle();
    plan = data;
  } catch (e) {
    console.log('Weekly plan read skipped:', e instanceof Error ? e.message : String(e));
  }
  const trendingTags: string[] = ((plan?.instagram?.hashtags || []) as any[]).map((h) => String(h?.tag || '')).filter(Boolean);
  const igUsername: string | null = plan?.instagram?.own?.username || Deno.env.get('INSTAGRAM_USERNAME') || null;
  const carouselEnabled = Deno.env.get('INSTAGRAM_CAROUSEL_ENABLED') !== 'false';
  if (!targetSlugs && Deno.env.get('SOCIAL_BOOSTS_ENABLED') !== 'false') {
    try {
      const isoDow = new Date().getUTCDay() || 7;
      const today = new Date().toISOString().slice(0, 10);
      const boosts: any[] = Array.isArray(plan?.boosts) ? plan!.boosts : [];
      const alreadyToday = boosts.some((b) => !b?.seasonal && String(b?.at || '').slice(0, 10) === today);
      if (plan && (plan.boost_days || []).includes(isoDow) && !alreadyToday) {
        const done = new Set(boosts.map((b) => b?.slug));
        const next = ((plan.promote || []) as any[]).find((p) => p?.slug && !done.has(p.slug));
        if (next) {
          const { data: boostArticle } = await supabase
            .from('seo_articles')
            .select(ARTICLE_COLUMNS)
            .eq('status', 'published')
            .eq('slug', next.slug)
            .maybeSingle();
          if (boostArticle && !articles.some((a) => a.id === boostArticle.id)) {
            articles.push({ ...boostArticle, __boost: true });
            boostPlan = { id: plan.id, boosts };
          }
        }
      }
    } catch (e) {
      console.log('Weekly plan boost skipped:', e instanceof Error ? e.message : String(e));
    }

    // Seasonal campaign (2026-12-12, owner request): one fixed re-promotion
    // per date in SEASONAL_BOOSTS, on top of the backlog post and the plan's
    // boost. Recorded in the plan's boosts with seasonal: true so a second run
    // the same day doesn't post it again. Same off switch as plan boosts.
    try {
      const today = new Date().toISOString().slice(0, 10);
      const seasonalSlug = SEASONAL_BOOSTS[today];
      const boosts: any[] = Array.isArray(plan?.boosts) ? plan!.boosts : [];
      const doneToday = boosts.some((b) => b?.seasonal && String(b?.at || '').slice(0, 10) === today);
      if (seasonalSlug && plan && !doneToday) {
        const { data: seasonalArticle } = await supabase
          .from('seo_articles')
          .select(ARTICLE_COLUMNS)
          .eq('status', 'published')
          .eq('slug', seasonalSlug)
          .maybeSingle();
        if (seasonalArticle && !articles.some((a) => a.id === seasonalArticle.id)) {
          articles.push({ ...seasonalArticle, __boost: true, __seasonal: true });
          boostPlan = boostPlan || { id: plan.id, boosts };
        }
      }
    } catch (e) {
      console.log('Seasonal boost skipped:', e instanceof Error ? e.message : String(e));
    }
  }

  if (!articles || articles.length === 0) {
    await supabase.from('pipeline_log').insert({
      run_type: 'social_post', status: 'success', error_message: 'No unposted published articles found', finished_at: new Date().toISOString(),
    });
    return new Response(JSON.stringify({ message: 'No unposted articles' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }

  // Each article gets its own pipeline_log row and is handled independently —
  // one bad post (e.g. a transient Graph API error) shouldn't stop the rest
  // of the batch from going out.
  const summaries: unknown[] = [];

  for (const article of articles) {
    // A boost re-posts an article that the daily flow already posted, so it
    // ignores the "already posted" checks and leaves posted_to_*_at (the
    // first-post dates) untouched; it's recorded in content_plan_weekly.boosts.
    const isBoost = article.__boost === true;
    const { data: logRow } = await supabase
      .from('pipeline_log')
      .insert({ run_type: isBoost ? 'social_boost' : 'social_post', status: 'running' })
      .select('id')
      .single();

    try {
    // content_type determines the live URL path — hotel guides live under
    // /destinations/, restaurant guides under /restaurants/ (the old shared
    // /articles/ path was removed when those categories were split/merged).
    const basePath = article.content_type === 'restaurant' ? 'restaurants' : 'destinations';
    const articleUrl = `${SITE_URL}/${basePath}/${article.slug}/`;
    const utmCampaign = isBoost ? 'social_boost' : 'social_post';
    const fbUrl = trackedArticleUrl(articleUrl, 'facebook', utmCampaign);
    const igUrl = trackedArticleUrl(articleUrl, 'instagram', utmCampaign);

    // Resolve the article's destination once — used both for the Unsplash
    // fallback search below and for the Facebook/Instagram location tag.
    // hotel guides key off the first cited hotel; restaurant guides off the
    // first cited restaurant (same table shape: city/country/lat/lng).
    let city: string | null = null;
    let country: string | null = null;
    let lat: number | null = null;
    let lng: number | null = null;
    const placeTable = article.content_type === 'restaurant' ? 'restaurants' : 'hotels';
    const placeIds = article.content_type === 'restaurant' ? article.restaurant_ids : article.hotel_ids;
    if (placeIds && placeIds.length > 0) {
      const { data: place } = await supabase
        .from(placeTable)
        .select('city, country, latitude, longitude')
        .eq('id', placeIds[0])
        .maybeSingle();
      if (place) {
        city = place.city?.trim() || null;
        country = place.country || null;
        lat = place.latitude ?? null;
        lng = place.longitude ?? null;
      }
    }

    // Resolve a real image: reuse the article's own hero image if it's
    // already social-safe (Unsplash/Pixabay), else search Unsplash by the
    // destination city (falls back to the article title if none is linked).
    // A Google Places Photo hero image (restaurant guides only) is never
    // reused here — see isGooglePlacesPhotoUrl above — so this always
    // re-fetches a fresh Unsplash/Pixabay photo for the post in that case,
    // without touching the article's own on-site hero_image_url/credit.
    const heroIsSocialSafe = !isGooglePlacesPhotoUrl(article.hero_image_url as string | null);
    let imageUrl = heroIsSocialSafe ? (article.hero_image_url as string | null) : null;
    let imageCredit = heroIsSocialSafe ? (article.hero_image_credit as string | null) : null;

    if (!imageUrl) {
      const photo = city
        ? await fetchDestinationPhoto(city, unsplashKey, pixabayKey)
        : (unsplashKey ? await fetchUnsplashPhoto(article.title, unsplashKey) : null);
      if (photo) {
        imageUrl = photo.url;
        imageCredit = photo.credit;
        // Only persist this back onto the article when it had no hero image
        // at all yet — never overwrite a legitimate Google Places hero image
        // used on-site with this social-only Unsplash/Pixabay substitute.
        if (!article.hero_image_url) {
          await supabase.from('seo_articles').update({
            hero_image_url: imageUrl, hero_image_credit: imageCredit,
          }).eq('id', article.id);
        }
      }
    }

    if (!imageUrl) {
      await supabase.from('pipeline_log').update({
        status: 'error', error_message: 'No image available (Unsplash key missing or search returned nothing)', finished_at: new Date().toISOString(),
      }).eq('id', logRow.id);
      summaries.push({ article: { slug: article.slug, title: article.title }, error: 'No image available for this article' });
      continue;
    }

    // Real place names from the article's own linked hotels/restaurants.
    let placeNames: string[] = [];
    if (placeIds && placeIds.length > 0) {
      const { data: named } = await supabase.from(placeTable).select('id, name').in('id', placeIds.slice(0, 8));
      const byId = new Map((named || []).map((p: any) => [p.id, String(p.name || '').trim()]));
      placeNames = placeIds.slice(0, 8).map((id: string) => byId.get(id)).filter((n: string | undefined): n is string => !!n).slice(0, 5);
    }

    // Instagram slides: the hero cropped to 4:5, plus up to 3 more photos of
    // the destination when the hero is an Unsplash photo (carousel). Else the
    // original single image.
    const igSlides: string[] = [];
    const credits: string[] = [];
    const heroCrop = instagramCrop(imageUrl);
    const willPostInstagram = !!igUserId && (!article.posted_to_instagram_at || isBoost);
    // Hero from a business's own website (e.g. "Photo courtesy of ..."):
    // fine next to its credit on our page, but not ours to repost as an
    // Instagram post, and often WebP (Instagram wants JPEG). Use Unsplash
    // photos of the city for all slides instead (seen 2026-12-10 on the
    // Las Vegas guide, which went out as a single business photo).
    const igOwnSlides = !heroCrop && carouselEnabled && willPostInstagram && city && unsplashKey
      ? await fetchCarouselPhotos(city, unsplashKey, 4)
      : [];
    if (igOwnSlides.length > 0) {
      for (const p of igOwnSlides) {
        const crop = instagramCrop(p.url);
        if (crop) { igSlides.push(crop); const c2 = `${p.name} / Unsplash`; if (!credits.includes(c2)) credits.push(c2); }
      }
    } else if (heroCrop) {
      igSlides.push(heroCrop);
      const c = creditName(imageCredit);
      if (c) credits.push(c);
      if (carouselEnabled && willPostInstagram && city && unsplashKey) {
        const extra = await fetchCarouselPhotos(city, unsplashKey, 3, imageUrl);
        for (const p of extra) {
          const crop = instagramCrop(p.url);
          if (crop) { igSlides.push(crop); const c2 = `${p.name} / Unsplash`; if (!credits.includes(c2)) credits.push(c2); }
        }
      }
    } else {
      const c = creditName(imageCredit);
      if (c) credits.push(c);
    }

    const tags = buildHashtags(article, city, trendingTags);
    let fbStayUrl: string | null = null;
    if (article.content_type === 'restaurant' && city) {
      try {
        const hotelSlug = await hotelGuideForCity(supabase, city);
        if (hotelSlug) fbStayUrl = trackedArticleUrl(`${SITE_URL}/destinations/${hotelSlug}/`, 'facebook', utmCampaign);
      } catch (e) {
        console.log('Hotel guide lookup skipped:', e instanceof Error ? e.message : String(e));
      }
    }
    const fbCaption = buildFacebookCaption(article.title, article.meta_description || '', fbUrl, tags, fbStayUrl, city);
    const igCaption = buildInstagramCaption({
      title: article.title, metaDescription: article.meta_description || '', city, contentType: article.content_type,
      placeNames, username: igUsername, credits, tags, slides: igSlides.length,
    });

    // Best-effort location tag — same Facebook Place ID system backs both
    // platforms' tagging, so one lookup covers both posts below. Tried live
    // on "Zurich, Switzerland" (2026-08-08): Meta's search returned zero
    // results for the combined "city, country" query even with lat/lng
    // centering, so it's worth one cheap retry on the bare city name before
    // giving up — a differently-indexed Place entry for just "Zurich" is a
    // real possibility, and this costs nothing when the first query already
    // succeeds.
    let place: PlaceMatch | null = null;
    if (city && fbPageToken) {
      const query = country ? `${city}, ${country}` : city;
      place = await findPlaceId(query, fbPageToken, lat, lng);
      if (!place && country) {
        place = await findPlaceId(city, fbPageToken, lat, lng);
      }
    }

    const results: Record<string, string> = {};
    const errors: string[] = [];

    if (article.posted_to_facebook_at && !isBoost) {
      results.facebook = 'already posted';
    } else if (fbPageId && fbPageToken) {
      const fbResult = await postToFacebook(fbPageId, fbPageToken, imageUrl, fbCaption, place?.id);
      if (fbResult.ok) {
        if (!isBoost) await supabase.from('seo_articles').update({ posted_to_facebook_at: new Date().toISOString() }).eq('id', article.id);
        results.facebook = place ? `posted (tagged: ${place.name})` : 'posted (no location match)';
      } else {
        errors.push(`Facebook: ${fbResult.detail}`);
      }
    } else {
      errors.push('Facebook: FACEBOOK_PAGE_ID / FACEBOOK_PAGE_ACCESS_TOKEN not configured');
    }

    if (article.posted_to_instagram_at && !isBoost) {
      results.instagram = 'already posted';
    } else if (igUserId && fbPageToken) {
      let igResult = igSlides.length >= 2
        ? await postCarouselToInstagram(igUserId, fbPageToken, igSlides, igCaption, place?.id)
        : await postToInstagram(igUserId, fbPageToken, igSlides[0] || imageUrl, igCaption, place?.id);
      // A failed carousel falls back to the single original photo once.
      if (!igResult.ok && igSlides.length >= 2) {
        console.error('Carousel failed, falling back to single image:', igResult.detail);
        igResult = await postToInstagram(igUserId, fbPageToken, igSlides[0], igCaption, place?.id);
      }
      if (igResult.ok) {
        if (!isBoost) await supabase.from('seo_articles').update({ posted_to_instagram_at: new Date().toISOString() }).eq('id', article.id);
        results.instagram = place ? `posted (tagged: ${place.name})` : 'posted (no location match)';
      } else {
        errors.push(`Instagram: ${igResult.detail}`);
      }
    } else {
      errors.push('Instagram: INSTAGRAM_BUSINESS_ACCOUNT_ID not configured');
    }

    // Flag an article that's been sitting unposted on some platform for 2+
    // days — with oldest-first selection above it'll keep being retried
    // daily either way, but a run's own success/error status doesn't by
    // itself show *how long* this specific article has been stuck (exactly
    // what let the Seoul Facebook failure go unnoticed for two days). The
    // ⚠️ prefix makes it grep-able in the job summary without new schema.
    const ageMs = Date.now() - new Date(article.published_at as string).getTime();
    const stuckForDays = Math.floor(ageMs / (24 * 60 * 60 * 1000));
    const stuckPrefix = errors.length > 0 && stuckForDays >= 2 && !isBoost ? `⚠️ STUCK ${stuckForDays}d — ` : '';

    const anySuccess = Object.keys(results).length > 0;
    if (isBoost && anySuccess && boostPlan) {
      boostPlan.boosts = [...boostPlan.boosts, {
        slug: article.slug, at: new Date().toISOString(), ...(article.__seasonal ? { seasonal: true } : {}),
        facebook: results.facebook || null, instagram: results.instagram || null,
        utm_campaign: utmCampaign, utm_content: new Date().toISOString().slice(0, 10),
      }];
      await supabase.from('content_plan_weekly').update({ boosts: boostPlan.boosts }).eq('id', boostPlan.id);
    }
    await supabase.from('pipeline_log').update({
      status: anySuccess ? 'success' : 'error',
      error_message: errors.length > 0 ? `${stuckPrefix}${errors.join(' | ')}` : null,
      finished_at: new Date().toISOString(),
    }).eq('id', logRow.id);

    summaries.push({
      article: { slug: article.slug, title: article.title },
      boost: isBoost || undefined,
      imageCredit,
      links: { facebook: fbUrl, instagram: igUrl },
      results,
      errors,
      stuckForDays: errors.length > 0 ? stuckForDays : undefined,
    });

    } catch (error) {
      const message = error instanceof Error ? error.message : JSON.stringify(error);
      await supabase.from('pipeline_log').update({
        status: 'error', error_message: message, finished_at: new Date().toISOString(),
      }).eq('id', logRow.id);
      console.error('social-poster error for', article.slug, ':', error);
      summaries.push({ article: { slug: article.slug, title: article.title }, error: message });
      // Keep going — one article failing shouldn't stop the rest of the batch.
    }
  }

  return new Response(JSON.stringify({ processed: summaries.length, summaries }),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
});
