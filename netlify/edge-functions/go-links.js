// /go/<slug> short campaign links (2026-12-31). Slugs and destinations live
// in netlify/go-links.mjs. An unknown slug falls through to the site's normal
// 404 (the `/* -> /404.html 404` rule in netlify.toml).
import { resolveGoLink } from '../go-links.mjs';

export default async function handler(request) {
  const location = resolveGoLink(request.url);
  if (!location) return; // not ours: continue to the redirect rules (404)
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'no-store',
    },
  });
}

export const config = { path: '/go/*' };
