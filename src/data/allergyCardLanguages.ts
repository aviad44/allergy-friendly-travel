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
  // Second batch (owner, 2026-12-20): allergen words from the generator's
  // fixed wording, everyday words and label terms added in the notes.
  {
    slug: 'spanish',
    code: 'es',
    htmlLang: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    country: 'Spain',
    flag: '🇪🇸',
    title: 'Free Spanish Allergy Card: Printable, No Signup',
    description:
      'Free Spanish allergy card to print or show on your phone. Allergen words in Spanish with pronunciation, phrases for waiters, Spain\'s 112 emergency number, and fryer, nut and hidden-milk traps.',
    h1: 'Free Spanish Allergy Card',
    answer:
      'Make a free Spanish allergy card below: pick your allergens, and the card is written in Spanish for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In Spain, call 112 for an ambulance.',
    sayLabel: 'Pronunciation',
    allergens: [
      { en: 'Peanut', local: 'cacahuetes (maní)', say: 'kah-kah-WEH-tehs (mah-NEE)', note: 'Spain says cacahuete; much of Latin America says maní. The card shows both.' },
      { en: 'Tree nuts', local: 'frutos secos', say: 'FROO-tohs SEH-kohs', note: 'Name the nut too: almendras (almonds), avellanas (hazelnuts), nueces (walnuts), pistachos.' },
      { en: 'Milk / dairy', local: 'leche', say: 'LEH-cheh', note: 'Lácteos means dairy products; nata is cream, mantequilla is butter.' },
      { en: 'Egg', local: 'huevos', say: 'WEH-vohs' },
      { en: 'Wheat', local: 'trigo', say: 'TREE-goh' },
      { en: 'Gluten', local: 'gluten', say: 'GLOO-ten', note: 'Sin gluten means gluten-free.' },
      { en: 'Soy', local: 'soja', say: 'SOH-hah' },
      { en: 'Fish', local: 'pescado', say: 'pes-KAH-doh' },
      { en: 'Shellfish: shrimp, crab, lobster', local: 'crustáceos', say: 'kroos-TAH-seh-ohs', note: 'Mariscos is the everyday word for all seafood with a shell.' },
      { en: 'Shellfish: mussels, clams, squid', local: 'moluscos', say: 'moh-LOOS-kohs' },
      { en: 'Sesame', local: 'sésamo', say: 'SEH-sah-moh' },
    ],
    allergenNote:
      'Spain follows the EU rule that restaurants must be able to tell you which of 14 listed allergens a dish contains. Ask for the allergen chart (la carta de alérgenos).',
    phrases: [
      { en: 'I have a severe food allergy that can be fatal.', local: 'Tengo una alergia alimentaria grave que puede ser mortal.', say: 'TEN-goh OO-nah ah-ler-HEE-ah ah-lee-men-TAH-ree-ah GRAH-veh keh PWEH-deh ser mor-TAHL' },
      { en: 'Even a tiny amount is dangerous.', local: 'Incluso una cantidad mínima es peligrosa.', say: 'een-KLOO-soh OO-nah kahn-tee-DAHD MEE-nee-mah es peh-lee-GROH-sah' },
      { en: 'Does this dish contain peanuts?', local: '¿Este plato lleva cacahuetes?', say: 'ES-teh PLAH-toh YEH-vah kah-kah-WEH-tehs?' },
      { en: 'Is it fried in the same oil as other dishes?', local: '¿Se fríe en el mismo aceite que otros platos?', say: 'seh FREE-eh en el MEES-moh ah-SAY-teh keh OH-trohs PLAH-tohs?' },
      { en: 'Please use clean utensils and pans.', local: 'Por favor, usen utensilios y sartenes limpios.', say: 'por fah-VOR, OO-sen oo-ten-SEE-lee-ohs ee sar-TEH-nes LEEM-pee-ohs' },
      { en: 'If I have a reaction, please call an ambulance (112).', local: 'Si tengo una reacción, por favor llamen a una ambulancia (112).', say: 'see TEN-goh OO-nah reh-ak-SYOHN, por fah-VOR YAH-men ah OO-nah ahm-boo-LAHN-see-ah (oo-noh oo-noh dohs)' },
    ],
    emergency: [
      { number: '112', label: 'All emergencies, ambulance included' },
    ],
    emergencyNote:
      'In Spain, 112 reaches ambulance, police and fire, and operators can usually take the call in English. It is free from any phone.',
    trapsIntro:
      'Spanish menus are built on a few shared things: a deep fryer that runs all day, almonds and hazelnuts ground into sauces, and béchamel and seafood stock in dishes that do not look like they contain them.',
    traps: [
      {
        title: 'One fryer for everything',
        body: 'Tapas bars fry croquetas, calamares, fried fish, battered shrimp and patatas fritas in the same oil. With a fish, shellfish, egg or wheat allergy, plain fries from that fryer can carry your allergen. Ask whether they use a separate fryer (una freidora aparte).',
      },
      {
        title: 'Nuts ground into sauces',
        body: 'Romesco and salbitxada sauces are made with almonds and hazelnuts, Catalan stews are often thickened with picada (ground almonds or hazelnuts, garlic and bread), and ajoblanco is a cold almond soup. Turrón and marzipan are almond sweets, especially at Christmas.',
      },
      {
        title: 'Milk where you do not expect it',
        body: 'Croquetas are made with béchamel (milk and wheat flour). Some cooks add milk or cream to purées, scrambled eggs (revueltos) and sauces, and flan, natillas and arroz con leche are milk desserts. Ask about the sauce, not just the main ingredient.',
      },
      {
        title: 'Seafood stock in rice and noodles',
        body: 'Paella, arroz negro and fideuà are often cooked in fish or shellfish stock (fumet), and a "vegetable" or "meat" paella may still use it. Arroz negro gets its color from squid ink.',
      },
    ],
    guide: { city: 'Madrid', path: '/restaurants/gluten-free-dining-madrid-food-allergies/', label: 'Madrid restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to nuts" in Spanish?', a: 'Soy alérgico a los frutos secos (a man) or Soy alérgica a los frutos secos (a woman). Name the nut as well, for example almendras (almonds).' },
      { q: 'Is it cacahuete or maní?', a: 'Cacahuete in Spain, maní in much of Latin America. The card prints both so either is understood.' },
      { q: 'Do restaurants in Spain have to list allergens?', a: 'Yes. Under EU rules, they must be able to tell you which of 14 main allergens are in a dish. Ask for la carta de alérgenos.' },
      { q: 'What is the emergency number in Spain?', a: '112, for ambulance, police and fire. It is free and usually answered in English too.' },
      { q: 'Does this card work in Mexico or Argentina?', a: 'Yes, the Spanish on the card is understood across Spanish-speaking countries. The traps and emergency number on this page are for Spain, so check the local number before you travel.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'french',
    code: 'fr',
    htmlLang: 'fr',
    name: 'French',
    nativeName: 'Français',
    country: 'France',
    flag: '🇫🇷',
    title: 'Free French Allergy Card: Printable, No Signup',
    description:
      'Free French allergy card to print or show on your phone. Allergen words in French with pronunciation, phrases for waiters, the 15 and 112 emergency numbers, and butter, nut oil and bakery traps.',
    h1: 'Free French Allergy Card',
    answer:
      'Make a free French allergy card below: pick your allergens, and the card is written in French for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In France, call 15 (SAMU) or 112 for an ambulance.',
    sayLabel: 'Pronunciation',
    allergens: [
      { en: 'Peanut', local: 'arachides (cacahuètes)', say: 'ah-rah-SHEED (kah-kah-WET)', note: 'Arachide is the label word; cacahuète is what people say.' },
      { en: 'Tree nuts', local: 'fruits à coque', say: 'FRWEE ah KOK', note: 'The label term. Name the nut too: amandes (almonds), noisettes (hazelnuts), noix (walnuts), pistaches.' },
      { en: 'Milk / dairy', local: 'lait', say: 'LEH', note: 'Beurre is butter, crème is cream, produits laitiers are dairy products.' },
      { en: 'Egg', local: 'œufs', say: 'UH', note: 'Plural œufs sounds like "uh"; one egg, un œuf, sounds like "uhn UHF".' },
      { en: 'Wheat', local: 'blé', say: 'BLAY' },
      { en: 'Gluten', local: 'gluten', say: 'glü-TEN', note: 'Sans gluten means gluten-free.' },
      { en: 'Soy', local: 'soja', say: 'soh-ZHAH' },
      { en: 'Fish', local: 'poisson', say: 'pwah-SOHN' },
      { en: 'Shellfish: shrimp, crab, lobster', local: 'crustacés', say: 'krüs-tah-SAY', note: 'Fruits de mer is the everyday word for all shellfish.' },
      { en: 'Shellfish: mussels, oysters, scallops', local: 'mollusques', say: 'moh-LÜSK' },
      { en: 'Sesame', local: 'sésame', say: 'say-ZAHM' },
    ],
    allergenNote:
      'France follows the EU rule that restaurants must be able to tell you which of 14 listed allergens a dish contains. Ask: "Avez-vous la liste des allergènes ?"',
    phrases: [
      { en: 'I have a serious food allergy, which can be fatal.', local: 'J\'ai une allergie alimentaire grave, qui peut être mortelle.', say: 'zhay ün ah-lair-ZHEE ah-lee-mahn-TAIR GRAHV, kee puh ET-ruh mor-TEL' },
      { en: 'Even a small amount is dangerous.', local: 'Même une petite quantité est dangereuse.', say: 'MEM ün puh-TEET kahn-tee-TAY ay dahn-zhuh-RUHZ' },
      { en: 'Does this dish contain peanuts?', local: 'Est-ce que ce plat contient des arachides ?', say: 'ESS-kuh suh PLAH kohn-TYAN dayz ah-rah-SHEED?' },
      { en: 'Is there butter or cream in this dish?', local: 'Y a-t-il du beurre ou de la crème dans ce plat ?', say: 'ee ah-TEEL dü BUR oo duh lah KREM dahn suh PLAH?' },
      { en: 'Could you please use clean utensils and pans?', local: 'Pourriez-vous utiliser des ustensiles et des poêles propres, s\'il vous plaît ?', say: 'poo-ree-AY voo ü-tee-lee-ZAY dayz üs-tahn-SEEL ay day PWAL PROH-pruh, seel voo PLEH?' },
      { en: 'If I have a reaction, please call 15 (SAMU) or 112.', local: 'Si je fais une réaction, appelez le 15 (SAMU) ou le 112, s\'il vous plaît.', say: 'see zhuh FEH ün ray-ak-SYOHN, ah-PLAY luh KANZ (sah-MÜ) oo luh sahn DOOZ, seel voo PLEH' },
    ],
    emergency: [
      { number: '15', label: 'SAMU, medical emergency' },
      { number: '112', label: 'European emergency number, all services' },
    ],
    emergencyNote:
      'In France, 15 goes straight to the SAMU medical emergency service; 112 works too and is the easier one to remember. Both are free from any phone.',
    trapsIntro:
      'French cooking is less about hidden ingredients than about a few that are used everywhere: butter and cream, nut oils and almond flour, and bakeries where everything shares the same counter.',
    traps: [
      {
        title: 'Butter and cream in almost everything',
        body: 'Sauces such as beurre blanc, béarnaise and béchamel are butter, cream or milk based, vegetables are often finished with butter, and purée (mashed potato) is made with butter and milk. With a milk allergy, ask about the sauce and the side dishes, not only the main.',
      },
      {
        title: 'Nut oils in salad dressing',
        body: 'Walnut oil (huile de noix) and hazelnut oil (huile de noisette) are used in vinaigrettes, especially in the southwest. A green salad is not automatically nut-free; ask which oil the dressing is made with.',
      },
      {
        title: 'Almond flour in pastries',
        body: 'Macarons, financiers, frangipane, the galette des rois and many tarts are made with almond flour or almond cream. Praline (praliné) is usually hazelnut or almond.',
      },
      {
        title: 'Shared bakery surfaces',
        body: 'Boulangeries handle wheat flour, nuts, sesame and egg wash on the same counters and trays, and croissants, breads and nut pastries sit side by side. "Sans gluten" bread from a regular bakery may still be handled with the rest.',
      },
    ],
    guide: { city: 'Paris', path: '/restaurants/navigating-food-allergies-in-paris/', label: 'Paris restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to peanuts" in French?', a: 'Je suis allergique aux arachides (zhuh swee ah-lair-ZHEEK oh-zah-rah-SHEED). You can also say aux cacahuètes.' },
      { q: 'What does "fruits à coque" mean?', a: 'Tree nuts, the term on French food labels. It covers almonds, hazelnuts, walnuts, cashews, pistachios and other nuts, but not peanuts.' },
      { q: 'What is the emergency number in France?', a: '15 for the SAMU medical emergency service, or 112. Both are free.' },
      { q: 'Are French restaurants used to allergy requests?', a: 'Restaurants must be able to tell you which of the 14 main allergens are in a dish. Asking for the allergen list and showing your card makes the request clear.' },
      { q: 'Does this card work in Belgium, Switzerland or Quebec?', a: 'Yes, the French is understood there. The traps and emergency numbers on this page are for France, so check the local number.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'german',
    code: 'de',
    htmlLang: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    country: 'Germany',
    flag: '🇩🇪',
    title: 'Free German Allergy Card: Printable, No Signup',
    description:
      'Free German allergy card to print or show on your phone. Allergen words in German with pronunciation, phrases for staff, Germany\'s 112 emergency number, and bakery nut, beer, malt and grill traps.',
    h1: 'Free German Allergy Card',
    answer:
      'Make a free German allergy card below: pick your allergens, and the card is written in German for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In Germany, call 112 for an ambulance.',
    sayLabel: 'Pronunciation',
    allergens: [
      { en: 'Peanut', local: 'Erdnüsse', say: 'AIRD-nü-seh' },
      { en: 'Tree nuts', local: 'Nüsse (Schalenfrüchte)', say: 'NÜ-seh (SHAH-len-frükh-teh)', note: 'Schalenfrüchte is the label term. Name the nut too: Haselnüsse (hazelnuts), Mandeln (almonds), Walnüsse (walnuts).' },
      { en: 'Milk / dairy', local: 'Milch', say: 'MILKH', note: 'Milchprodukte means dairy products; Sahne is cream, Butter is butter.' },
      { en: 'Egg', local: 'Eier', say: 'EYE-er' },
      { en: 'Wheat', local: 'Weizen', say: 'VY-tsen' },
      { en: 'Gluten', local: 'Gluten', say: 'gloo-TAYN', note: 'Glutenfrei means gluten-free. Barley (Gerste) and rye (Roggen) contain gluten too.' },
      { en: 'Soy', local: 'Soja', say: 'ZOH-yah' },
      { en: 'Fish', local: 'Fisch', say: 'FISH' },
      { en: 'Shellfish: shrimp, crab, lobster', local: 'Krebstiere', say: 'KRAYPS-tee-reh', note: 'Schalentiere is the everyday word for all shellfish.' },
      { en: 'Shellfish: mussels, clams, squid', local: 'Weichtiere', say: 'VYKH-tee-reh' },
      { en: 'Sesame', local: 'Sesam', say: 'ZAY-zahm' },
    ],
    allergenNote:
      'Germany follows the EU rule that restaurants must be able to tell you which of 14 listed allergens a dish contains. Many menus mark them with letters or numbers explained at the back. Celery (Sellerie) and mustard (Senf), two of the 14, are very common in German food.',
    phrases: [
      { en: 'I have a severe, life-threatening food allergy.', local: 'Ich habe eine schwere, lebensbedrohliche Lebensmittelallergie.', say: 'ikh HAH-beh EYE-neh SHVAY-reh, LAY-bens-beh-droh-likh-eh LAY-bens-mit-tel-ah-lair-GEE' },
      { en: 'Even a small amount is dangerous.', local: 'Schon eine kleine Menge ist gefährlich.', say: 'shohn EYE-neh KLY-neh MEN-geh ist geh-FAIR-likh' },
      { en: 'Does this dish contain peanuts?', local: 'Enthält dieses Gericht Erdnüsse?', say: 'ent-HELT DEE-zes geh-RIKHT AIRD-nü-seh?' },
      { en: 'Does the bread contain nuts or traces of nuts?', local: 'Enthält das Brot Nüsse oder Spuren von Nüssen?', say: 'ent-HELT dahs BROHT NÜ-seh OH-der SHPOO-ren fon NÜ-sen?' },
      { en: 'Please use clean utensils and pans.', local: 'Bitte verwenden Sie saubere Utensilien und Pfannen.', say: 'BIT-teh fer-VEN-den zee ZOW-beh-reh oo-ten-ZEE-lee-en oont PFAH-nen' },
      { en: 'If I have an allergic reaction, please call an ambulance right away (112).', local: 'Wenn ich eine allergische Reaktion habe, rufen Sie bitte sofort einen Krankenwagen (112).', say: 'ven ikh EYE-neh ah-LAIR-gi-sheh ray-ak-TSYOHN HAH-beh, ROO-fen zee BIT-teh zoh-FORT EYE-nen KRAHN-ken-vah-gen (eins eins zwei)' },
    ],
    emergency: [
      { number: '112', label: 'Ambulance and fire' },
      { number: '110', label: 'Police' },
    ],
    emergencyNote:
      'In Germany, 112 is the number for an ambulance (Rettungsdienst) and fire. It is free from any phone and works across the EU.',
    trapsIntro:
      'German food is heavy on bread, beer and grilled sausages, and each of those brings its own risk: nuts in the bakery, barley malt in the glass and the sauce, and grill plates shared all day.',
    traps: [
      {
        title: 'Nuts in the bakery',
        body: 'Bakeries (Bäckerei, Konditorei) sell Nussecken, Nusszopf, Bienenstich (almonds) and marzipan next to plain bread rolls, often on the same trays. Packaged goods say "Kann Spuren von Nüssen enthalten" (may contain traces of nuts); loose bakery goods usually carry no label, so ask.',
      },
      {
        title: 'Beer and malt',
        body: 'Beer is brewed from barley, which contains gluten, and beer goes into gravies (Bratensoße), roast pork, and batter. Malt (Malz) is in many breads and in Malzbier. For a gluten or wheat allergy, a meat dish can still be a problem because of the sauce.',
      },
      {
        title: 'Shared grill plates',
        body: 'Bratwurst stands, Christmas markets and beer gardens cook sausages, fish, cheese and bread on the same grill all day. Sausages themselves can contain milk protein, mustard or celery. Ask what is in the sausage and what else goes on the grill.',
      },
      {
        title: 'Celery and mustard',
        body: 'Celery (Sellerie) is part of the soup vegetables (Suppengrün) in many soups, stews and stocks, and mustard (Senf) comes with sausages and goes into dressings and sauces. Both are among the 14 EU allergens, so the allergen list will show them.',
      },
    ],
    guide: { city: 'Berlin', path: '/restaurants/berlin-food-allergies-restaurants-guide/', label: 'Berlin restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to nuts" in German?', a: 'Ich bin allergisch gegen Nüsse (ikh bin ah-LAIR-gish GAY-gen NÜ-seh). For peanuts, say Erdnüsse.' },
      { q: 'What does "Kann Spuren von Nüssen enthalten" mean?', a: '"May contain traces of nuts". It is a precautionary label: the product was made where nuts are handled.' },
      { q: 'Is German beer gluten-free?', a: 'No. Regular beer is brewed from barley, which contains gluten. Some shops and bars sell glutenfreies Bier, which is labeled as such.' },
      { q: 'What is the emergency number in Germany?', a: '112 for an ambulance or fire, and 110 for police. Both are free.' },
      { q: 'Does this card work in Austria and Switzerland?', a: 'Yes, the German is understood there. Austria and Switzerland also use 112, and Switzerland has 144 for an ambulance.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'chinese',
    code: 'zh',
    htmlLang: 'zh-Hans',
    name: 'Chinese',
    nativeName: '中文',
    country: 'China',
    flag: '🇨🇳',
    title: 'Free Chinese Allergy Card: Printable, No Signup',
    description:
      'Free Chinese allergy card to print or show on your phone. Allergen words in Chinese with pinyin, phrases for staff, the 120 ambulance number (999 in Hong Kong), and peanut oil, soy sauce, wok and hotpot traps.',
    h1: 'Free Chinese Allergy Card',
    answer:
      'Make a free Chinese allergy card below: pick your allergens, and the card is written in Chinese for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In mainland China, call 120 for an ambulance; in Hong Kong, call 999.',
    sayLabel: 'Pinyin',
    allergens: [
      { en: 'Peanut', local: '花生', say: 'huāshēng', note: 'Peanut oil is 花生油 (huāshēng yóu).' },
      { en: 'Tree nuts', local: '坚果', say: 'jiānguǒ', note: 'Name the nut too: 腰果 (yāoguǒ) cashew, 核桃 (hétao) walnut, 杏仁 (xìngrén) almond.' },
      { en: 'Milk / dairy', local: '牛奶', say: 'niúnǎi', note: '奶制品 (nǎi zhìpǐn) means dairy products.' },
      { en: 'Egg', local: '鸡蛋', say: 'jīdàn' },
      { en: 'Wheat', local: '小麦', say: 'xiǎomài', note: 'Wheat flour is 面粉 (miànfěn).' },
      { en: 'Gluten', local: '麸质', say: 'fūzhì', note: 'Not widely known in restaurants. Name wheat, 小麦, as well.' },
      { en: 'Soy', local: '大豆', say: 'dàdòu', note: 'Soy sauce is 酱油 (jiàngyóu), tofu is 豆腐 (dòufu).' },
      { en: 'Fish', local: '鱼', say: 'yú' },
      { en: 'Shellfish: shrimp, crab', local: '甲壳类（虾、蟹）', say: 'jiǎqiào lèi (xiā, xiè)' },
      { en: 'Shellfish: clams, oysters, squid', local: '软体动物（贝类）', say: 'ruǎntǐ dòngwù (bèi lèi)', note: 'Oyster sauce is 蚝油 (háoyóu).' },
      { en: 'Sesame', local: '芝麻', say: 'zhīma', note: 'Sesame paste is 芝麻酱 (zhīma jiàng), sesame oil 香油 or 芝麻油.' },
    ],
    allergenNote:
      'The card and these words are in Simplified Chinese (Mandarin), used in mainland China. Hong Kong and Taiwan use Traditional characters, which most staff there can still read; some words look different, such as 雞蛋 (egg), 魚 (fish) and 堅果 (tree nuts). In Hong Kong many people speak Cantonese, so show the card rather than reading the pinyin aloud.',
    phrases: [
      { en: 'I have a severe food allergy. It can be life-threatening.', local: '我有严重的食物过敏，可能危及生命。', say: 'Wǒ yǒu yánzhòng de shíwù guòmǐn, kěnéng wēijí shēngmìng.' },
      { en: 'I cannot eat even a tiny amount.', local: '一点点也不能吃。', say: 'Yìdiǎndiǎn yě bù néng chī.' },
      { en: 'Does this dish have peanuts?', local: '这道菜里有花生吗？', say: 'Zhè dào cài lǐ yǒu huāshēng ma?' },
      { en: 'Please do not use peanut oil.', local: '请不要用花生油。', say: 'Qǐng búyào yòng huāshēng yóu.' },
      { en: 'Please use a clean wok and clean utensils.', local: '请用干净的锅和厨具。', say: 'Qǐng yòng gānjìng de guō hé chújù.' },
      { en: 'If I have a reaction, please call an ambulance (120).', local: '如果我过敏发作，请叫救护车（120）。', say: 'Rúguǒ wǒ guòmǐn fāzuò, qǐng jiào jiùhùchē (yāo èr líng).' },
    ],
    emergency: [
      { number: '120', label: 'Mainland China: ambulance' },
      { number: '110', label: 'Mainland China: police' },
      { number: '999', label: 'Hong Kong: ambulance, police and fire' },
    ],
    emergencyNote:
      'In mainland China, 120 is the ambulance number. In Hong Kong, the number is 999 for all emergencies.',
    trapsIntro:
      'Chinese kitchens build flavor in a hot wok with oil, soy sauce and pastes, and many meals are shared from the same pot. The risk is in the cooking oil, the sauces and the shared cookware more than in what the dish is called.',
    traps: [
      {
        title: 'Peanut oil and peanuts',
        body: 'Peanut oil (花生油) is a common cooking and frying oil, so a dish with no visible peanuts can still be cooked in it. Kung pao chicken (宫保鸡丁) and many Sichuan cold dishes and noodles contain peanuts, and crushed peanuts go into dipping sauces.',
      },
      {
        title: 'Soy sauce contains wheat',
        body: 'Regular soy sauce (酱油) is brewed with wheat, and it is in most stir-fries, marinades and braised dishes. Oyster sauce (蚝油), hoisin and many bean pastes are common too. For a wheat or gluten allergy, a plain rice dish is often not plain.',
      },
      {
        title: 'One wok for every dish',
        body: 'A restaurant wok is usually rinsed or wiped between orders, not washed, and dishes with shrimp, peanuts, egg and sesame go through the same wok and ladle. Ask for a clean wok, and order early before the kitchen is busy.',
      },
      {
        title: 'Hotpot broth and the sauce bar',
        body: 'At hotpot, everyone cooks shrimp, fish balls, meat and tofu in the same broth, and the sauce bar has sesame paste (芝麻酱), peanut sauce and sesame oil side by side with shared spoons. Ask for your own pot, and mix your sauce from bottles you have checked.',
      },
    ],
    guide: { city: 'Hong Kong', path: '/restaurants/food-allergy-dining-hong-kong/', label: 'Hong Kong restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to peanuts" in Chinese?', a: '我对花生过敏 (wǒ duì huāshēng guòmǐn). 花生 (huāshēng) means peanut.' },
      { q: 'Is the card in Simplified or Traditional Chinese?', a: 'Simplified, used in mainland China. Staff in Hong Kong and Taiwan can usually read it, but some characters look different there.' },
      { q: 'Is soy sauce gluten-free in China?', a: 'No. Regular soy sauce is brewed with wheat. Ask the kitchen to leave it out, or confirm which sauce they use.' },
      { q: 'What is the ambulance number in China?', a: '120 in mainland China. In Hong Kong, call 999.' },
      { q: 'Is hotpot safe with a shellfish allergy?', a: 'A shared pot is not: shrimp and other shellfish are cooked in the same broth. Ask for your own pot and check each ingredient you add.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'korean',
    code: 'ko',
    htmlLang: 'ko',
    name: 'Korean',
    nativeName: '한국어',
    country: 'South Korea',
    flag: '🇰🇷',
    title: 'Free Korean Allergy Card: Printable, No Signup',
    description:
      'Free Korean allergy card to print or show on your phone. Allergen words in Korean with romanization, phrases for staff, the 119 ambulance number, and sesame, fermented shrimp and shared grill traps.',
    h1: 'Free Korean Allergy Card',
    answer:
      'Make a free Korean allergy card below: pick your allergens, and the card is written in Korean for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In South Korea, call 119 for an ambulance.',
    sayLabel: 'Romanization',
    allergens: [
      { en: 'Peanut', local: '땅콩', say: 'ttangkong' },
      { en: 'Tree nuts', local: '견과류', say: 'gyeongwaryu', note: 'Name the nut too: 호두 (hodu) walnut, 잣 (jat) pine nut, 아몬드 (amondeu) almond.' },
      { en: 'Milk / dairy', local: '우유', say: 'uyu', note: '유제품 (yujepum) means dairy products.' },
      { en: 'Egg', local: '계란', say: 'gyeran', note: '달걀 (dalgyal) is the other common word.' },
      { en: 'Wheat', local: '밀', say: 'mil', note: 'Wheat flour is 밀가루 (milgaru).' },
      { en: 'Gluten', local: '글루텐', say: 'geulluten', note: 'Less known than 밀가루 (wheat flour). Use both.' },
      { en: 'Soy', local: '대두', say: 'daedu', note: 'Everyday word: 콩 (kong). Soy sauce is 간장 (ganjang), soybean paste 된장 (doenjang).' },
      { en: 'Fish', local: '생선', say: 'saengseon', note: 'Anchovy broth is 멸치 육수 (myeolchi yuksu).' },
      { en: 'Shellfish: shrimp, crab', local: '갑각류 (새우, 게)', say: 'gapgangnyu (saeu, ge)' },
      { en: 'Shellfish: clams, oysters, squid', local: '연체동물 (조개, 굴, 오징어)', say: 'yeonchedongmul (jogae, gul, ojingeo)' },
      { en: 'Sesame', local: '참깨', say: 'chamkkae', note: 'Sesame oil is 참기름 (chamgireum).' },
    ],
    allergenNote:
      'Korean packaged foods list allergens on the label (알레르기 유발물질). Restaurant menus usually do not, so ask, and name each sauce or paste you need left out.',
    phrases: [
      { en: 'I have a serious food allergy that can be life-threatening.', local: '저는 생명을 위협할 수 있는 심각한 음식 알레르기가 있습니다.', say: 'Jeoneun saengmyeong-eul wihyeophal su inneun simgakan eumsik allereugiga itseumnida.' },
      { en: 'Even a very small amount is dangerous.', local: '아주 조금만 먹어도 위험합니다.', say: 'Aju jogeumman meogeodo wiheomhamnida.' },
      { en: 'Does this food have peanuts in it?', local: '이 음식에 땅콩이 들어 있나요?', say: 'I eumsik-e ttangkong-i deureo innayo?' },
      { en: 'Is there sesame oil or sesame seeds in it?', local: '참기름이나 깨가 들어가나요?', say: 'Chamgireum-ina kkaega deureoganayo?' },
      { en: 'Please use clean cooking utensils and pans.', local: '깨끗한 조리 도구와 팬을 사용해 주세요.', say: 'Kkaekkeutan jori doguwa paeneul sayonghae juseyo.' },
      { en: 'If I have an allergic reaction, please call an ambulance (119).', local: '제가 알레르기 반응을 보이면 구급차(119)를 불러 주세요.', say: 'Jega allereugi baneung-eul boimyeon gugeupcha (il-il-gu)reul bulleo juseyo.' },
    ],
    emergency: [
      { number: '119', label: 'Ambulance and fire' },
      { number: '112', label: 'Police (not ambulance)' },
      { number: '1330', label: 'Korea Travel Hotline, English' },
    ],
    emergencyNote:
      'In South Korea, 119 is the ambulance number. 112 is the police, not a general emergency number as in Europe. The 1330 tourist hotline can interpret.',
    trapsIntro:
      'Korean food leans on sesame, fermented seafood and soy-based pastes, and many meals are cooked at the table on a shared grill. Those are the risks, often in dishes that look like plain vegetables or meat.',
    traps: [
      {
        title: 'Sesame oil and seeds on almost everything',
        body: 'Sesame oil (참기름) and toasted sesame seeds (깨) finish namul side dishes, bibimbap, kimbap, japchae and many marinades. With a sesame allergy, assume a dish has it until the kitchen says otherwise. Perilla (들깨) seeds and oil are also common; they are a different plant.',
      },
      {
        title: 'Fermented shrimp and fish sauce',
        body: 'Salted fermented shrimp (새우젓, saeujeot) and fish sauce (액젓) go into most kimchi, some stews and the dip served with pork. Many soups use anchovy broth (멸치 육수). With a shellfish or fish allergy, kimchi is not automatically safe.',
      },
      {
        title: 'Shared grill plates',
        body: 'At Korean barbecue, marinated meat (often with soy sauce, sesame oil and sometimes fruit or nuts), seafood and side dishes go on the same grill, and the plate is not always changed between orders. Ask for a fresh grill plate (불판, bulpan) and cook plain meat first.',
      },
      {
        title: 'Wheat in pastes and noodles',
        body: 'Gochujang (고추장) and soy sauce often contain wheat, and wheat flour is used in pancakes (전, jeon) and fried chicken batter. Naengmyeon noodles are often made with buckwheat (메밀) mixed with wheat or starch.',
      },
    ],
    guide: { city: 'Seoul', path: '/restaurants/navigating-food-allergies-seoul/', label: 'Seoul restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to peanuts" in Korean?', a: '저는 땅콩 알레르기가 있어요 (jeoneun ttangkong allereugiga isseoyo). 땅콩 (ttangkong) means peanut.' },
      { q: 'Is Korean food safe with a sesame allergy?', a: 'It takes care: sesame oil and seeds are in many side dishes, marinades and rice dishes. Ask about each dish and show the card.' },
      { q: 'Does kimchi contain shellfish?', a: 'Often yes. Most kimchi is made with fermented shrimp or fish sauce. Ask, or look for kimchi labeled without seafood.' },
      { q: 'What is the ambulance number in South Korea?', a: '119. In Korea, 112 is the police number, not the ambulance.' },
      { q: 'Is there an English helpline for tourists in Korea?', a: 'Yes, the Korea Travel Hotline, 1330, answers in English and can help interpret.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'portuguese',
    code: 'pt',
    htmlLang: 'pt-PT',
    name: 'Portuguese',
    nativeName: 'Português',
    country: 'Portugal',
    flag: '🇵🇹',
    title: 'Free Portuguese Allergy Card: Printable, No Signup',
    description:
      'Free Portuguese allergy card to print or show on your phone. Allergen words in Portuguese with pronunciation, phrases for waiters, Portugal\'s 112 emergency number, and seafood rice, almond dessert and fryer traps.',
    h1: 'Free Portuguese Allergy Card',
    answer:
      'Make a free Portuguese allergy card below: pick your allergens, and the card is written in Portuguese for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In Portugal, call 112 for an ambulance.',
    sayLabel: 'Pronunciation',
    allergens: [
      { en: 'Peanut', local: 'amendoins', say: 'ah-men-doo-EENSH', note: 'One peanut is amendoim.' },
      { en: 'Tree nuts', local: 'nozes e castanhas', say: 'NOH-zesh ee kahsh-TAH-nyash', note: 'Labels say frutos de casca rija. Name the nut too: amêndoas (almonds), avelãs (hazelnuts), nozes (walnuts), castanha de caju (cashew).' },
      { en: 'Milk / dairy', local: 'leite', say: 'LAY-tuh', note: 'Laticínios means dairy products; natas is cream, manteiga is butter.' },
      { en: 'Egg', local: 'ovos', say: 'OH-voosh' },
      { en: 'Wheat', local: 'trigo', say: 'TREE-goo' },
      { en: 'Gluten', local: 'glúten', say: 'GLOO-ten', note: 'Sem glúten means gluten-free.' },
      { en: 'Soy', local: 'soja', say: 'SOH-zhah' },
      { en: 'Fish', local: 'peixe', say: 'PAY-shuh', note: 'Salt cod is bacalhau.' },
      { en: 'Shellfish: shrimp, crab, lobster', local: 'crustáceos', say: 'kroosh-TAH-see-oosh', note: 'Marisco is the everyday word for all shellfish.' },
      { en: 'Shellfish: clams, mussels, octopus', local: 'moluscos', say: 'moo-LOOSH-koosh' },
      { en: 'Sesame', local: 'gergelim', say: 'zher-zheh-LEEN', note: 'The card uses gergelim, the Brazilian word. In Portugal people usually say sésamo (SEH-zah-moo); write both.', review: true },
    ],
    allergenNote:
      'The card is in Portuguese that is read in both Portugal and Brazil. Portugal follows the EU rule that restaurants must be able to tell you which of 14 listed allergens a dish contains; ask for a lista de alergénios.',
    phrases: [
      { en: 'I have a serious food allergy that can be fatal.', local: 'Tenho uma alergia alimentar grave, que pode ser fatal.', say: 'TEN-yoo OO-mah ah-ler-ZHEE-ah ah-lee-men-TAR GRAH-vuh, kuh POH-duh sehr fah-TAHL' },
      { en: 'Even a small amount is dangerous.', local: 'Mesmo uma pequena quantidade é perigosa.', say: 'MEZH-moo OO-mah puh-KEH-nah kwahn-tee-DAH-duh eh puh-ree-GOH-zah' },
      { en: 'Does this dish have peanuts?', local: 'Este prato tem amendoim?', say: 'ESH-tuh PRAH-too tayn ah-men-doo-EEN?' },
      { en: 'Is the rice made with shellfish stock?', local: 'O arroz é feito com caldo de marisco?', say: 'oo ah-ROHSH eh FAY-too kohn KAHL-doo duh mah-REESH-koo?' },
      { en: 'Please use clean utensils and pans.', local: 'Por favor, usem utensílios e frigideiras limpos.', say: 'poor fah-VOHR, OO-zayn oo-ten-SEE-lee-oosh ee free-zhee-DAY-rash LEEM-poosh' },
      { en: 'If I have a reaction, please call an ambulance (112).', local: 'Se eu tiver uma reação, chamem uma ambulância, por favor (112).', say: 'suh EH-oo tee-VEHR OO-mah ree-ah-SOWN, SHAH-mayn OO-mah ahm-boo-LAHN-see-ah, poor fah-VOHR (SEN-too ee DOH-zuh)' },
    ],
    emergency: [
      { number: '112', label: 'All emergencies, ambulance included' },
    ],
    emergencyNote:
      'In Portugal, 112 reaches ambulance, police and fire. It is free from any phone and works on the islands of Madeira and the Azores too.',
    trapsIntro:
      'Portuguese food is seafood, rice, frying and egg-and-almond sweets. The risks are in the stocks, the shared fryer and the dessert counter, more than in the grilled fish itself.',
    traps: [
      {
        title: 'Shellfish stock in rice dishes',
        body: 'Arroz de marisco, arroz de tamboril (monkfish rice), açorda de marisco and cataplana are cooked in seafood stock, and many restaurants use the same stock for other rice dishes. With a shellfish allergy, ask how the rice is made even when it is served with meat.',
      },
      {
        title: 'Almonds and eggs in desserts',
        body: 'Many traditional sweets (doces conventuais) are made from egg yolks, sugar and almonds, such as toucinho do céu and the Algarve\'s almond sweets (doces de amêndoa) and Dom Rodrigo. Pastel de nata has egg, milk and wheat.',
      },
      {
        title: 'One fryer for snacks and chips',
        body: 'Codfish cakes (pastéis de bacalhau), shrimp turnovers (rissóis de camarão), croquettes and chips are often fried in the same oil. With a fish, shellfish or egg allergy, chips from that fryer can carry your allergen. Ask if they have a separate fryer.',
      },
      {
        title: 'The couvert on the table',
        body: 'Bread, butter, cheese, olives and sometimes fish pâté or tuna spread are put on the table before you order. They are not free and you can send them back; for a milk, fish or wheat allergy, it is simpler to decline them.',
      },
    ],
    guide: { city: 'Lisbon', path: '/restaurants/explore-lisbon-food-allergy/', label: 'Lisbon restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to nuts" in Portuguese?', a: 'Sou alérgico a frutos de casca rija (a man) or Sou alérgica a frutos de casca rija (a woman). Name the nut too, for example amêndoas (almonds).' },
      { q: 'Does the card work in both Portugal and Brazil?', a: 'Yes. A few words differ, such as sésamo (Portugal) and gergelim (Brazil) for sesame, but staff in both countries understand the card.' },
      { q: 'Do Portuguese restaurants have to list allergens?', a: 'Yes. Under EU rules, they must be able to tell you which of 14 main allergens are in a dish. Ask for the lista de alergénios.' },
      { q: 'What is the emergency number in Portugal?', a: '112, for ambulance, police and fire. It is free.' },
      { q: 'Is arroz de marisco safe with a fish allergy?', a: 'Usually not: the stock is often made with fish as well as shellfish. Ask what the stock is made from.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
  {
    slug: 'turkish',
    code: 'tr',
    htmlLang: 'tr',
    name: 'Turkish',
    nativeName: 'Türkçe',
    country: 'Turkey',
    flag: '🇹🇷',
    title: 'Free Turkish Allergy Card: Printable, No Signup',
    description:
      'Free Turkish allergy card to print or show on your phone. Allergen words in Turkish with pronunciation, phrases for staff, Turkey\'s 112 emergency number, and pistachio, walnut, sesame and shared oven traps.',
    h1: 'Free Turkish Allergy Card',
    answer:
      'Make a free Turkish allergy card below: pick your allergens, and the card is written in Turkish for you. It is printable, needs no signup, and you show it to restaurant staff before you order. In Turkey, call 112 for an ambulance.',
    sayLabel: 'Pronunciation',
    allergens: [
      { en: 'Peanut', local: 'yer fıstığı', say: 'YEHR fuhs-tuh-uh', note: 'Fıstık on its own can mean peanut or pistachio. Say yer fıstığı for peanut.' },
      { en: 'Tree nuts', local: 'sert kabuklu meyveler', say: 'SEHRT kah-book-LOO may-veh-LEHR', note: 'The label term. Name the nut too: Antep fıstığı (pistachio), ceviz (walnut), fındık (hazelnut), badem (almond).' },
      { en: 'Milk / dairy', local: 'süt', say: 'SÜT', note: 'Süt ürünleri means dairy products; yoğurt, tereyağı (butter) and peynir (cheese) are everywhere.' },
      { en: 'Egg', local: 'yumurta', say: 'yoo-moor-TAH' },
      { en: 'Wheat', local: 'buğday', say: 'boo-DAI', note: 'Bulgur is wheat too.' },
      { en: 'Gluten', local: 'gluten', say: 'gloo-TEN', note: 'Glutensiz means gluten-free.' },
      { en: 'Soy', local: 'soya', say: 'SOH-yah' },
      { en: 'Fish', local: 'balık', say: 'bah-LUHK' },
      { en: 'Shellfish: shrimp, crab', local: 'kabuklular', say: 'kah-book-loo-LAHR', note: 'Shrimp is karides, crab is yengeç.' },
      { en: 'Shellfish: mussels, squid, octopus', local: 'yumuşakçalar', say: 'yoo-moo-shahk-chah-LAHR', note: 'Stuffed mussels, midye dolma, are a common street food.' },
      { en: 'Sesame', local: 'susam', say: 'soo-SAHM', note: 'Tahini is tahin.' },
    ],
    allergenNote:
      'Turkish packaged foods list allergens on the label. Restaurants and street vendors usually have no allergen list, so ask about each dish and each dessert.',
    phrases: [
      { en: 'I have a serious, life-threatening food allergy.', local: 'Hayatı tehdit eden ciddi bir gıda alerjim var.', say: 'hah-yah-TUH teh-DEET eh-DEN jid-DEE beer guh-DAH ah-lehr-ZHEEM vahr' },
      { en: 'Even a very small amount is dangerous.', local: 'Çok az miktarı bile tehlikelidir.', say: 'CHOK ahz meek-tah-RUH bee-LEH teh-lee-keh-lee-DEER' },
      { en: 'Is there peanut in this dish?', local: 'Bu yemekte yer fıstığı var mı?', say: 'boo yeh-mek-TEH YEHR fuhs-tuh-uh VAHR muh?' },
      { en: 'Is there pistachio or walnut in the dessert?', local: 'Tatlıda Antep fıstığı veya ceviz var mı?', say: 'taht-luh-DAH ahn-TEP fuhs-tuh-uh veh-YAH jeh-VEEZ VAHR muh?' },
      { en: 'Please use clean utensils and pans.', local: 'Lütfen temiz mutfak aletleri ve tava kullanın.', say: 'LÜT-fen teh-MEEZ moot-FAHK ah-let-leh-REE veh tah-VAH kool-lah-NUHN' },
      { en: 'If I have an allergic reaction, please call an ambulance (112).', local: 'Alerjik reaksiyon gösterirsem lütfen ambulans çağırın (112).', say: 'ah-lehr-ZHEEK reh-ak-see-YOHN gös-teh-reer-SEM LÜT-fen ahm-boo-LAHNS chah-uh-RUHN (yüz on ee-kee)' },
    ],
    emergency: [
      { number: '112', label: 'All emergencies, ambulance included' },
    ],
    emergencyNote:
      'In Turkey, 112 is the single emergency number for ambulance, police and fire. It is free from any phone.',
    trapsIntro:
      'Turkish cooking uses nuts and sesame generously, often finely ground or sprinkled on top, and bakes and grills in shared ovens and on shared grills. The risk is highest at the bakery, the dessert shop and the grill.',
    traps: [
      {
        title: 'Pistachio and walnut in desserts',
        body: 'Baklava, kadayıf and künefe are filled or topped with pistachio (Antep fıstığı) or walnut (ceviz), and the same trays and knives are used for each kind. Lokum (Turkish delight) often contains pistachio or hazelnut. "Sade" (plain) versions can still share the tray.',
      },
      {
        title: '"Fıstık" can mean two things',
        body: 'Fıstık alone is used for both pistachio and peanut. Say yer fıstığı for peanut and Antep fıstığı for pistachio, and name walnut (ceviz) and hazelnut (fındık) separately.',
      },
      {
        title: 'Sesame on bread, tahini in dips',
        body: 'Simit is covered in sesame seeds, pide bread is often topped with them, and tahini (tahin) is in hummus and the breakfast spread tahin-pekmez. Muhammara (cevizli biber) is a walnut and pepper dip.',
      },
      {
        title: 'Shared grills and pide ovens',
        body: 'Kebab shops grill meat, chicken, fish and vegetables on the same grill (mangal), and pide and lahmacun bake in one wood-fired oven dusted with wheat flour, next to cheese and egg pides. Many kebabs are finished with butter (tereyağı) or served with yogurt. Ask what goes on the grill and in the sauce.',
      },
    ],
    guide: { city: 'Istanbul', path: '/restaurants/dining-in-istanbul-food-allergies/', label: 'Istanbul restaurants for food allergies' },
    faq: [
      { q: 'How do you say "I am allergic to nuts" in Turkish?', a: 'Sert kabuklu meyvelere alerjim var (SEHRT kah-book-LOO may-veh-leh-REH ah-lehr-ZHEEM vahr). It uses the label term for tree nuts, so also name the nut: ceviz (walnut), fındık (hazelnut), badem (almond) or Antep fıstığı (pistachio).' },
      { q: 'What is the Turkish word for peanut?', a: 'Yer fıstığı. Fıstık on its own can also mean pistachio, so use the full word.' },
      { q: 'Is baklava safe with a nut allergy?', a: 'No. Baklava is made with pistachio or walnut, and plain pastries often share the tray.' },
      { q: 'What is the emergency number in Turkey?', a: '112, the single number for ambulance, police and fire. It is free.' },
      { q: 'Is Turkish breakfast safe with a sesame allergy?', a: 'Check it: simit, some breads and tahin-pekmez contain sesame. Ask before you eat from the shared spread.' },
      { q: 'Is this card medical advice?', a: 'No. It helps you explain your allergy. Confirm each dish directly with the restaurant, and carry the medication your doctor prescribed.' },
    ],
  },
];

export function allergyCardLanguageBySlug(slug: string): AllergyCardLanguage | undefined {
  return ALLERGY_CARD_LANGUAGES.find((l) => l.slug === slug);
}

export const allergyCardLanguagePath = (slug: string) => `/allergy-translation-card/${slug}/`;
