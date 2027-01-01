import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

// Ready-made Thai peanut allergy card (owner request, 2026-12-14).
//
// First language-specific page under /allergy-translation-card/. The main
// generator page brings about a third of the site's Google clicks; this page
// targets travelers searching for a ready card in one language for one
// allergy, which the generator page can't answer directly (its card only
// exists after the visitor picks options).
//
// The Thai below is a FIXED, hand-written text, not the generator's
// OpenAI translation, so it can't drift between visits. Every Thai line is
// shown next to its English meaning so a visitor (and a reviewer) can check
// what it says. The page itself tells visitors to have a Thai speaker read it
// back before relying on it: it was written carefully but not reviewed by a
// native speaker before publishing (see CHANGELOG 2026-12-14).

const PAGE_URL = 'https://www.allergy-free-travel.com/allergy-translation-card/thai-peanut-allergy/';
const CARD_URL = 'https://www.allergy-free-travel.com/allergy-translation-card/';

// The card text. Order matters: it is printed top to bottom.
const CARD_LINES: { th: string; en: string }[] = [
  { th: 'แม้เพียงเล็กน้อยก็อาจเป็นอันตรายถึงชีวิต', en: 'Even a very small amount can be life-threatening.' },
  {
    th: 'กรุณาอย่าใส่ถั่วลิสง ถั่วลิสงป่น น้ำมันถั่วลิสง หรือน้ำจิ้มถั่ว (เช่น น้ำจิ้มสะเต๊ะ) ในอาหารของฉัน',
    en: 'Please do not put peanuts, ground peanuts, peanut oil or peanut sauce (such as satay sauce) in my food.',
  },
  {
    th: 'กรุณาใช้กระทะ ครก อุปกรณ์ และน้ำมันที่สะอาด ที่ไม่ได้ใช้ทำอาหารที่มีถั่วลิสง',
    en: 'Please use a clean wok, mortar, utensils and oil that have not been used for food with peanuts.',
  },
  {
    th: 'ถ้าไม่แน่ใจ กรุณาบอกฉันได้เลย ฉันจะสั่งอาหารอย่างอื่นแทน',
    en: "If you are not sure, please just tell me and I will order something else.",
  },
  { th: 'ขอบคุณมาก', en: 'Thank you very much.' },
];

const CARD_TITLE = { th: 'ฉันแพ้ถั่วลิสงอย่างรุนแรง', en: 'I have a severe peanut allergy.' };

const PHRASES: { en: string; th: string; say: string }[] = [
  { en: 'I am allergic to peanuts.', th: 'ฉันแพ้ถั่วลิสง', say: 'chan phae thua lisong' },
  { en: 'Does this dish have peanuts?', th: 'อาหารจานนี้มีถั่วลิสงไหม', say: 'ahan chan ni mi thua lisong mai' },
  { en: 'No peanuts, please.', th: 'ไม่ใส่ถั่วลิสง', say: 'mai sai thua lisong' },
  { en: 'Not even a little.', th: 'นิดเดียวก็ไม่ได้', say: 'nit diao ko mai dai' },
  { en: 'Please call an ambulance.', th: 'กรุณาเรียกรถพยาบาล', say: 'karuna riak rot phayaban' },
  { en: 'Please take me to a hospital.', th: 'กรุณาพาฉันไปโรงพยาบาล', say: 'karuna pha chan pai rong phayaban' },
];

const DISHES: { en: string; th: string; note: string }[] = [
  { en: 'Pad Thai', th: 'ผัดไทย', note: 'Usually served with crushed peanuts on top or on the side. Asking for none still leaves the wok and the plate to check.' },
  { en: 'Som tam (green papaya salad)', th: 'ส้มตำ', note: 'Roasted peanuts are often pounded in the same mortar as the salad, so "no peanuts" may not be enough.' },
  { en: 'Massaman curry', th: 'แกงมัสมั่น', note: 'Peanuts are a standard ingredient.' },
  { en: 'Satay', th: 'สะเต๊ะ', note: 'Served with a peanut dipping sauce.' },
  { en: 'Panang curry', th: 'แกงพะแนง', note: 'Some cooks add ground peanuts to the curry paste or as a topping.' },
  { en: 'Miang kham', th: 'เมี่ยงคำ', note: 'A leaf-wrapped snack that includes roasted peanuts.' },
  { en: 'Tom yum noodle soup', th: 'ก๋วยเตี๋ยวต้มยำ', note: 'Often topped with ground peanuts at noodle stalls.' },
  { en: 'Cashew chicken', th: 'ไก่ผัดเม็ดมะม่วงหิมพานต์', note: 'Cashews are tree nuts, not peanuts, but the dish may share a wok with peanut dishes.' },
];

// Kept word-for-word identical to the visible FAQ section below (Google's
// structured-data rules; see the same note on AllergyTranslationCard.tsx).
const FAQ: { q: string; a: string }[] = [
  {
    q: 'How do you say "I am allergic to peanuts" in Thai?',
    a: 'ฉันแพ้ถั่วลิสง (chan phae thua lisong). ถั่วลิสง (thua lisong) is the word for peanuts.',
  },
  {
    q: 'Is "no nuts" (ไม่ใส่ถั่ว) enough in Thailand?',
    a: 'Not on its own. ถั่ว (thua) means beans, peas and nuts in general, including soybeans, so it can be read in different ways. Name peanuts directly with ถั่วลิสง (thua lisong).',
  },
  {
    q: 'Which Thai dishes usually contain peanuts?',
    a: 'Pad Thai, som tam, massaman curry, satay with peanut sauce, miang kham, and many tom yum noodle soups. Some panang curries contain ground peanuts too.',
  },
  {
    q: 'What is the emergency number in Thailand?',
    a: 'Call 1669 for an ambulance (National Institute of Emergency Medicine). The Tourist Police number is 1155.',
  },
  {
    q: 'Can I add other allergies to this card?',
    a: 'Yes. Use the free allergy translation card generator to make a Thai card with any combination of allergies, and download it as a PDF or PNG.',
  },
  {
    q: 'Is this medical advice?',
    a: 'No. Carry the medication your doctor prescribed, such as adrenaline auto-injectors, and follow your doctor\'s guidance.',
  },
];

const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #thai-peanut-card, #thai-peanut-card * { visibility: visible !important; }
  #thai-peanut-card { position: absolute; left: 0; top: 0; width: 100%; border: 2px solid #000 !important; }
  #thai-peanut-card .no-print { display: none !important; }
}
`;

const ThaiPeanutAllergyCard = () => {
  const title = 'Thai Peanut Allergy Card: Free Printable Card in Thai';
  const description =
    'Free printable peanut allergy card in Thai, with key phrases, Thai dishes that often contain peanuts, and what to say in an emergency. No sign-up.';

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={PAGE_URL} />
        <meta name="robots" content="index,follow,max-snippet:-1,max-image-preview:large,max-video-preview:-1" />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={PAGE_URL} />
        <meta property="og:image" content="https://www.allergy-free-travel.com/assets/og/allergy-translation-card.png" />
        <meta property="og:image:secure_url" content="https://www.allergy-free-travel.com/assets/og/allergy-translation-card.png" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content="https://www.allergy-free-travel.com/assets/og/allergy-translation-card.png" />
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: title,
            description,
            url: PAGE_URL,
            inLanguage: 'en',
            about: { '@type': 'Thing', name: 'Peanut allergy' },
            isPartOf: { '@type': 'WebSite', name: 'Allergy-Free Travel', url: 'https://www.allergy-free-travel.com/' },
          })}
        </script>
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://www.allergy-free-travel.com/' },
              { '@type': 'ListItem', position: 2, name: 'Allergy Translation Card Generator', item: CARD_URL },
              { '@type': 'ListItem', position: 3, name: 'Thai Peanut Allergy Card', item: PAGE_URL },
            ],
          })}
        </script>
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQ.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          })}
        </script>
        <style>{PRINT_CSS}</style>
      </Helmet>

      <main id="thai-peanut-allergy-card" className="container mx-auto px-4 py-6 max-w-4xl">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-gray-500">
          <ol className="flex flex-wrap gap-x-2">
            <li><Link to="/" className="hover:text-primary">Home</Link></li>
            <li aria-hidden="true">›</li>
            <li><Link to="/allergy-translation-card/" className="hover:text-primary">Allergy Translation Card</Link></li>
            <li aria-hidden="true">›</li>
            <li className="text-gray-700">Thai Peanut Allergy Card</li>
          </ol>
        </nav>

        <header className="mb-6">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Thai Peanut Allergy Card (Free, Printable)</h1>
          <p className="text-lg text-gray-600">
            Peanuts show up all over Thai cooking: crushed on top of pad Thai, pounded into som tam, cooked into
            massaman curry and served as satay sauce. This card tells restaurant staff in Thai that you have a severe
            peanut allergy, what to leave out, and how to avoid cross-contact. Print it or show it on your phone.
          </p>
        </header>

        {/* THE CARD */}
        <section
          id="thai-peanut-card"
          aria-labelledby="thai-card-heading"
          className="border-2 border-red-300 bg-red-50 rounded-xl p-5 sm:p-6 mb-4"
        >
          <h2 id="thai-card-heading" className="text-2xl sm:text-3xl font-bold text-red-800 mb-1" lang="th">
            {CARD_TITLE.th}
          </h2>
          <p className="text-sm text-red-900/80 mb-4">{CARD_TITLE.en}</p>
          <ul className="space-y-3">
            {CARD_LINES.map((line) => (
              <li key={line.en}>
                <p className="text-lg sm:text-xl font-medium text-gray-900" lang="th">{line.th}</p>
                <p className="text-sm text-gray-600">{line.en}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-gray-700">
            Emergency in Thailand: ambulance <strong>1669</strong>, Tourist Police <strong>1155</strong>.
          </p>
        </section>

        <div className="flex flex-wrap gap-3 mb-8">
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
          >
            Print this card
          </button>
          <Link
            to="/allergy-translation-card/"
            className="px-4 py-2 border border-primary text-primary rounded-lg text-sm font-medium hover:bg-primary/10"
          >
            Add other allergies or download a PDF
          </Link>
        </div>

        <section className="mb-8 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <h2 className="font-semibold mb-1">Check the card before you rely on it</h2>
          <p>
            Before your first meal out, ask a Thai speaker, such as your hotel's front desk, to read the card and
            confirm it says what you need. Always confirm out loud too, and carry the medication your doctor prescribed.
          </p>
        </section>

        {/* PHRASES */}
        <section className="mb-8" aria-labelledby="phrases-heading">
          <h2 id="phrases-heading" className="text-2xl font-semibold mb-3">Peanut allergy phrases in Thai</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-300">
                  <th scope="col" className="py-2 pr-4">English</th>
                  <th scope="col" className="py-2 pr-4">Thai</th>
                  <th scope="col" className="py-2">How to say it</th>
                </tr>
              </thead>
              <tbody>
                {PHRASES.map((p) => (
                  <tr key={p.en} className="border-b border-gray-200 align-top">
                    <td className="py-2 pr-4">{p.en}</td>
                    <td className="py-2 pr-4 text-lg" lang="th">{p.th}</td>
                    <td className="py-2 text-gray-600 italic">{p.say}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-gray-600">
            Say <span lang="th">ถั่วลิสง</span> (thua lisong), not just <span lang="th">ถั่ว</span> (thua).
            On its own, thua means beans, peas and nuts in general, including soybeans.
          </p>
        </section>

        {/* DISHES */}
        <section className="mb-8" aria-labelledby="dishes-heading">
          <h2 id="dishes-heading" className="text-2xl font-semibold mb-3">Thai dishes that often contain peanuts</h2>
          <ul className="space-y-3">
            {DISHES.map((d) => (
              <li key={d.en} className="border-l-4 border-red-200 pl-3">
                <p className="font-semibold">
                  {d.en} <span className="font-normal text-gray-600" lang="th">({d.th})</span>
                </p>
                <p className="text-sm text-gray-700">{d.note}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-gray-700">
            At noodle stalls, the condiment tray on the table can include ground peanuts. Woks and mortars are
            usually shared between dishes, which is why the card asks for clean ones.
          </p>
        </section>

        {/* EMERGENCY */}
        <section className="mb-8" aria-labelledby="emergency-heading">
          <h2 id="emergency-heading" className="text-2xl font-semibold mb-3">If you have a reaction in Thailand</h2>
          <p className="text-gray-700">
            Use your adrenaline auto-injector as your doctor told you, then call <strong>1669</strong> for an
            ambulance. The Tourist Police (<strong>1155</strong>) can help with English. The phrases above for calling
            an ambulance and going to a hospital work for anyone helping you.
          </p>
        </section>

        {/* FAQ */}
        <section className="mb-8" aria-labelledby="faq-heading">
          <h2 id="faq-heading" className="text-2xl font-semibold mb-3">Questions</h2>
          <div className="space-y-4">
            {FAQ.map((f) => (
              <div key={f.q}>
                <h3 className="font-semibold">{f.q}</h3>
                <p className="text-gray-700">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* THAILAND GUIDES */}
        <nav aria-label="Thailand allergy guides" className="mb-8">
          <h2 className="text-xl font-semibold mb-3">Planning a trip to Thailand?</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            <Link to="/destinations/food-allergy-bangkok-hotels/" className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="font-semibold text-primary">Bangkok hotels for food allergies</span>
            </Link>
            <Link to="/restaurants/food-allergies-bangkok-restaurants-guide/" className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="font-semibold text-primary">Bangkok restaurants for food allergies</span>
            </Link>
            <Link to="/destinations/phuket-food-allergy-travel-guide/" className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="font-semibold text-primary">Phuket food allergy travel guide</span>
            </Link>
            <Link to="/destinations/chiang-mai-allergy-friendly-food-options/" className="block p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
              <span className="font-semibold text-primary">Chiang Mai allergy-friendly hotels</span>
            </Link>
          </div>
        </nav>
      </main>
    </>
  );
};

export default ThaiPeanutAllergyCard;
