// Offline test for the listing rule of the daily agent (hasAllergyEvidence in
// supabase/functions/content-pipeline/evidence.ts), and that the site's cards
// (pickReviews in src/utils/venueEvidence.ts) read each review the same way.
//   node --experimental-strip-types scripts/test-allergy-evidence.mjs
// Every excerpt is a real stored guest review excerpt, except the last three.
import assert from 'node:assert/strict';
import { hasAllergyEvidence } from '../supabase/functions/content-pipeline/evidence.ts';
import { pickReviews } from '../src/utils/venueEvidence.ts';

const cases = [
  // Shanghai hotels guide, hidden 2026-12-26: none of these names an allergen.
  [false, 'Novotel Shanghai Atlantis', ['We found staff member Andy Chu particularly helpful when we had some dietary requirements to sort out.']],
  [false, 'Shanghai Jianyeli Capella Hotel', ['They carried all of our luggages up the stairs and were very attentive to our dietary restrictions when ordering in-room breakfast. Beautiful and luxurious rooms, but do be careful of booking if stairs are an issue.']],
  [false, 'Crowne Plaza Shanghai (vegan)', ['The breakfast buffet team was especially friendly and accommodating in helping us find vegan options.']],
  [false, 'Shanghai Royal Garden Hotel', ['Specia\nmention to chef Abdullah to go out of his way to accommodate our dietary needs.']],
  [false, 'intolerance, no allergen named', ['Service was very friendly and helpful with food intolerance.']],
  [false, 'vegetarian', ['I’m vegetarian and was still able to have something different everyday which is a really nice change for me.']],
  [true, 'Hotel Adler Zürich (celiac)', ['As someone with celiac disease, I especially appreciated that gluten-free bread was available.']],
  [true, 'Hotel Helvetia (food allergy)', ["The restaurant was delicious, and the server was very attentive to ensure my wife's food allergy was accommodated."]],
  [true, 'La Camionetta (peanut)', ['My friend has a peanut allergy and they went above and beyond to make sure he was catered for.']],
  [true, 'AVA Resort (lactose)', ['Everything we ordered was amazing and he recommended a handful of dishes for me to try since I’m lactose intolerant.']],
  [true, 'one of two reviews is enough', ['And accommodating to my dietary requirements.', 'With more dairy free food options our experience could be even better.']],
  [false, 'dust allergy', ['I had a runny nose all night because of my dust allergy.']],
  [false, 'dust allergy next to a bare "allergy"', ['I had a runny nose all night because of my dust allergy.', 'Very allergy friendly hotel.']],
  [false, 'no review', [null, '']],
];

let failed = 0;
for (const [want, name, reviews] of cases) {
  try {
    assert.equal(hasAllergyEvidence(reviews), want);
    assert.equal(pickReviews(reviews).evidence, want, 'site cards disagree');
    console.log(`ok   ${name}`);
  } catch (e) { failed++; console.log(`FAIL ${name}: ${e.message}`); }
}
if (failed) { console.error(`${failed} of ${cases.length} cases failed`); process.exit(1); }
console.log('all passed');
