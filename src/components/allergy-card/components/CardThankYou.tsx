import { Link } from 'react-router-dom';
import { MapPin, Heart } from 'lucide-react';
import { NewsletterSignup } from '@/components/newsletter/NewsletterSignup';
import { WhatsAppChannelLink } from '@/components/newsletter/WhatsAppChannelLink';
import { trackGAEventOncePerSession, TRANSLATION_CARD_EVENTS } from '@/utils/googleAnalytics';
import { getLanguageNameFromCode } from '../utils/translationService';
import {
  DESTINATIONS_INDEX,
  cardNewsletterSource,
  guidesForLanguage,
  withCardUtm,
} from '../utils/cardFollowUp';

interface CardThankYouProps {
  languageCode: string;
}

/**
 * Thank-you block shown under the generator once a card is ready (owner,
 * 2026-12-20). Inline, never a popup, and nothing in it is needed to get the
 * card: the card stays free with no signup. Order is fixed: matched guide,
 * email signup, WhatsApp line.
 */
export function CardThankYou({ languageCode }: CardThankYouProps) {
  const guides = guidesForLanguage(languageCode);
  const links = guides.length > 0 ? guides : [DESTINATIONS_INDEX];
  const languageName = getLanguageNameFromCode(languageCode);
  const onGuideClick = () => trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.guideClick);

  return (
    <section
      aria-labelledby="card-thank-you-heading"
      className="mt-8 rounded-xl border border-teal-100 bg-white p-5 sm:p-6 space-y-6"
    >
      <h2 id="card-thank-you-heading" className="flex items-center gap-2 text-xl font-semibold text-teal-900">
        <Heart className="h-5 w-5 text-teal-600" aria-hidden="true" />
        Thanks for using the card. Safe travels!
      </h2>

      {/* a. Destination guide matched to the card's language */}
      <div>
        <p className="text-base text-foreground mb-3">
          <MapPin className="inline h-4 w-4 mr-1.5 -mt-0.5 text-teal-600" aria-hidden="true" />
          Traveling soon? See hotels and restaurants other guests with food allergies rated well.
        </p>
        <ul className="flex flex-wrap gap-2">
          {links.map((g) => (
            <li key={g.path}>
              <Link
                to={withCardUtm(g.path, languageCode)}
                onClick={onGuideClick}
                className="inline-flex min-h-[44px] items-center rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100 transition-colors"
              >
                {g.label}
              </Link>
            </li>
          ))}
        </ul>
        {guides.length > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            Going somewhere else that speaks {languageName}?{' '}
            <Link
              to={withCardUtm(DESTINATIONS_INDEX.path, languageCode)}
              onClick={onGuideClick}
              className="underline underline-offset-2 hover:text-primary"
            >
              See all destinations
            </Link>
          </p>
        )}
      </div>

      {/* b. Same Kit-connected, double opt-in form as the guides */}
      <NewsletterSignup
        source={cardNewsletterSource(languageCode)}
        onSubscribed={() => trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.newsletterSignup)}
      />

      {/* c. WhatsApp channel line, same component as the guides */}
      <WhatsAppChannelLink placement="allergy_card" className="px-1" />
    </section>
  );
}
