// Renders vertical 1000x1500 (2:3) Pinterest images, one per guide, with the
// guide's own title on them, at build time (called from prerender.mjs with
// its already-running headless browser). Written to dist/pins/<slug>.jpg.
//
// Why: Pinterest's feed is vertical, and pins with a readable text overlay
// get far more saves and clicks than plain landscape photos (the first RSS
// batch on 2026-12-10 was 136 landscape city photos with no text, so nothing
// on the pin said "food allergies"). Layout is split (photo on top, title
// panel below), so landscape hero photos are barely upscaled.
//
// Only real article data is used: title, content type, the allergens the
// article text itself mentions, and the hero photo with its credit.

export const PIN_WIDTH = 1000;
export const PIN_HEIGHT = 1500;
const PHOTO_HEIGHT = 880;

function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Asks Unsplash's image CDN for a crop at the exact size instead of
// upscaling the 1080px landscape version we store.
export function sizedPhotoUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'images.unsplash.com') {
      u.searchParams.set('fit', 'crop');
      u.searchParams.set('crop', 'entropy');
      u.searchParams.set('w', String(PIN_WIDTH));
      u.searchParams.set('h', String(PHOTO_HEIGHT));
      u.searchParams.set('q', '80');
      return u.toString();
    }
  } catch { /* keep as is */ }
  return url;
}

function titleSize(title) {
  const n = title.length;
  if (n <= 40) return 86;
  if (n <= 55) return 78;
  if (n <= 70) return 70;
  return 60;
}

export function pinHtml(a, allergenLabels = []) {
  const title = String(a.title || '').trim();
  const label = a.content_type === 'restaurant' ? 'Allergy-friendly restaurants' : 'Allergy-friendly hotels';
  const chips = allergenLabels.slice(0, 4).map((l) => `<span class="chip">${esc(l)}</span>`).join('');
  const creditText = String(a.hero_image_credit || '').replace(/\([^)]*\)/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  const credit = creditText ? `<div class="credit">${esc(creditText.slice(0, 80))}</div>` : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;800&display=block" rel="stylesheet">
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{width:${PIN_WIDTH}px;height:${PIN_HEIGHT}px;font-family:'Poppins',sans-serif;background:#0f4c45;overflow:hidden}
  .photo{position:relative;width:100%;height:${PHOTO_HEIGHT}px;background:#1d6b61}
  .photo img{width:100%;height:100%;object-fit:cover;display:block}
  .badge{position:absolute;top:40px;left:40px;background:#fff;color:#0f4c45;font-weight:800;font-size:30px;padding:14px 26px;border-radius:40px;letter-spacing:.5px}
  .credit{position:absolute;bottom:12px;right:16px;color:#fff;font-size:18px;opacity:.85;text-shadow:0 1px 3px rgba(0,0,0,.7)}
  .panel{height:${PIN_HEIGHT - PHOTO_HEIGHT}px;padding:48px 56px 40px;display:flex;flex-direction:column;justify-content:space-between;color:#fff}
  h1{font-weight:800;line-height:1.12;font-size:${titleSize(title)}px}
  .chips{display:flex;flex-wrap:wrap;gap:14px;margin-top:26px}
  .chip{background:#f6c445;color:#0f2d2a;font-weight:600;font-size:28px;padding:8px 22px;border-radius:30px}
  .foot{display:flex;justify-content:space-between;align-items:flex-end;font-size:28px;font-weight:600}
  .foot .sub{opacity:.85;font-size:24px;font-weight:600}
</style></head><body>
<div class="photo"><img src="${esc(sizedPhotoUrl(a.hero_image_url))}" alt="">
<div class="badge">${esc(label)}</div>${credit}</div>
<div class="panel"><div><h1>${esc(title)}</h1><div class="chips">${chips}</div></div>
<div class="foot"><span class="sub">Real guest reviews &middot; Read the guide</span><span>allergy-free-travel.com</span></div></div>
</body></html>`;
}

// Renders each article's pin with an open puppeteer browser. Returns the set
// of slugs that rendered; a failure only drops that one image (the feed then
// falls back to the hero photo for it). Never throws.
export async function renderPins(browser, articles, outDir, allergensFor, { writeFile, mkdir, join }) {
  const done = new Set();
  if (articles.length === 0) return done;
  await mkdir(outDir, { recursive: true });
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: PIN_WIDTH, height: PIN_HEIGHT, deviceScaleFactor: 1 });
    for (const a of articles) {
      try {
        await page.setContent(pinHtml(a, allergensFor(a)), { waitUntil: 'networkidle0', timeout: 20000 });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        const imgOk = await page.evaluate(() => {
          const img = document.querySelector('.photo img');
          return !!img && img.complete && img.naturalWidth > 0;
        });
        if (!imgOk) throw new Error('hero photo did not load');
        const buf = await page.screenshot({ type: 'jpeg', quality: 85 });
        await writeFile(join(outDir, `${a.slug}.jpg`), buf);
        done.add(a.slug);
      } catch (err) {
        console.warn(`[prerender] pin image failed for ${a.slug}: ${err.message}`);
      }
    }
  } finally {
    await page.close().catch(() => {});
  }
  return done;
}
