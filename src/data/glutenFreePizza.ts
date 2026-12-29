// Gluten-free pizza for celiac travelers (2026-12-29, owner request: an
// article for National Pizza Day, 9 February).
//
// Outside Naples and New York (see below), every place here is listed on a
// published city guide, and every quote is a Google review excerpt already
// stored for that place (restaurant_sources, source_type 'google'), copied
// word for word. Where a quote is cut, it is cut
// at a sentence end and marked with "…" (checked 2026-12-29: every quoted
// part is found word for word in the stored excerpt for that Google link).
// Each quote was read in full by hand: it describes gluten-free pizza or a
// celiac accommodation the guest had, with no warning in it. A quote with a
// warning was left out (Tap & Barrel Bridges, Vancouver: "try to keep cross
// contamination to a minimum"). The shared classifier (classifyGlutenEvidence,
// content-pipeline/evidence.ts) was written for hotel breakfasts: it reads
// most of these as "none" because "pizza" is not one of its option words, and
// two as negative or mixed on "never know it was gluten free" and "not only
// be made gluten-free". No ratings, no scores, no prices, no opening hours:
// none of that was checked. Places are picked by what the guest wrote about
// gluten-free pizza or celiac disease, never by payment (operating doc,
// section 1). The city guides list every place, including mixed reviews.
//
// Naples and New York (2026-12-29): the database had no Naples places and no
// New York pizzeria with a gluten-free pizza review, so Aviad approved a paid
// lookup (up to about 50 calls). It ran once: 29 Google calls (search_log
// 'pizza-lookup-*', mode quote_verify), 4 text searches and details for 18
// candidates, then the function was stubbed to 410. Only places where a guest
// wrote about gluten-free pizza with no warning were kept (Portico, Naples:
// lukewarm reviews; Vinny's, New York: one review disputes that the kitchen
// is gluten-free; both left out). These quotes are copied here from Google's
// review text on that date and are not stored in the database or on a guide.
//
// If a place leaves its guide or its stored review changes, update or remove
// it here: this page does not read the database.

export interface PizzaPlace {
  name: string;
  /** Neighbourhood or city line, only where the place name or guide says it. */
  area?: string;
  quote: string;
  /** Google Maps link stored with the review excerpt. */
  sourceUrl: string;
  /** "collected <month>" for stored excerpts (restaurant_sources.created_at),
   *  "written <month>" for reviews read in the 2026-12-29 lookup (Google's review time). */
  when: string;
  /** Google's own translation of a review written in another language. */
  translatedFrom?: string;
}

export interface PizzaCity {
  id: string;
  city: string;
  country: string;
  /** The published guide the places are listed on (Naples has none yet). */
  guide?: { label: string; to: string };
  intro: string;
  places: PizzaPlace[];
}

export const PIZZA_CITIES: PizzaCity[] = [
  {
    id: 'rome',
    city: 'Rome',
    country: 'Italy',
    guide: { label: 'Rome gluten-free restaurants guide', to: '/restaurants/gluten-free-eating-in-rome/' },
    intro:
      'Rome is where most celiac travelers start. Guests wrote about a separate part of the kitchen, a separate gluten-free menu and waiters who mark gluten-free plates.',
    places: [
      {
        name: 'Mama Eat - Roma Vaticano',
        quote:
          'I was dianosed with celiac disease in 2024, so that was the last time I ate some pizza this good. I seriously couldn’t even taste that it was gluten free, and it looked the same as my boyfriend’s, who ate normal pizza. …',
        sourceUrl: 'https://maps.google.com/?cid=16521493081128847687',
        when: 'collected October 2026',
      },
      {
        name: 'Pizza in Trevi - Fontana Di Trevi',
        quote: 'This place has a separate kitchen and can make anything on the menu gluten free.',
        sourceUrl: 'https://maps.google.com/?cid=16414239731644360163',
        when: 'collected October 2026',
      },
      {
        name: 'Cimarra 4 Pizzeria & Cocktail Bar',
        quote:
          "If you're celiac then this is a little slice of heaven! They have a dedicated part of the kitchen for gluten free and their food is the best we've ever had!",
        sourceUrl: 'https://maps.google.com/?cid=8194742849997844296',
        when: 'collected October 2026',
      },
      {
        name: 'Voglia di Pizza - Gluten free',
        quote: 'An incredible place for those who are gluten free. Entirely separate menu for gluten free items.',
        sourceUrl: 'https://maps.google.com/?cid=14964396561307762322',
        when: 'collected October 2026',
      },
      {
        name: 'La Soffitta Renovatio',
        quote:
          "This restaurant is perfect for those with allergies. The waiters will ask if you have any allergies before placing your order and they'll place a little flag on your food signifying it's gluten-free in our case. The majority of the menu is gluten-free and we tried the pizza which was delicious. …",
        sourceUrl: 'https://maps.google.com/?cid=17250464558834970674',
        when: 'collected October 2026',
      },
      {
        name: 'Rosso Vivo Musei Vaticani',
        quote: 'You would never know it was gluten free.',
        sourceUrl: 'https://maps.google.com/?cid=6093972657282230952',
        when: 'collected October 2026',
      },
      {
        name: "La Mela D' Oro",
        quote: 'The best gluten free pizza I have ever had!',
        sourceUrl: 'https://maps.google.com/?cid=12933407550647237880',
        when: 'collected October 2026',
      },
      {
        name: 'Melarancio Ristorante',
        quote: 'Wonderful Gluten Free resturant in the heart of rome. Pizza, pasta, steak, french fries....all Gluten free.',
        sourceUrl: 'https://maps.google.com/?cid=12514959052614655124',
        when: 'collected October 2026',
      },
    ],
  },
  {
    id: 'naples',
    city: 'Naples',
    country: 'Italy',
    intro:
      'Naples is where pizza comes from. Guests with celiac disease or a gluten-free diet wrote about a separate oven for gluten-free pizza, labelled plates and a flour blend made without wheat.',
    places: [
      {
        name: 'BELLILLO - A Taste of Napoli',
        quote:
          "We had a lovely Caprese salad and a gluten-free Margherita pizza here. They have a separate oven for gluten-free pizza. The food was good quality and it's clearly a successful restaurant.",
        sourceUrl: 'https://maps.google.com/?cid=5495547996151235201',
        when: 'written September 2026',
      },
      {
        name: 'Pizzaioli Veraci',
        area: 'Vico Tre Re a Toledo',
        quote:
          'For gluten free this is a rare restaurant that does not use deglutinised wheat flour but a rice, corn and lentil flour blend. The gluten free pizza is excellent and comes on clearly labelled gluten free plates',
        sourceUrl: 'https://maps.google.com/?cid=16548306622466480048',
        when: 'written October 2026',
      },
      {
        name: 'Pizzeria Errico Porzio Lungomare',
        quote: 'We had lunch on 12/24, spectacular gluten-free pizza, thank you',
        sourceUrl: 'https://maps.google.com/?cid=14622074611958224326',
        when: 'written December 2026',
        translatedFrom: 'Italian',
      },
      {
        name: 'Mama Eat - Napoli',
        quote:
          'We really appreciate that someone with coeliac disease can choose from such a wide variety of dishes on the menu — and that everything is so delicious!',
        sourceUrl: 'https://maps.google.com/?cid=12862003727321630723',
        when: 'written October 2026',
      },
    ],
  },
  {
    id: 'new-york',
    city: 'New York',
    country: 'United States',
    guide: { label: 'More gluten-free restaurants in New York', to: '/restaurants/new-york-food-allergy-restaurants/' },
    intro:
      'In New York, celiac guests wrote about pizzerias that serve gluten-free pizza next to the regular menu, so a mixed group can eat together.',
    places: [
      {
        name: 'Kesté Pizza e Vino',
        area: 'Fulton St, Financial District',
        quote:
          'THE most amazing pizza! As a long-suffering pizza -loving celiac, I wasn’t sure I would ever be able to enjoy pizza that tastes like pizza! Everything was amazing and delicious, from the crust to the sauce to the perfectly cooked veggies!',
        sourceUrl: 'https://maps.google.com/?cid=12530857028410656409',
        when: 'written December 2026',
      },
      {
        name: 'Don Antonio',
        area: 'W 50th St, Midtown',
        quote:
          "Fantastic gluten free pizza and regular pizza. … Definitely recommend for anyone seeking GF pizza options without feeling like you're burdening your non-GF friends, since this place serves both.",
        sourceUrl: 'https://maps.google.com/?cid=18348964377718358521',
        when: 'written September 2026',
      },
      {
        name: 'Rubirosa',
        area: 'Mulberry St, Nolita',
        quote: 'Amazing gluten-free pizza and pasta!! Everthing we ordered was gluten free.',
        sourceUrl: 'https://maps.google.com/?cid=16864796475711288652',
        when: 'written December 2026',
      },
      {
        name: 'Napoli Gluten Free Pizza',
        area: '10th Ave, Hell’s Kitchen',
        quote:
          'Gluten free pizza made to order was delicious! The tomato sauce was fresh and sweet; the crust was crisp, foldable, and tasty; the cheese on the margarita was tasty and not at all greasy; fresh tasting pepperoni and sausage.',
        sourceUrl: 'https://maps.google.com/?cid=3651728548913061090',
        when: 'written May 2024',
      },
    ],
  },
  {
    id: 'turin',
    city: 'Turin',
    country: 'Italy',
    guide: { label: 'Turin gluten-free restaurants guide', to: '/restaurants/turin-allergy-friendly-dining/' },
    intro:
      'Turin may be the surprise of this list. All eight places below have a guest review about their gluten-free pizza, and at Flegrea a group with seven coeliac guests had every pizza made on a gluten-free base.',
    places: [
      {
        name: 'Flegrea',
        quote:
          'We came here from Australia as a group of 15, 7 of us are Coeliac (or just gluten free). They could make any pizza Gluten free using their bases and honestly they were AMAZING! And almost all of the dessert menu was gluten free.',
        sourceUrl: 'https://maps.google.com/?cid=3643067819299694428',
        when: 'collected October 2026',
      },
      {
        name: 'Cammafà ZERO - 100% Senza Glutine',
        quote: 'I had the best gluten-free pizza I have ever tasted and it was affordable too.',
        sourceUrl: 'https://maps.google.com/?cid=1826960944432461350',
        when: 'collected October 2026',
      },
      {
        name: "Pizzeria Piero'S Farinata",
        quote: 'Delicious, fluffy crust gluten-free pizza is hard to find- but this is the place to find it!',
        sourceUrl: 'https://maps.google.com/?cid=598751026557919784',
        when: 'collected October 2026',
      },
      {
        name: 'Pizzeria 150',
        quote: 'The gluten free pizza is the best i’ve ever had!',
        sourceUrl: 'https://maps.google.com/?cid=4910363175349410618',
        when: 'collected October 2026',
      },
      {
        name: 'Panperfocaccia',
        quote: 'It was just the best gluten free pizza and pasta we ever had.',
        sourceUrl: 'https://maps.google.com/?cid=10393736853472918512',
        when: 'collected October 2026',
      },
      {
        name: 'Il convivio del Queendici',
        quote: 'Best ever gluten&lactose-free pizza I have ever eaten.',
        sourceUrl: 'https://maps.google.com/?cid=9670953116240567122',
        when: 'collected October 2026',
      },
      {
        name: 'La Voluttuosa Pizzeria & Gluten Free',
        quote: 'I tried both the gluten free and regular pizza and both were exquisite.',
        sourceUrl: 'https://maps.google.com/?cid=14650923709621239001',
        when: 'collected October 2026',
      },
      {
        name: 'Amici Miei Restaurant',
        quote: 'Excellet pizza also in gluten free version. Many gluten free sweets and desserts.',
        sourceUrl: 'https://maps.google.com/?cid=1850697263201650597',
        when: 'collected October 2026',
      },
    ],
  },
  {
    id: 'bologna',
    city: 'Bologna',
    country: 'Italy',
    guide: { label: 'Bologna gluten-free restaurants guide', to: '/restaurants/bologna-best-restaurants-food-allergies/' },
    intro: 'In Bologna, guests wrote about pizzerias with a choice of gluten-free doughs and a full range of toppings.',
    places: [
      {
        name: 'Pizzeria Pantera Rosa',
        quote: 'Best gluten free pizza I have ever had- and I’ve eaten a lot of it!',
        sourceUrl: 'https://maps.google.com/?cid=10608734586686529861',
        when: 'collected October 2026',
      },
      {
        name: 'Papeo - Pizzeria, ristorante',
        quote: 'Multiple choices of gluten and gluten-free dough, and a myriad of different topping combinations.',
        sourceUrl: 'https://maps.google.com/?cid=16993243025437825411',
        when: 'collected October 2026',
      },
      {
        name: 'Caruso',
        quote: "Very nice pizza's and very important to me also great choices glutenfree pizza's.",
        sourceUrl: 'https://maps.google.com/?cid=9707391679615108496',
        when: 'collected October 2026',
      },
      {
        name: 'Trieste Pizza Bologna',
        quote:
          'They offer a great variety of pizzas, including options for vegans, vegetarians, and those who are gluten-free.',
        sourceUrl: 'https://maps.google.com/?cid=3762209634777370214',
        when: 'collected October 2026',
      },
    ],
  },
  {
    id: 'florence',
    city: 'Florence',
    country: 'Italy',
    guide: { label: 'Florence restaurants guide', to: '/restaurants/florence-food-allergy-guide/' },
    intro: 'Two Florence places where guests wrote about gluten-free pizza and a menu that can be adapted.',
    places: [
      {
        name: 'Ristorante Lorenzo de’ Medici',
        quote:
          'Good for gluten free, the gluten free Lorenzo pizza was good and would recommend. They also have gluten free bruschetta.',
        sourceUrl: 'https://maps.google.com/?cid=12024471287356247740',
        when: 'collected August 2026',
      },
      {
        name: 'Ciro and Sons - Restaurant Pizzeria Firenze',
        quote:
          'As someone who eats gluten-free, it can be very difficult to navigate safe options when eating out. However, this restaurant was the most accommodating I have ever experienced; their ENTIRE menu can not only be made gluten-free, but dairy-free as well, …',
        sourceUrl: 'https://maps.google.com/?cid=6854746334081874288',
        when: 'collected August 2026',
      },
    ],
  },
  {
    id: 'madrid',
    city: 'Madrid',
    country: 'Spain',
    guide: { label: 'Madrid gluten-free dining guide', to: '/restaurants/gluten-free-dining-madrid-food-allergies/' },
    intro: 'In Madrid, guests wrote about Neapolitan-style gluten-free pizza and an Italian restaurant with gluten-free pizza and pasta.',
    places: [
      {
        name: 'Senza Glutine di Grosso Napoletano',
        quote: 'This place makes REAL pizza, but gluten free.',
        sourceUrl: 'https://maps.google.com/?cid=9808874136023692258',
        when: 'collected October 2026',
      },
      {
        name: 'Flavia Madrid',
        quote:
          'We also ordered the Diavola pizza from the chef’s suggestions, which was great, and both the gluten free tagliatelle quattro formaggi and the gluten free pizza were very good.',
        sourceUrl: 'https://maps.google.com/?cid=12609772797362297839',
        when: 'collected October 2026',
      },
    ],
  },
  {
    id: 'paris-amsterdam',
    city: 'Paris and Amsterdam',
    country: 'France and the Netherlands',
    guide: { label: 'Paris restaurants guide', to: '/restaurants/navigating-food-allergies-in-paris/' },
    intro: 'Outside Italy and Spain, two European pizzerias stand out in the guest reviews.',
    places: [
      {
        name: 'Il Quadrifoglio',
        area: 'Paris',
        quote:
          'I’m coeliac and I had the gf pizza - best one I’ve had since diagnosis. They said they specialised in gluten free food, and the desserts were amazing.',
        sourceUrl: 'https://maps.google.com/?cid=3046527804978855271',
        when: 'collected December 2026',
      },
      {
        name: 'Pizza Amsterdam',
        area: 'Amsterdam (see the Amsterdam guide)',
        quote: 'Great gluten free pizza! One of the best gluten free pizzas I have had!',
        sourceUrl: 'https://maps.google.com/?cid=10182325681993396353',
        when: 'collected December 2026',
      },
    ],
  },
  {
    id: 'north-america',
    city: 'North America',
    country: 'Las Vegas, Vancouver and Seattle',
    guide: { label: 'Vancouver restaurants guide', to: '/restaurants/vancouver-restaurants-food-allergies/' },
    intro: 'In North America, guests with celiac disease or a gluten allergy wrote about gluten-free crusts and kitchens that went along with their requests.',
    places: [
      {
        name: 'The Parlour',
        area: 'Vancouver',
        quote:
          "I have a gluten allergy, and the kitchen was incredibly accommodating. I ordered the gluten-free Five-O pizza (without the peppers), and I honestly can't stop thinking about it! The gluten-free crust was AMAZING! …",
        sourceUrl: 'https://maps.google.com/?cid=8355528352289725397',
        when: 'collected August 2026',
      },
      {
        name: 'Flour & Barley',
        area: 'Las Vegas (see the Las Vegas guide)',
        quote:
          'My wife recently sent me an instagram post raving about Flour & Barley’s Gluten Free pizza and I had to check it! I was a little hesitant because I have Celiac, but numerous reviews online provided assurance that the staff takes great precautions when it comes to allergies. …',
        sourceUrl: 'https://maps.google.com/?cid=927642275404336962',
        when: 'collected November 2026',
      },
      {
        name: "Razzi's Pizzeria Greenwood",
        area: 'Seattle (see the Seattle guide)',
        quote: "My daughter has celiac disease. Razzi's was phenomenally accommodating.",
        sourceUrl: 'https://maps.google.com/?cid=12639645945137590082',
        when: 'collected August 2026',
      },
    ],
  },
];

/** Extra guide links for places whose city has its own guide. */
export const PIZZA_MORE_GUIDES = [
  { label: 'Amsterdam restaurants guide', to: '/restaurants/amsterdam-food-allergies-guide/' },
  { label: 'Las Vegas restaurants guide', to: '/restaurants/las-vegas-food-allergy-friendly-dining/' },
  { label: 'Seattle restaurants guide', to: '/restaurants/allergy-friendly-dining-seattle/' },
];

export const PIZZA_PLACE_COUNT = PIZZA_CITIES.reduce((n, c) => n + c.places.length, 0);
