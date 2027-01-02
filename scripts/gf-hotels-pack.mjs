// Builds the free gluten-free hotels pack (dist/downloads/gluten-free-hotels-pack.pdf)
// at deploy time, called from prerender.mjs with its already-running browser.
// Owner approved the pack and its 7 hotels on 2026-12-29; it follows the London
// trip pack (scripts/trip-pack.mjs) and reuses its checks and page styles.
//
// Same rules as the London pack:
//   - No review text in the PDF (Google Maps Platform Terms 3.2.3), no street
//     addresses or ratings. Each hotel in src/data/tripPackGlutenFreeHotels.json
//     has a summary in our own words and a link to the guide that quotes the guest.
//   - The build checks every hotel against its rendered guide: still listed,
//     still showing the review the summary was written from, no wording copied.
//   - No affiliate links in the PDF. The links go to the guides, where the
//     Booking button and its disclosure are.
//   - Nothing on the site is gated: every hotel is also on /gluten-free-hotels/.
//   - No "safe" in our own voice: the pack says what guests reported.
// The cover has no personal story: it says how the hotels were picked.
//
// If a new pack can't be built, the live PDF is shipped again with an error
// annotation; the build fails only when there is no PDF at all (the offer links to it).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  esc, chunk, reviewHash, copiedPhrase, renderPack, countAirlines, fetchLivePdf, PACK_CSS,
} from './trip-pack.mjs';

const SITE = 'https://www.allergy-free-travel.com';
export const GF_PDF_PATH = 'downloads/gluten-free-hotels-pack.pdf';
export const GF_DATA_FILE = 'src/data/tripPackGlutenFreeHotels.json';
const UTM = 'utm_source=gf_pack&utm_medium=pdf&utm_campaign=gluten-free-hotels';
const WHATSAPP_URL = 'https://whatsapp.com/channel/0029VbEBxOf8vd1IejJMPx00';
const HOTELS_PER_PAGE = 4;

export const gfSiteUrl = (route) => `${SITE}${route.endsWith('/') ? route : `${route}/`}?${UTM}`;
const link = (route, label) => `<a href="${esc(gfSiteUrl(route))}">${esc(label)}</a>`;

/** Every guide route the pack's hotels come from (prerender passes their rows). */
export const gfGuideRoutes = (picks) => [...new Set(picks.hotels.map((h) => h.guideRoute))];

/**
 * The picked hotels, checked against the rows of their rendered guides
 * (rowsByRoute: guide route -> agent rows). Throws when a pick isn't on its
 * guide, the guide shows another review than the one summarized, the card now
 * shows another guest's problem report, or the summary copies the review.
 */
export function selectGfHotels(picks, rowsByRoute) {
  return picks.hotels.map((pick) => {
    const rows = rowsByRoute.get(pick.guideRoute) || [];
    const row = rows.find((r) => r.name === pick.name);
    if (!row) throw new Error(`"${pick.name}" is not on ${pick.guideRoute}`);
    if (!row.excerpt || !row.onCard) throw new Error(`"${pick.name}" has no guest review on ${pick.guideRoute}`);
    if (reviewHash(row.excerpt) !== pick.reviewHash) {
      throw new Error(`the review for "${pick.name}" changed: reread it, then update its summary and reviewHash (now ${reviewHash(row.excerpt)})`);
    }
    if (row.warningExcerpt) {
      throw new Error(`"${pick.name}" now shows another guest's problem report on ${pick.guideRoute}: pick another hotel`);
    }
    const copied = copiedPhrase(pick.summary, row.excerpt);
    if (copied) throw new Error(`the summary for "${pick.name}" copies the review: "${copied}"`);
    const { reviewHash: _, ...hotel } = pick;
    return hotel;
  });
}

function hotelHtml(hotel) {
  return `<article class="place">
  <h3>${esc(hotel.name)}</h3>
  <p class="area">${esc(hotel.area)}</p>
  <p>${esc(hotel.summary)}</p>
  <p class="ask"><b>Ask:</b> ${esc(hotel.question)}</p>
  <p class="source">${link(hotel.guideRoute, `Read the guest's own words on our ${hotel.guideLabel}`)}</p>
</article>`;
}

export function gfPackHtml({ hotels, airlineCount, date }) {
  const updated = date.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const hotelPages = chunk(hotels, HOTELS_PER_PAGE).map((group, i) => `<h2>The hotels${i > 0 ? ' <small>continued</small>' : ''}</h2>
${i === 0 ? '<p class="lead">What one guest reported about each hotel, summed up by us, and a question worth asking before you book.</p>' : ''}
${group.map(hotelHtml).join('\n')}`);
  const templatesPage = 2 + hotelPages.length + 2;

  const pages = [
    `<div class="cover">
  <p class="brand">Allergy-Free Travel</p>
  <h1>${hotels.length} hotels where coeliac guests reported gluten-free meals</h1>
  <p class="sub">From Rome to Kyoto, picked from the guest reviews in our hotel guides. For travelers with coeliac disease or a gluten allergy.</p>
  <p class="updated">Updated ${esc(updated)}</p>
  <p class="safety"><b>Please read this first.</b> This pack is based on what individual guests reported. It is not a safety guarantee. Kitchens, menus and staff change. Confirm your needs directly with each hotel before you book and again when you arrive.</p>
</div>`,

    `<h2>How we picked these hotels</h2>
<p>Our hotel guides quote guest reviews from Google. From the hotels where a guest described gluten-free food they were given, we picked ${hotels.length} in different countries, from city hotels to beach resorts.</p>
<ul class="checklist">
  <li>A guest described what they ate, not only that gluten-free food exists.</li>
  <li>Where we could, the guest says they have coeliac disease or travel with someone who does. Where the guest doesn't say, the summary tells you.</li>
  <li>No guest review on our guide reports a gluten problem at the hotel.</li>
</ul>
<h3 class="gap">How to use this pack</h3>
<ol class="steps">
  <li><b>Write before you book.</b> Each hotel has a question to ask, and page ${templatesPage} has an email you can copy.</li>
  <li><b>Judge the answer.</b> A useful reply says what the kitchen does and who to speak to. If it's vague, ask again or choose another hotel.</li>
  <li><b>Ask again when you arrive.</b> The person who answered your email may not be the one cooking.</li>
</ol>
<p class="note">Each summary sums up one guest's public review in our own words, checked against our guides on ${esc(updated)}. The link under each hotel opens the guide, where you can read what the guest wrote.</p>`,

    ...hotelPages,

    `<h2>Your allergy card</h2>
<p class="lead">A card in the local language you can show to a waiter or hand to the kitchen, so nothing depends on being heard in a noisy room.</p>
<ol class="steps">
  <li>Open the free tool and choose gluten or coeliac disease, and any other allergens.</li>
  <li>Choose the language of the country you're going to: Italian, Greek, Thai, Japanese, Czech and more.</li>
  <li>Save it to your phone or print it. There's no signup.</li>
</ol>
<p class="cta">${link('/allergy-translation-card', 'Make your free allergy card')}</p>
<p class="url">allergy-free-travel.com/allergy-translation-card/</p>
<h3 class="gap">When you show it</h3>
<p>Say that you have coeliac disease, not only that you eat gluten-free. Some staff hear "gluten-free" as a preference. Ask the waiter to take the card to the kitchen and come back with an answer.</p>`,

    `<h2>An email you can copy</h2>
<h3>To a hotel, before you book</h3>
<div class="template">
<p><b>Subject:</b> Coeliac disease: question before I book</p>
<p>Hello,</p>
<p>I'm planning to stay with you from [dates]. I have coeliac disease, so I can't eat gluten, and even small traces make me ill.</p>
<p>Could you tell me:<br>1. What can I eat at breakfast, and is it prepared and served apart from other bread?<br>2. Is there a separate toaster, and can the kitchen avoid cross-contact for my meals?<br>3. Who should I speak to when I arrive?</p>
<p>Could you also add this to my booking? Thank you.</p>
<p>[Name]</p>
</div>
<p class="note">Writing for someone else? Change "I have" to "My partner has" or "My child has". Keep the reply, and show it when you check in.</p>`,

    `<h2>Before you travel</h2>
<ul class="checklist">
  <li>Email the hotel before you book, and keep the reply.</li>
  <li>Make the allergy card in the local language, or look up the words for coeliac disease and gluten.</li>
  <li>Pack gluten-free snacks for the journey and the first evening.</li>
  <li>Ask the airline about a gluten-free meal well before the flight.</li>
  <li>Check the medical wording in your travel insurance.</li>
  <li>Save the local emergency number.</li>
  <li>Ask again on arrival and at every meal.</li>
</ul>
<h3 class="gap">Notes</h3>
<div class="lines">${'<div></div>'.repeat(8)}</div>`,

    `<h2>More for your trip</h2>
<dl class="more">
  <dt>${link('/gluten-free-hotels', 'All gluten-free hotels')}</dt><dd>Every hotel on our guides where a guest reported gluten-free food, by country, with the guest's quote.</dd>
  <dt>${link('/gluten-free', 'Gluten-free travel')}</dt><dd>Our gluten-free and coeliac guides in one place, city by city.</dd>
  <dt>${link('/destinations/airlines', 'Airline allergy policies')}</dt><dd>${airlineCount} airlines compared, for the flight there.</dd>
  <dt><a href="${WHATSAPP_URL}">Our WhatsApp channel</a></dt><dd>New guides as they come out.</dd>
</dl>
<p class="safety end">If you stay at one of these hotels, tell us how it went. Each hotel on the guides has a "Share your experience" link.</p>`,
  ];

  const body = pages.map((html, i) => `<section class="page">
<div class="content">${html}</div>
<footer>${i === 0 ? '<span></span>' : '<span>Guest reports, not a safety guarantee. Confirm directly.</span>'}<span>${i + 1}</span></footer>
</section>`).join('\n');

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Gluten-free hotels pack | Allergy-Free Travel</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Poppins:wght@600&display=block" rel="stylesheet">
<style>
${PACK_CSS}  .cover h1{font-size:36pt;margin-top:40mm}
  .cover .safety{margin-top:auto}
  .checklist{margin-top:4mm}
</style></head><body>${body}</body></html>`;
}

/** Writes dist/downloads/gluten-free-hotels-pack.pdf. Returns false when no PDF could be written at all. */
export async function writeGfHotelsPack(browser, dist, rowsByRoute, now = new Date()) {
  const file = path.join(dist, GF_PDF_PATH);
  await mkdir(path.dirname(file), { recursive: true });
  try {
    const picks = JSON.parse(await readFile(path.resolve(GF_DATA_FILE), 'utf8'));
    const hotels = selectGfHotels(picks, rowsByRoute);
    const html = gfPackHtml({ hotels, airlineCount: await countAirlines(), date: now });
    const { pdf, count } = await renderPack(browser, html, { minPages: 7, maxPages: 9 });
    await writeFile(file, pdf);
    console.log(`[gf-pack] ${GF_PDF_PATH}: ${count} pages, ${hotels.length} hotels`);
    return true;
  } catch (err) {
    console.error(`::error title=Gluten-free hotels pack not updated::${err.message}. Keeping the PDF that is live now. Fix ${GF_DATA_FILE} or the guide.`);
    try {
      await writeFile(file, await fetchLivePdf(GF_PDF_PATH));
      return true;
    } catch (liveErr) {
      console.error(`::error title=Gluten-free hotels pack missing::${liveErr.message}`);
      return false;
    }
  }
}
