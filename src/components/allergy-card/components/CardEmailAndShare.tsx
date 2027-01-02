import { useState } from 'react';
import { Loader2, Mail, CheckCircle2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { callNewsletter } from '@/utils/newsletter';
import { NEWSLETTER_ENABLED } from '@/constants/newsletter';
import { trackGAEventOncePerSession, TRANSLATION_CARD_EVENTS } from '@/utils/googleAnalytics';
import { getLandingCampaign } from '@/utils/audienceContext';
import { CARD_PAGE_URL, cardNewsletterSource, primaryGuidePath } from '../utils/cardFollowUp';

interface CardEmailAndShareProps {
  languageCode: string;
  selectedAllergies: string[];
  translatedCard: string | null;
}

const ERROR_MESSAGES: Record<string, string> = {
  invalid_email: "That doesn't look like a valid email address.",
  invalid_card: 'Your card is still being prepared. Please try again in a moment.',
  try_later: 'We just sent a card to this address, or we are very busy. Please try again in a few minutes.',
  not_configured: "Emailing cards isn't available right now. Your download buttons still work.",
  send_failed: "We couldn't send the email. Please try again in a moment.",
};

/**
 * Sits right under the download buttons (owner, 2026-12-20):
 *  - "Send this to another allergy traveler": the device share sheet, or the
 *    page link copied when there is none.
 *  - "Email me a copy so I don't lose it": optional. Never blocks or replaces
 *    the free downloads above it.
 */
export function CardEmailAndShare({ languageCode, selectedAllergies, translatedCard }: CardEmailAndShareProps) {
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState(''); // honeypot, see NewsletterSignup
  // Unticked by default: ticking it only changes the card email, which then
  // opens with a clear "confirm your subscription" button. Still double
  // opt-in: nobody is added until they click that link (2026-12-26).
  const [wantsGuides, setWantsGuides] = useState(false);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  const handleShare = async () => {
    const shareData = {
      title: 'Free allergy translation card',
      text: 'Make a free allergy translation card in 28 languages to show at restaurants abroad:',
      url: CARD_PAGE_URL,
    };
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share(shareData);
        trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.shared);
        return;
      } catch (e) {
        // The visitor closed the share sheet: that's a choice, not an error.
        if (e instanceof DOMException && e.name === 'AbortError') return;
        // Any other failure: fall back to copying the link below.
      }
    }
    try {
      await navigator.clipboard.writeText(CARD_PAGE_URL);
      toast.success('Link copied. Paste it to a friend who travels with allergies.');
      trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.shared);
    } catch {
      toast.error(`Couldn't copy the link. Share this address: ${CARD_PAGE_URL}`);
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    setError(null);
    setStatus('sending');
    const result = await callNewsletter({
      action: 'email_card',
      email,
      website,
      source: cardNewsletterSource(languageCode),
      language: languageCode,
      allergies: selectedAllergies,
      translated_text: translatedCard,
      guide_path: primaryGuidePath(languageCode),
      newsletter_opt_in: wantsGuides,
      // Audience plan (2027-01-01): page and landing campaign only. The card's
      // allergies above are used for the email and never become a Kit tag.
      signup_page: typeof window !== 'undefined' ? window.location.pathname.slice(0, 120) : null,
      signup_campaign: getLandingCampaign(),
    });
    if (result.ok) {
      setStatus('sent');
      trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.emailCardSubmitted, { newsletter_opt_in: wantsGuides });
      return;
    }
    setStatus('idle');
    setError(ERROR_MESSAGES[result.code ?? ''] ?? 'Something went wrong. Please try again.');
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4 space-y-4">
      <Button
        type="button"
        variant="outline"
        onClick={handleShare}
        className="w-full h-auto min-h-[44px] whitespace-normal py-2 gap-2 border-teal-300 text-teal-800 hover:bg-teal-50"
      >
        <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        Send this to another allergy traveler
      </Button>

      {NEWSLETTER_ENABLED && (
        <div>
          {status === 'sent' ? (
            <p className="flex items-start gap-2 text-sm text-foreground" role="status">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-600" aria-hidden="true" />
              <span>
                {wantsGuides
                  ? "Sent! Your card is on its way. To get the travel guides, click the confirm button at the top of that email. (Check your spam folder if it doesn't arrive in a few minutes.)"
                  : "Sent! Your card is on its way to your inbox. (Check your spam folder if it doesn't arrive in a few minutes.)"}
              </span>
            </p>
          ) : (
            <form onSubmit={handleEmail} noValidate>
              <label htmlFor="email-my-card" className="block text-sm font-medium text-foreground mb-2">
                <Mail className="inline h-4 w-4 mr-1.5 -mt-0.5 text-teal-600" aria-hidden="true" />
                Email me a copy so I don't lose it
                <span className="font-normal text-muted-foreground"> (optional)</span>
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  id="email-my-card"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={status === 'sending'}
                  className="bg-white min-h-[44px]"
                />
                {/* Honeypot: keep out of the accessibility tree and tab order. */}
                <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
                  <label>
                    Leave this field empty
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                    />
                  </label>
                </div>
                <Button
                  type="submit"
                  disabled={status === 'sending' || !translatedCard}
                  className="shrink-0 min-h-[44px] bg-teal-600 hover:bg-teal-700"
                >
                  {status === 'sending' ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    'Send'
                  )}
                </Button>
              </div>
              {error && (
                <p className="text-sm text-red-600 mt-2" role="alert">
                  {error}
                </p>
              )}
              {/* Bigger, clearer opt-in (owner, 2026-12-28). Still unticked by
                  default: nobody joins unless they tick it and click the email link. */}
              <label className="flex items-start gap-3 mt-3 rounded-lg border-2 border-teal-200 bg-teal-50/70 p-3 sm:p-4 text-foreground cursor-pointer has-[:checked]:border-teal-500">
                <input
                  type="checkbox"
                  checked={wantsGuides}
                  onChange={(e) => setWantsGuides(e.target.checked)}
                  disabled={status === 'sending'}
                  className="mt-0.5 h-6 w-6 shrink-0 accent-teal-600"
                />
                <span>
                  <span className="block font-semibold text-teal-900">
                    Also send me new allergy-friendly travel guides
                  </span>
                  <span className="block text-sm text-muted-foreground mt-0.5">
                    About once a week. Unsubscribe anytime.
                  </span>
                </span>
              </label>
              <p className="text-xs text-muted-foreground mt-2">
                {wantsGuides
                  ? "We'll email you the card with a button to confirm your subscription. You're only added if you click it, and you can unsubscribe anytime."
                  : "We'll email you the card. Tick the box above if you'd also like our travel guides."}
              </p>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
