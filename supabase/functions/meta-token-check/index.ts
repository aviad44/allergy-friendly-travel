import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// Read-only health check for the Meta page token used by social-poster
// (FACEBOOK_PAGE_ACCESS_TOKEN). Added 2026-12-19 after the owner changed the
// Facebook/Instagram password: a password change invalidates user-derived
// page tokens, which would silently break the daily FB/IG post. Makes two GET
// calls (page identity, Instagram business account) and returns only
// ok/error flags, never the token or any post data. Posts nothing.
const GRAPH = 'https://graph.facebook.com/v19.0';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'Content-Type': 'application/json' } });

async function check(url: string) {
  try {
    const res = await fetch(url);
    const body = await res.json();
    if (!res.ok || body?.error) {
      const e = body?.error ?? {};
      return { ok: false, http: res.status, code: e.code ?? null, subcode: e.error_subcode ?? null, message: e.message ?? null };
    }
    return { ok: true, data: body };
  } catch (err) {
    return { ok: false, message: String(err) };
  }
}

serve(async () => {
  const pageId = Deno.env.get('FACEBOOK_PAGE_ID');
  const token = Deno.env.get('FACEBOOK_PAGE_ACCESS_TOKEN');
  const igId = Deno.env.get('INSTAGRAM_BUSINESS_ACCOUNT_ID');
  if (!pageId || !token) return json({ error: 'FACEBOOK_PAGE_ID / FACEBOOK_PAGE_ACCESS_TOKEN not configured' }, 500);

  const t = encodeURIComponent(token);
  const facebook = await check(`${GRAPH}/me?fields=id,name&access_token=${t}`);
  const instagram = igId
    ? await check(`${GRAPH}/${igId}?fields=id,username&access_token=${t}`)
    : { ok: false, message: 'INSTAGRAM_BUSINESS_ACCOUNT_ID not configured' };

  return json({ checked_at: new Date().toISOString(), facebook, instagram });
});
