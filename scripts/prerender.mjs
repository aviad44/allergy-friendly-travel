// Self-hosted replacement for the third-party Prerender.io service, which
// depends on an account/quota this project no longer has access to and was
// returning "Prerender service returned 503 status." to every single bot
// request (confirmed live). Runs as part of the Netlify build: after `vite
// build` produces `dist/`, this script boots a local static server for it,
// visits every real route with headless Chrome, waits for the page's own
// "I'm done loading" signal, and writes the fully-rendered HTML back into
// `dist/<route>/index.html` — a real static file Netlify serves directly to
// everyone (bots and humans alike), no external rendering service involved.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer';
import { createClient } from '@supabase/supabase-js';
import { STATIC_PATHS } from '../netlify/functions/sitemap.cjs';
import { embedGuideSnapshot } from './guide-snapshot.mjs';
import { buildLlmsTxt } from './llms-txt.mjs';
import { collectHotels, buildHotelsJson, buildHotelsTxt, llmsTxtFeedSection } from './hotels-feed.mjs';
import { buildPinterestFeed, scheduledPins, allergenLabels, pinHeadline } from './pinterest-feed.mjs';
import { renderPins } from './pin-image.mjs';
import { writePinterestTestPack } from './pinterest-test.mjs';
import { writeTripPack, HOTEL_GUIDE_ROUTE, RESTAURANT_GUIDE_ROUTE } from './trip-pack.mjs';
import { writeGfHotelsPack } from './gf-hotels-pack.mjs';

const DIST = path.resolve('dist');
const PORT = process.env.PRERENDER_PORT || 4173;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const READY_TIMEOUT_MS = 12000;

// Analytics/ads hosts that index.html's deferred loaders (gtag, Meta Pixel)
// inject <script> tags for after window 'load'. Without this, the snapshot
// captured those injected tags — so every visitor's static HTML shipped
// fbevents.js, gtag.js and even a Google Ads conversion ping hardcoded with
// url=127.0.0.1:4173 and the build machine's timestamp as plain async
// scripts, loading early instead of after 'load' (and firing a bogus ad hit
// per visit). Requests to these hosts are blocked while prerendering (no
// fake hits from the build server either), and any script tags they left in
// the DOM are stripped from the saved HTML; the real page re-adds them at
// runtime exactly as index.html intends.
const THIRD_PARTY_HOSTS = [
  'connect.facebook.net',
  'www.facebook.com',
  'www.googletagmanager.com',
  'www.google-analytics.com',
  'googleads.g.doubleclick.net',
  'www.googleadservices.com',
  'stats.g.doubleclick.net',
];
const THIRD_PARTY_SCRIPT_RE = new RegExp(
  `<script\\b[^>]*\\bsrc="https?://(?:${THIRD_PARTY_HOSTS.map((h) => h.replace(/\./g, '\\.')).join('|')})[^"]*"[^>]*>\\s*</script>`,
  'g',
);

const GUIDE_ROUTE_RE = /^\/(destinations|restaurants)\/[^/]+\/?$/;
const NOINDEX_RE = /<meta\b[^>]*name="robots"[^>]*content="[^"]*noindex/i;
// GuideLoadFailed (src/components/GuideLoadFailed.tsx): the guide's data
// could not be loaded at build time. Never save that as the page.
const LOAD_FAILED_RE = /data-guide-load-failed="true"/;

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://embuxlxugjkjgsusrmlx.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVtYnV4bHh1Z2pramdzdXNybWx4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzQwODAxMjgsImV4cCI6MjA0OTY1NjEyOH0.iVA1pxwT2_GUBMBCIovf45o23E84FsGu8HByFDQOscQ';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

async function getRoutes() {
  const routes = new Set(STATIC_PATHS.map((p) => p.path));
  let articles = [];

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
    const { data, error } = await supabase
      .from('seo_articles')
      .select('slug, content_type, title, meta_description, published_at, hero_image_url, hero_image_credit, focus_keyword, related_keywords, content_markdown')
      .eq('status', 'published');
    if (error) throw error;
    articles = data || [];
    for (const a of articles) {
      const base = a.content_type === 'restaurant' ? 'restaurants' : 'destinations';
      routes.add(`/${base}/${a.slug}`);
    }
  } catch (err) {
    console.warn('[prerender] Could not fetch published article slugs, skipping /destinations/* and /restaurants/*:', err.message);
  }

  return { routes: [...routes], articles };
}

// Rewrites dist/llms.txt with every published guide listed (scripts/llms-txt.mjs).
// Best effort: a failure here keeps the hand-written copy Vite already put in dist/.
async function writeLlmsTxt(articles) {
  if (articles.length === 0) return;
  try {
    const file = path.join(DIST, 'llms.txt');
    const base = await readFile(file, 'utf8');
    await writeFile(file, buildLlmsTxt(base, articles));
    console.log(`[prerender] llms.txt: listed ${articles.length} published guides`);
  } catch (err) {
    console.warn('[prerender] Could not update llms.txt, keeping the static copy:', err.message);
  }
}

// Writes dist/hotels.json and dist/hotels.txt from the hotel rows read off
// the rendered guide pages, and points llms.txt at them. Best effort: a
// failure never fails the build. Skipped when no guide rendered a table, so
// a broken build never publishes an empty feed.
async function writeHotelsFeed(rows) {
  try {
    const hotels = collectHotels(rows);
    if (hotels.length === 0) {
      console.warn('[prerender] hotels feed: no hotel rows found, not writing hotels.json');
      return;
    }
    const now = new Date();
    await writeFile(path.join(DIST, 'hotels.json'), buildHotelsJson(hotels, now));
    await writeFile(path.join(DIST, 'hotels.txt'), buildHotelsTxt(hotels, now));
    const llms = path.join(DIST, 'llms.txt');
    await writeFile(llms, (await readFile(llms, 'utf8')).trimEnd() + '\n' + llmsTxtFeedSection(hotels.length));
    console.log(`[prerender] hotels feed: ${hotels.length} hotels from ${rows.length} guide rows`);
  } catch (err) {
    console.warn('[prerender] Could not write the hotels feed:', err.message);
  }
}

// Renders this week's vertical pin images into dist/pins/ (scripts/pin-image.mjs)
// and writes dist/pinterest-feed.xml for Pinterest's RSS auto-publish
// (scripts/pinterest-feed.mjs). Best effort: a failure never fails the build.
async function writePinterestFeed(browser, articles) {
  if (articles.length === 0) return;
  try {
    const now = new Date();
    const due = scheduledPins(articles, now);
    const rendered = browser
      ? await renderPins(browser, due.map((a) => ({ ...a, title: pinHeadline(a) })), path.join(DIST, 'pins'), allergenLabels, { writeFile, mkdir, join: path.join })
      : new Set();
    await writeFile(path.join(DIST, 'pinterest-feed.xml'), buildPinterestFeed(articles, now, rendered));
    console.log(`[prerender] pinterest-feed.xml: ${due.length} pins this week, ${rendered.size} vertical images`);
  } catch (err) {
    console.warn('[prerender] Could not write pinterest-feed.xml:', err.message);
  }
}

// Static-file server with SPA fallback, mirroring Netlify's rewrites to the
// plain shell (spa.html, written by main() before any route renders) so
// client-side routing resolves the same way during prerendering. Before
// spa.html existed this fell back to dist/index.html, which is the
// prerendered homepage once '/' has rendered.
function startServer() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      let filePath = path.join(DIST, urlPath);
      if (!existsSync(filePath) || urlPath.endsWith('/')) {
        filePath = path.join(DIST, urlPath, 'index.html');
      }
      if (!existsSync(filePath)) {
        const spa = path.join(DIST, 'spa.html');
        filePath = existsSync(spa) ? spa : path.join(DIST, 'index.html');
      }

      try {
        const body = await readFile(filePath);
        const ext = path.extname(filePath);
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(PORT, () => resolve(server));
  });
}

async function renderRoute(browser, route, attempt = 1) {
  const page = await browser.newPage();
  try {
    // 'load' rather than 'networkidle0': index.html defers a Google Analytics
    // script that's injected via a `load` listener and keeps making its own
    // background requests indefinitely — networkidle0 would wait forever for
    // that non-content traffic to settle. Real page-content readiness is
    // covered separately by waitForReady() below (window.prerenderReady).
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      let host = '';
      try { host = new URL(req.url()).hostname; } catch { /* data:/blob: etc. */ }
      if (THIRD_PARTY_HOSTS.includes(host)) req.abort();
      else req.continue();
    });
    await page.goto(`${ORIGIN}${route}`, { waitUntil: 'load', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 500)); // let React mount before the first check
    await waitForReady(page);
    // Rows of the guide's "At a glance" table: hotels for /hotels.json and
    // /hotels.txt (scripts/hotels-feed.mjs), and both kinds for the London trip
    // pack PDF (scripts/trip-pack.mjs). The long excerpt attributes, and every
    // attribute on a restaurant row, are only for these: they're removed before
    // the HTML is saved (the same excerpts are already visible on the card).
    const agentRows = GUIDE_ROUTE_RE.test(route)
      ? await page.evaluate(() => {
          const table = document.querySelector('[data-agent-table]');
          if (!table) return [];
          const kind = table.getAttribute('data-agent-table');
          const pageText = document.body.textContent;
          const rows = [...table.querySelectorAll('tr[data-agent-name]')].map((tr) => ({
            kind,
            guideUrl: table.getAttribute('data-agent-guide-url'),
            guideTitle: table.getAttribute('data-agent-guide-title'),
            name: tr.getAttribute('data-agent-name'),
            city: tr.getAttribute('data-agent-city'),
            country: tr.getAttribute('data-agent-country'),
            address: tr.getAttribute('data-agent-address'),
            tags: tr.getAttribute('data-agent-tags'),
            excerpt: tr.getAttribute('data-agent-excerpt'),
            warningExcerpt: tr.getAttribute('data-agent-warning-excerpt'),
            evidence: tr.getAttribute('data-agent-evidence') === 'true',
            booking: tr.getAttribute('data-agent-booking'),
            onCard: pageText.includes(tr.getAttribute('data-agent-excerpt')),
          }));
          table.querySelectorAll('[data-agent-excerpt]').forEach((el) => {
            el.removeAttribute('data-agent-excerpt');
            el.removeAttribute('data-agent-warning-excerpt');
            if (kind === 'restaurant') {
              el.removeAttribute('data-agent-name');
              el.removeAttribute('data-agent-address');
            }
          });
          return rows;
        })
      : [];
    // index.html loads Google Fonts non-render-blocking via
    // media="print" onload="this.media='all'". By snapshot time that onload
    // has already fired in headless Chrome, so page.content() serializes
    // media="all" — turning the font CSS into a render-blocking request on
    // every prerendered page (PageSpeed "Render blocking requests"). Restore
    // the original async pattern in the saved HTML.
    const snapshot = GUIDE_ROUTE_RE.test(route)
      ? await page.evaluate(() => window.__guideSnapshot ?? null)
      : null;
    const rendered = (await page.content())
      .replaceAll(
        `media="all" onload="this.media='all'"`,
        `media="print" onload="this.media='all'"`,
      )
      .replace(THIRD_PARTY_SCRIPT_RE, '');
    const html = embedGuideSnapshot(rendered, snapshot);

    // A guide page must never be saved with robots noindex. That only
    // happens when the article's data failed to load at build time and the
    // page fell back to NotFound (which is noindex). Google then sees noindex
    // on a real guide: seen live for the Innsbruck restaurant guide in Search
    // Console ("Excluded by 'noindex' tag", 2026-12-04). Retry once; if it is
    // still noindex, main() writes the plain SPA shell there instead (no
    // robots meta, indexable) and the browser renders the real page.
    if (GUIDE_ROUTE_RE.test(route) && NOINDEX_RE.test(html)) {
      throw new Error('rendered with robots noindex (article data probably failed to load)');
    }
    if (GUIDE_ROUTE_RE.test(route) && LOAD_FAILED_RE.test(html)) {
      throw new Error('rendered the "could not load" state (article data failed to load)');
    }

    const outDir = route === '/' ? DIST : path.join(DIST, route);
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, 'index.html'), html);
    return { route, ok: true, bytes: html.length, agentRows, snapshot: !!snapshot };
  } catch (err) {
    if (attempt < 2) return renderRoute(browser, route, attempt + 1);
    return { route, ok: false, error: err.message };
  } finally {
    await page.close();
  }
}

async function waitForReady(page) {
  const start = Date.now();
  while (Date.now() - start < READY_TIMEOUT_MS) {
    const state = await page.evaluate(() => window.prerenderReady);
    if (state !== false) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  console.warn('[prerender] Timed out waiting for prerenderReady, snapshotting anyway');
}

async function main() {
  if (!existsSync(DIST)) {
    console.error('[prerender] dist/ not found — run `npm run build` first');
    process.exit(1);
  }

  // The client-only SPA shell, kept before '/' overwrites dist/index.html
  // with the prerendered homepage. Written three ways (see the rewrites at
  // the end of netlify.toml):
  //   spa.html  served (200) for the client-only routes and for guides
  //             published after this build. Before, those got dist/index.html,
  //             i.e. the prerendered homepage with the homepage's canonical,
  //             title and content until JavaScript replaced them.
  //   404.html  served with a real HTTP 404 for every other unknown URL
  //             (before: 200 + noindex NotFound, a "soft 404").
  //   <route>/index.html  for any route that fails to prerender, so it still
  //             loads normally instead of falling through to either of those.
  const shell = await readFile(path.join(DIST, 'index.html'), 'utf8');
  await writeFile(path.join(DIST, 'spa.html'), shell);
  await writeFile(path.join(DIST, '404.html'), shell);

  const { routes, articles } = await getRoutes();
  await writeLlmsTxt(articles);
  console.log(`[prerender] Rendering ${routes.length} routes`);

  const server = await startServer();
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu'],
    executablePath: process.env.PRERENDER_CHROME_PATH || undefined,
  });

  const results = [];
  for (const route of routes) {
    const result = await renderRoute(browser, route);
    results.push(result);
    console.log(result.ok
      ? `[prerender] OK   ${route} (${result.bytes} bytes)`
      : `[prerender] FAIL ${route}: ${result.error}`);
  }

  await writeHotelsFeed(results.flatMap((r) => (r.agentRows || []).filter((row) => row.kind === 'hotel')));
  await writePinterestFeed(browser, articles);
  // Pinterest 30-day test pack (scripts/pinterest-test.mjs): images + weekly
  // CSVs under /pinterest-test/, uploaded by hand. Posts nothing.
  await writePinterestTestPack(browser, DIST);
  const rowsOf = (route) => results.find((r) => r.route === route)?.agentRows || [];
  const tripPackOk = await writeTripPack(browser, DIST, rowsOf(HOTEL_GUIDE_ROUTE), rowsOf(RESTAURANT_GUIDE_ROUTE));
  // Gluten-free hotels pack: its hotels come from several guides.
  const gfPackOk = await writeGfHotelsPack(browser, DIST, new Map(results.map((r) => [r.route, r.agentRows || []])));
  await browser.close();
  server.close();

  console.log(`[prerender] Guide data embedded in ${results.filter((r) => r.snapshot).length} of ${articles.length} guides`);

  const failed = results.filter((r) => !r.ok);
  for (const { route } of failed) {
    if (route === '/') continue; // dist/index.html is still the shell
    const outDir = path.join(DIST, route);
    await mkdir(outDir, { recursive: true });
    await writeFile(path.join(outDir, 'index.html'), shell);
  }
  console.log(`[prerender] Done: ${results.length - failed.length}/${results.length} succeeded`);
  if (failed.length > 0) {
    console.warn('[prerender] Failed routes:', failed.map((f) => f.route).join(', '));
  }
  // Don't fail the whole deploy over a handful of flaky dynamic pages — a
  // partial prerender (falling back to the client-rendered SPA shell for the
  // routes that failed) is still strictly better than blocking every deploy.
  if (failed.length === results.length && results.length > 0) {
    console.error('[prerender] Every route failed — something is fundamentally broken, failing the build');
    process.exit(1);
  }
  // The guides offer this download, so a deploy without it would break the link.
  if (!tripPackOk) {
    console.error('[prerender] No London trip pack PDF, failing the build');
    process.exit(1);
  }
  if (!gfPackOk) {
    console.error('[prerender] No gluten-free hotels pack PDF, failing the build');
    process.exit(1);
  }
}

main();
