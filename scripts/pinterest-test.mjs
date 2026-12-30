// Pinterest 30-day test pack (owner list, 2026-12-30).
//
// Builds, from src/data/pinterestTest.json, everything the owner needs to run
// a fixed 20-pin test (5 pins a week for 4 weeks) by hand:
//   dist/pinterest-test/<key>.jpg      one fresh vertical 1000x1500 image per pin
//   dist/pinterest-test/week-<n>.csv   Pinterest's bulk-upload CSV for that week
//   dist/pinterest-test/all.csv        all 20 rows (for the measurement sheet)
//   dist/pinterest-test/pins.json      manifest: title, description, alt, link...
//   dist/pinterest-test/contact-sheet.html  all 20 pins on one page (noindex)
//
// Nothing here posts to Pinterest. The owner uploads a week's CSV himself in
// Pinterest (Settings > Import content > Upload .csv), which schedules the 5
// pins on the dates in the file. Why not the RSS feed or the API: the API is
// on Trial access (every production pin refused, code 29), and an RSS feed
// pins to one board only and on Pinterest's own schedule, while the test
// needs 4 boards and fixed dates.
//
// Images: a new layout, different from the automatic guide pins
// (scripts/pin-image.mjs), so Pinterest doesn't see the old creative again.
// Photos are Unsplash only (licensed for this); Google Places photos and
// business-website photos are never used. Allergy-card images show the card
// text from the site's own data (src/data/allergyCardLanguages.ts and the Thai
// peanut page), never new translations.
//
// Run by prerender.mjs with its browser (best effort, never fails the build),
// or by hand: node scripts/pinterest-test.mjs --out /tmp/pins [--og public/assets/og]

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE = 'https://www.allergy-free-travel.com';
export const MEDIA_BASE = `${SITE}/pinterest-test`;
export const W = 1000;
export const H = 1500;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const BOARDS = [
  'Allergy friendly travel guides',
  'Allergy-Friendly Hotels',
  'Allergy Cards by Language',
  'Airline Allergy Policies',
];

// Words our own pin text must never use: a promise of safety, a guarantee or
// an absolute. Same spirit as pinterest-feed.mjs's PROMISE, applied to pin
// titles, descriptions and the words drawn on the images. The brand name
// "Allergy-Free Travel" is removed before the check.
export const PROMISE = /\bsafe(?:r|st|ly|ty)?\b|worry[- ]free|without worr|stress[- ]free|peace of mind|\bguarantee[ds]?\b|\b100 ?%|\bensur(?:e|es|ing)\b|allergen[- ]free|risk[- ]free|\bfor everyone\b/i;
// "not a guarantee" is the disclaimer itself and is allowed.
export function promiseIn(text) {
  const t = String(text || '').replace(/Allergy-Free Travel/g, '').replace(/not a guarantee/gi, '');
  const m = t.match(PROMISE);
  return m ? m[0] : null;
}

export async function loadTestList(file = path.join(ROOT, 'src/data/pinterestTest.json')) {
  return JSON.parse(await readFile(file, 'utf8'));
}

export function landingUrl(pin, list) {
  const q = new URLSearchParams({
    utm_source: 'pinterest',
    utm_medium: 'pin',
    utm_campaign: `${list.campaignPrefix}${pin.week}`,
    utm_content: pin.key,
  });
  return `${SITE}${pin.path}?${q.toString()}`;
}

// Mon..Fri of the pin's week, one pin a day, in list order.
export function publishDate(pin, list) {
  const inWeek = list.pins.filter((p) => p.week === pin.week).sort((a, b) => a.n - b.n);
  const day = inWeek.findIndex((p) => p.n === pin.n);
  const start = new Date(`${list.weekStarts[pin.week - 1]}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() + day);
  start.setUTCHours(list.publishHourUtc || 15);
  return start.toISOString().slice(0, 19);
}

export const mediaUrl = (pin) => `${MEDIA_BASE}/${pin.key}.jpg`;

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Column names exactly as Pinterest's bulk upload expects them
// (help.pinterest.com, "Bulk upload Pins"): Title max 100, Description max
// 500, Thumbnail empty for images, Publish date YYYY-MM-DDTHH:MM:SS in UTC.
export const CSV_COLUMNS = ['Title', 'Media URL', 'Pinterest board', 'Thumbnail', 'Description', 'Link', 'Publish date', 'Keywords'];

export function pinCsv(pins, list) {
  const rows = pins.map((p) => [p.title, mediaUrl(p), p.board, '', p.description, landingUrl(p, list), publishDate(p, list), p.keywords]);
  return [CSV_COLUMNS, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}

export function manifest(list) {
  return list.pins.map((p) => ({
    n: p.n, week: p.week, key: p.key, board: p.board, title: p.title, description: p.description,
    alt: p.alt, keywords: p.keywords, landing: landingUrl(p, list), media: mediaUrl(p), publish_utc: publishDate(p, list),
  }));
}

// ---- Card text from the site's own data ------------------------------------

export async function loadCardLanguages() {
  const { transform } = await import('esbuild');
  const src = await readFile(path.join(ROOT, 'src/data/allergyCardLanguages.ts'), 'utf8');
  const { code } = await transform(src, { loader: 'ts', format: 'esm' });
  const mod = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  return mod.ALLERGY_CARD_LANGUAGES;
}

export async function loadThaiPeanutCard() {
  const src = await readFile(path.join(ROOT, 'src/pages/ThaiPeanutAllergyCard.tsx'), 'utf8');
  const title = src.match(/CARD_TITLE = \{ th: '([^']+)', en: '([^']+)' \}/);
  const lines = [...src.matchAll(/\{\s*th: '([^']+)',\s*en: ['"]([^'"]+)['"],?\s*\}/g)].map((m) => ({ th: m[1], en: m[2] }));
  const amb = src.match(/Emergency in Thailand: ambulance <strong>(\d+)<\/strong>/);
  if (!title || lines.length < 2) throw new Error('Thai peanut card text not found in ThaiPeanutAllergyCard.tsx');
  return { title: { th: title[1], en: title[2] }, lines, emergency: amb ? `${amb[1]} ambulance` : '' };
}

// ---- Image templates ---------------------------------------------------------

function esc(text) {
  return String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function sizedPhoto(url, w = W, h = 980) {
  try {
    const u = new URL(url);
    if (u.hostname === 'images.unsplash.com') {
      for (const [k, v] of Object.entries({ fit: 'crop', crop: 'entropy', w: String(w), h: String(h), q: '80', auto: 'format' })) u.searchParams.set(k, v);
      return u.toString();
    }
  } catch { /* keep */ }
  return url;
}

function titleSize(t, base = 84) {
  const n = t.length;
  if (n <= 40) return base;
  if (n <= 50) return base - 8;
  if (n <= 58) return base - 14;
  return base - 20;
}

const FONTS = '<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700;9..144,800&family=Inter:wght@500;600;700&family=Noto+Sans+JP:wght@500;700&family=Noto+Sans+Thai:wght@500;700&display=block" rel="stylesheet">';
const DISCLAIMER = 'Guest reports, not a guarantee. Confirm directly.';

function shell(body, css) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${FONTS}<style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;font-family:'Inter','Noto Sans JP','Noto Sans Thai',sans-serif;background:#fbf4e6;color:#16302b}
.brand{font-family:'Inter';font-weight:700;font-size:30px;letter-spacing:.3px}
.note{font-size:24px;font-weight:600;opacity:.8}
.kicker{display:inline-block;font-weight:700;font-size:28px;letter-spacing:1.5px;text-transform:uppercase;color:#b3541e}
h1{font-family:'Fraunces',serif;font-weight:800;line-height:1.05;letter-spacing:-.5px}
.chips{display:flex;flex-wrap:wrap;gap:12px}
.chip{border:3px solid #16302b;border-radius:40px;padding:8px 22px;font-weight:700;font-size:26px}
${css}
</style></head><body>${body}</body></html>`;
}

function photoPin(pin) {
  const c = pin.creative;
  const chips = (c.chips || []).map((x) => `<span class="chip">${esc(x)}</span>`).join('');
  return shell(`
<div class="ph"><img src="${esc(sizedPhoto(c.photo, W, 900))}" alt=""><div class="credit">${esc(c.credit || '')}</div></div>
<div class="card">
  <div class="kicker">${esc(c.kicker)}</div>
  <h1 style="font-size:${titleSize(pin.title)}px">${esc(pin.title)}</h1>
  <div class="chips">${chips}</div>
  <div class="foot"><span class="note">${esc(DISCLAIMER)}</span><span class="brand">allergy-free-travel.com</span></div>
</div>`, `
.ph{position:absolute;top:0;left:0;width:${W}px;height:900px;background:linear-gradient(160deg,#2e6b5f,#16302b)}
.ph img{width:100%;height:100%;object-fit:cover;display:block}
.credit{position:absolute;top:18px;right:22px;color:#fff;font-size:18px;opacity:.9;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.card{position:absolute;left:44px;right:44px;bottom:44px;min-height:700px;background:#fbf4e6;border-radius:36px;padding:52px 52px 40px;display:flex;flex-direction:column;gap:30px;box-shadow:0 18px 50px rgba(0,0,0,.25)}
.card h1{color:#16302b}
.foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;border-top:3px solid #16302b;padding-top:24px}`);
}

function typePin(pin) {
  const c = pin.creative;
  const chips = (c.chips || []).map((x) => `<span class="chip">${esc(x)}</span>`).join('');
  const dark = /vegas/i.test(c.city || '');
  const bg = dark ? '#141b2d' : '#1f5c50';
  const accent = dark ? '#ff5fa2' : '#f2b84b';
  const pattern = Array.from({ length: 14 }, () => `<span>${esc(c.city)}</span>`).join('');
  return shell(`
<div class="pat">${pattern}</div>
<div class="inner">
  <div class="kicker">${esc(c.kicker)}</div>
  <h1 style="font-size:${titleSize(pin.title, 96)}px">${esc(pin.title)}</h1>
  <div class="chips">${chips}</div>
  <div class="foot"><span class="note">${esc(DISCLAIMER)}</span><span class="brand">allergy-free-travel.com</span></div>
</div>`, `
body{background:${bg};color:#fff}
.pat{position:absolute;inset:-40px;display:flex;flex-direction:column;gap:6px;transform:rotate(-8deg);opacity:.09;font-family:'Fraunces';font-weight:800;font-size:120px;white-space:nowrap;line-height:1}
.inner{position:absolute;inset:70px 64px 64px;display:flex;flex-direction:column;gap:38px}
.kicker{color:${accent}}
h1{color:#fff;margin-top:120px}
.chip{border-color:${accent};color:${accent}}
.foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;border-top:3px solid ${accent};padding-top:24px}`);
}

function cityHubPin(pin) {
  const c = pin.creative;
  const tiles = c.cities.map((x, i) => `<span class="tile t${i % 4}">${esc(x)}</span>`).join('');
  return shell(`
<div class="inner">
  <div class="kicker">${esc(c.kicker)}</div>
  <h1 style="font-size:${titleSize(pin.title, 92)}px">${esc(pin.title)}</h1>
  <div class="tiles">${tiles}</div>
  <div class="chips"><span class="chip">Gluten-free hotels</span><span class="chip">Restaurants</span><span class="chip">Free celiac card</span></div>
  <div class="foot"><span class="note">${esc(DISCLAIMER)}</span><span class="brand">allergy-free-travel.com</span></div>
</div>`, `
.inner{position:absolute;inset:90px 64px 64px;display:flex;flex-direction:column;gap:56px}
.tiles{display:flex;flex-wrap:wrap;gap:20px;margin-top:20px}
.tile{font-weight:700;font-size:46px;padding:20px 34px;border-radius:24px;color:#fff}
.t0{background:#1f5c50}.t1{background:#b3541e}.t2{background:#2f4b7c}.t3{background:#7a5c1e}
.foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;border-top:3px solid #16302b;padding-top:24px}`);
}

function airlinePin(pin) {
  const c = pin.creative;
  const qs = c.questions.map((q) => `<li>${esc(q)}</li>`).join('');
  return shell(`
<div class="ph"><img src="${esc(sizedPhoto(c.photo, W, 620))}" alt=""><div class="credit">${esc(c.credit || '')}</div></div>
<div class="inner">
  <div class="kicker">${esc(c.kicker)}</div>
  <h1 style="font-size:${titleSize(pin.title, 82)}px">${esc(pin.title)}</h1>
  <ol>${qs}</ol>
  <div class="foot"><span class="note">Policies change. Confirm with the airline before you fly.</span><span class="brand">allergy-free-travel.com</span></div>
</div>`, `
.ph{height:620px;background:linear-gradient(160deg,#2f4b7c,#16302b)}
.ph img{width:100%;height:100%;object-fit:cover;display:block}
.credit{position:absolute;top:18px;right:22px;color:#fff;font-size:18px;opacity:.9;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.inner{position:absolute;top:580px;left:44px;right:44px;bottom:44px;background:#fbf4e6;border-radius:36px;padding:48px 52px 40px;display:flex;flex-direction:column;gap:26px;box-shadow:0 18px 50px rgba(0,0,0,.2)}
ol{list-style:none;counter-reset:q;display:flex;flex-direction:column;gap:14px}
ol li{counter-increment:q;font-size:34px;font-weight:600;display:flex;gap:18px;align-items:center}
ol li::before{content:counter(q);flex:0 0 52px;height:52px;border-radius:50%;background:#2f4b7c;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center;font-size:28px}
.foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;border-top:3px solid #16302b;padding-top:22px}`);
}

// Local previews only (this sandbox can't reach images.unsplash.com): a flat
// placeholder in place of the photo. Never used by the build.
const STUB_PHOTO = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7aa89c"/><stop offset="1" stop-color="#2e5049"/></linearGradient></defs><rect width="1000" height="900" fill="url(#g)"/><text x="500" y="450" font-size="44" fill="#fff" text-anchor="middle" font-family="sans-serif">photo (Unsplash, rendered on the real build)</text></svg>').toString('base64');

const FONT_FOR = { ja: "'Noto Sans JP'", th: "'Noto Sans Thai'" };

function cardShell(pin, cardInner, lang = '', extra = '') {
  const c = pin.creative;
  const font = FONT_FOR[lang] || "'Inter'";
  return shell(`
<div class="inner">
  <div class="kicker">${esc(c.kicker)}</div>
  <h1 style="font-size:${titleSize(pin.title, 86)}px">${esc(pin.title)}</h1>
  <div class="paper" lang="${esc(lang)}">${cardInner}</div>
  ${extra ? `<div class="sos">${esc(extra)}</div>` : ''}
  <div class="chips2"><span>Pick your allergens</span><span>Print or save to phone</span></div>
  <div class="foot"><span class="note">Have a local speaker read it back. Confirm ingredients with staff.</span><span class="brand">allergy-free-travel.com</span></div>
</div>`, `
body{background:#1f5c50;color:#fff}
.inner{position:absolute;inset:70px 60px 60px;display:flex;flex-direction:column;gap:34px}
.kicker{color:#f2b84b}
h1{color:#fff}
.paper{background:#fff;color:#16302b;border-radius:28px;padding:40px 44px;transform:rotate(-1.5deg);box-shadow:0 20px 50px rgba(0,0,0,.3);display:flex;flex-direction:column;gap:18px}
.paper .lead{font-family:${font},'Inter';font-weight:700;font-size:40px;line-height:1.3}
.paper .en{font-size:24px;opacity:.7;font-weight:600}
.paper .row{display:flex;justify-content:space-between;gap:20px;border-top:2px dashed #c9c2b2;padding-top:14px;font-size:30px}
.paper .row b{font-family:${font},'Inter','Noto Sans JP','Noto Sans Thai';font-weight:700}
.paper .tag{display:inline-block;background:#f2b84b;color:#16302b;font-weight:700;font-size:22px;padding:6px 16px;border-radius:20px;align-self:flex-start}
.sos{align-self:flex-start;background:#b3541e;color:#fff;font-weight:700;font-size:30px;padding:12px 24px;border-radius:16px;margin-top:10px}
.chips2{display:flex;gap:14px;flex-wrap:wrap}.chips2 span{border:3px solid #f2b84b;color:#f2b84b;border-radius:40px;padding:8px 22px;font-weight:700;font-size:26px}
.foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;border-top:3px solid #f2b84b;padding-top:22px}`);
}

function languageCardPin(pin, lang) {
  const lead = lang.phrases[0];
  const short = lang.allergens.filter((a) => a.local.length <= 14);
  const rows = (short.length >= 4 ? short : lang.allergens).slice(0, 4).map((a) => `<div class="row"><span>${esc(a.en)}</span><b>${esc(a.local)}</b></div>`).join('');
  return cardShell(pin, `
<span class="tag">${esc(lang.name)} · ${esc(lang.nativeName)}</span>
<div class="lead">${esc(lead.local)}</div>
<div class="en">${esc(lead.en)}</div>
${rows}`, lang.htmlLang, emergencyLine(lang));
}

// "In Japan: 119 Ambulance and fire", straight from the page's own data.
function emergencyLine(lang) {
  const e = (lang.emergency || [])[0];
  return e ? `In ${lang.country}: ${e.number} (${e.label})` : '';
}

function thaiCardPin(pin, thai) {
  return cardShell(pin, `
<span class="tag">Thai · ภาษาไทย</span>
<div class="lead">${esc(thai.title.th)}</div>
<div class="en">${esc(thai.title.en)}</div>
<div class="lead" style="font-size:32px">${esc(thai.lines[0].th)}</div>
<div class="en">${esc(thai.lines[0].en)}</div>`, 'th', thai.emergency ? `In Thailand: ${thai.emergency}` : '');
}

function cardHubPin(pin, languages) {
  const names = languages.slice(0, 6).map((l) => `<div class="row"><span>${esc(l.name)}</span><b>${esc(l.nativeName)}</b></div>`).join('');
  return cardShell(pin, `
<span class="tag">Pick your allergens · choose a language</span>
<div class="lead" style="font-size:36px">I have a food allergy.</div>
${names}
<div class="en">...and more, 28 languages in all</div>`);
}

export function pinHtml(pin, data) {
  if (data.stubPhotos && pin.creative.photo) pin = { ...pin, creative: { ...pin.creative, photo: STUB_PHOTO } };
  const c = pin.creative;
  switch (c.type) {
    case 'photo': return photoPin(pin);
    case 'type': return typePin(pin);
    case 'cityHub': return cityHubPin(pin);
    case 'airline': return airlinePin(pin);
    case 'card': {
      const lang = data.languages.find((l) => l.slug === c.lang);
      if (!lang) throw new Error(`no allergy card language ${c.lang}`);
      return languageCardPin(pin, lang);
    }
    case 'thaiCard': return thaiCardPin(pin, data.thai);
    case 'cardHub': return cardHubPin(pin, data.languages);
    default: throw new Error(`unknown creative type ${c.type}`);
  }
}

// Every word drawn on a pin image, for the no-promise check in the tests.
export function imageText(pin, data) {
  return pinHtml(pin, data).replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, ' ');
}

export async function loadCardData() {
  return { languages: await loadCardLanguages(), thai: await loadThaiPeanutCard() };
}

// Renders one image per pin. A photo pin whose photo doesn't load is left
// out (not drawn without its photo), so a broken image never reaches the
// pack; the build log and pins.json say which ones are missing.
export async function renderTestPins(browser, list, outDir, data) {
  await mkdir(outDir, { recursive: true });
  const done = new Set();
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    for (const pin of list.pins) {
      try {
        await page.setContent(pinHtml(pin, data), { waitUntil: 'networkidle0', timeout: 30000 });
        await page.evaluate(() => document.fonts && document.fonts.ready);
        const ok = await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0));
        if (!ok) throw new Error('photo did not load');
        await writeFile(path.join(outDir, `${pin.key}.jpg`), await page.screenshot({ type: 'jpeg', quality: 86 }));
        done.add(pin.key);
      } catch (err) {
        console.warn(`[pinterest-test] ${pin.key}: ${err.message}`);
      }
    }
  } finally {
    await page.close().catch(() => {});
  }
  return done;
}

export function contactSheetHtml(list, rendered, version = Date.now()) {
  const cards = manifest(list).map((p) => `
<figure>
  ${rendered.has(p.key) ? `<img src="${esc(p.key)}.jpg?v=${esc(version)}" alt="${esc(p.alt)}" width="250" height="375">` : '<div class="missing">image not rendered</div>'}
  <figcaption><b>W${p.week} #${p.n} · ${esc(p.board)}</b><br>${esc(p.title)}<br><small>${esc(p.publish_utc)} UTC · utm_content=${esc(p.key)}</small></figcaption>
</figure>`).join('');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow">
<title>Pinterest test pack: 20 pins</title>
<style>body{font-family:system-ui,sans-serif;margin:24px;background:#f4f1ea;color:#16302b}
.grid{display:grid;grid-template-columns:repeat(5,250px);gap:20px}figure{margin:0}img{display:block;border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,.15)}
figcaption{font-size:12px;margin-top:6px;line-height:1.35}.missing{width:250px;height:375px;background:#ddd;display:flex;align-items:center;justify-content:center;border-radius:12px}</style>
</head><body><h1>Pinterest 30-day test: 20 pins (not published)</h1>
<p>Week CSVs: <a href="week-1.csv">week 1</a> · <a href="week-2.csv">week 2</a> · <a href="week-3.csv">week 3</a> · <a href="week-4.csv">week 4</a> · <a href="all.csv">all</a> · <a href="pins.json">pins.json</a></p>
<div class="grid">${cards}</div></body></html>`;
}

// Called by prerender.mjs. Best effort: returns false on any failure.
export async function writePinterestTestPack(browser, distDir, { stubPhotos = false } = {}) {
  try {
    const list = await loadTestList();
    const out = path.join(distDir, 'pinterest-test');
    const data = { ...(await loadCardData()), stubPhotos };
    const rendered = browser ? await renderTestPins(browser, list, out, data) : new Set();
    await mkdir(out, { recursive: true });
    // Only rows whose image rendered go into the CSVs, so an upload never
    // points Pinterest at a missing file.
    const ready = list.pins.filter((p) => rendered.has(p.key));
    for (const w of [1, 2, 3, 4]) await writeFile(path.join(out, `week-${w}.csv`), pinCsv(ready.filter((p) => p.week === w), list));
    await writeFile(path.join(out, 'all.csv'), pinCsv(ready, list));
    await writeFile(path.join(out, 'pins.json'), JSON.stringify(manifest(list).map((p) => ({ ...p, image_rendered: rendered.has(p.key) })), null, 2));
    await writeFile(path.join(out, 'contact-sheet.html'), contactSheetHtml(list, rendered));
    console.log(`[prerender] pinterest-test: ${rendered.size}/${list.pins.length} pin images`);
    if (rendered.size < list.pins.length) console.log(`::warning::Pinterest test pack: ${list.pins.length - rendered.size} pin image(s) did not render, see the log`);
    return rendered.size === list.pins.length;
  } catch (err) {
    console.warn('[prerender] Could not write the Pinterest test pack:', err.message);
    return false;
  }
}

// 1200x630 share image for the allergy card pages. The pages point at
// /assets/og/allergy-translation-card.png, which didn't exist (404 found in
// the 2026-12-30 Pinterest audit), so Pinterest/Facebook previews of every
// card page had no image.
export async function renderCardOgImage(browser, file, data) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    const names = data.languages.slice(0, 5).map((l) => `<span>${esc(l.nativeName)}</span>`).join('');
    await page.setContent(`<!DOCTYPE html><html><head><meta charset="utf-8">${FONTS}<style>
*{margin:0;padding:0;box-sizing:border-box}body{width:1200px;height:630px;background:#1f5c50;color:#fff;font-family:'Inter',sans-serif;overflow:hidden}
.l{position:absolute;left:64px;top:70px;width:560px}.k{color:#f2b84b;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;font-size:24px}
h1{font-family:'Fraunces',serif;font-weight:800;font-size:66px;line-height:1.05;margin:22px 0}.b{font-weight:700;font-size:26px;position:absolute;left:64px;bottom:56px}
.p{position:absolute;right:64px;top:80px;width:470px;background:#fff;color:#16302b;border-radius:24px;padding:34px;transform:rotate(2deg);box-shadow:0 20px 50px rgba(0,0,0,.3);font-size:28px;display:flex;flex-direction:column;gap:12px}
.p span{border-top:2px dashed #c9c2b2;padding-top:10px;font-family:'Noto Sans JP','Noto Sans Thai','Inter';font-weight:700}.p b{font-size:32px}
</style></head><body><div class="l"><div class="k">Free · printable · no signup</div><h1>Allergy translation card in 28 languages</h1></div>
<div class="b">allergy-free-travel.com</div><div class="p"><b>I have a food allergy.</b>${names}</div></body></html>`, { waitUntil: 'networkidle0', timeout: 30000 });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, await page.screenshot({ type: 'png' }));
  } finally {
    await page.close().catch(() => {});
  }
}

// CLI: node scripts/pinterest-test.mjs --out <dir> [--og <dir>] [--stub-photos]
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
  const out = arg('--out') || 'dist';
  const og = arg('--og');
  const { default: puppeteer } = await import('puppeteer');
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
  try {
    await writePinterestTestPack(browser, out, { stubPhotos: process.argv.includes('--stub-photos') });
    if (og) await renderCardOgImage(browser, path.join(og, 'allergy-translation-card.png'), await loadCardData());
  } finally {
    await browser.close();
  }
}
