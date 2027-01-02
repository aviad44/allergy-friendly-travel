// Direct Booking.com hotel-page links (2026-12-28, owner asked for the script).
//
// Every stored hotels.booking_url is a Booking.com *search* by the hotel's name
// (searchresults.html?ss=...), so a reader or an AI agent lands on a results
// list, not on the hotel. This script finds each hotel's own page
// (https://www.booking.com/hotel/<cc>/<slug>.html) through the Brave Search
// API and only proposes it when the name and the country clearly match. A
// wrong hotel page is worse than a search, so anything uncertain keeps its
// search link.
//
// Two steps, both run from Actions -> "Booking hotel links" (manual only):
//   lookup  reads hotels, searches, writes booking-hotel-links.csv and a job
//           summary. Changes nothing in the database.
//   apply   reads a lookup CSV and sets booking_url only on rows marked
//           "high", only where the stored link is still a Booking search.
//           Writes booking-hotel-links-rollback.sql with the old links.
//
//   node --experimental-strip-types scripts/booking-hotel-links.mjs lookup [--scope guides|all] [--guide rome] [--max-queries 500] [--out file.csv]
//   node --experimental-strip-types scripts/booking-hotel-links.mjs apply --csv file.csv [--dry-run]
//
// Env: SUPABASE_DB_URL (session pooler connection string, read with psql),
//      BRAVE_SEARCH_API_KEY (lookup only).
//
// No code change is needed on the site: src/utils/bookingAffiliate.ts keeps a
// stored booking.com URL as it is and wraps it in the CJ link like any other.
// Offline test: scripts/test-booking-hotel-links.mjs.

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { canonicalCountry, countryFromAddress } from '../supabase/functions/content-pipeline/country.ts';

// ---------- matching (pure, tested offline) ----------

// Booking.com's country code in hotel URLs, by canonicalCountry() name.
const BOOKING_CC = {
  usa: ['us'], uk: ['gb'], uae: ['ae'], 'czech republic': ['cz'], turkey: ['tr'], 'south korea': ['kr'],
  china: ['cn', 'hk', 'mo'], argentina: ['ar'], aruba: ['aw'], australia: ['au'], austria: ['at'], belgium: ['be'],
  brazil: ['br'], bulgaria: ['bg'], canada: ['ca'], chile: ['cl'], colombia: ['co'], 'costa rica': ['cr'],
  croatia: ['hr'], cyprus: ['cy'], denmark: ['dk'], 'dominican republic': ['do'], ecuador: ['ec'], egypt: ['eg'],
  estonia: ['ee'], finland: ['fi'], france: ['fr'], georgia: ['ge'], germany: ['de'], greece: ['gr'],
  hungary: ['hu'], iceland: ['is'], india: ['in'], indonesia: ['id'], ireland: ['ie'], israel: ['il'],
  italy: ['it'], jamaica: ['jm'], japan: ['jp'], jordan: ['jo'], kenya: ['ke'], latvia: ['lv'], lithuania: ['lt'],
  malaysia: ['my'], maldives: ['mv'], malta: ['mt'], mexico: ['mx'], morocco: ['ma'], nepal: ['np'],
  netherlands: ['nl'], 'new zealand': ['nz'], norway: ['no'], panama: ['pa'], peru: ['pe'], poland: ['pl'],
  portugal: ['pt'], 'puerto rico': ['pr'], qatar: ['qa'], romania: ['ro'], serbia: ['rs'], singapore: ['sg'],
  slovakia: ['sk'], slovenia: ['si'], 'south africa': ['za'], spain: ['es'], 'sri lanka': ['lk'], sweden: ['se'],
  switzerland: ['ch'], taiwan: ['tw'], thailand: ['th'], 'the bahamas': ['bs'], bahamas: ['bs'], tunisia: ['tn'],
  vietnam: ['vn'],
};

// Words that say what kind of place it is rather than which one. They still
// count when comparing, but a match needs the distinctive words.
const GENERIC = new Set([
  'hotel', 'hotels', 'hostel', 'resort', 'resorts', 'spa', 'suites', 'suite', 'inn', 'lodge', 'the', 'and', 'by',
  'of', 'a', 'an', 'at', 'de', 'del', 'la', 'le', 'les', 'el', 'il', 'di', 'da', 'des', 'du', 'das', 'der', 'die',
  'boutique', 'apartments', 'apartment', 'residence', 'b', 'bb', 'bed', 'breakfast', 'house', 'guesthouse',
  'adults', 'only', 'all', 'inclusive', 'collection', 'luxury', 'hotell', 'hôtel', 'albergo', 'pension',
]);

export function tokens(text) {
  return String(text ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd')
    .replace(/&/g, ' and ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

const core = (list) => list.filter((t) => !GENERIC.has(t));

/** https://www.booking.com/hotel/it/artemide.en-gb.html?aid=1 -> { cc: 'it', slug: 'artemide', url: clean } */
export function parseBookingHotelUrl(raw) {
  let u;
  try { u = new URL(String(raw).trim()); } catch { return null; }
  const host = u.hostname.toLowerCase();
  if (host !== 'booking.com' && host !== 'www.booking.com') return null;
  const m = u.pathname.match(/^\/hotel\/([a-z]{2})\/([a-z0-9][a-z0-9-]*?)(?:\.[a-z]{2}(?:-[a-z]{2,4})?)?\.html$/);
  if (!m) return null;
  const [, cc, slug] = m;
  return { cc, slug, url: `https://www.booking.com/hotel/${cc}/${slug}.html` };
}

/** "Hotel Artemide, Rome (updated prices 2026)" -> "Hotel Artemide" */
export function titleName(title) {
  const t = String(title ?? '').replace(/\s*[|]\s*booking\.com.*$/i, '');
  return t.split(/,|\s[–—-]\s|\(|\s\|\s|\sin\s/i)[0].trim();
}

/** Booking.com country codes the hotel may be in, from its address first, then the stored country/city. */
export function expectedCodes(hotel) {
  const fromAddress = countryFromAddress(hotel.address);
  for (const c of [fromAddress, canonicalCountry(hotel.country), canonicalCountry(hotel.city)]) {
    if (c && BOOKING_CC[c]) return BOOKING_CC[c];
  }
  return null;
}

/**
 * Score one search result against one hotel.
 * forward:  share of the hotel name's distinctive words found in the result (title name or URL slug)
 * backward: share of the result name's distinctive words found in the hotel name (stops
 *           "Hilton Rome Airport" from taking "Hilton Garden Inn Rome Airport")
 */
export function scoreCandidate(hotel, result) {
  const parsed = parseBookingHotelUrl(result.url);
  if (!parsed) return null;
  // Place words ("Roma" in "Napoleon Hotel Roma") are optional on both sides:
  // Booking often leaves them out of the title or the slug.
  const place = new Set(tokens(`${hotel.city ?? ''} ${hotel.address ?? ''}`));
  const distinctive = (list) => { const c = core(list); const d = c.filter((t) => !place.has(t)); return d.length ? d : c; };
  const hotelAll = tokens(hotel.name);
  const hotelCore = distinctive(hotelAll);
  const resName = tokens(titleName(result.title));
  const slugTok = tokens(parsed.slug.replace(/-/g, ' '));
  const seen = new Set([...resName, ...slugTok]);
  const forward = hotelCore.length ? hotelCore.filter((t) => seen.has(t)).length / hotelCore.length : 0;
  const resCore = distinctive(resName.length ? resName : slugTok);
  const hotelSet = new Set(hotelAll);
  const backward = resCore.length ? resCore.filter((t) => hotelSet.has(t)).length / resCore.length : 0;

  const codes = expectedCodes(hotel);
  let location;
  if (codes) location = codes.includes(parsed.cc) ? 'country_match' : 'wrong_country';
  else {
    const where = new Set(tokens(`${result.title} ${result.description ?? ''} ${parsed.slug}`));
    const cityTok = core(tokens(hotel.city));
    location = cityTok.length && cityTok.every((t) => where.has(t)) ? 'city_match' : 'unknown';
  }

  let confidence = 'none';
  let reason = '';
  if (location === 'wrong_country') reason = `Booking page is in ${parsed.cc}, hotel is not`;
  else if (!hotelCore.length) { confidence = backward >= 0.75 ? 'review' : 'none'; reason = 'hotel name has no distinctive word'; }
  else if (forward >= 0.8 && backward >= 0.75 && location !== 'unknown') confidence = 'high';
  else if (forward >= 0.5) {
    confidence = 'review';
    reason = location === 'unknown' ? 'country not known, city not in result' : 'names only partly match';
  } else reason = 'names do not match';

  return { url: parsed.url, cc: parsed.cc, title: String(result.title ?? ''), forward, backward, location, confidence, reason };
}

const RANK = { high: 2, review: 1, none: 0 };

/** Best Booking hotel page among the results, or none. Two different "high" pages make it "review". */
export function pickMatch(hotel, results) {
  const scored = [];
  const seenUrls = new Set();
  for (const r of results ?? []) {
    const s = scoreCandidate(hotel, r);
    if (!s || seenUrls.has(s.url)) continue;
    seenUrls.add(s.url);
    scored.push(s);
  }
  if (!scored.length) return { confidence: 'none', reason: 'no Booking hotel page in results' };
  scored.sort((a, b) => RANK[b.confidence] - RANK[a.confidence] || (b.forward + b.backward) - (a.forward + a.backward));
  const best = scored[0];
  const highs = scored.filter((s) => s.confidence === 'high');
  if (highs.length > 1) return { ...best, confidence: 'review', reason: `${highs.length} different Booking pages match` };
  return best;
}

// ---------- CSV ----------

export const CSV_COLUMNS = ['hotel_id', 'name', 'city', 'country', 'guides', 'confidence', 'booking_hotel_url', 'result_title', 'forward', 'backward', 'location', 'reason', 'current_url'];

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows) => [CSV_COLUMNS.join(','), ...rows.map((r) => CSV_COLUMNS.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';

export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** SQL for the rows to apply, or throws on anything that isn't a plain uuid + clean hotel-page URL. */
export function buildApplySql(rows) {
  const values = rows.map((r) => {
    const parsed = parseBookingHotelUrl(r.booking_hotel_url);
    if (!UUID.test(r.hotel_id) || !parsed || parsed.url !== r.booking_hotel_url) throw new Error(`bad row: ${r.hotel_id}`);
    return `('${r.hotel_id}'::uuid, '${parsed.url}')`;
  });
  if (!values.length) return null;
  return `update public.hotels h set booking_url = v.url, updated_at = now()
from (values ${values.join(', ')}) as v(id, url)
where h.id = v.id and h.booking_url like 'https://www.booking.com/searchresults%'
returning h.id;`;
}

// ---------- I/O ----------

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}

function psql(sql) {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) throw new Error('SUPABASE_DB_URL is not set');
  const res = spawnSync('psql', [url, '-X', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-c', sql], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (res.status !== 0) throw new Error(`psql failed: ${(res.stderr || '').split('\n')[0]}`);
  return res.stdout;
}

function loadHotels(scope, guide) {
  if (guide && !/^[a-z0-9-]+$/.test(guide)) throw new Error('--guide must be a guide slug');
  const onGuide = `exists (select 1 from public.seo_articles a where a.status = 'published' and h.id = any(a.hotel_ids)${guide ? ` and a.slug = '${guide}'` : ''})`;
  const where = [
    "h.booking_url like 'https://www.booking.com/searchresults%'",
    ...(scope === 'all' && !guide ? [] : ['h.active', onGuide]),
  ].join(' and ');
  const sql = `select coalesce(json_agg(t), '[]') from (
    select h.id, h.name, h.city, h.country, h.address, h.booking_url,
      (select string_agg(a.slug, ' ' order by a.slug) from public.seo_articles a where a.status = 'published' and h.id = any(a.hotel_ids)) as guides
    from public.hotels h where ${where} order by guides nulls last, h.name) t;`;
  return JSON.parse(psql(sql).trim() || '[]');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function braveSearch(query, key) {
  const url = `https://api.search.brave.com/res/v1/web/search?count=10&q=${encodeURIComponent(query)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { Accept: 'application/json', 'X-Subscription-Token': key } });
    if (res.status === 429) { await sleep(2000 * (attempt + 1)); continue; }
    if (!res.ok) throw new Error(`Brave search HTTP ${res.status}`);
    const body = await res.json();
    return (body?.web?.results ?? []).map((r) => ({ url: r.url, title: r.title, description: r.description }));
  }
  throw new Error('Brave search kept answering 429');
}

function summary(md) {
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  console.log(md);
}

async function lookup() {
  const key = process.env.BRAVE_SEARCH_API_KEY;
  if (!key) throw new Error('BRAVE_SEARCH_API_KEY is not set');
  const scope = arg('scope', 'guides');
  const guide = arg('guide', '') || '';
  const maxQueries = Number(arg('max-queries', 500));
  const out = arg('out', 'booking-hotel-links.csv');
  const hotels = loadHotels(scope, guide);
  const rows = [];
  let queries = 0;
  for (const h of hotels) {
    if (queries >= maxQueries) break;
    const city = String(h.city ?? '').trim();
    let m;
    try {
      m = pickMatch(h, await braveSearch(`site:booking.com ${h.name} ${city}`.trim(), key));
    } catch (err) {
      m = { confidence: 'none', reason: `search failed: ${err.message}` };
    }
    queries++;
    rows.push({
      hotel_id: h.id, name: h.name, city, country: h.country ?? '', guides: h.guides ?? '',
      confidence: m.confidence, booking_hotel_url: m.confidence === 'none' ? '' : m.url, result_title: m.title ?? '',
      forward: m.forward?.toFixed(2) ?? '', backward: m.backward?.toFixed(2) ?? '', location: m.location ?? '',
      reason: m.reason ?? '', current_url: h.booking_url,
    });
    await sleep(1100); // stay under the plan's 1 request per second
  }
  writeFileSync(out, toCsv(rows));
  const count = (c) => rows.filter((r) => r.confidence === c).length;
  summary(`## Booking hotel links: lookup (nothing changed)\n\n` +
    `Hotels in scope: ${hotels.length}, searched: ${rows.length} (${queries} Brave queries)${rows.length < hotels.length ? `, stopped at --max-queries ${maxQueries}` : ''}.\n\n` +
    `| Result | Hotels |\n|---|---|\n| high (would be applied) | ${count('high')} |\n| review (kept on search) | ${count('review')} |\n| none (kept on search) | ${count('none')} |\n\n` +
    `Full list: the \`booking-hotel-links\` artifact (${out}).`);
  const review = rows.filter((r) => r.confidence !== 'none').slice(0, 40);
  if (review.length) {
    summary(`\n| Hotel | City | Result | Booking page | Reason |\n|---|---|---|---|---|\n` +
      review.map((r) => `| ${r.name.replace(/\|/g, '/')} | ${r.city.replace(/\|/g, '/')} | ${r.confidence} | ${r.booking_hotel_url} | ${r.reason} |`).join('\n'));
  }
}

function apply() {
  const file = arg('csv');
  if (!file || file === true) throw new Error('--csv <lookup csv> is required');
  const dryRun = arg('dry-run', false) === true;
  const rows = parseCsv(readFileSync(file, 'utf8')).filter((r) => r.confidence === 'high');
  const sql = buildApplySql(rows);
  if (!sql) { summary('## Booking hotel links: apply\n\nNo "high" rows in the CSV; nothing changed.'); return; }
  const rollback = rows.map((r) => {
    if (!r.current_url.startsWith('https://www.booking.com/searchresults')) throw new Error(`unexpected current_url on ${r.hotel_id}`);
    return `update public.hotels set booking_url = '${r.current_url.replace(/'/g, "''")}' where id = '${r.hotel_id}' and booking_url = '${r.booking_hotel_url}';`;
  });
  writeFileSync('booking-hotel-links-rollback.sql', `begin;\n${rollback.join('\n')}\ncommit;\n`);
  if (dryRun) { summary(`## Booking hotel links: apply (dry run)\n\nWould update up to ${rows.length} hotels. Nothing changed.`); return; }
  // One UPDATE statement: all rows or none.
  const updated = psql(sql).split('\n').filter((l) => UUID.test(l.trim())).length;
  summary(`## Booking hotel links: apply\n\nUpdated ${updated} of ${rows.length} "high" hotels (a hotel whose link is no longer a Booking search is skipped). Undo: the \`booking-hotel-links-rollback\` artifact.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const cmd = process.argv[2];
  try {
    if (cmd === 'lookup') await lookup();
    else if (cmd === 'apply') apply();
    else throw new Error('usage: booking-hotel-links.mjs lookup|apply (see the comment at the top)');
  } catch (err) {
    console.error(`::error::${err.message}`);
    process.exit(1);
  }
}
