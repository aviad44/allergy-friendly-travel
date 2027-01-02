import { useEffect, useRef, useState } from 'react';
import { HandHeart } from 'lucide-react';
import {
  SUPPORT_OFFER_AMOUNT_LABEL,
  isSupportOfferActive,
  isSupportOfferLive,
  supportOfferHref,
} from '@/constants/supportOffer';
import { CARD_DOWNLOADED_EVENT, claimSupportOfferForSession } from '@/utils/cardDownloadSignal';
import { SUPPORT_OFFER_EVENTS, trackGAEventOncePerSession } from '@/utils/googleAnalytics';

/**
 * Voluntary one-time support offer (owner, 2027-01-02 pilot). Lives inside
 * CardThankYou and stays hidden until a card file was actually handed to the
 * browser (PDF or PNG). Inline, never a popup, never blocks the card, at
 * most once per session. "Support" / "contribution", never "donation": the
 * site is not a charity and promises no tax benefit.
 */
export function SupportOffer() {
  const [visible, setVisible] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const active = isSupportOfferActive();

  useEffect(() => {
    if (!active) return;
    const onDownloaded = () => {
      setVisible((already) => already || claimSupportOfferForSession());
    };
    window.addEventListener(CARD_DOWNLOADED_EVENT, onDownloaded);
    return () => window.removeEventListener(CARD_DOWNLOADED_EVENT, onDownloaded);
  }, [active]);

  // support_offer_view: real exposure (half the box on screen), not a render.
  useEffect(() => {
    const el = boxRef.current;
    if (!visible || !el) return;
    if (typeof IntersectionObserver === 'undefined') {
      trackGAEventOncePerSession(SUPPORT_OFFER_EVENTS.view);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackGAEventOncePerSession(SUPPORT_OFFER_EVENTS.view);
          io.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  if (!active || !visible) return null;

  const live = isSupportOfferLive();
  const href = supportOfferHref();
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    trackGAEventOncePerSession(SUPPORT_OFFER_EVENTS.click);
    if (!href) e.preventDefault();
  };

  return (
    <div
      ref={boxRef}
      role="region"
      aria-labelledby="support-offer-heading"
      className="rounded-lg border border-amber-200 bg-amber-50/60 p-4 sm:p-5"
    >
      <h3 id="support-offer-heading" className="flex items-center gap-2 text-lg font-semibold text-teal-900">
        <HandHeart className="h-5 w-5 text-teal-600" aria-hidden="true" />
        Did this allergy card help you?
      </h3>
      <p className="mt-2 text-sm text-foreground">
        Allergy Free Travel is an independent project built by a parent of a child with food allergies.
      </p>
      <p className="mt-2 text-sm text-foreground">
        If you found this tool useful, a one-time {SUPPORT_OFFER_AMOUNT_LABEL} contribution helps keep it free and
        supports the development of more resources for travellers with food allergies.
      </p>
      <a
        href={href || '#'}
        target={href ? '_blank' : undefined}
        rel="noopener noreferrer"
        onClick={onClick}
        className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors sm:w-auto"
      >
        Support the project · {SUPPORT_OFFER_AMOUNT_LABEL}
      </a>
      <p className="mt-2 text-xs text-muted-foreground">Optional. Your allergy card is always free.</p>
      {!live && (
        <p className="mt-2 text-xs font-medium text-amber-800">
          {href ? 'Preview only: PayPal sandbox, no real money.' : 'Preview only: the payment link is not connected yet.'}
        </p>
      )}
    </div>
  );
}
