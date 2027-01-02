const { createClient } = require('@supabase/supabase-js');

const BASE_URL = 'https://www.allergy-free-travel.com';

// Static pages that don't change often. lastmod is set to build/request time
// rather than a hardcoded date so it never goes stale again.
const STATIC_PATHS = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/about', changefreq: 'monthly', priority: '0.8' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
  { path: '/faq', changefreq: 'monthly', priority: '0.7' },
  { path: '/terms', changefreq: 'monthly', priority: '0.6' },
  { path: '/categories', changefreq: 'weekly', priority: '0.8' },
  { path: '/reviews', changefreq: 'weekly', priority: '0.8' },
  { path: '/destinations', changefreq: 'daily', priority: '0.9' },
  { path: '/restaurants', changefreq: 'daily', priority: '0.9' },
  { path: '/gluten-free', changefreq: 'daily', priority: '0.9' }, // celiac hub, lists every gluten-free city guide (2026-12-21)
  { path: '/gluten-free-hotels', changefreq: 'weekly', priority: '0.9' },
  // News articles are code-defined (src/data/news/) — add each new one here
  // too, since this list is also what scripts/prerender.mjs renders.
  { path: '/news', changefreq: 'daily', priority: '0.8' },
  { path: '/news/airline-food-allergy-policies-2026', changefreq: 'weekly', priority: '0.8' },
  { path: '/news/southwest-pistachio-snack-allergy-backlash-2026', changefreq: 'weekly', priority: '0.8' },
  { path: '/news/alaska-airlines-cashew-meal-allergy-lawsuit-2026', changefreq: 'weekly', priority: '0.8' },
  { path: '/allergy-translation-card', changefreq: 'monthly', priority: '0.8' },
  { path: '/allergy-translation-card/thai-peanut-allergy', changefreq: 'monthly', priority: '0.7' },
  // Language landing pages (src/data/allergyCardLanguages.ts), 2026-12-20.
  { path: '/allergy-translation-card/japanese', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/thai', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/italian', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/spanish', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/french', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/german', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/chinese', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/korean', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/portuguese', changefreq: 'monthly', priority: '0.7' },
  { path: '/allergy-translation-card/turkish', changefreq: 'monthly', priority: '0.7' },
  { path: '/verified', changefreq: 'weekly', priority: '0.7' },
  { path: '/get-the-badge', changefreq: 'monthly', priority: '0.6' },
  { path: '/destinations/london', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/cyprus', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/crete', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/abu-dhabi', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/rome', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/portugal', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/swiss-alps', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/cruise-lines', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/hotel-chains', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/airlines', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/new-years-eve-food-allergies', changefreq: 'weekly', priority: '0.8' }, // seasonal hub, code-defined (2026-12-26)
  { path: '/destinations/valentines-day-allergy-friendly-hotels', changefreq: 'weekly', priority: '0.8' }, // seasonal, hand-picked hotels from the DB (2026-12-29)
  { path: '/destinations/gluten-free-pizza-celiac', changefreq: 'monthly', priority: '0.8' }, // pizza roundup, code-defined (2026-12-29)
  { path: '/destinations/flying-with-epipens', changefreq: 'monthly', priority: '0.9' },
  { path: '/destinations/flying-with-epipens-north-america', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/madrid', changefreq: 'monthly', priority: '0.8' },
  { path: '/destinations/region/europe', changefreq: 'weekly', priority: '0.7' },
  { path: '/destinations/region/north-america', changefreq: 'weekly', priority: '0.7' },
  { path: '/destinations/region/south-america', changefreq: 'weekly', priority: '0.7' },
  { path: '/destinations/region/asia', changefreq: 'weekly', priority: '0.7' },
  { path: '/destinations/region/middle-east', changefreq: 'weekly', priority: '0.7' },
  { path: '/destinations/region/oceania', changefreq: 'weekly', priority: '0.7' },
  { path: '/destinations/region/worldwide', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/europe', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/north-america', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/south-america', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/asia', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/middle-east', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/oceania', changefreq: 'weekly', priority: '0.7' },
  { path: '/restaurants/region/worldwide', changefreq: 'weekly', priority: '0.7' },
  { path: '/direct-chat', changefreq: 'monthly', priority: '0.6' },
  { path: '/sitemap', changefreq: 'monthly', priority: '0.4' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.4' },
  { path: '/affiliate-disclosure', changefreq: 'yearly', priority: '0.3' },
  { path: '/accessibility', changefreq: 'yearly', priority: '0.3' },
];

function urlEntry(loc, lastmod, changefreq, priority) {
  return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`;
}

// Every non-root path on this site 301-redirects to add a trailing slash
// (the prerender step writes dist/<route>/index.html for every route, and
// the host redirects the no-slash request) — verified live. Submitting the
// no-slash form here means Google crawls straight into that redirect on
// every single URL in the sitemap; this makes the sitemap match what the
// host actually serves without a hop.
function withSlash(path) {
  return path === '/' ? path : `${path}/`;
}

exports.STATIC_PATHS = STATIC_PATHS;
exports.BASE_URL = BASE_URL;

exports.handler = async () => {
  const today = new Date().toISOString().split('T')[0];
  const entries = STATIC_PATHS.map((p) =>
    urlEntry(`${BASE_URL}${withSlash(p.path)}`, today, p.changefreq, p.priority)
  );
  // A hand-written destination page (e.g. /destinations/rome/) and a
  // published seo_article with the same slug resolve to the same URL. Listing
  // it twice gave 7 duplicate <loc>s (seo-geo-agent, 2026-12-04); keep the
  // first (static) entry only.
  const seen = new Set(STATIC_PATHS.map((p) => `${BASE_URL}${withSlash(p.path)}`));

  try {
    // Same fallback pattern as scripts/prerender.mjs: these are the public
    // anon key/URL (safe to hardcode, not a secret) — without a fallback,
    // this silently skipped every article/restaurant URL whenever Netlify's
    // function runtime didn't have these env vars set, which is exactly
    // what was happening (confirmed live: 0 article/restaurant URLs in the
    // sitemap despite published content existing).
    const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://embuxlxugjkjgsusrmlx.supabase.co';
    const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
      || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVtYnV4bHh1Z2pramdzdXNybWx4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQwODAxMjgsImV4cCI6MjA0OTY1NjEyOH0.iVA1pxwT2_GUBMBCIovf45o23E84FsGu8HByFDQOscQ';
    if (supabaseUrl && supabaseKey) {
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { data: articles, error } = await supabase
        .from('seo_articles')
        .select('slug, content_type, published_at, updated_at')
        .eq('status', 'published');
      if (error) console.error('Sitemap: Supabase query returned an error:', error);

      for (const article of articles || []) {
        const lastmod = (article.updated_at || article.published_at || today).split('T')[0];
        const base = article.content_type === 'restaurant' ? 'restaurants' : 'destinations';
        const loc = `${BASE_URL}/${base}/${article.slug}/`;
        if (seen.has(loc)) continue;
        seen.add(loc);
        entries.push(urlEntry(loc, lastmod, 'weekly', '0.7'));
      }
    }
  } catch (err) {
    console.error('Sitemap: failed to load articles from Supabase:', err);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>`;

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
    body: xml,
  };
};
