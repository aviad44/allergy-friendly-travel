// Valentine's Day hotels for couples (2026-12-29, owner request: item 3 of the
// seasonal list, ready to publish by 26 Jan 2027).
//
// Hand-picked, not written: every hotel below is already in a published hotel
// guide AND has a stored Google review excerpt (hotel_allergy_info) in which a
// guest travelling with their partner describes how the hotel handled the
// partner's food allergy or coeliac disease ("my wife is coeliac and...",
// "my husband is gluten free and..."). The page loads that excerpt from the
// database at prerender time and shows it in full with its Google Maps link;
// nothing here is a quote or a claim of our own.
//
// We do not call a hotel "romantic": no review we hold says so, and the site
// makes no claims that are not in a guest's words. The page is about couples
// where one partner has a food allergy, which is what the reviews show.
//
// Checked 2026-12-29 with the site's own classifiers (classifyGlutenEvidence /
// evidenceTags): all positive, none mixed or negative. Left out on purpose:
//   Hyatt Centric Montreal ("my wife has an allergy to nuts": no report of what
//     the hotel did), The Westin Miyako Kyoto (the review calls the gluten-free
//     options "the only downside"), Hotel Drumlerhof (another review on the
//     same hotel reports a gluten reaction), ANA InterContinental Tokyo (names
//     no allergen or what was done), Hotel Sunbee Insadong (not a report of
//     the hotel handling an allergy), Sourire Hotel ("a couple of" options).
// The page also re-checks at load time and drops a hotel whose guide is no
// longer published, whose excerpt no longer reads as a positive report, or
// which has a negative or mixed gluten report on any stored row.

export type ValentineGroupId = 'city' | 'sea' | 'mountains' | 'farther';

export interface ValentineHotel {
  id: string;
  group: ValentineGroupId;
  /** Shown instead of the stored Google name when that name carries marketing text. */
  displayName?: string;
  /** Place as the reader would search it (the stored city is sometimes a country). */
  place: string;
}

export const VALENTINE_GROUPS: { id: ValentineGroupId; title: string }[] = [
  { id: 'city', title: 'City breaks in Europe' },
  { id: 'sea', title: 'By the sea' },
  { id: 'mountains', title: 'Mountains and spa' },
  { id: 'farther', title: 'Farther away' },
];

export const VALENTINE_HOTELS: ValentineHotel[] = [
  // City breaks
  { id: '7d7b41b3-2633-45cc-84a0-1627bd133ed4', group: 'city', place: 'Florence, Italy' }, // San Firenze Suites & Spa
  { id: 'a0c45364-a2c5-4aa5-aa29-6ce55d28eec0', group: 'city', place: 'Dubrovnik, Croatia' }, // Berkeley Hotel
  { id: 'ba9307dd-0650-461f-bc58-924bd209c6bb', group: 'city', place: 'Kraków, Poland' }, // Stradom House
  { id: '19dfd625-08a6-4b65-8392-dc205af9aaf1', group: 'city', place: 'Helsinki, Finland' }, // Hotel U14
  { id: '02d2bc3b-8431-4cc6-9e80-02cbb7ad4354', group: 'city', place: 'Zurich, Switzerland' }, // Boutique & Art Hotel Helvetia
  { id: '76ccea2b-f10e-48c7-8fc5-9bda788290cf', group: 'city', place: 'Bratislava, Slovakia' }, // Hotel Arcadia
  { id: '3ddd5a1a-7a78-4f04-96be-23b1ce5d3411', group: 'city', place: 'Bucharest, Romania' }, // Mercure Bucharest Cantemir
  { id: '79c88fea-5ae4-4585-a71b-6b67442a7929', group: 'city', displayName: 'Kelvingrove Hotel', place: 'Glasgow, UK' },
  // By the sea
  { id: '29f6b06f-b8db-46bb-99a2-42e59964100c', group: 'sea', place: 'Paphos, Cyprus' }, // Ivi Mare by Louis Hotels
  { id: '38e65d26-4665-4f30-bdc1-17cc37301862', group: 'sea', place: 'Crete, Greece' }, // Daios Cove
  { id: '3f50e370-9d5e-4fd7-a192-5abf7ae16b86', group: 'sea', place: 'Santorini, Greece' }, // Ethos Vegan Suites (Fira)
  { id: '525c436f-3558-53a7-a979-62a3f51a280d', group: 'sea', place: 'Gran Canaria, Spain' }, // Club Maspalomas Suites & Spa
  { id: '6f455000-225a-4ea8-a23d-ea99fd834a4d', group: 'sea', place: 'Salou, Spain' }, // Golden Costa Salou - Adults Only
  // Mountains and spa
  { id: '80f9b8ae-0c64-426a-a266-4b846d311b4b', group: 'mountains', place: 'Innsbruck, Austria' }, // Hotel Bierwirt
  { id: '8d52d815-59ec-42ac-8d3d-ef9ed652b618', group: 'mountains', place: 'Serra da Estrela, Portugal' }, // H2otel Congress & Medical Spa
  // Farther away
  { id: 'd02c6265-61e8-43e8-8770-900fc6b4ed7b', group: 'farther', place: 'Phuket, Thailand' }, // Holiday Inn Resort Phuket
  { id: 'e6f04c60-9c70-4d37-b24a-94f5eea4a5d9', group: 'farther', place: 'Phuket, Thailand' }, // Hotel Verdigris
];

/** A guest writing about their partner: the reason a hotel is on this page. */
export const PARTNER_RE = /\b(my (wife|husband|partner)['’]?s?|we went as a couple)\b/i;
