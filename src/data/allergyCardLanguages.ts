// Language landing pages for the allergy translation card (owner, 2026-12-20).
//
// Extra entry pages for search, one per language, under
// /allergy-translation-card/<language>/. The main card page stays as it is.
// Each page embeds the generator with its language pre-selected, and carries
// its own allergen table, staff phrases, local traps and FAQ. The traps and
// FAQ are written per country on purpose: pages that only swap the language
// name read as doorway pages to search engines.
//
// Translations: every local-language line is FIXED, hand-written text shown
// next to its English meaning. Allergen words match the generator's fixed
// wording (src/components/allergy-card/utils/translations.ts) where that
// wording is right for a restaurant. Lines marked `review: true` were written
// carefully but are worth a native-speaker check before more languages are
// built on this template (listed in the PR and CHANGELOG 2026-12-20). The
// pages also tell visitors to have a local speaker read the card back.
//
// Add a language: add an entry here, its route is created from this list
// (App.tsx), plus a line in netlify/functions/sitemap.cjs, Sitemap.tsx,
// public/llms.txt and the Footer's hideSignup pattern.

export interface AllergenWord {
  /** English name, e.g. "Peanut". */
  en: string;
  /** The word in the local language. */
  local: string;
  /** How to say it (romanization or pronunciation guide). */
  say: string;
  /** Optional short note shown under the row. */
  note?: string;
  /** Worth a native-speaker check. */
  review?: boolean;
}

export interface StaffPhrase {
  en: string;
  local: string;
  say: string;
  review?: boolean;
}

export interface LocalTrap {
  title: string;
  body: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface EmergencyNumber {
  number: string;
  label: string;
}

export interface AllergyCardLanguage {
  /** URL segment, also the utm_campaign value. */
  slug: string;
  /** Generator language code (translationService.ts). */
  code: string;
  /** BCP 47 tag for lang="" on local-language text. */
  htmlLang: string;
  name: string;
  /** Endonym, e.g. 日本語. */
  nativeName: string;
  country: string;
  flag: string;
  title: string;
  description: string;
  h1: string;
  /** First paragraph: the direct answer search and AI answer engines quote. */
  answer: string;
  /** "Romaji", "Transliteration", "Pronunciation". */
  sayLabel: string;
  allergens: AllergenWord[];
  allergenNote: string;
  phrases: StaffPhrase[];
  emergency: EmergencyNumber[];
  emergencyNote: string;
  trapsIntro: string;
  traps: LocalTrap[];
  guide: { city: string; path: string; label: string };
  faq: FaqItem[];
}

export const ALLERGY_CARD_LANGUAGES: AllergyCardLanguage[] = [
  {
    slug: 'japanese',
    code: 'ja',
    htmlLang: 'ja',
    name: 'Japanese',
    nativeName: '日本語',
    country: 'Japan',
    flag: '🇯🇵',
    title: 'Free Japanese Allergy Card: Printable, No Signup',
    description:
      'Free Japanese allergy card you can print or show on your phone. Allergen words in Japanese with romaji, phrases for staff, the 119 ambulance number, and soy sauce, dashi and soba traps.',
    h1: 'Free Japanese Allergy Card',
    answer:
      'Make a free Japanese allergy card below: pick your allergens, and the card is written in Japanese for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In Japan, call 119 for an ambulance.',
    sayLabel: 'Romaji',
    allergens: [
      { en: 'Peanut', local: '落花生 / ピーナッツ', say: 'rakkasei / pīnattsu', note: 'Food labels use 落花生; staff usually say ピーナッツ. Write both.' },
      { en: 'Tree nuts', local: 'ナッツ類（くるみ・アーモンド・カシューナッツ）', say: 'nattsu-rui (kurumi, āmondo, kashū nattsu)', note: 'Name the nut: くるみ is walnut, アーモンド almond, カシューナッツ cashew.' },
      { en: 'Milk / dairy', local: '乳・乳製品', say: 'nyū / nyūseihin', note: 'Labels write 乳 or 乳成分 (milk ingredients). Cow\'s milk to drink is 牛乳 (gyūnyū).' },
      { en: 'Egg', local: '卵', say: 'tamago' },
      { en: 'Wheat', local: '小麦', say: 'komugi' },
      { en: 'Gluten', local: 'グルテン', say: 'guruten', note: 'Less widely understood than 小麦 (wheat). Use both.' },
      { en: 'Soy', local: '大豆', say: 'daizu', note: 'Soy sauce is 醤油 (shōyu), miso is 味噌, tofu is 豆腐.' },
      { en: 'Fish', local: '魚', say: 'sakana' },
      { en: 'Shellfish: shrimp, crab', local: 'えび・かに', say: 'ebi / kani' },
      { en: 'Shellfish: clams, oysters, scallops', local: '貝類', say: 'kairui', note: 'えび・かに and 貝類 are separate words in Japanese. Name every one you react to.' },
      { en: 'Sesame', local: 'ごま', say: 'goma' },
      { en: 'Buckwheat', local: 'そば', say: 'soba', note: 'One of the allergens Japanese food labels must show.' },
    ],
    allergenNote:
      'Japanese packaged foods list allergens on the label (look for アレルギー or 原材料). Restaurant menus are not covered by that labeling law, so ask every time.',
    phrases: [
      { en: 'I have a life-threatening food allergy.', local: '私は命に関わる食物アレルギーがあります。', say: 'Watashi wa inochi ni kakawaru shokumotsu arerugī ga arimasu.' },
      { en: 'Even a small amount is dangerous.', local: '少量でも危険です。', say: 'Shōryō demo kiken desu.' },
      { en: 'Does this dish contain peanuts?', local: 'この料理にピーナッツは入っていますか？', say: 'Kono ryōri ni pīnattsu wa haitte imasu ka?' },
      { en: 'Is fish used in the dashi (soup stock)?', local: 'だしに魚は使っていますか？', say: 'Dashi ni sakana wa tsukatte imasu ka?' },
      { en: 'Please use clean utensils and pans.', local: '清潔な調理器具と鍋を使ってください。', say: 'Seiketsu na chōri kigu to nabe o tsukatte kudasai.' },
      { en: 'If I have a reaction, please call an ambulance (119).', local: 'アレルギー反応が出たら、救急車（119）を呼んでください。', say: 'Arerugī hannō ga detara, kyūkyūsha (hyaku-jū-kyū) o yonde kudasai.' },
    ],
    emergency: [
      { number: '119', label: 'Ambulance and fire' },
      { number: '110', label: 'Police' },
    ],
    emergencyNote:
      'In Japan, 119 is the ambulance number. Say 救急です (kyūkyū desu, "it is a medical emergency") when they answer, then the address or a nearby landmark.',
    trapsIntro:
      'Japanese food is often described as allergy-easy because it uses little dairy or nuts. The risks sit in the basics of the cuisine instead: the stock, the sauce, the frying oil and the noodle water.',
    traps: [
      {
        title: 'Soy sauce contains wheat',
        body: 'Regular soy sauce (醤油, shōyu) is brewed from soybeans and wheat, and it goes into teriyaki, tsuyu dipping sauce, ponzu, marinades and many dressings. For a wheat or gluten allergy, "no soy sauce" covers more dishes than "no bread". Tamari (たまり) is often made with little or no wheat, but check the label.',
      },
      {
        title: 'Dashi stock is usually fish',
        body: 'Dashi (だし), the base of miso soup, noodle broth, simmered dishes and many sauces, is commonly made from katsuobushi (dried bonito) and sometimes niboshi (dried sardines). A dish that looks vegetarian can still contain fish. Kombu-only dashi exists, but ask.',
      },
      {
        title: 'Shared tempura and frying oil',
        body: 'Tempura, tonkatsu and karaage shops often fry everything in the same oil, including shrimp (えび). With a shellfish allergy, vegetable tempura from that fryer is not safe. The batter is wheat flour, and some batters include egg.',
      },
      {
        title: 'Soba is buckwheat, and the water is shared',
        body: 'Soba noodles are made from buckwheat (そば), a common and severe allergen in Japan, and many soba noodles also contain wheat. Noodle shops often boil udon and soba in the same water, so an udon order can carry buckwheat.',
      },
      {
        title: 'Sesame and egg in the details',
        body: 'Goma (ごま) shows up as sesame dressing on salads, sesame oil, and a sprinkle on rice and noodles. Egg hides in tamagoyaki, Japanese mayonnaise, the glaze on some breads, and fish cakes.',
      },
    ],
    guide: { city: 'Tokyo', path: '/restaurants/gluten-free-dining-tokyo-food-allergies/', label: 'Tokyo restaurants for food allergies' },
    faq: [
      { q: 'How do I explain a peanut allergy in Japanese?', a: 'Say or show: 私は命に関わるピーナッツアレルギーがあります (watashi wa inochi ni kakawaru pīnattsu arerugī ga arimasu), "I have a life-threatening peanut allergy". Add 落花生 (rakkasei) on the card too, because food labels use that word.' },
      { q: 'What is the Japanese word for gluten?', a: 'グルテン (guruten). Many cooks know 小麦 (komugi, wheat) better, so write both, and remember that regular soy sauce contains wheat.' },
      { q: 'Is soy sauce gluten-free in Japan?', a: 'No. Regular Japanese soy sauce is brewed with wheat. Some tamari is wheat-free, but check the label or ask.' },
      { q: 'What is the emergency number in Japan?', a: '119 for an ambulance or fire, and 110 for police. Calls are free from any phone.' },
      { q: 'Is a phone screen enough, or should I print the card?', a: 'Both work. A printed card is easier to hand to the kitchen, and it still works when your phone battery runs out.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed, such as adrenaline auto-injectors.' },
    ],
  },
  {
    slug: 'thai',
    code: 'th',
    htmlLang: 'th',
    name: 'Thai',
    nativeName: 'ภาษาไทย',
    country: 'Thailand',
    flag: '🇹🇭',
    title: 'Free Thai Allergy Card: Printable, No Signup',
    description:
      'Free Thai allergy card you can print or show on your phone. Allergen words in Thai with transliteration, phrases for staff, the 1669 ambulance number, and fish sauce, peanut and wok traps.',
    h1: 'Free Thai Allergy Card',
    answer:
      'Make a free Thai allergy card below: pick your allergens, and the card is written in Thai for you. It is printable, needs no signup, and you show it to restaurant and street-food staff before you order. In Thailand, call 1669 for an ambulance.',
    sayLabel: 'Transliteration',
    allergens: [
      { en: 'Peanut', local: 'ถั่วลิสง', say: 'thua lisong', note: 'Say ถั่วลิสง, not just ถั่ว (thua), which means beans, peas and nuts in general.' },
      { en: 'Tree nuts', local: 'ถั่วเปลือกแข็ง', say: 'thua plueak khaeng', note: 'A label term. Also name the nut: cashew is เม็ดมะม่วงหิมพานต์ (met mamuang himmaphan).', review: true },
      { en: 'Milk / dairy', local: 'นมวัว', say: 'nom wua', note: 'นม (nom) alone is any milk. Coconut milk is กะทิ (kathi), a different word.' },
      { en: 'Egg', local: 'ไข่', say: 'khai' },
      { en: 'Wheat (wheat flour)', local: 'ข้าวสาลี (แป้งสาลี)', say: 'khao sali (paeng sali)' },
      { en: 'Gluten', local: 'กลูเตน', say: 'kluten', note: 'Often not understood at street stalls. Say wheat flour, แป้งสาลี, as well.' },
      { en: 'Soy', local: 'ถั่วเหลือง', say: 'thua lueang', note: 'Soy sauce is ซีอิ๊ว (si-io).' },
      { en: 'Fish', local: 'ปลา', say: 'pla', note: 'Fish sauce is น้ำปลา (nam pla).' },
      { en: 'Shellfish: shrimp, crab', local: 'กุ้ง ปู', say: 'kung, pu', note: 'Shrimp paste is กะปิ (kapi).' },
      { en: 'Shellfish: clams, oysters, mussels', local: 'หอย', say: 'hoi', note: 'Oyster sauce is น้ำมันหอย (nam man hoi).' },
      { en: 'Sesame', local: 'งา', say: 'nga' },
    ],
    allergenNote:
      'Thai has no single everyday word for "shellfish". Name shrimp, crab and molluscs separately, and name each sauce you need left out.',
    phrases: [
      { en: 'I have a severe food allergy. Even a small amount can be life-threatening.', local: 'ฉันแพ้อาหารอย่างรุนแรง แม้เพียงเล็กน้อยก็อาจเป็นอันตรายถึงชีวิต', say: 'chan phae ahan yang runraeng, mae phiang lek noi ko at pen antarai thueng chiwit', review: true },
      { en: 'Does this dish have peanuts?', local: 'อาหารจานนี้มีถั่วลิสงไหม', say: 'ahan chan ni mi thua lisong mai' },
      { en: 'No fish sauce, please.', local: 'ไม่ใส่น้ำปลา', say: 'mai sai nam pla' },
      { en: 'Is there shrimp paste in it?', local: 'มีกะปิไหม', say: 'mi kapi mai' },
      { en: 'Please use a clean wok and clean utensils.', local: 'กรุณาใช้กระทะและอุปกรณ์ที่สะอาด', say: 'karuna chai kratha lae uppakon thi sa-at' },
      { en: 'If I have a reaction, please call an ambulance (1669).', local: 'ถ้าฉันมีอาการแพ้ กรุณาเรียกรถพยาบาล โทร 1669', say: 'tha chan mi akan phae, karuna riak rot phayaban, tho nueng hok hok kao', review: true },
    ],
    emergency: [
      { number: '1669', label: 'Ambulance (medical emergency)' },
      { number: '1155', label: 'Tourist Police, English spoken' },
      { number: '191', label: 'Police' },
    ],
    emergencyNote:
      'In Thailand, 1669 is the ambulance number. The Tourist Police on 1155 can help in English if the operator does not.',
    trapsIntro:
      'Thai cooking builds flavor from a few shared bases: fish sauce, shrimp paste, peanuts and a hot wok used for dish after dish. That is where most of the risk is, even in dishes that do not look like they contain your allergen.',
    traps: [
      {
        title: 'Crushed peanuts and peanut oil',
        body: 'Crushed peanuts go on pad Thai, som tam, many noodle soups and the condiment tray at noodle stalls. Peanuts are cooked into massaman curry and satay sauce, and some kitchens fry in peanut oil. With a peanut allergy, "no peanuts on top" does not cover the oil or the mortar.',
      },
      {
        title: 'Fish sauce is in almost everything',
        body: 'Fish sauce (น้ำปลา, nam pla) seasons stir-fries, curries, soups, salads and dipping sauces. A vegetable stir-fry or a fried rice usually contains it. For a fish allergy, ask for no fish sauce by name, and check the dipping sauces too.',
      },
      {
        title: 'Shrimp paste and oyster sauce',
        body: 'Shrimp paste (กะปิ, kapi) is in most curry pastes and in chili dips like nam prik kapi. Dried shrimp go into som tam. Oyster sauce (น้ำมันหอย) is a standard stir-fry sauce. With a shellfish allergy, a curry that has no seafood in it can still contain shrimp.',
      },
      {
        title: 'One wok, many dishes',
        body: 'Street stalls and busy kitchens cook in the same wok all evening, often wiped rather than washed, and som tam is pounded in the same mortar for every order. Ask for a clean wok and mortar, and order early, before the wok has cooked many dishes.',
      },
      {
        title: '"Thua" is not one nut',
        body: 'ถั่ว (thua) covers beans, peas, soybeans, peanuts and other nuts. "Mai sai thua" can be read in several ways. Name the exact one: ถั่วลิสง (thua lisong) for peanuts, ถั่วเหลือง (thua lueang) for soy.',
      },
    ],
    guide: { city: 'Bangkok', path: '/restaurants/food-allergies-bangkok-restaurants-guide/', label: 'Bangkok restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to peanuts" in Thai?', a: 'ฉันแพ้ถั่วลิสง (chan phae thua lisong). ถั่วลิสง (thua lisong) is the word for peanuts.' },
      { q: 'How do I say "no fish sauce" in Thai?', a: 'ไม่ใส่น้ำปลา (mai sai nam pla). For a fish allergy, also ask about the dipping sauce and the curry paste.' },
      { q: 'Is Thai food safe with a shellfish allergy?', a: 'It can be, but shrimp paste is in most curry pastes and many chili dips, and oyster sauce is common in stir-fries. Ask about each by name and confirm with the cook.' },
      { q: 'What is the ambulance number in Thailand?', a: '1669. The Tourist Police number, 1155, can help in English.' },
      { q: 'I only have a peanut allergy. Is there a ready-made card?', a: 'Yes, a ready-made Thai peanut allergy card with dishes that often contain peanuts is linked on this page.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant or stall, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'italian',
    code: 'it',
    htmlLang: 'it',
    name: 'Italian',
    nativeName: 'Italiano',
    country: 'Italy',
    flag: '🇮🇹',
    title: 'Free Italian Allergy Card: Printable, No Signup',
    description:
      'Free Italian allergy card you can print or show on your phone. Allergen words in Italian with pronunciation, phrases for staff, the 112 emergency number, and pasta water and pizzeria flour traps.',
    h1: 'Free Italian Allergy Card',
    answer:
      'Make a free Italian allergy card below: pick your allergens, and the card is written in Italian for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In Italy, call 112 or 118 for an ambulance.',
    sayLabel: 'Pronunciation',
    allergens: [
      { en: 'Peanut', local: 'arachidi', say: 'ah-RAH-kee-dee', note: 'Also called noccioline americane.' },
      { en: 'Tree nuts', local: 'frutta a guscio', say: 'FROOT-tah ah GOO-shoh', note: 'Name the nut too: noci (walnut), nocciole (hazelnut), mandorle (almond), pistacchi (pistachio), pinoli (pine nut).' },
      { en: 'Milk / dairy', local: 'latte e derivati', say: 'LAHT-teh eh deh-ree-VAH-tee' },
      { en: 'Egg', local: 'uova', say: 'WOH-vah', note: 'Fresh pasta, pasta all\'uovo, is made with egg.' },
      { en: 'Wheat', local: 'grano / frumento', say: 'GRAH-noh / froo-MEN-toh' },
      { en: 'Gluten', local: 'glutine', say: 'GLOO-tee-neh', note: 'Senza glutine means gluten-free.' },
      { en: 'Soy', local: 'soia', say: 'SOY-ah' },
      { en: 'Fish', local: 'pesce', say: 'PEH-sheh', note: 'Anchovies are acciughe or alici.' },
      { en: 'Shellfish: shrimp, crab, lobster', local: 'crostacei', say: 'kroh-STAH-cheh-ee' },
      { en: 'Shellfish: mussels, clams, squid', local: 'molluschi', say: 'mol-LOOS-kee' },
      { en: 'Sesame', local: 'sesamo', say: 'SEH-zah-moh' },
    ],
    allergenNote:
      'Italy follows the EU rule that restaurants must be able to tell you which of 14 listed allergens a dish contains. Many keep an allergen list (elenco degli allergeni). Ask to see it.',
    phrases: [
      { en: 'I have a severe food allergy. It can be life-threatening.', local: 'Ho un\'allergia alimentare grave, potenzialmente mortale.', say: 'oh oon al-ler-JEE-ah ah-lee-men-TAH-reh GRAH-veh, po-ten-tsee-al-MEN-teh mor-TAH-leh' },
      { en: 'Even a small amount is dangerous.', local: 'Anche una piccola quantità è pericolosa.', say: 'AHN-keh OO-nah PEEK-ko-lah kwan-tee-TAH eh peh-ree-ko-LOH-zah' },
      { en: 'Does this dish contain peanuts?', local: 'Questo piatto contiene arachidi?', say: 'KWEH-stoh PYAHT-toh kon-TYEH-neh ah-RAH-kee-dee?' },
      { en: 'Can you cook the gluten-free pasta in fresh water, not the water used for regular pasta?', local: 'Potete cuocere la pasta senza glutine in acqua pulita, non in quella della pasta normale?', say: 'po-TEH-teh KWOH-cheh-reh lah PAH-stah SEN-tsah GLOO-tee-neh in AHK-kwah poo-LEE-tah, non in KWEL-lah DEL-lah PAH-stah nor-MAH-leh?' },
      { en: 'Please use clean utensils and pans.', local: 'Per favore, usate utensili e pentole puliti.', say: 'per fah-VOH-reh, oo-ZAH-teh oo-ten-SEE-lee eh PEN-toh-leh poo-LEE-tee' },
      { en: 'If I have a reaction, please call an ambulance right away (112).', local: 'Se ho una reazione allergica, chiamate subito un\'ambulanza (112).', say: 'seh oh OO-nah reh-ah-TSYOH-neh al-LER-jee-kah, kyah-MAH-teh SOO-bee-toh oon am-boo-LAN-tsah (CHEN-toh DOH-dee-chee)' },
    ],
    emergency: [
      { number: '112', label: 'European emergency number, all services' },
      { number: '118', label: 'Medical emergency (ambulance)' },
    ],
    emergencyNote:
      'In Italy, 112 reaches all emergency services and 118 reaches medical emergency services. Both are free from any phone.',
    trapsIntro:
      'Italy is one of the easier countries for gluten-free travel: coeliac disease is widely known and many places have gluten-free pasta. The risk is in how it is cooked, and in nuts and egg that are less visible than wheat.',
    traps: [
      {
        title: 'Shared pasta water',
        body: 'Busy kitchens cook pasta in large pots of water that are used all service. Gluten-free pasta dropped into that water picks up gluten from the wheat pasta. Ask for a separate pot of fresh water, and for a clean colander and ladle.',
      },
      {
        title: 'Flour dust in pizzerias',
        body: 'Pizzerias stretch wheat dough by hand and dust the counter with flour, which stays in the air and settles on toppings. Gluten-free pizza from a shared counter and oven can carry gluten. Some pizzerias have a separate area and oven for gluten-free pizza; ask if they do.',
      },
      {
        title: '"Senza glutine" is about the food, not the kitchen',
        body: 'Senza glutine means the product is gluten-free. It does not promise that it was prepared away from wheat. The Italian Coeliac Association (AIC) runs a program for restaurants trained in gluten-free preparation; its members often show the AIC sign.',
      },
      {
        title: 'Nuts in pesto, pastries and gelato',
        body: 'Pesto alla genovese contains pine nuts and cheese. Pistachio is common in Sicilian pastries, cannoli and mortadella. At gelato shops, scoops go from hazelnut and pistachio tubs to the next flavor. Ask for a clean scoop, or a flavor from a closed tub.',
      },
      {
        title: 'Egg in fresh pasta, anchovies in sauces',
        body: 'Fresh pasta (pasta fresca, pasta all\'uovo) such as tagliatelle and ravioli is usually made with egg; dried pasta usually is not. Anchovies (acciughe, alici) are in puttanesca, salsa verde and some dressings, even when the menu does not list fish.',
      },
    ],
    guide: { city: 'Rome', path: '/restaurants/gluten-free-eating-in-rome/', label: 'Rome restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to nuts" in Italian?', a: 'Sono allergico alla frutta a guscio (a man) or Sono allergica alla frutta a guscio (a woman). Name the nut too, for example noci (walnuts) or nocciole (hazelnuts).' },
      { q: 'What does "senza glutine" mean?', a: 'Gluten-free. It describes the food, so still ask whether it was prepared separately from wheat.' },
      { q: 'Are Italian restaurants good for coeliac travelers?', a: 'Often, yes. Coeliac disease is well known in Italy, and many restaurants offer gluten-free pasta and pizza. Still ask about separate water, pans and ovens.' },
      { q: 'What is the emergency number in Italy?', a: '112, the European emergency number, or 118 for medical emergencies. Both are free.' },
      { q: 'Do Italian restaurants have to tell me about allergens?', a: 'Yes. Under EU rules, restaurants must be able to tell you which of the 14 main allergens are in a dish. Ask for the allergen list.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
];

export function allergyCardLanguageBySlug(slug: string): AllergyCardLanguage | undefined {
  return ALLERGY_CARD_LANGUAGES.find((l) => l.slug === slug);
}

export const allergyCardLanguagePath = (slug: string) => `/allergy-translation-card/${slug}/`;
