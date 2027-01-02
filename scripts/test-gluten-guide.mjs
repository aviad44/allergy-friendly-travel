// Offline test for isGlutenFreeGuide (src/utils/glutenGuide.ts), 2027-01-02.
//   node --experimental-strip-types scripts/test-gluten-guide.mjs
// Titles and slugs are real published guides (seo_articles, 2027-01-02).
import assert from 'node:assert/strict';
import { isGlutenFreeGuide } from '../src/utils/glutenGuide.ts';

const yes = [
  ['Gluten-Free & Food Allergy Hotels in Rome: Guest-Reviewed', 'rome'],
  ['Budapest Hotel Guide for Gluten-Free & Lactose-Free Travelers', 'budapest-gluten-free-lactose-free-hotel-guide'],
  ['Gluten-Free Restaurants in Rome: A Celiac Traveler\'s Guide', 'gluten-free-eating-in-rome'],
  ['Gluten-Free Restaurants in Turin: 28 Spots Reviewed', 'turin-allergy-friendly-dining'],
  ['Seville Hotel Guide for Gluten-Free & Vegan Travelers', 'seville-gluten-free-hotel-guide'],
  // Slug alone is enough.
  ['Explore Barcelona', 'barcelona-gluten-free-restaurants-food-allergies'],
  ['A coeliac weekend', 'x'],
];
const no = [
  ['Crete Hotels for Food Allergies: 6 Hotels Reviewed', 'crete'],
  ['Food Allergy Dining in Hong Kong: Restaurants Guests Reviewed', 'food-allergy-dining-hong-kong'],
  ['Navigating Food Allergies in London: Best Hotels to Stay', 'london'],
  ['', null],
  [null, undefined],
];
for (const [t, s] of yes) assert.equal(isGlutenFreeGuide(t, s), true, `${t} / ${s}`);
for (const [t, s] of no) assert.equal(isGlutenFreeGuide(t, s), false, `${t} / ${s}`);
console.log(`ok: ${yes.length + no.length} cases`);
