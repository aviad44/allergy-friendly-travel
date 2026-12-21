import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import type { NewsArticle } from './types';

// Every factual claim below was checked on 2026-12-21 against the linked
// sources, fetched directly: Allergic Living's interview with both plaintiffs
// (Dec 13, 2026), KIRO 7 and KOMO News' reports of the filing (Dec 10, 2026),
// TheTravel's report on Alaska's menu (Dec 19, 2026) and Alaska Airlines' own
// special-services page. The lawsuit's claims are allegations, not findings:
// keep them attributed to the complaint. If you edit a claim, re-check it
// against the linked source and bump updatedAt.
const SRC = {
  allergicLiving: 'https://www.allergicliving.com/2026/12/13/2-fliers-on-suing-alaska-airlines-over-reactions-to-cashew-in-meal/',
  kiro7: 'https://www.kiro7.com/news/local/alaska-airlines-sued-after-2-passengers-have-severe-allergic-reactions-in-flight-meal/J3O6BFKPFBEDTNOPSCBCU66TSI/',
  komo: 'https://komonews.com/news/local/lawsuit-filed-against-alaska-airlines-allergic-reaction-food-served-flight-seattle-iceland-nut-reactions-sickness-rash-pain-vomiting',
  theTravel: 'https://www.thetravel.com/alaska-airlines-peanut-free-menu-still-includes-a-cashew-butter-sandwich/',
  alaskaPolicy: 'https://www.alaskaair.com/content/travel-info/accessible-services/specialservices-other',
};

const Cite = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener" className="text-blue-700 underline hover:text-blue-900">
    {children}
  </a>
);

const Body = () => (
  <>
    <p>
      Two passengers who say they were told an in-flight pasta salad was nut-free are suing Alaska Airlines after both
      had severe allergic reactions on the same transatlantic flight. The joint federal lawsuit was filed on{' '}
      <strong>December 10, 2026</strong>, in U.S. District Court in Washington State
      (<Cite href={SRC.allergicLiving}>Allergic Living</Cite>, <Cite href={SRC.komo}>KOMO News</Cite>). The claims
      have not been proven in court, and Alaska Airlines said it does not comment on active litigation.
    </p>

    <h2>What happened on the Alaska Airlines flight from Iceland?</h2>
    <p>
      According to the complaint and the passengers' accounts to Allergic Living, it happened on Alaska Airlines Flight
      355 from Keflavik, Iceland, to Seattle on <strong>July 20, 2026</strong>, a flight of about eight hours. The meal
      was a pasta salad. The complaint says it contained cashews, cashew oil, or both, and one plaintiff says the crew
      later learned from the caterer that the dressing contained cashew oil
      (<Cite href={SRC.allergicLiving}>Allergic Living</Cite>).
    </p>
    <ul>
      <li>
        <strong>A 12-year-old boy</strong> with severe tree nut and sesame allergies. His mother, Rita Shroff, says she
        told a flight attendant about his allergies and was told the salad contained neither. Within minutes he had an
        itchy neck, then stomach pain and repeated vomiting.
      </li>
      <li>
        <strong>Brooke Griffin</strong>, a Seattle TV journalist with severe cashew and pistachio allergies, who was not
        traveling with the family. She says she asked about nuts more than once and was told there were none. After one
        bite she had throat tightening, followed by hives, swelling, vomiting, difficulty speaking and shortness of
        breath (<Cite href={SRC.allergicLiving}>Allergic Living</Cite>, <Cite href={SRC.kiro7}>KIRO 7</Cite>).
      </li>
    </ul>
    <p>
      The lawsuit describes both reactions as anaphylaxis. Griffin did not carry her own epinephrine. She told Allergic
      Living that the crew checked on her and said an EpiPen was on board, but no doctor was called and she received no
      treatment during the flight. EMTs met the passengers when the plane landed, about five hours after her reaction
      began (<Cite href={SRC.allergicLiving}>Allergic Living</Cite>).
    </p>

    <h2>What does the lawsuit claim?</h2>
    <p>
      The suit claims negligence and liability under the <strong>Montreal Convention</strong>, the treaty that governs
      airline liability for injuries on international flights. It alleges that flight attendants gave mistaken
      assurances that the meal had no nuts, and that Alaska did not coordinate allergen information with its caterers,
      so crew may not have had accurate ingredient details. It seeks unspecified damages for physical injuries, medical
      costs and emotional distress (<Cite href={SRC.allergicLiving}>Allergic Living</Cite>,{' '}
      <Cite href={SRC.komo}>KOMO News</Cite>, <Cite href={SRC.kiro7}>KIRO 7</Cite>).
    </p>

    <h2>What is Alaska Airlines' food allergy policy?</h2>
    <p>
      Alaska does not serve peanuts in its snack service, but its menu includes tree nuts. TheTravel notes, for example,
      a sandwich made with cashew and oat butter that is served on longer flights
      (<Cite href={SRC.theTravel}>TheTravel</Cite>). On its own special-services page, Alaska says it is{' '}
      <strong>&ldquo;unable to guarantee a nut- or allergen-free flight&rdquo;</strong>, that some First Class meals and
      meals for purchase in the main cabin &ldquo;may contain nuts&rdquo;, and that travelers with nut allergies are
      encouraged to bring their own food. You can tell the gate agent if you want to pre-board to clean your seating
      area (<Cite href={SRC.alaskaPolicy}>Alaska Airlines</Cite>).
    </p>

    <h2>Is this the only recent in-flight meal case?</h2>
    <p>
      No. In the same report, Allergic Living lists two other incidents from July 2026: passengers who reacted to a
      carrot hummus containing cashew on American Airlines after being told it had no nuts, and the death of a
      16-year-old after eating a sandwich on Qatar Airways, whose family's lawsuit says they were told it was safe. The
      FDA told Allergic Living that federal allergen labeling rules apply only to prepackaged foods, not to
      restaurant-style airline meals (<Cite href={SRC.allergicLiving}>Allergic Living</Cite>).
    </p>

    <h2>What can travelers with food allergies do before their next flight?</h2>
    <ul>
      <li>
        Treat a crew member's &ldquo;it's nut-free&rdquo; as an answer you can't verify. Meals and dressings come from
        caterers and can change. Allergic Living's advice is to skip airline meals and bring your own food.
      </li>
      <li>If you do eat on board, prefer sealed, prepackaged items with a printed ingredient label.</li>
      <li>Add your allergy to your booking, tell the gate agent and crew, and ask to pre-board to wipe down your seat.</li>
      <li>
        Carry your own prescribed epinephrine in the cabin, and tell the crew where it is. See our guides to{' '}
        <Link to="/destinations/flying-with-epipens-north-america/">flying with EpiPens in North America</Link> and{' '}
        <Link to="/destinations/flying-with-epipens/">flying with EpiPens in Europe</Link>.
      </li>
      <li>
        On international trips, an{' '}
        <Link to="/allergy-translation-card/">allergy translation card</Link> helps you explain your allergy at
        restaurants and hotels once you land.
      </li>
    </ul>
    <p>
      None of this is medical advice. Talk to your doctor or allergist about a travel plan that fits your allergy. For
      how US airline rules on epinephrine and preboarding are changing, see our explainer on{' '}
      <Link to="/news/airline-food-allergy-policies-2026/">airline food allergy policies in 2026</Link>.
    </p>
  </>
);

export const alaskaAirlinesCashewMealAllergyLawsuit2026: NewsArticle = {
  slug: 'alaska-airlines-cashew-meal-allergy-lawsuit-2026',
  title: 'Two Passengers Sue Alaska Airlines After Reactions to a "Nut-Free" Meal',
  seoTitle: 'Alaska Airlines Sued Over Cashew in "Nut-Free" Meal (2026)',
  description:
    'Two travelers say Alaska Airlines crew called a pasta salad nut-free. Both had severe reactions and are suing. What allergic flyers should know.',
  publishedAt: '2026-12-21',
  updatedAt: '2026-12-21',
  heroImage: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=80',
  heroAlt: 'Airplane wing above the clouds',
  heroCredit: 'Photo: Unsplash',
  keyTakeaways: [
    'On December 10, 2026, two passengers filed a joint federal lawsuit against Alaska Airlines in U.S. District Court in Washington State.',
    'They say crew told them a pasta salad on Flight 355 from Iceland to Seattle (July 20, 2026) had no nuts. The complaint says it contained cashews, cashew oil, or both.',
    'A 12-year-old boy and an adult passenger both had severe reactions. The suit claims negligence and liability under the Montreal Convention. The claims have not been proven in court.',
    'Alaska Airlines said it does not comment on active litigation. Its own policy says it cannot guarantee a nut- or allergen-free flight and encourages nut-allergic travelers to bring their own food.',
    'Practical takeaway: don\'t rely on a verbal "nut-free" answer for an airline meal. Bring your own food, and carry your own epinephrine in the cabin.',
  ],
  faqs: [
    {
      question: 'Why are passengers suing Alaska Airlines over a food allergy?',
      answer:
        'Two passengers say flight attendants told them a pasta salad on a July 2026 flight from Iceland to Seattle had no nuts. The complaint says it contained cashews, cashew oil, or both, and both had severe allergic reactions. They filed a joint federal lawsuit on December 10, 2026. The claims have not been proven in court.',
    },
    {
      question: 'What has Alaska Airlines said about the lawsuit?',
      answer:
        'Alaska Airlines told Allergic Living and KIRO 7 that it does not comment on active litigation.',
    },
    {
      question: 'Does Alaska Airlines serve nuts on board?',
      answer:
        'Alaska does not serve peanuts in its snack service, but some menu items contain tree nuts. Its own policy page says some First Class meals and meals for purchase may contain nuts, and that it cannot guarantee a nut- or allergen-free flight.',
    },
    {
      question: 'Can I pre-board on Alaska Airlines to clean my seat?',
      answer:
        "Yes. Alaska's special-services page says to tell the gate agent if you would like to pre-board to clean your immediate seating area.",
    },
    {
      question: 'Is it safe to eat airline meals with a food allergy?',
      answer:
        "Many allergy advocates advise against relying on airline meals, because they come from caterers and ingredients can change without the crew knowing. Allergic Living recommends bringing your own food. Talk to your doctor or allergist about what's right for you, and always carry your own prescribed epinephrine in the cabin.",
    },
  ],
  sources: [
    { label: 'Allergic Living: "2 Fliers on Suing Alaska Airlines over Reactions to Cashew in Meal" (Dec 13, 2026)', url: SRC.allergicLiving },
    { label: 'KIRO 7: "Alaska Airlines sued after 2 passengers have severe allergic reactions to in-flight meal" (Dec 10, 2026)', url: SRC.kiro7 },
    { label: 'KOMO News: "Lawsuit claims Alaska Airlines served food that triggered passengers\' allergic reactions" (Dec 10, 2026)', url: SRC.komo },
    { label: 'TheTravel: "Alaska Airlines\' \'Peanut-Free\' Menu Still Includes A Cashew Butter Sandwich" (Dec 19, 2026)', url: SRC.theTravel },
    { label: 'Alaska Airlines: special services and allergies', url: SRC.alaskaPolicy },
  ],
  Body,
};
