// Builds the free London trip pack (dist/downloads/london-trip-pack.pdf) at
// deploy time, called from prerender.mjs with its already-running browser.
//
// No review text goes into the PDF (owner, 2026-12-26: Google Maps Platform
// Terms 3.2.3 don't allow exporting it), and no street addresses or ratings.
// Each place in src/data/tripPackLondon.json has a summary in our own words and
// a link to the London guide that quotes the guest. The build checks every
// place against the two rendered guides: still listed, still showing the review
// the summary was written from, and no wording copied from that review.
//
// No affiliate links here (owner, 2026-12-26: partner terms for links inside a
// PDF are unverified). The pack links to the guides, where the disclosure is.
//
// If a new pack can't be built (a place or its review changed on a guide, a page
// overflowed, a guide didn't render), the PDF that is live now is shipped
// again and the run shows an error annotation. The build fails only when
// there is no live PDF to fall back on, so the download link never breaks.
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const SITE = 'https://www.allergy-free-travel.com';
export const PDF_PATH = 'downloads/london-trip-pack.pdf';
const UTM = 'utm_source=trip_pack&utm_medium=pdf&utm_campaign=london';
const WHATSAPP_URL = 'https://whatsapp.com/channel/0029VbEBxOf8vd1IejJMPx00';

export const HOTEL_GUIDE_ROUTE = '/destinations/london';
export const RESTAURANT_GUIDE_ROUTE = '/restaurants/exploring-london-food-allergies-guide';

const HOTELS_PER_PAGE = 4;
const RESTAURANTS_PER_PAGE = 6;
const MIN_PAGES = 8;
const MAX_PAGES = 10;

export function esc(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const siteUrl = (route) => `${SITE}${route.endsWith('/') ? route : `${route}/`}?${UTM}`;

const link = (route, label) => `<a href="${esc(siteUrl(route))}">${esc(label)}</a>`;

export const chunk = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

/** Identifies the review a summary was written from, without storing its text. */
export const reviewHash = (text) =>
  createHash('sha256').update(text.split(/\s+/).filter(Boolean).join(' ')).digest('hex').slice(0, 12);

// This many words in a row shared with the review counts as copying it.
const COPIED_WORDS = 5;
const words = (text) => text.toLowerCase().replace(/[’']/g, '').match(/[\p{L}\p{N}]+/gu) || [];

/** The first run of COPIED_WORDS words that `text` shares with `review`, or null. */
export function copiedPhrase(text, review) {
  const own = words(text);
  const source = ` ${words(review).join(' ')} `;
  for (let i = 0; i + COPIED_WORDS <= own.length; i++) {
    const phrase = own.slice(i, i + COPIED_WORDS).join(' ');
    if (source.includes(` ${phrase} `)) return phrase;
  }
  return null;
}

/**
 * The picked places, checked against the rows of the rendered guides. Throws
 * when a pick isn't on its guide, the guide shows another review than the one
 * summarized, or the summary copies the review.
 */
export function selectPlaces(picks, hotelRows, restaurantRows) {
  const check = (rows, pick, guide) => {
    const row = rows.find((r) => r.name === pick.name);
    if (!row) throw new Error(`"${pick.name}" is not on the London ${guide} guide`);
    if (!row.excerpt || !row.onCard) throw new Error(`"${pick.name}" has no guest review on the London ${guide} guide`);
    if (reviewHash(row.excerpt) !== pick.reviewHash) {
      throw new Error(`the review for "${pick.name}" changed: reread it, then update its summary and reviewHash (now ${reviewHash(row.excerpt)})`);
    }
    const copied = copiedPhrase(pick.summary, row.excerpt);
    if (copied) throw new Error(`the summary for "${pick.name}" copies the review: "${copied}"`);
    const { reviewHash: _, ...place } = pick;
    return { ...place, warning: Boolean(row.warningExcerpt) };
  };
  return {
    hotels: picks.hotels.map((p) => check(hotelRows, p, 'hotel')),
    restaurants: picks.restaurants.map((p) => check(restaurantRows, p, 'restaurant')),
  };
}

function placeHtml(place, guideRoute) {
  return `<article class="place">
  <h3>${esc(place.name)}</h3>
  <p class="area">${esc(place.area)}</p>
  <p>${esc(place.summary)}</p>
  ${place.warning ? '<p class="warning">Another guest reported a problem. Read that review on the guide before you decide.</p>' : ''}
  ${place.question ? `<p class="ask"><b>Ask:</b> ${esc(place.question)}</p>` : ''}
  ${place.note ? `<p class="note">${esc(place.note)}</p>` : ''}
  <p class="source">${link(guideRoute, "Read the guest's own words on the guide")}</p>
</article>`;
}

const listPages = (places, size, title, guideRoute, intro) =>
  chunk(places, size).map((group, i) => `<h2>${esc(title)}${i > 0 ? ' <small>continued</small>' : ''}</h2>
${i === 0 ? `<p class="lead">${intro}</p>` : ''}
${group.map((place) => placeHtml(place, guideRoute)).join('\n')}`);

export function packHtml({ hotels, restaurants, airlineCount, date }) {
  const updated = date.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const hotelPages = listPages(hotels, HOTELS_PER_PAGE, 'Hotels', HOTEL_GUIDE_ROUTE,
    'What one guest reported about each hotel, summed up by us, and a question worth asking before you book.');
  const restaurantPages = listPages(restaurants, RESTAURANTS_PER_PAGE, 'Restaurants', RESTAURANT_GUIDE_ROUTE,
    'What one guest reported about each restaurant, summed up by us.');
  const templatesPage = 2 + hotelPages.length + restaurantPages.length + 2;

  const pages = [
    `<div class="cover">
  <p class="brand">Allergy-Free Travel</p>
  <h1>London trip pack</h1>
  <p class="sub">${hotels.length} hotels and ${restaurants.length} restaurants, with what guests reported about eating there. For travelers with food allergies or coeliac disease.</p>
  <p class="updated">Updated ${esc(updated)}</p>
  <p class="story">I'm Aviad. My child has life-threatening allergies to peanuts and tree nuts, and I built this site because every trip meant hours of checking where we could stay.</p>
  <p class="safety"><b>Please read this first.</b> This pack is based on what individual guests reported. It is not a safety guarantee. Kitchens, menus and staff change. Confirm your allergens directly with each hotel and restaurant before you book and again when you arrive.</p>
</div>`,

    `<h2>How to use this pack</h2>
<ol class="steps">
  <li><b>Pick a few places.</b> The hotels start on page 3 and the restaurants on page ${3 + hotelPages.length}. One guest's good meal tells you a place is worth asking about. It can't tell you how your meal will go.</li>
  <li><b>Write before you book.</b> Page ${templatesPage} has an email for hotels and a short message for restaurants. Add your allergens and send.</li>
  <li><b>Judge the answer.</b> A useful reply says what they do in the kitchen and who to speak to. If it's vague, ask again or choose somewhere else.</li>
  <li><b>Ask again when you arrive.</b> The person who answered your email may not be the one cooking.</li>
</ol>
<h3 class="gap">About the guest reports</h3>
<p>Each one sums up a single guest's public review in our own words. We checked them against our London guides on ${esc(updated)}. The link under each place opens the guide, where you can read what the guest wrote. We only store short excerpts, so the full review may say more.</p>
<p>The guides list more places than this pack does. We left out the ones where the review was too short or too general to help you decide.</p>
<p class="links">${link(HOTEL_GUIDE_ROUTE, 'All London hotels')}<br>${link(RESTAURANT_GUIDE_ROUTE, 'All London restaurants')}</p>`,

    ...hotelPages,
    ...restaurantPages,

    `<h2>Your allergy card</h2>
<p class="lead">A card you can show to a waiter or hand to the kitchen, so nothing depends on being heard in a noisy room.</p>
<ol class="steps">
  <li>Open the free tool and choose your allergens.</li>
  <li>Choose the language. For London that's English, and you can make another one for your next trip.</li>
  <li>Save it to your phone or print it. There's no signup.</li>
</ol>
<p class="cta">${link('/allergy-translation-card', 'Make your free allergy card')}</p>
<p class="url">allergy-free-travel.com/allergy-translation-card/</p>
<h3 class="gap">When you show it</h3>
<p>Ask the waiter to take the card to the kitchen and come back with an answer. If you have coeliac disease, say so. Some people hear "gluten-free" as a preference.</p>`,

    `<h2>Messages you can copy</h2>
<h3>Email to a hotel</h3>
<div class="template">
<p><b>Subject:</b> Food allergy question before I book</p>
<p>Hello,</p>
<p>I'm planning to stay with you from [dates]. I have [allergy or coeliac disease] and can't eat [ingredients]. Traces [are / are not] a problem for me.</p>
<p>Could you tell me:<br>1. What can I eat at breakfast, and is it prepared separately?<br>2. How does your kitchen avoid cross-contact?<br>3. Who should I speak to when I arrive?</p>
<p>Could you also add this to my booking? Thank you.</p>
<p>[Name]</p>
</div>
<p class="note">Writing for someone else? Change "I have" to "My partner has" or "My child has".</p>
<h3 class="gap">Short message to a restaurant</h3>
<div class="template">
<p>Hello, I'd like to book for [number] on [date]. I have [allergy or coeliac disease] and can't eat [ingredients]. Can your kitchen prepare a meal without them and avoid cross-contact? Thank you, [Name]</p>
</div>`,

    `<h2>Before you travel</h2>
<ul class="checklist">
  <li>Email the hotel before you book, and keep the reply.</li>
  <li>Call restaurants a day or two ahead.</li>
  <li>Pack your medication in your hand luggage, with a copy of the prescription.</li>
  <li>Make your free allergy card and save it on your phone.</li>
  <li>Pack food for the journey and the first evening.</li>
  <li>Check the allergy wording in your travel insurance.</li>
  <li>Save 999, the UK emergency number.</li>
  <li>Ask again on arrival and at every meal.</li>
</ul>
<h3 class="gap">Notes</h3>
<div class="lines">${'<div></div>'.repeat(8)}</div>`,

    `<h2>More for your trip</h2>
<dl class="more">
  <dt>${link(HOTEL_GUIDE_ROUTE, 'London hotel guide')}</dt><dd>Every London hotel we list, with the guest's quote and a booking link.</dd>
  <dt>${link(RESTAURANT_GUIDE_ROUTE, 'London restaurant guide')}</dt><dd>Every London restaurant we list, with the guest's quote and its website.</dd>
  <dt>${link('/gluten-free', 'Gluten-free travel')}</dt><dd>Our gluten-free guides in one place, for London and other cities.</dd>
  <dt>${link('/destinations/airlines', 'Airline allergy policies')}</dt><dd>${airlineCount} airlines compared, for the flight there.</dd>
  <dt><a href="${WHATSAPP_URL}">Our WhatsApp channel</a></dt><dd>New guides as they come out.</dd>
</dl>
<p class="safety end">If you try one of these places, tell us how it went. Each hotel and restaurant on the guides has a "Share your experience" link.</p>`,
  ];

  const body = pages.map((html, i) => `<section class="page">
<div class="content">${html}</div>
<footer>${i === 0 ? '<span></span>' : '<span>Guest reports, not a safety guarantee. Confirm directly.</span>'}<span>${i + 1}</span></footer>
</section>`).join('\n');

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>London trip pack | Allergy-Free Travel</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Poppins:wght@600&display=block" rel="stylesheet">
<style>
${PACK_CSS}</style></head><body>${body}</body></html>`;
}

/** Page styles shared by every pack (A4, one .page section per page). */
export const PACK_CSS = `  @page{size:A4;margin:0}
  *{margin:0;padding:0;box-sizing:border-box}
  body{font:400 12pt/1.5 'Inter',Arial,sans-serif;color:#1f2937;-webkit-print-color-adjust:exact}
  .page{width:210mm;height:297mm;padding:18mm 20mm 0;display:flex;flex-direction:column;break-after:page;overflow:hidden}
  .page:last-child{break-after:auto}
  .content{flex:1;min-height:0;overflow:hidden}
  footer{height:16mm;display:flex;justify-content:space-between;align-items:center;font-size:8.5pt;color:#6b7280;flex:none}
  h1,h2,h3{font-family:'Poppins',Arial,sans-serif;font-weight:600;line-height:1.25;color:#115e59}
  h2{font-size:23pt;margin-bottom:4mm}
  h2 small{font:400 11pt 'Inter',Arial,sans-serif;color:#6b7280}
  h3{font-size:13pt;margin-bottom:1mm}
  h3.gap{margin-top:9mm;margin-bottom:2mm}
  p+p{margin-top:3mm}
  a{color:#0f766e;font-weight:600}
  .lead{margin-bottom:5mm;color:#4b5563}
  .page:first-child{background:#115e59;color:#fff}
  .page:first-child footer{color:#99f6e4}
  .cover{height:100%;display:flex;flex-direction:column}
  .cover h1{color:#fff;font-size:46pt;line-height:1.1;margin-top:52mm}
  .cover .brand{font-family:'Poppins',Arial,sans-serif;font-weight:600;font-size:13pt}
  .cover .sub{font-size:15pt;margin-top:6mm;max-width:145mm}
  .cover .updated{color:#99f6e4;margin-top:6mm}
  .cover .story{margin-top:auto;max-width:150mm}
  .cover .safety{margin-top:8mm;color:#1f2937;background:#fff}
  .safety{border-radius:3mm;padding:5mm 6mm;background:#fef3c7}
  .safety.end{margin-top:10mm;background:#f0fdfa}
  .place{padding:3.6mm 0;border-top:.3mm solid #d1d5db}
  .place .area{font-size:9.5pt;color:#6b7280;margin-bottom:1mm}
  .place .source{font-size:9.5pt;margin-top:1.5mm}
  .place p+p{margin-top:0}
  .place .ask{margin-top:2mm}
  .place .warning{margin-top:2mm;color:#92400e}
  .note{font-size:9.5pt;color:#6b7280;margin-top:1.5mm!important}
  .steps{padding-left:7mm}.steps li{margin-bottom:4mm;padding-left:1mm}
  .links{margin-top:6mm!important;line-height:1.9}
  .cta{margin-top:7mm}
  .cta a{display:inline-block;background:#0f766e;color:#fff;text-decoration:none;padding:3.5mm 6mm;border-radius:2mm}
  .url{font-size:9.5pt;color:#6b7280}
  .template{background:#f9fafb;border:.3mm solid #d1d5db;border-radius:2mm;padding:5mm 6mm}
  .checklist{list-style:none;margin-top:6mm}
  .checklist li{position:relative;padding:0 0 5mm 9mm}
  .checklist li::before{content:'';position:absolute;left:0;top:.8mm;width:4.2mm;height:4.2mm;border:.4mm solid #0f766e;border-radius:.8mm}
  .lines div{height:9mm;border-bottom:.3mm solid #d1d5db}
  .more dt{font-size:13pt;margin-top:6mm}
`;

/** Number of pages in a PDF written by Chrome (its page objects are uncompressed). */
export const pdfPageCount = (buffer) =>
  (Buffer.from(buffer).toString('latin1').match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;

export async function renderPack(browser, html, { minPages = MIN_PAGES, maxPages = MAX_PAGES } = {}) {
  const page = await browser.newPage();
  try {
    await page.setContent(html, { waitUntil: 'load', timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    const { total, overflowing } = await page.evaluate(() => {
      const contents = [...document.querySelectorAll('.content')];
      return {
        total: contents.length,
        overflowing: contents.flatMap((el, i) => (el.scrollHeight > el.clientHeight + 1 ? [i + 1] : [])),
      };
    });
    if (overflowing.length > 0) throw new Error(`text does not fit on page ${overflowing.join(', ')}`);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const count = pdfPageCount(pdf);
    if (count !== total) throw new Error(`expected ${total} pages, got ${count}`);
    if (count < minPages || count > maxPages) throw new Error(`${count} pages, expected ${minPages} to ${maxPages}`);
    return { pdf, count };
  } finally {
    await page.close();
  }
}

export async function countAirlines() {
  const source = await readFile(path.resolve('src/data/airlinePolicies.ts'), 'utf8');
  const count = (source.match(/^\s*airline:\s*["'`]/gm) || []).length;
  if (count === 0) throw new Error('could not count the airlines in src/data/airlinePolicies.ts');
  return count;
}

export async function fetchLivePdf(pdfPath = PDF_PATH) {
  const res = await fetch(`${SITE}/${pdfPath}`, { signal: AbortSignal.timeout(30000) });
  const body = Buffer.from(await res.arrayBuffer());
  // A missing file is answered with the site's HTML and status 200.
  if (!res.ok || body.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error('there is no live PDF');
  return body;
}

/** Writes dist/downloads/london-trip-pack.pdf. Returns false when no PDF could be written at all. */
export async function writeTripPack(browser, dist, hotelRows, restaurantRows, now = new Date()) {
  const file = path.join(dist, PDF_PATH);
  await mkdir(path.dirname(file), { recursive: true });
  try {
    const picks = JSON.parse(await readFile(path.resolve('src/data/tripPackLondon.json'), 'utf8'));
    const places = selectPlaces(picks, hotelRows, restaurantRows);
    const html = packHtml({ ...places, airlineCount: await countAirlines(), date: now });
    const { pdf, count } = await renderPack(browser, html);
    await writeFile(file, pdf);
    console.log(`[trip-pack] ${PDF_PATH}: ${count} pages, ${places.hotels.length} hotels, ${places.restaurants.length} restaurants`);
    return true;
  } catch (err) {
    console.error(`::error title=London trip pack not updated::${err.message}. Keeping the PDF that is live now. Fix src/data/tripPackLondon.json or the guide.`);
    try {
      await writeFile(file, await fetchLivePdf());
      return true;
    } catch (liveErr) {
      console.error(`::error title=London trip pack missing::${liveErr.message}`);
      return false;
    }
  }
}
