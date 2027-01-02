import { Link } from 'react-router-dom';
import { MapPin, Heart, ShieldPlus } from 'lucide-react';
import { AFFILIATE_REL, SAFETYWING_REFERRAL_URL, isSafetyWingActive } from '@/constants/affiliates';
import { trackGAEvent } from '@/utils/googleAnalytics';
import { NewsletterSignup } from '@/components/newsletter/NewsletterSignup';
import { WhatsAppChannelLink } from '@/components/newsletter/WhatsAppChannelLink';
import { SupportOffer } from './SupportOffer';
import { trackGAEventOncePerSession, TRANSLATION_CARD_EVENTS } from '@/utils/googleAnalytics';
import { getLanguageNameFromCode } from '../utils/translationService';
import {
  ENGLISH_POPULAR,
  RESTAURANTS_INDEX,
  type CardGuideLink,
  type CardUtmMedium,
  cardNewsletterSource,
  guidesForLanguage,
  withCardUtm,
} from '../utils/cardFollowUp';

interface CardThankYouProps {
  languageCode: string;
  /** utm_medium on the guide links; language landing pages pass 'language_page'. */
  utmMedium?: CardUtmMedium;
}

/**
 * Thank-you block shown under the generator once a card is ready (owner,
 * 2026-12-20). Inline, never a popup, and nothing in it is needed to get the
 * card: the card stays free with no signup. Order is fixed: matched guide,
 * support offer (only after a download), email signup, WhatsApp line.
 */
export function CardThankYou({ languageCode, utmMedium = 'thank_you' }: CardThankYouProps) {
  const guides = guidesForLanguage(languageCode);
  const languageName = getLanguageNameFromCode(languageCode);
  const onGuideClick = () => trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.guideClick);
  // A language is not a destination (Spanish could be Mexico), so the city is
  // offered as an option ("Heading to Madrid?"), never assumed.
  const links: CardGuideLink[] =
    guides?.restaurants ?? (languageCode === 'en' ? ENGLISH_POPULAR : [RESTAURANTS_INDEX]);
  const intro = guides ? `Heading to ${guides.city}?` : 'Traveling soon?';

  const chip = (g: CardGuideLink) => (
    <li key={g.path}>
      <Link
        to={withCardUtm(g.path, languageCode, utmMedium)}
        onClick={onGuideClick}
        className="inline-flex min-h-[44px] items-center rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100 transition-colors"
      >
        {g.label}
      </Link>
    </li>
  );

  return (
    <section
      aria-labelledby="card-thank-you-heading"
      className="mt-8 rounded-xl border border-teal-100 bg-white p-5 sm:p-6 space-y-6"
    >
      <h2 id="card-thank-you-heading" className="flex items-center gap-2 text-xl font-semibold text-teal-900">
        <Heart className="h-5 w-5 text-teal-600" aria-hidden="true" />
        Thanks for using the card. Safe travels!
      </h2>

      {/* a. Restaurant city guides for places where the card's language is spoken */}
      <div>
        <p className="text-base text-foreground mb-3">
          <MapPin className="inline h-4 w-4 mr-1.5 -mt-0.5 text-teal-600" aria-hidden="true" />
          {intro} See restaurants other guests with food allergies rated well.
        </p>
        <ul className="flex flex-wrap gap-2">{links.map(chip)}</ul>
        {guides?.stays && (
          <p className="mt-3 text-sm text-foreground">
            Also:{' '}
            {guides.stays.map((g, i) => (
              <span key={g.path}>
                {i > 0 && ' · '}
                <Link
                  to={withCardUtm(g.path, languageCode, utmMedium)}
                  onClick={onGuideClick}
                  className="text-teal-700 underline underline-offset-2 hover:text-teal-900"
                >
                  {g.label}
                </Link>
              </span>
            ))}
          </p>
        )}
        {links[0] !== RESTAURANTS_INDEX && (
          <p className="mt-2 text-sm text-muted-foreground">
            {guides ? `Going somewhere else that speaks ${languageName}? ` : 'Going somewhere else? '}
            <Link
              to={withCardUtm(RESTAURANTS_INDEX.path, languageCode, utmMedium)}
              onClick={onGuideClick}
              className="underline underline-offset-2 hover:text-primary"
            >
              See all restaurant guides
            </Link>
          </p>
        )}
      </div>

      {/* Support pilot (owner, 2027-01-02): renders nothing until a PDF/PNG was
          handed to the browser, once per session. Placed after the guides so
          the guide links keep the first spot. */}
      <SupportOffer />

      {/* b. Same Kit-connected, double opt-in form as the guides */}
      <NewsletterSignup
        source={cardNewsletterSource(languageCode)}
        onSubscribed={() => trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.newsletterSignup)}
      />

      {/* c. WhatsApp channel line, same component as the guides */}
      <WhatsAppChannelLink placement="allergy_card" className="px-1" />

      {/* d. Travel medical insurance (SafetyWing affiliate, owner 2026-12-20).
          Same wording and partner as the guides' "Plan your trip" box, one quiet
          line; hidden if the referral link is ever emptied. */}
      {isSafetyWingActive() && (
        <p className="text-sm text-muted-foreground px-1">
          <ShieldPlus className="inline h-4 w-4 mr-1.5 -mt-0.5 text-teal-600" aria-hidden="true" />
          Travel medical insurance: an emergency room visit abroad can be expensive, and a known allergy may count as a
          pre-existing condition, so read the policy wording first.{' '}
          <a
            href={SAFETYWING_REFERRAL_URL}
            target="_blank"
            rel={AFFILIATE_REL}
            onClick={() => trackGAEvent('affiliate_click', { partner: 'safetywing', placement: 'allergy-card-thank-you' })}
            className="underline underline-offset-2 hover:text-primary"
          >
            Get a quote from SafetyWing
          </a>
          <span className="block text-xs mt-1">Affiliate link: we may earn a commission, at no extra cost to you.</span>
        </p>
      )}
    </section>
  );
}
