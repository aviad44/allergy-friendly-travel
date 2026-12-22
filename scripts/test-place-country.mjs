// Offline test: Athens, Greece vs Athens, GA, USA is told apart by country, not
// by city name (supabase/functions/content-pipeline/country.ts).
//   node --experimental-strip-types scripts/test-place-country.mjs
// Addresses are real stored ones.
import assert from 'node:assert/strict';
import { countryFromAddress, isInAnotherCountry } from '../supabase/functions/content-pipeline/country.ts';

// [place, address, guide country, in another country?]
const cases = [
  // The six US restaurants stored as Athens, Greece.
  ["Donderos' Kitchen", '590 N Milledge Ave, Athens, GA 30601, USA', 'Greece', true],
  ['Maepole', '1021 N Chase St, Athens, GA 30601, USA', 'Greece', true],
  ['Hot or Not Chicken Co', '1016 E Broad St, Athens, GA 30601, USA', 'Greece', true],
  ["Brett's Casual American", '3190 Atlanta Hwy, Athens, GA 30606, USA', 'Greece', true],
  ['Last Resort Grill', '174-184 W Clayton St, Athens, GA 30601, USA', 'Greece', true],
  ['Big City Bread Cafe', '393 N Finley St C, Athens, GA 30601, USA', 'Greece', true],
  // The same address is fine in a US guide, whatever the spelling.
  ['Maepole', '1021 N Chase St, Athens, GA 30601, USA', 'United States', false],
  // Athens, Greece.
  ['OLYN - Pure only', 'Porinou 13 and, Kaleschrou, Athina 117 42, Greece', 'Greece', false],
  ['Greek place in a US guide', 'Porinou 13 and, Kaleschrou, Athina 117 42, Greece', 'USA', true],
  // Other twin cities found in the data.
  ['Riganato', '700 E State St, Geneva, IL 60134, USA', 'Switzerland', true],
  ['The Mule London', '523 Richmond St, London, ON N6A 3E8, Canada', 'United Kingdom', true],
  // Spellings and formats that must not be read as another country.
  ['Edinburgh', '1 Princes St, Edinburgh EH2 2EQ, UK', 'Scotland', false],
  ['Prague', 'Dlouhá 1, 110 00 Praha, Czechia', 'Czech Republic', false],
  ['Istanbul', 'Fatih, İstanbul, Türkiye', 'Turkey', false],
  ['Hong Kong', '1 Queen’s Rd Central, Central, Hong Kong', 'China', false],
  ['Budapest', 'Budapest, Váci u. 1, 1056 Hungary', 'Hungary', false],
  ['Singapore', '1 Raffles Pl, Singapore 048616', 'Singapore', false],
  ['Dubai', 'Marasi Dr - Business Bay - Dubai - United Arab Emirates', 'UAE', false],
  ['Osaka', 'Osaka, Kita Ward, Sonezaki, 1-chōme−2−５ 1階', 'Japan', false],
  ['No address', null, 'Greece', false],
  ['No country', '1021 N Chase St, Athens, GA 30601, USA', null, false],
];
for (const [name, address, country, expected] of cases) {
  assert.equal(isInAnotherCountry(address, country), expected, `${name}: ${address} in ${country} guide`);
}
assert.equal(countryFromAddress('Athens, GA 30601, USA'), 'usa');
assert.equal(countryFromAddress('Porinou 13, Athina 117 42, Greece'), 'greece');
console.log(`place country: ${cases.length + 2} checks passed`);
