// Offline test for the card tags and Quick answer facts (src/utils/venueEvidence.ts).
//   node --experimental-strip-types scripts/test-venue-evidence.mjs
// Every excerpt below is a real stored guest review excerpt from a published guide.
import assert from 'node:assert/strict';
import { evidenceTags, quickAnswerFacts, pickReviews } from '../src/utils/venueEvidence.ts';

const labels = (q) => evidenceTags(q).map((t) => t.label);

const cases = [
  // The owner's example guide (Swiss Alps, 2026-12-21).
  ['Hotel Adler Zürich', 'As someone with celiac disease, I especially appreciated that gluten-free bread was available.', ['Celiac guest review', 'Gluten-free breakfast reported']],
  ['Baur au Lac', 'The staff handled dietary requirements particularly well. Gluten-free and dairy-free options were provided without hesitation, including sandwiches, sweets, and scones, which was much appreciated.', ['Gluten-free options reported', 'Dairy-free options reported']],
  ['Bürgenstock (pregnancy + mobility, used to show 4.5/5)', 'My wife was in the late stages of pregnancy, and the hotel thoughtfully customized our stay by arranging the room exactly as requested, upgrading us to an even better view, and proactively accommodating her mobility and dietary needs.', ['Dietary needs mentioned, no allergen named']],
  ['Hotel Eden Spiez', 'They had a few gluten-free options for breakfast, which was appreciated. Overall, though they made a lot of dishes for lunch and dinner, which could’ve easily been gluten-free still with gluten.', ['Mixed guest report: read the review']],
  ['Boutique & Art Hotel Helvetia', "The restaurant was delicious, and the server was very attentive to ensure my wife's food allergy was accommodated.", ['Food allergy accommodated']],
  // Named allergens.
  ['La Camionetta', 'My friend has a peanut allergy and they went above and beyond to make sure he was catered for.', ['Peanut allergy accommodated']],
  ['Rome Times Hotel', 'One of our sons is allergic to egg and dairy but was well catered for.', ['Dairy allergy accommodated', 'Egg allergy accommodated']],
  ['San Firenze (intolerance, not allergy)', 'Breakfast was delicious and had something for everyone - they even went out of their way to accommodate my wife’s gluten, egg and dairy intolerance.', ['Gluten-free breakfast reported', 'Dairy intolerance accommodated', 'Egg intolerance accommodated']],
  ['Louis Ledra (allergens in a list)', 'Both our kids have multiple food allergies (dairy, eggs, nuts) and the staff treated them like royalty their whole stay.', ['Nut allergy mentioned', 'Dairy allergy mentioned', 'Egg allergy mentioned']],
  ['AVA Resort', 'Everything we ordered was amazing and he recommended a handful of dishes for me to try since I’m lactose intolerant.', ['Lactose intolerance mentioned']],
  // Warnings: a wish, a short selection, an allergy that stopped them eating, feeling unwell.
  ['Leonardo Cypria Bay (wish)', 'With more dairy free food options our experience could be even better.', ['Dairy-free diet: mixed guest report, read the review']],
  ['Apollonia (small selection)', 'I’m gluten free there is only a small selection of foods for GF although a member of staff did give me some bread.', ['Mixed guest report: read the review']],
  ['Villa delle Palme', "One of us has a small allergy to seafood, so we couldn't eat at their divine restaurant.", ['Shellfish allergy: mixed guest report, read the review']],
  ["Dandy's (unwell)", 'Wonderful little place if you have dietary restrictions! Gluten free, vegan, hormone and chemical free, but also options for nut free and others. I did sadly get a really crook stomach about 20 mins after eating this meal though, but that could possibly have been from the water (I noticed I got a...', ['Guest reported a problem: read the review', 'Gluten-free options reported', 'Nut-free options reported', 'Vegan options mentioned']],
  // A need is not a report.
  ['Natura Beach', 'He has coeliac which means items such as beer and bread need to be gluten free.', ['Celiac guest review']],
  // Praise phrased with a negation stays praise.
  ['Relais Borgo Gentile', 'The food, prepared by Sabrina, the chef/owner who has celiac, is entirely gluten free. She is very knowledgeable about ingredients and very careful about any additional allergens. I have celiac disease and get very sick with just traces of gluten, but I had no issues at all during our stay.', ['Celiac guest review', 'Gluten-free options reported']],
  ['hans im glück (labelling)', 'Lots of vegan Options. Also vegetarian and meat options. Clearly labelled vegan, vegetarian and all Allergens too.', ['Allergen labelling reported', 'Vegan options mentioned']],
  ['Moon Palace (nothing about allergies)', 'Food is below average (vegetarian options).', ['No allergen named in this review', 'Vegetarian options mentioned']],
  ['Palazzo Venere (no excerpt)', null, ['No review excerpt stored']],
];

let failed = 0;
for (const [name, quote, want] of cases) {
  try { assert.deepEqual(labels(quote), want); console.log(`ok   ${name}`); }
  catch { failed++; console.log(`FAIL ${name}\n     want ${JSON.stringify(want)}\n     got  ${JSON.stringify(labels(quote))}`); }
}

// Quick answer: one verbatim sentence per place, no place with a warning,
// different allergens first.
const swiss = [
  ['25hours Hotel Zürich West', 'There was a great variety of options to suit different tastes and dietary needs.'],
  ['Baur au Lac', 'The staff handled dietary requirements particularly well. Gluten-free and dairy-free options were provided without hesitation, including sandwiches, sweets, and scones, which was much appreciated.'],
  ['Hotel Eden Spiez', 'They had a few gluten-free options for breakfast, which was appreciated. Overall, though they made a lot of dishes for lunch and dinner, which could’ve easily been gluten-free still with gluten.'],
  ['Hotel Adler Zürich', 'As someone with celiac disease, I especially appreciated that gluten-free bread was available.'],
  ['Schweizerhof Zermatt', 'Daniel and Diego at breakfast were outstanding. They have so many gluten-free options and vegetarian options.'],
].map(([name, excerpt]) => ({ name, excerpt }));
const facts = quickAnswerFacts(swiss);
try {
  assert.deepEqual(facts.map((f) => f.name), ['Hotel Adler Zürich', 'Baur au Lac', 'Schweizerhof Zermatt']);
  for (const f of facts) assert.ok(swiss.find((v) => v.name === f.name).excerpt.includes(f.quote), `${f.name}: quote must be verbatim`);
  console.log('ok   quick answer facts (Swiss Alps)');
} catch (e) { failed++; console.log('FAIL quick answer facts', e.message, JSON.stringify(facts)); }

// Several stored reviews per place: best evidence first, a warning from another
// review is shown too, and a non-food allergy review is not food evidence.
const picks = [
  ['Hotel Drumlerhof', ['My partner went down, asked for a bucket, and told the waiter, who confirmed our order had all been gluten-free. The next day my partner spoke to reception, who brought in the head chef (also celiac, owner of the hotel).', 'I’m celiac and my husband is not, and we both enjoyed the food. The staff were accommodating and kind.'],
    (r) => r.primary.startsWith('I’m celiac') && r.warning?.startsWith('My partner') && r.evidence],
  ['Moon Palace Cancun', ['Food is below average (vegetarian options).', 'They go out of their way to accomodate food allergies.'],
    (r) => r.primary.startsWith('They go out') && !r.warning && r.evidence],
  ['Bio Hotel Panorama (non-food allergies)', ['But I sought it out because it is allergy friendly.', 'But I sought it out because it is allergy friendly. And this is super important to me, because my allergies are severe. Here, I felt safe. - they use no chemical cleaning products\n- All soap and bathing products are organic'],
    (r) => !r.evidence],
  ['The Bite SF (hand-checked: "fryer doesn’t have gluten in it" is good news)', ['Plenty of gluten free and vegan options.', 'Plenty of gluten free and vegan options. I have celiac and they wiped down the grill to make my kebab, plus the fryer doesn’t have gluten in it so celiac-safe fries!!'],
    (r) => r.primary.includes('I have celiac') && !r.warning && r.evidence && !labels(r.primary).some((l) => /problem|mixed/i.test(l))],
  ['Cake Fit, Panama City (hand-checked: refused to show the ingredients)', ['Cake Fit also do great breakfasts. As I am gluten intolerant and on a strict nutrition plan for my training, I don\'t visit as often as I would like.', 'I asked today for a list of ingredients to make sure I’m not eating something that I don’t want to. They refused to disclose them. They just asked me if I had some allergies.'],
    (r) => r.primary.startsWith('Cake Fit') && r.warning?.includes('refused to disclose') && r.evidence],
  ['18° sin gluten, Las Palmas (hand-checked: knowing about cross-contamination is praise)', ["Lovely place, all gluten-free, the owner is very knowledgeable on all things allergies and cross-contamination. Much of the menu is lactose-free and nut-free as well. I have celiac's, my mom is intolerant to lactose, and my wife has a nut allergy; and we all somehow ate a proper dinner."],
    (r) => !r.warning && r.evidence && !labels(r.primary).some((l) => /problem|mixed/i.test(l))],
  ['Calma café, Gran Canaria (hand-checked: wrong or contaminated dishes)', ['The food is the best and suitable for vegetarians, vegans and gluten-allergic people.', "It's a shame that orders were a bit careless: on a couple of occasions, we received incorrect or contaminated dishes (including a dish with bacon and real eggs despite the specific request being vegan). When dealing with special diets or intolerances, a little more precision is required."],
    (r) => r.primary.startsWith('The food is the best') && r.warning?.includes('contaminated dishes') && r.evidence],
];
for (const [name, texts, ok] of picks) {
  const r = pickReviews(texts);
  if (ok(r)) console.log(`ok   pick: ${name}`); else { failed++; console.log(`FAIL pick: ${name}`, JSON.stringify(r)); }
}

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
