// Offline test for scripts/booking-hotel-links.mjs (no network, no database).
//   node --experimental-strip-types scripts/test-booking-hotel-links.mjs
// Hotels are real stored rows; the search results are made-up examples in the
// shape the Brave Search API returns, used only to exercise the matching.
import assert from 'node:assert/strict';
import {
  parseBookingHotelUrl, titleName, expectedCodes, scoreCandidate, pickMatch, toCsv, parseCsv, buildApplySql,
} from './booking-hotel-links.mjs';

// URLs
assert.deepEqual(parseBookingHotelUrl('https://www.booking.com/hotel/it/napoleon.en-gb.html?aid=1&label=x'),
  { cc: 'it', slug: 'napoleon', url: 'https://www.booking.com/hotel/it/napoleon.html' });
assert.equal(parseBookingHotelUrl('https://www.booking.com/hotel/it/napoleon.html').url, 'https://www.booking.com/hotel/it/napoleon.html');
assert.equal(parseBookingHotelUrl('https://booking.com/hotel/gb/the-ritz.html').cc, 'gb');
assert.equal(parseBookingHotelUrl('https://www.booking.com/hotel/pt-br/x.html'), null, 'two-letter country only');
assert.equal(parseBookingHotelUrl('https://www.booking.com/searchresults.html?ss=Napoleon'), null);
assert.equal(parseBookingHotelUrl('https://www.booking.com/city/it/rome.html'), null);
assert.equal(parseBookingHotelUrl('https://www.booking.com.evil.example/hotel/it/x.html'), null);
assert.equal(parseBookingHotelUrl('not a url'), null);

// Title names
assert.equal(titleName('Napoleon Hotel, Rome (updated prices 2026)'), 'Napoleon Hotel');
assert.equal(titleName('Hotel Virgilio in Rome - Room Deals, Photos & Reviews'), 'Hotel Virgilio');
assert.equal(titleName('Scandic Ørnen – Updated 2026 Prices'), 'Scandic Ørnen');

// Country codes: address first, stored country/city as fallback
assert.deepEqual(expectedCodes({ address: 'Via Palermo, 30, 00184 Roma RM, Italy', country: null, city: 'Rome' }), ['it']);
assert.deepEqual(expectedCodes({ address: '590 N Milledge Ave, Athens, GA 30601, USA', country: 'Greece', city: 'Athens' }), ['us'], 'address wins over a wrong stored country');
assert.deepEqual(expectedCodes({ address: null, country: null, city: 'Portugal' }), ['pt'], 'city stored as a country');
assert.equal(expectedCodes({ address: null, country: null, city: 'Crete' }), null);

const napoleon = { name: 'Napoleon Hotel Roma', city: 'Rome', country: 'Italy', address: 'P.zza Vittòrio Emanuele II, 105, 00185 Roma RM, Italy' };
const virgilio = { name: 'Hotel Virgilio', city: 'Rome', country: 'Italy', address: 'Via Palermo, 30, 00184 Roma RM, Italy' };

// The right page: "Roma" is a place word, so its absence doesn't matter.
let s = scoreCandidate(napoleon, { url: 'https://www.booking.com/hotel/it/napoleon.html', title: 'Napoleon Hotel, Rome (updated prices 2026)' });
assert.equal(s.confidence, 'high');
// Same name in another country: never applied.
s = scoreCandidate(virgilio, { url: 'https://www.booking.com/hotel/fr/virgilio.html', title: 'Hotel Virgilio, Nice' });
assert.equal(s.confidence, 'none');
assert.equal(s.location, 'wrong_country');
// A longer name of a different hotel (sister property) is not a match.
s = scoreCandidate({ name: 'Hilton Rome Airport', city: 'Rome', country: 'Italy', address: 'Via Arturo Ferrarin, 2, 00054 Fiumicino RM, Italy' },
  { url: 'https://www.booking.com/hotel/it/hilton-garden-inn-rome-airport.html', title: 'Hilton Garden Inn Rome Airport, Fiumicino' });
assert.notEqual(s.confidence, 'high');
// Unrelated hotel in the same city.
s = scoreCandidate(virgilio, { url: 'https://www.booking.com/hotel/it/artemide.html', title: 'Hotel Artemide, Rome' });
assert.equal(s.confidence, 'none');
// No country known and the city isn't in the result: at most "review".
s = scoreCandidate({ name: 'Uzenie All Suites Boutique Resort', city: 'Crete', country: null, address: null },
  { url: 'https://www.booking.com/hotel/gr/uzenie-all-suites-boutique-resort.html', title: 'Uzenie All Suites Boutique Resort, Hersonissos' });
assert.equal(s.confidence, 'review');
// Accents and Nordic letters.
s = scoreCandidate({ name: 'Scandic Ørnen', city: 'Bergen', country: 'Norway', address: 'Lars Hilles gate 18, 5008 Bergen, Norway' },
  { url: 'https://www.booking.com/hotel/no/scandic-ornen.html', title: 'Scandic Ørnen, Bergen – Updated 2026 Prices' });
assert.equal(s.confidence, 'high');

// pickMatch: ignores non-hotel pages, picks the right one, de-duplicates languages.
let m = pickMatch(napoleon, [
  { url: 'https://www.booking.com/searchresults.html?ss=Napoleon', title: 'Hotels in Rome' },
  { url: 'https://www.tripadvisor.com/Hotel_Review-x', title: 'Napoleon Hotel' },
  { url: 'https://www.booking.com/hotel/it/napoleon.it.html', title: 'Napoleon Hotel, Roma' },
  { url: 'https://www.booking.com/hotel/it/napoleon.en-gb.html', title: 'Napoleon Hotel, Rome' },
]);
assert.equal(m.confidence, 'high');
assert.equal(m.url, 'https://www.booking.com/hotel/it/napoleon.html');
// Two different pages that both look right: a person decides.
m = pickMatch(virgilio, [
  { url: 'https://www.booking.com/hotel/it/virgilio.html', title: 'Hotel Virgilio, Rome' },
  { url: 'https://www.booking.com/hotel/it/virgilio-roma.html', title: 'Hotel Virgilio, Rome' },
]);
assert.equal(m.confidence, 'review');
assert.equal(pickMatch(virgilio, []).confidence, 'none');

// CSV round trip with commas and quotes.
const rows = [{ hotel_id: '11111111-1111-1111-1111-111111111111', name: 'Bed, "Breakfast" & Co', city: 'Rome', confidence: 'high',
  booking_hotel_url: 'https://www.booking.com/hotel/it/x.html', current_url: 'https://www.booking.com/searchresults.html?ss=Bed%2C' }];
const back = parseCsv(toCsv(rows));
assert.equal(back.length, 1);
assert.equal(back[0].name, 'Bed, "Breakfast" & Co');
assert.equal(back[0].booking_hotel_url, rows[0].booking_hotel_url);

// Apply SQL: only clean values, only rows still on a Booking search.
const sql = buildApplySql(back);
assert.match(sql, /'11111111-1111-1111-1111-111111111111'::uuid, 'https:\/\/www\.booking\.com\/hotel\/it\/x\.html'/);
assert.match(sql, /booking_url like 'https:\/\/www\.booking\.com\/searchresults%'/);
assert.throws(() => buildApplySql([{ ...back[0], hotel_id: "x'; drop table hotels; --" }]));
assert.throws(() => buildApplySql([{ ...back[0], booking_hotel_url: "https://www.booking.com/hotel/it/x.html?'" }]));
assert.equal(buildApplySql([]), null);

console.log('booking-hotel-links: all tests passed');
