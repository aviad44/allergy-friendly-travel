// Offline test for the gluten-free evidence rule (supabase/functions/content-pipeline/evidence.ts).
//   node --experimental-strip-types scripts/test-gluten-evidence.mjs
// Every case below is a real stored review excerpt from hotel_allergy_info.
import assert from 'node:assert/strict';
import { classifyGlutenEvidence, excerptMentionsAllergen } from '../supabase/functions/content-pipeline/evidence.ts';

const cases = [
  // The three hotels from the owner's review (2026-12-11).
  ['none', 'Sapphire House Antwerp', 'I would have loved gluten-free toast or other bread in the morning so would recommend that to their team.'],
  ['negative', 'The Verb Hotel', 'Although the hotel advertised gluten-free bread and waffles, the bread was toasted and the waffles were prepared in the same equipment used for regular wheat-based bread and waffles, resulting in complete cross-contamination.'],
  ['mixed', 'Scandic St. Olavs plass', 'Everything is marked with allergens, and there’s a gluten-free and dairy free section. I wouldn’t use the dedicated gluten-free toaster though as I’ve seen it used on regular bread.'],

  // Positive: a real gluten-free option the hotel provided.
  ['positive', 'Scandic Ørnen', 'We also really appreciated the dedicated gluten-free section, which even included a separate toaster.'],
  ['positive', 'Hotel Bierwirt', 'The breakfast buffet was also very good, the lady setting up breakfast even remembered my wife is celiac and brought us over gluten free bread.'],
  ['positive', 'Relais Borgo Gentile', 'The food, prepared by Sabrina, the chef/owner who has celiac, is entirely gluten free. She is very knowledgeable about ingredients and very careful about any additional allergens. I have celiac disease and get very sick with just traces of gluten, but I had no issues at all during our stay.'],
  ['positive', 'Boutique Hotel Budapest', "The breakfast buffet has a wide selection of foods and drinks and there is gluten free bread available. The spreads and food is also not near the bread so there is no chance of cross-contamination and it's celiac safe."],
  ['positive', 'Hotel Morning Box Osaka', 'Good option for coeliacs, it’s not easy to find gluten free options in Japan, particularly for breakfast, and the avocado toast was really good.'],
  ['positive', 'Collège Hôtel', 'He ran out or arranged for someone to run out every morning for gluten-free bread!'],
  ['positive', 'Rendezvous Hotel Melbourne', 'But my favourite thing about this hotel was the kindness the staff showed to me when I was worried about my coeliac disease impacting my stay. However, staff every morning would tell me what options were gluten free at the buffet and always offered to alternatively have the cook make me a separat...'],
  ['positive', 'Hotel Virgilio', 'Great buffet breakfast and as a celiac I was able to have hot and cold buffet including gluten free bread, scrambled eggs, cold cuts, cheeses, yogourt, juices. A great gluten free bakery right around the corner which was amazing.'],
  ['positive', 'Magic Castle Hotel', 'When booking, I’d asked about what gluten free items were available. They provided us some gluten free items at check in!'],
  ['positive', 'ibis Belfast', 'They even do gluten free.'],
  ['positive', 'Vangelis Hotel & Suites', "Our son has a very restricted diet – he must follow a gluten-free, low-histamine, and lactose-free diet. However, we were truly amazed by the care and dedication shown by the chef, who prepared meals specially tailored to our son's dietary needs every single day."],
  ['positive', 'Tivoli Alvor', "There was something for everyone's taste and at lunch one day, I saw a chef come to talk to someone who was celiac and offer to make them their own individual meal just in case the gluten free options had been cross contaminated in the buffet."],

  // Mixed: an option AND a warning.
  ['mixed', 'Hotel Eden Spiez', 'They had a few gluten-free options for breakfast, which was appreciated. Overall, though they made a lot of dishes for lunch and dinner, which could’ve easily been gluten-free still with gluten.'],
  ['negative', 'The Westin Miyako Kyoto', 'The only downside for us was that my husband is gluten free, but the restaurants had very limited options to accommodate, that could probably be quite easily remedied with things like using tamari rather than soy sauce etc. the breakfast however was well labelled for allergens so he had enough op...'],

  // Negative: only a complaint.
  // Buenos Aires, owner review 2026-12-19: both used to be "positive".
  ['negative', 'Intersur Recoleta', 'For breakfast gluten free options are few so for celiac would advise to go to a different place for meals / breakfast. Non celiac options have good variety.'],
  ['negative', 'Scala Hotel Buenos Aires', 'I am celiac. At breakfast I explained I al celiac and they failed to give me eggs cooked carefully.'],
  ['positive', 'Villa Mystique', 'The breakfast options were limited, though it was nice to see gluten-free bread available.'],
  ['negative', 'Hotel Granvia Kyoto', 'Although there were allergen markers on some buffet items, on many there were none. And they did not have gluten free bread available due to a rather rude “out of stock” declaration by the restaurant staff.'],
  ['negative', 'The Hotel @ New York City', 'Only bread products and boiled eggs, plus a couple of pieces of fruit on offer, nothing really for anyone with a gluten allergy.'],
  ['negative', 'Radisson Blu Hotel, Lyon', 'Unfortunately, the breakfast was a major disappointment for me as someone who needs to eat gluten-free. Even after I raised the issue, the gluten-free sign was left displayed.'],
  ['negative', 'Entourage sur-le-Lac', 'For people like us with intolerances and allergies, it allows us to use to travel stress free. Also, the restaurant, L’îlot, is great, although there are no gluten-free or lactose-free desserts, the food is good.'],

  // None: a keyword, a wish, somewhere else, the hotel's own marketing, a request.
  ['none', 'Shin-Osaka Station Hotel', "Breakfast can be better with more gluten free and more protein other than eggs, since I'm gluten free and don't eat eggs."],
  ['none', 'THE HOTEL HIGASHIYAMA KYOTO', 'Nearest gluten free restaurants are a 20 minute walk away.'],
  ['none', 'Solace Hotel Santiago', 'There are good gluten free arepas at Picando Arepas which is close and there are cool shops as well.'],
  ['none', 'Nordic Hotel Forum', 'There was a lot of products and hotel advertises itself that there is plenty of options for vegans and gluten free diets as well.'],
  ['none', 'Hilton Tallinn Park', 'During our reservation and again at check-in, we requested a gluten-free breakfast for our daughter, who has celiac disease.'],
  ['none', 'The Artist Grand Hotel of Art', 'There are many places in Bilbao who do tastier gluten free breakfasts and pastries.'],
  ['none', 'Hotel Villa Madonna', 'We chose the Villa Madonna because my grandson has celiac disease, but I would recommend it for anyone.'],
];

let failed = 0;
for (const [want, name, text] of cases) {
  const got = classifyGlutenEvidence(text);
  if (got.verdict !== want) {
    failed++;
    console.error(`FAIL ${name}: want ${want}, got ${got.verdict}`, got);
  }
}

// Warnings are kept whole, never cut.
const scandic = classifyGlutenEvidence(cases[2][2]);
assert.deepEqual(scandic.warnings, ['I wouldn’t use the dedicated gluten-free toaster though as I’ve seen it used on regular bread.']);
assert.equal(classifyGlutenEvidence(cases[9][2]).truncated, true);

// Guide tags: only allergens the excerpt actually mentions.
assert.equal(excerptMentionsAllergen(cases[2][2], 'peanuts'), false);
assert.equal(excerptMentionsAllergen(cases[2][2], 'dairy'), true);
assert.equal(excerptMentionsAllergen(cases[2][2], 'gluten'), true);
assert.equal(excerptMentionsAllergen('Kitchen accommodated my nut allergy without fuss.', 'nuts'), true);

if (failed) {
  console.error(`${failed} of ${cases.length} cases failed`);
  process.exit(1);
}
console.log(`ok — ${cases.length} real excerpts classified as expected`);
