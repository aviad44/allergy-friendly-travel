// New Year's Eve with food allergies (2026-12-26, owner request).
// Every guide linked here is a published seo_articles row (checked live, 200)
// whose hotels/restaurants come from real guest reviews; this file makes no
// hotel or restaurant claim of its own. The "watch for" lines are general
// facts about traditional holiday foods (ingredients they are usually made
// with), not claims about any venue. No event dates, opening hours or
// firework times: those change every year and we did not check them.
// Cities picked from popular New Year's Eve city breaks that already have
// the strongest coverage on the site (guides with the most places with a
// stored guest allergy review, plus Search Console clicks in the last 4 weeks).

export interface NyeGuideLink {
  label: string;
  to: string;
}

export interface NyeCity {
  id: string;
  city: string;
  country: string;
  hotels?: NyeGuideLink[];
  restaurants?: NyeGuideLink[];
  /** Traditional holiday foods and the allergens they usually contain. */
  watchFor?: string;
  /** Allergy card for the local language. */
  card?: NyeGuideLink;
}

const GENERATOR = '/allergy-translation-card/';

export const NYE_EUROPE: NyeCity[] = [
  {
    id: 'london',
    city: 'London',
    country: 'United Kingdom',
    hotels: [{ label: 'London hotels guide', to: '/destinations/london/' }],
    restaurants: [{ label: 'London restaurants guide', to: '/restaurants/exploring-london-food-allergies-guide/' }],
  },
  {
    id: 'edinburgh',
    city: 'Edinburgh',
    country: 'Scotland',
    hotels: [{ label: 'Edinburgh hotels guide', to: '/destinations/edinburgh-food-allergies-accommodations/' }],
    restaurants: [{ label: 'Edinburgh restaurants guide', to: '/restaurants/edinburgh-food-allergies-restaurants/' }],
    watchFor:
      'Hogmanay black bun is a rich fruit cake baked in pastry (wheat, often almonds), and shortbread is made with wheat and butter.',
  },
  {
    id: 'paris',
    city: 'Paris',
    country: 'France',
    restaurants: [{ label: 'Paris restaurants guide', to: '/restaurants/navigating-food-allergies-in-paris/' }],
    watchFor: 'New Year\'s Eve réveillon menus often feature oysters and other shellfish.',
    card: { label: 'Allergy card in French', to: '/allergy-translation-card/french/' },
  },
  {
    id: 'amsterdam',
    city: 'Amsterdam',
    country: 'Netherlands',
    restaurants: [{ label: 'Amsterdam restaurants guide', to: '/restaurants/amsterdam-food-allergies-guide/' }],
    watchFor: 'Oliebollen, the deep-fried doughnut balls sold on New Year\'s Eve, are usually made with wheat flour, egg and milk.',
    card: { label: 'Allergy card in Dutch', to: GENERATOR },
  },
  {
    id: 'berlin',
    city: 'Berlin',
    country: 'Germany',
    hotels: [{ label: 'Berlin hotels guide', to: '/destinations/berlin-food-allergy-hotel-guide/' }],
    restaurants: [{ label: 'Berlin restaurants guide', to: '/restaurants/berlin-food-allergies-restaurants-guide/' }],
    watchFor:
      'Pfannkuchen (jam doughnuts) contain wheat, egg and milk, and the marzipan "lucky pigs" given at New Year are made from almonds.',
    card: { label: 'Allergy card in German', to: '/allergy-translation-card/german/' },
  },
  {
    id: 'prague',
    city: 'Prague',
    country: 'Czech Republic',
    hotels: [{ label: 'Prague hotels guide', to: '/destinations/prague-christmas-markets-allergy-friendly-hotels/' }],
    restaurants: [{ label: 'Prague restaurants guide', to: '/restaurants/allergy-friendly-dining-prague/' }],
    watchFor: 'Chlebíčky, the open sandwiches served at New Year parties, are on wheat bread, often with egg mayonnaise.',
    card: { label: 'Allergy card in Czech', to: GENERATOR },
  },
  {
    id: 'vienna',
    city: 'Vienna',
    country: 'Austria',
    hotels: [{ label: 'Vienna hotels guide', to: '/destinations/vienna-christmas-markets-allergy-friendly-hotels/' }],
    restaurants: [{ label: 'Vienna restaurants guide', to: '/restaurants/vienna-food-allergy-guide/' }],
    watchFor: 'Marzipan lucky pigs, a classic New Year gift in Austria, are made from almonds.',
    card: { label: 'Allergy card in German', to: '/allergy-translation-card/german/' },
  },
  {
    id: 'budapest',
    city: 'Budapest',
    country: 'Hungary',
    hotels: [
      { label: 'Budapest gluten-free & lactose-free hotels', to: '/destinations/budapest-gluten-free-lactose-free-hotel-guide/' },
      { label: 'Budapest winter hotels guide', to: '/destinations/budapest-christmas-markets-allergy-friendly-hotels/' },
    ],
    restaurants: [{ label: 'Budapest restaurants guide', to: '/restaurants/budapest-allergy-friendly-restaurants/' }],
    watchFor: 'Bejgli, the holiday pastry roll, is filled with walnuts or poppy seeds and made with wheat, butter and egg.',
    card: { label: 'Allergy card in Hungarian', to: GENERATOR },
  },
  {
    id: 'krakow',
    city: 'Kraków',
    country: 'Poland',
    hotels: [{ label: 'Kraków hotels guide', to: '/destinations/krakow-food-allergies/' }],
    restaurants: [{ label: 'Kraków restaurants guide', to: '/restaurants/food-allergy-friendly-dining-krakow/' }],
    card: { label: 'Allergy card in Polish', to: GENERATOR },
  },
  {
    id: 'rome',
    city: 'Rome',
    country: 'Italy',
    hotels: [{ label: 'Rome hotels guide', to: '/destinations/rome/' }],
    restaurants: [{ label: 'Rome gluten-free restaurants guide', to: '/restaurants/gluten-free-eating-in-rome/' }],
    watchFor:
      'Panettone and pandoro contain wheat, egg and butter, and some panettone are filled with nuts or pistachio cream.',
    card: { label: 'Allergy card in Italian', to: '/allergy-translation-card/italian/' },
  },
];

export const NYE_FARTHER: NyeCity[] = [
  {
    id: 'new-york',
    city: 'New York',
    country: 'USA',
    hotels: [{ label: 'New York holiday hotels', to: '/destinations/new-york-holiday-season-allergy-friendly-hotels/' }],
    restaurants: [{ label: 'New York restaurants guide', to: '/restaurants/new-york-food-allergy-restaurants/' }],
  },
  {
    id: 'dubai',
    city: 'Dubai',
    country: 'United Arab Emirates',
    hotels: [{ label: 'Dubai hotels guide', to: '/destinations/dubai-vegetarian-allergy-friendly-hotel-guide/' }],
    restaurants: [{ label: 'Dubai gluten-free restaurants guide', to: '/restaurants/gluten-free-dining-dubai/' }],
    watchFor: 'Arabic sweets such as baklava and kunafa are often made with pistachios or other nuts, wheat and butter.',
    card: { label: 'Allergy card in Arabic', to: GENERATOR },
  },
  {
    id: 'bangkok',
    city: 'Bangkok',
    country: 'Thailand',
    hotels: [{ label: 'Bangkok hotels guide', to: '/destinations/food-allergy-bangkok-hotels/' }],
    restaurants: [{ label: 'Bangkok restaurants guide', to: '/restaurants/food-allergies-bangkok-restaurants-guide/' }],
    watchFor: 'Peanuts, fish sauce and shrimp paste are common in Thai cooking all year round.',
    card: { label: 'Thai peanut allergy card', to: '/allergy-translation-card/thai-peanut-allergy/' },
  },
  {
    id: 'tokyo',
    city: 'Tokyo',
    country: 'Japan',
    hotels: [{ label: 'Tokyo hotels guide', to: '/destinations/exploring-tokyo-food-allergies/' }],
    restaurants: [{ label: 'Tokyo gluten-free restaurants guide', to: '/restaurants/gluten-free-dining-tokyo-food-allergies/' }],
    watchFor:
      'Toshikoshi soba on 31 December is buckwheat (usually mixed with wheat), and osechi boxes on 1 January often hold shrimp, fish roe, egg and soy.',
    card: { label: 'Allergy card in Japanese', to: '/allergy-translation-card/japanese/' },
  },
  {
    id: 'sydney',
    city: 'Sydney',
    country: 'Australia',
    hotels: [{ label: 'Sydney hotels & restaurants guide', to: '/destinations/sydney-food-allergy-travel-guide/' }],
  },
];

export const NYE_CITY_COUNT = NYE_EUROPE.length + NYE_FARTHER.length;
