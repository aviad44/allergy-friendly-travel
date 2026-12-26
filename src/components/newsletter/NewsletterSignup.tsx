import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import { NEWSLETTER_ENABLED } from "@/constants/newsletter";
import { EmailSignupForm } from "@/components/newsletter/EmailSignupForm";
import { trackEmailSignup } from "@/utils/googleAnalytics";

interface NewsletterSignupProps {
  /** Which placement this is ('footer', 'article', ...), stored with the subscriber. */
  source: string;
  variant?: "compact" | "card";
  /** Called once the server accepted the signup (confirmation email sent). */
  onSubscribed?: () => void;
}

export function NewsletterSignup({ source, variant = "card", onSubscribed }: NewsletterSignupProps) {
  if (!NEWSLETTER_ENABLED) return null;

  return (
    <EmailSignupForm
      source={source}
      className={variant === "card" ? "rounded-xl border border-teal-100 bg-teal-50/60 p-6" : ""}
      buttonLabel="Subscribe"
      submittingLabel="Subscribing…"
      onSubscribed={() => {
        trackEmailSignup(source);
        onSubscribed?.();
      }}
      doneMessage={
        <>
          Almost done &mdash; we've emailed you a confirmation link. Click it to finish
          subscribing. (Check your spam folder if it doesn't arrive in a few minutes.)
        </>
      }
      intro={
        <>
          <h3 className={variant === "card" ? "text-lg font-semibold text-teal-900 mb-1" : "text-base font-semibold mb-2"}>
            <Mail className="inline h-4 w-4 mr-2 -mt-0.5" aria-hidden="true" />
            Get allergy-friendly travel guides by email
          </h3>
          <p className="text-sm text-muted-foreground mb-3">
            New hotel and restaurant guides backed by real traveler evidence. No spam,
            unsubscribe anytime.
          </p>
        </>
      }
      privacy={
        <>
          We'll email you a link to confirm. See our{" "}
          <Link to="/privacy/" className="underline hover:text-primary">
            Privacy Policy
          </Link>
          .
        </>
      }
    />
  );
}
