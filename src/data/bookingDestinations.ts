// Destination suggestions for BookingDatePicker's autocomplete.
//
// A static list, bundled with the site: no external autocomplete API, so no
// per-keystroke cost or third-party request. It covers every city the site
// has hotel/restaurant guides for (deduplicated and cleaned from the
// `hotels` / `restaurants` tables on 2026-12-07) plus popular travel
// destinations, islands, regions and countries. The visitor can still type
// anything: the list only suggests, Booking.com does the real search.
//
// `name` is what goes into Booking.com's search (`ss`), `country` is the
// grey hint shown next to it (and is appended to the search to avoid
// ambiguity, e.g. "Valencia, Spain").

export interface BookingDestination {
  name: string;
  country?: string;
}

const RAW: [string, string?][] = [
  // Europe — cities
  ["Amsterdam", "Netherlands"], ["Rotterdam", "Netherlands"], ["The Hague", "Netherlands"], ["Utrecht", "Netherlands"],
  ["Antwerp", "Belgium"], ["Brussels", "Belgium"], ["Bruges", "Belgium"], ["Ghent", "Belgium"],
  ["Athens", "Greece"], ["Thessaloniki", "Greece"], ["Santorini", "Greece"], ["Mykonos", "Greece"], ["Crete", "Greece"],
  ["Heraklion", "Greece"], ["Chania", "Greece"], ["Rhodes", "Greece"], ["Corfu", "Greece"], ["Kos", "Greece"],
  ["Kefalonia", "Greece"], ["Zakynthos", "Greece"], ["Naxos", "Greece"], ["Paros", "Greece"], ["Halkidiki", "Greece"],
  ["Berlin", "Germany"], ["Munich", "Germany"], ["Hamburg", "Germany"], ["Frankfurt", "Germany"], ["Cologne", "Germany"],
  ["Dresden", "Germany"], ["Dusseldorf", "Germany"], ["Stuttgart", "Germany"], ["Heidelberg", "Germany"], ["Nuremberg", "Germany"],
  ["Bremen", "Germany"], ["Leipzig", "Germany"], ["Hanover", "Germany"], ["Bonn", "Germany"],
  ["Paris", "France"], ["Nice", "France"], ["Lyon", "France"], ["Marseille", "France"], ["Bordeaux", "France"],
  ["Strasbourg", "France"], ["Cannes", "France"], ["Toulouse", "France"], ["Montpellier", "France"], ["Chamonix", "France"],
  ["Courchevel", "France"], ["Val Thorens", "France"], ["Avignon", "France"], ["Biarritz", "France"], ["Lille", "France"],
  ["Annecy", "France"], ["Monaco", "Monaco"],
  ["London", "United Kingdom"], ["Manchester", "United Kingdom"], ["Edinburgh", "United Kingdom"], ["Glasgow", "United Kingdom"],
  ["Liverpool", "United Kingdom"], ["Birmingham", "United Kingdom"], ["Bristol", "United Kingdom"], ["Bath", "United Kingdom"],
  ["Oxford", "United Kingdom"], ["Cambridge", "United Kingdom"], ["York", "United Kingdom"], ["Belfast", "United Kingdom"],
  ["Brighton", "United Kingdom"], ["Cardiff", "United Kingdom"], ["Inverness", "United Kingdom"],
  ["Dublin", "Ireland"], ["Galway", "Ireland"], ["Cork", "Ireland"], ["Killarney", "Ireland"],
  ["Rome", "Italy"], ["Milan", "Italy"], ["Florence", "Italy"], ["Venice", "Italy"], ["Naples", "Italy"], ["Turin", "Italy"],
  ["Bologna", "Italy"], ["Verona", "Italy"], ["Pisa", "Italy"], ["Genoa", "Italy"], ["Palermo", "Italy"], ["Catania", "Italy"],
  ["Sorrento", "Italy"], ["Amalfi Coast", "Italy"], ["Positano", "Italy"], ["Capri", "Italy"], ["Lake Como", "Italy"],
  ["Lake Garda", "Italy"], ["Cinque Terre", "Italy"], ["Tuscany", "Italy"], ["Puglia", "Italy"], ["Sicily", "Italy"],
  ["Sardinia", "Italy"], ["Dolomites", "Italy"], ["Cortina d'Ampezzo", "Italy"], ["Bari", "Italy"], ["Siena", "Italy"],
  ["Madrid", "Spain"], ["Barcelona", "Spain"], ["Seville", "Spain"], ["Valencia", "Spain"], ["Malaga", "Spain"],
  ["Granada", "Spain"], ["Bilbao", "Spain"], ["San Sebastian", "Spain"], ["Salou", "Spain"], ["Benidorm", "Spain"],
  ["Alicante", "Spain"], ["Marbella", "Spain"], ["Cordoba", "Spain"], ["Ibiza", "Spain"], ["Mallorca", "Spain"],
  ["Menorca", "Spain"], ["Tenerife", "Spain"], ["Gran Canaria", "Spain"], ["Lanzarote", "Spain"], ["Fuerteventura", "Spain"],
  ["Playa del Ingles", "Spain"], ["Costa del Sol", "Spain"], ["Costa Brava", "Spain"], ["Palma de Mallorca", "Spain"],
  ["Lisbon", "Portugal"], ["Porto", "Portugal"], ["Algarve", "Portugal"], ["Faro", "Portugal"], ["Lagos", "Portugal"],
  ["Albufeira", "Portugal"], ["Madeira", "Portugal"], ["Funchal", "Portugal"], ["Azores", "Portugal"], ["Sintra", "Portugal"],
  ["Vienna", "Austria"], ["Salzburg", "Austria"], ["Innsbruck", "Austria"], ["Kitzbuhel", "Austria"], ["Hallstatt", "Austria"],
  ["Graz", "Austria"], ["Ischgl", "Austria"], ["St. Anton", "Austria"],
  ["Zurich", "Switzerland"], ["Geneva", "Switzerland"], ["Basel", "Switzerland"], ["Lucerne", "Switzerland"], ["Bern", "Switzerland"],
  ["Interlaken", "Switzerland"], ["Zermatt", "Switzerland"], ["St. Moritz", "Switzerland"], ["Lausanne", "Switzerland"],
  ["Grindelwald", "Switzerland"], ["Verbier", "Switzerland"], ["Swiss Alps", "Switzerland"],
  ["Prague", "Czech Republic"], ["Brno", "Czech Republic"], ["Cesky Krumlov", "Czech Republic"], ["Karlovy Vary", "Czech Republic"],
  ["Budapest", "Hungary"], ["Krakow", "Poland"], ["Warsaw", "Poland"], ["Gdansk", "Poland"], ["Wroclaw", "Poland"],
  ["Bratislava", "Slovakia"], ["Ljubljana", "Slovenia"], ["Lake Bled", "Slovenia"],
  ["Zagreb", "Croatia"], ["Split", "Croatia"], ["Dubrovnik", "Croatia"], ["Hvar", "Croatia"], ["Zadar", "Croatia"], ["Rovinj", "Croatia"],
  ["Belgrade", "Serbia"], ["Sofia", "Bulgaria"], ["Varna", "Bulgaria"], ["Bucharest", "Romania"], ["Brasov", "Romania"],
  ["Kotor", "Montenegro"], ["Budva", "Montenegro"], ["Tirana", "Albania"], ["Sarajevo", "Bosnia and Herzegovina"],
  ["Copenhagen", "Denmark"], ["Aarhus", "Denmark"], ["Stockholm", "Sweden"], ["Gothenburg", "Sweden"], ["Malmo", "Sweden"],
  ["Oslo", "Norway"], ["Bergen", "Norway"], ["Tromso", "Norway"], ["Lofoten", "Norway"],
  ["Helsinki", "Finland"], ["Rovaniemi", "Finland"], ["Lapland", "Finland"], ["Reykjavik", "Iceland"],
  ["Tallinn", "Estonia"], ["Riga", "Latvia"], ["Vilnius", "Lithuania"], ["Luxembourg", "Luxembourg"],
  ["Valletta", "Malta"], ["Malta", "Malta"], ["Gozo", "Malta"],
  ["Limassol", "Cyprus"], ["Paphos", "Cyprus"], ["Larnaca", "Cyprus"], ["Ayia Napa", "Cyprus"], ["Protaras", "Cyprus"], ["Nicosia", "Cyprus"],
  ["Istanbul", "Turkey"], ["Antalya", "Turkey"], ["Bodrum", "Turkey"], ["Izmir", "Turkey"], ["Ankara", "Turkey"],
  ["Cappadocia", "Turkey"], ["Fethiye", "Turkey"], ["Marmaris", "Turkey"], ["Alanya", "Turkey"], ["Kusadasi", "Turkey"],
  ["Tbilisi", "Georgia"], ["Batumi", "Georgia"],
  // Middle East & Africa
  ["Tel Aviv", "Israel"], ["Jerusalem", "Israel"], ["Eilat", "Israel"], ["Haifa", "Israel"], ["Dead Sea", "Israel"], ["Tiberias", "Israel"],
  ["Dubai", "United Arab Emirates"], ["Abu Dhabi", "United Arab Emirates"], ["Ras Al Khaimah", "United Arab Emirates"],
  ["Doha", "Qatar"], ["Muscat", "Oman"], ["Amman", "Jordan"], ["Petra", "Jordan"], ["Aqaba", "Jordan"],
  ["Cairo", "Egypt"], ["Sharm El Sheikh", "Egypt"], ["Hurghada", "Egypt"], ["Marrakech", "Morocco"], ["Casablanca", "Morocco"],
  ["Fes", "Morocco"], ["Agadir", "Morocco"], ["Tunis", "Tunisia"], ["Djerba", "Tunisia"],
  ["Cape Town", "South Africa"], ["Johannesburg", "South Africa"], ["Zanzibar", "Tanzania"], ["Nairobi", "Kenya"],
  ["Mauritius", "Mauritius"], ["Seychelles", "Seychelles"],
  // Asia & Oceania
  ["Bangkok", "Thailand"], ["Phuket", "Thailand"], ["Chiang Mai", "Thailand"], ["Koh Samui", "Thailand"], ["Krabi", "Thailand"],
  ["Pattaya", "Thailand"], ["Koh Phangan", "Thailand"], ["Hua Hin", "Thailand"],
  ["Tokyo", "Japan"], ["Kyoto", "Japan"], ["Osaka", "Japan"], ["Hiroshima", "Japan"], ["Sapporo", "Japan"], ["Nara", "Japan"],
  ["Hakone", "Japan"], ["Okinawa", "Japan"], ["Fukuoka", "Japan"],
  ["Seoul", "South Korea"], ["Busan", "South Korea"], ["Jeju", "South Korea"],
  ["Beijing", "China"], ["Shanghai", "China"], ["Hong Kong", "China"], ["Macau", "China"], ["Taipei", "Taiwan"],
  ["Singapore", "Singapore"], ["Kuala Lumpur", "Malaysia"], ["Penang", "Malaysia"], ["Langkawi", "Malaysia"],
  ["Bali", "Indonesia"], ["Ubud", "Indonesia"], ["Jakarta", "Indonesia"], ["Lombok", "Indonesia"],
  ["Hanoi", "Vietnam"], ["Ho Chi Minh City", "Vietnam"], ["Da Nang", "Vietnam"], ["Hoi An", "Vietnam"], ["Ha Long Bay", "Vietnam"],
  ["Siem Reap", "Cambodia"], ["Manila", "Philippines"], ["Boracay", "Philippines"], ["Palawan", "Philippines"], ["Cebu", "Philippines"],
  ["Delhi", "India"], ["Mumbai", "India"], ["Goa", "India"], ["Jaipur", "India"], ["Agra", "India"], ["Kerala", "India"],
  ["Kathmandu", "Nepal"], ["Colombo", "Sri Lanka"], ["Maldives", "Maldives"], ["Male", "Maldives"],
  ["Sydney", "Australia"], ["Melbourne", "Australia"], ["Brisbane", "Australia"], ["Perth", "Australia"], ["Gold Coast", "Australia"],
  ["Cairns", "Australia"], ["Adelaide", "Australia"], ["Auckland", "New Zealand"], ["Queenstown", "New Zealand"],
  ["Wellington", "New Zealand"], ["Christchurch", "New Zealand"], ["Fiji", "Fiji"], ["Bora Bora", "French Polynesia"],
  ["Tahiti", "French Polynesia"],
  // North America
  ["New York", "United States"], ["Los Angeles", "United States"], ["San Francisco", "United States"], ["Chicago", "United States"],
  ["Miami", "United States"], ["Orlando", "United States"], ["Las Vegas", "United States"], ["Boston", "United States"],
  ["Washington, D.C.", "United States"], ["Seattle", "United States"], ["San Diego", "United States"], ["Nashville", "United States"],
  ["New Orleans", "United States"], ["Austin", "United States"], ["Denver", "United States"], ["Portland", "United States"],
  ["Philadelphia", "United States"], ["Atlanta", "United States"], ["Dallas", "United States"], ["Houston", "United States"],
  ["Detroit", "United States"], ["Kansas City", "United States"], ["Honolulu", "United States"], ["Maui", "United States"],
  ["Hawaii", "United States"], ["Big Sky", "United States"], ["Jackson Hole", "United States"], ["Lake Tahoe", "United States"],
  ["Park City", "United States"], ["Aspen", "United States"], ["Vail", "United States"], ["Steamboat Springs", "United States"],
  ["Stowe", "United States"], ["Sun Valley", "United States"], ["Key West", "United States"], ["Napa Valley", "United States"],
  ["San Antonio", "United States"], ["Phoenix", "United States"], ["Scottsdale", "United States"], ["Savannah", "United States"],
  ["Charleston", "United States"], ["Myrtle Beach", "United States"], ["Anchorage", "United States"],
  ["Toronto", "Canada"], ["Vancouver", "Canada"], ["Montreal", "Canada"], ["Quebec City", "Canada"], ["Ottawa", "Canada"],
  ["Calgary", "Canada"], ["Banff", "Canada"], ["Whistler", "Canada"], ["Niagara Falls", "Canada"], ["Victoria", "Canada"],
  ["Mexico City", "Mexico"], ["Cancun", "Mexico"], ["Playa del Carmen", "Mexico"], ["Tulum", "Mexico"], ["Riviera Maya", "Mexico"],
  ["Isla Mujeres", "Mexico"], ["Cabo San Lucas", "Mexico"], ["Puerto Vallarta", "Mexico"], ["Oaxaca", "Mexico"],
  // Caribbean & Latin America
  ["Punta Cana", "Dominican Republic"], ["Santo Domingo", "Dominican Republic"], ["Dominican Republic", "Dominican Republic"],
  ["Aruba", "Aruba"], ["Curacao", "Curacao"], ["Bahamas", "Bahamas"], ["Nassau", "Bahamas"], ["Jamaica", "Jamaica"],
  ["Montego Bay", "Jamaica"], ["Puerto Rico", "Puerto Rico"], ["San Juan", "Puerto Rico"], ["Barbados", "Barbados"],
  ["St. Lucia", "Saint Lucia"], ["Turks and Caicos", "Turks and Caicos"], ["Havana", "Cuba"], ["Costa Rica", "Costa Rica"],
  ["San Jose", "Costa Rica"], ["Panama City", "Panama"], ["Cartagena", "Colombia"], ["Bogota", "Colombia"], ["Medellin", "Colombia"],
  ["Lima", "Peru"], ["Cusco", "Peru"], ["Machu Picchu", "Peru"], ["Buenos Aires", "Argentina"], ["Mendoza", "Argentina"],
  ["Bariloche", "Argentina"], ["Santiago", "Chile"], ["Rio de Janeiro", "Brazil"], ["Sao Paulo", "Brazil"],
  ["Florianopolis", "Brazil"], ["Montevideo", "Uruguay"], ["Quito", "Ecuador"], ["Galapagos Islands", "Ecuador"],
  // Countries and broad regions people search for
  ["Greece"], ["Italy"], ["Spain"], ["Portugal"], ["France"], ["Germany"], ["Austria"], ["Switzerland"], ["Croatia"],
  ["Cyprus"], ["Turkey"], ["Israel"], ["Thailand"], ["Japan"], ["Mexico"], ["United Kingdom"], ["England"], ["Scotland"],
  ["Ireland"], ["Netherlands"], ["Iceland"], ["Norway"], ["Finland"], ["Slovenia"], ["Slovakia"], ["Tunisia"], ["Egypt"],
  ["Morocco"], ["Vietnam"], ["Indonesia"], ["Australia"], ["New Zealand"], ["Canada"], ["United States"], ["California"],
  ["Florida"], ["Caribbean"], ["Canary Islands", "Spain"], ["Balearic Islands", "Spain"], ["French Riviera", "France"],
  ["Provence", "France"], ["Lapland"],
];

// Deduplicate by name (first entry wins), keeping list order.
const seen = new Set<string>();
export const BOOKING_DESTINATIONS: BookingDestination[] = RAW.flatMap(([name, country]) => {
  const key = name.toLowerCase();
  if (seen.has(key)) return [];
  seen.add(key);
  return [{ name, country: country && country !== name ? country : undefined }];
});

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Most-searched places win ties among prefix matches ("par" -> Paris before
// Paros, "ber" -> Berlin before Bergen/Bern); otherwise list order.
const TOP = new Set([
  "paris", "london", "rome", "barcelona", "berlin", "amsterdam", "new york", "madrid", "prague", "vienna",
  "lisbon", "athens", "dubai", "tokyo", "bangkok", "istanbul", "milan", "florence", "venice", "budapest",
  "munich", "dublin", "tel aviv", "eilat", "los angeles", "miami", "orlando", "las vegas", "singapore",
  "cancun", "porto", "nice", "zurich", "copenhagen", "stockholm", "edinburgh", "toronto", "sydney",
  "bali", "phuket", "crete", "cyprus", "mallorca", "tenerife", "malaga", "seville", "naples", "krakow",
]);

const INDEX = BOOKING_DESTINATIONS.map((d, order) => {
  const name = fold(d.name);
  return { d, name, words: name.split(" "), rank: (TOP.has(name) ? 0 : 1000) + order };
});

// Names that start with what was typed come first ("ber" -> Berlin, Bergen,
// Bern), then names where a later word starts with it ("york" -> New York).
// Accents and case are ignored.
export function suggestDestinations(query: string, limit = 8): BookingDestination[] {
  const q = fold(query);
  if (!q) return [];
  const starts: typeof INDEX = [];
  const wordStarts: typeof INDEX = [];
  for (const entry of INDEX) {
    if (entry.name.startsWith(q)) starts.push(entry);
    else if (entry.name.includes(` ${q}`)) wordStarts.push(entry);
  }
  return [...starts.sort((a, b) => a.rank - b.rank), ...wordStarts].slice(0, limit).map(e => e.d);
}

// What goes into Booking.com's `ss`: "Valencia, Spain" disambiguates
// same-named places; countries/regions go as typed.
export function destinationSearchText(d: BookingDestination): string {
  return d.country ? `${d.name}, ${d.country}` : d.name;
}
