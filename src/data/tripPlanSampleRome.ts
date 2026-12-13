import type { TripPlan } from "@/lib/tripPlan";

// Same questions the shortlist draft suggests for every restaurant
// (RESTAURANT_QUESTIONS in supabase/functions/trip-plan/pilot.ts).
const RESTAURANT_QUESTIONS = [
  "Are gluten-free dishes prepared in a separate area, with separate pans and fresh water for pasta?",
  "Is the fryer used only for gluten-free food?",
  "Has the kitchen had celiac training, for example from AIC (the Italian Celiac Association)?",
];

// Sample plan shown on /trip-planning/sample-rome/.
//
// The FAMILY is illustrative (it's an example of a request, not a customer,
// and the page says so). Everything else is real and traceable: every hotel
// and restaurant is in our database (hotels / restaurants, city Rome), every
// quote is a Google review excerpt stored in hotel_sources / restaurant_sources
// by content-pipeline, copied word for word, and every sourceUrl is that
// review's place on Google Maps. "why" only says what the quotes say.
// Pulled from Supabase on 2026-12-13. Do not add a quote that isn't in those
// tables (CLAUDE.md: never fabricate content).
//
// Why celiac and not nuts: on 2026-12-13 our Rome data had no review that
// mentions peanuts or tree nuts, while gluten/celiac evidence is strong. A
// real nut request for Rome would get a "we don't have enough evidence" reply
// before any payment (see docs/trip-planning-service.md).

const G = "Google review";

export const ROME_SAMPLE_PLAN: TripPlan = {
  title: "Rome with a celiac child: sample shortlist",
  destination: "Rome",
  country: "Italy",
  travelers: "Example request: 2 adults and 2 children (8 and 11). Their 11-year-old daughter has celiac disease.",
  dates: "5 days, 4 nights (example dates: April)",
  allergens: ["Gluten (celiac disease, strict, no cross-contact)"],
  summary:
    "In our Google review data, Rome has more celiac reports than most cities: guests describe places that are " +
    "entirely gluten free, a restaurant with a dedicated gluten-free part of the kitchen, and one a guest calls " +
    "AIC-certified (AIC is the Italian Celiac Association). These are guest reports, not confirmations: under each " +
    "place you'll see what the report doesn't confirm, any warnings from other guests, and what to ask before you book.",
  hotels: [
    {
      name: "The Liberty Boutique Hotel",
      address: "Via Palestro, 64, 00185 Roma RM, Italy",
      area: "Near Termini station",
      why:
        "A guest with coeliac disease says the breakfast staff were accommodating, and that the staff called a " +
        "restaurant to check it had gluten-free options before recommending it.",
      quotes: [
        {
          text:
            "Manuel recommended a wonderful restaurant down the street, after calling them to make sure they had gluten free options for me, and even got us complimentary Prosecco with our dinner. The breakfast staff were so accommodating, as I have coeliac disease, and needed gluten-free options, which they ...",
          sourceUrl: "https://maps.google.com/?cid=6413246421804018524",
          source: G,
        },
      ],
      bookingUrl: "https://www.booking.com/searchresults.html?ss=The%20Liberty%20Boutique%20Hotel%20Rome",
      mapsUrl: "https://maps.google.com/?cid=6413246421804018524",
      warnings: [],
      notConfirmed: "It doesn't confirm how gluten-free food is stored or toasted at breakfast, or that the restaurant the staff called avoids cross-contact. The stored excerpt is cut off, so we don't have the end of the sentence.",
      askBeforeBooking: [
        "Is gluten-free bread and food at breakfast packaged or kept apart from the regular buffet?",
        "Can a family room for 4 be arranged?",
      ],
    },
    {
      name: "Hotel Virgilio",
      address: "Via Palermo, 30, 00184 Roma RM, Italy",
      area: "Monti, 15 minutes' walk to the Colosseum",
      why:
        "A celiac guest describes a hot and cold breakfast they could eat, including gluten-free bread, and a " +
        "gluten-free bakery around the corner.",
      quotes: [
        {
          text:
            "Great buffet breakfast and as a celiac I was able to have hot and cold buffet including gluten free bread, scrambled eggs, cold cuts, cheeses, yogourt, juices. A great gluten free bakery right around the corner which was amazing.",
          sourceUrl: "https://maps.google.com/?cid=11168036173616272748",
          source: G,
        },
      ],
      bookingUrl: "https://www.booking.com/searchresults.html?ss=Hotel%20Virgilio%20Rome",
      mapsUrl: "https://maps.google.com/?cid=11168036173616272748",
      warnings: [],
      notConfirmed: "It doesn't confirm that hot dishes are kept apart from bread and pastries. The bakery \"around the corner\" is a separate business this review says nothing more about.",
      askBeforeBooking: ["Are the scrambled eggs and hot dishes prepared away from bread and pastries?"],
    },
    {
      name: "Palazzo Roma",
      address: "Via del Corso, 337, 00186 Roma RM, Italy",
      area: "Historic center, between Piazza Venezia and the Pantheon",
      why: "A guest says the breakfast accommodations for their gluten-free mother were exceptional.",
      quotes: [
        {
          text: "My mom is gluten free, and the accommodations they provided for her at breakfast were exceptional.",
          sourceUrl: "https://maps.google.com/?cid=13147560155232501714",
          source: G,
        },
      ],
      bookingUrl: "https://www.booking.com/searchresults.html?ss=Palazzo%20Roma%20Rome",
      mapsUrl: "https://maps.google.com/?cid=13147560155232501714",
      warnings: [],
      notConfirmed: "The guest's mother eats gluten free; the review doesn't say she has celiac disease. It doesn't confirm separate preparation or no cross-contact.",
      askBeforeBooking: ["Do you need notice before arrival to prepare gluten-free breakfast?"],
    },
  ],
  restaurants: [
    {
      name: "La Gallina Bianca",
      address: "Via Antonio Rosmini, 9, 00184 Roma RM, Italy",
      area: "Near Termini",
      why: "A family with a celiac son mentions AIC certification and a dedicated gluten-free menu.",
      quotes: [
        {
          text: "Excellent service, and an AIC-certified restaurant with dedicated gluten-free menu was a plus for our Celiac son.",
          sourceUrl: "https://maps.google.com/?cid=3902665995480825492",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=3902665995480825492",
      warnings: [],
      notConfirmed: "\"AIC-certified\" is how the guest describes it; we haven't checked it with AIC. It doesn't confirm that every dish on the gluten-free menu is prepared separately.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "Cimarra 4 Pizzeria & Cocktail Bar",
      address: "Via Cimarra, 4, 00184 Roma RM, Italy",
      area: "Monti",
      why: "A guest says they have a dedicated part of the kitchen for gluten-free food.",
      quotes: [
        {
          text:
            "If you're celiac then this is a little slice of heaven! They have a dedicated part of the kitchen for gluten free and their food is the best we've ever had!",
          sourceUrl: "https://maps.google.com/?cid=8194742849997844296",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=8194742849997844296",
      warnings: [],
      notConfirmed: "It doesn't confirm separate ovens or fryers, or that the dedicated kitchen area is still in use today.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "I Vitelloni San Giovanni",
      address: "Via Amiterno, 42-60, 00183 Roma RM, Italy",
      area: "San Giovanni, a short metro or taxi ride from the Colosseum",
      why: "A parent says their son with celiac disease could fully enjoy the gluten-free menu.",
      quotes: [
        {
          text:
            "The food was excellent, and most importantly, my son—who has celiac disease—was able to fully enjoy the gluten-free menu. We would happily recommend this restaurant to anyone, especially those looking for great gluten-free options in Rome!",
          sourceUrl: "https://maps.google.com/?cid=5898144418076696266",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=5898144418076696266",
      warnings: [],
      notConfirmed: "It doesn't say how the gluten-free menu is prepared, or whether there is a separate kitchen area.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "Mama Eat - Roma Vaticano",
      address: "Borgo Pio, 28, 00193 Roma RM, Italy",
      area: "Next to the Vatican",
      why: "A celiac guest says the place pays extra attention to food allergies.",
      quotes: [
        {
          text:
            "I was dianosed with celiac disease in 2024, so that was the last time I ate some pizza this good. I seriously couldn’t even taste that it was gluten free, and it looked the same as my boyfriend’s, who ate normal pizza. But it sure was gf, as this place pays extra attention to food allergies. Oh a...",
          sourceUrl: "https://maps.google.com/?cid=16521493081128847687",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=16521493081128847687",
      warnings: [],
      notConfirmed: "\"Pays extra attention\" is one guest's impression. It doesn't confirm separate ovens or fryers, or no cross-contact. The stored excerpt is cut off.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "La Soffitta Renovatio",
      address: "Piazza del Risorgimento, 46/a, 00192 Roma RM, Italy",
      area: "Near the Vatican Museums",
      why: "A guest says waiters ask about allergies and mark gluten-free dishes with a flag.",
      quotes: [
        {
          text:
            "This restaurant is perfect for those with allergies. The waiters will ask if you have any allergies before placing your order and they'll place a little flag on your food signifying it's gluten-free in our case. The majority of the menu is gluten-free and we tried the pizza which was delicious. L...",
          sourceUrl: "https://maps.google.com/?cid=17250464558834970674",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=17250464558834970674",
      warnings: [],
      notConfirmed: "A flag on the plate marks a gluten-free dish; it doesn't confirm a separate kitchen or no cross-contact. The stored excerpt is cut off.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "Pantha Rei",
      address: "Via della Minerva, 19, 00186 Roma RM, Italy",
      area: "Behind the Pantheon",
      why: "A guest says they could order almost everything on the menu gluten free.",
      quotes: [
        {
          text:
            "They have extensive gluten free options (and some lactose free options too I believe) and I could order pretty much everything on the menu. The gluten free focaccia was incredible; best gluten free bread I've ever had.",
          sourceUrl: "https://maps.google.com/?cid=14887105477926097392",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=14887105477926097392",
      warnings: [],
      notConfirmed: "Many gluten-free dishes doesn't mean separate preparation. It doesn't confirm no cross-contact.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "New Food Gluten Free - Ponte Sisto",
      address: "P.za S. Vincenzo Pallotti, 208, 00186 Roma RM, Italy",
      area: "By Ponte Sisto, the footbridge to Trastevere",
      why: "A parent of a coeliac daughter says it is 100% gluten free.",
      quotes: [
        {
          text:
            "My daughter is coeliac so being 100% gluten free is fantastic for us. The ladies were so friendly and being coeliac themselves obviously very understanding.",
          sourceUrl: "https://maps.google.com/?cid=4883200954813566570",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=4883200954813566570",
      warnings: [],
      notConfirmed: "\"100% gluten free\" is the guest's description. Check that nothing with gluten is served there today.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
    {
      name: "Il Tulipano Nero",
      address: "Via Roma Libera, 15, 00153 Roma RM, Italy",
      area: "Trastevere",
      why: "A guest says the entire menu can be made gluten free and the staff understand celiac disease.",
      quotes: [
        {
          text:
            "The entire menu can be made gluten free, and they understand celiac since Bobo has it. Every dish was delicious, including the gluten free focaccia, veal saltimbocca, and the candida tartlet.",
          sourceUrl: "https://maps.google.com/?cid=856489424353093803",
          source: G,
        },
      ],
      mapsUrl: "https://maps.google.com/?cid=856489424353093803",
      warnings: [],
      notConfirmed: "\"Can be made gluten free\" means regular dishes adapted in the same kitchen, so ask how they avoid cross-contact.",
      askBeforeBooking: RESTAURANT_QUESTIONS,
    },
  ],
  // Shown only as an example of a fuller plan: NOT part of the $19 shortlist.
  daysIncluded: false,
  days: [
    {
      day: 1,
      title: "Arrive, settle in near Termini",
      items: [
        { time: "Afternoon", text: "Check in. Remind the front desk about the gluten-free breakfast for tomorrow." },
        { time: "Evening", text: "Dinner close to the hotel, so it's easy after a travel day.", place: "La Gallina Bianca" },
      ],
    },
    {
      day: 2,
      title: "Colosseum and the Roman Forum",
      items: [
        { time: "Morning", text: "Colosseum, then the Roman Forum and Palatine Hill (book timed tickets ahead)." },
        { time: "Lunch", text: "Walk up into Monti for pizza.", place: "Cimarra 4 Pizzeria & Cocktail Bar" },
        { time: "Evening", text: "Dinner in San Giovanni, a short ride away.", place: "I Vitelloni San Giovanni" },
      ],
    },
    {
      day: 3,
      title: "Vatican day",
      items: [
        { time: "Morning", text: "Vatican Museums and the Sistine Chapel (book ahead), then St. Peter's Basilica." },
        { time: "Lunch", text: "Borgo Pio, a few minutes from St. Peter's Square.", place: "Mama Eat - Roma Vaticano" },
        { time: "Evening", text: "Dinner by the Vatican Museums' entrance, or keep it as a backup for lunch.", place: "La Soffitta Renovatio" },
      ],
    },
    {
      day: 4,
      title: "Pantheon, Piazza Navona and Campo de' Fiori",
      items: [
        { time: "Morning", text: "Trevi Fountain early, then walk to the Pantheon." },
        { time: "Lunch", text: "Right behind the Pantheon.", place: "Pantha Rei" },
        { time: "Afternoon", text: "Piazza Navona and the Campo de' Fiori market." },
        { time: "Evening", text: "Dinner at a fully gluten-free place by Ponte Sisto.", place: "New Food Gluten Free - Ponte Sisto" },
      ],
    },
    {
      day: 5,
      title: "Trastevere, then home",
      items: [
        { time: "Morning", text: "Cross Ponte Sisto and wander Trastevere's lanes." },
        { time: "Lunch", text: "Last meal before the airport.", place: "Il Tulipano Nero" },
      ],
    },
  ],
  beforeYouGo: [
    "Email the hotel before you book and ask the questions listed under it. Keep their written answer.",
    "Book the restaurants for dinner and mention celiac disease in the booking, then again to the waiter.",
    "Print the Italian allergy card (free on our site) and keep it in the child's bag.",
    "Pack gluten-free snacks for the flight and the first morning.",
  ],
  phrases: [
    { english: "My daughter has celiac disease.", local: "Mia figlia è celiaca." },
    { english: "Gluten free, please.", local: "Senza glutine, per favore." },
    { english: "Is there gluten in this dish?", local: "C'è glutine in questo piatto?" },
    { english: "Is it prepared separately?", local: "Viene preparato separatamente?" },
  ],
  emergency: [
    { label: "Emergency number in Italy (and all of the EU)", value: "112" },
    { label: "Allergy card in Italian", value: "allergy-free-travel.com/allergy-translation-card/" },
  ],
  preparedOn: "2026-12-13",
};
