import { useId, useState, type ReactNode } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { callNewsletter } from "@/utils/newsletter";
import { signupContext, type GuideTopic } from "@/utils/audienceContext";

interface EmailSignupFormProps {
  /** Which placement this is, stored with the subscriber and used for the Kit tag. */
  source: string;
  buttonLabel: string;
  submittingLabel: string;
  /** Shown instead of the form once the server accepted the signup. */
  doneMessage: ReactNode;
  /** Heading and text above the form; hidden once the signup is done. */
  intro: ReactNode;
  /** Small print under the form. */
  privacy: ReactNode;
  className?: string;
  /** Called once the server accepted the signup (confirmation email sent). */
  onSubscribed?: (optedIn: boolean) => void;
  /**
   * Label of an optional, unticked box under the field (gluten-free hotels
   * pack, 2026-12-29: the weekly newsletter is asked for separately). Sent as
   * `newsletter_opt_in`. No box when left out.
   */
  optInLabel?: ReactNode;
  /**
   * What the form's page is about when no guide sets it (the gluten-free pack
   * offer: "gluten"). Describes the page, not the visitor.
   */
  topic?: GuideTopic;
}

function audienceFields(topic?: GuideTopic) {
  const ctx = signupContext(typeof window !== "undefined" ? window.location.pathname : "");
  return topic && topic !== "general" ? { ...ctx, signup_topic: topic } : ctx;
}

const ERROR_MESSAGES: Record<string, string> = {
  invalid_email: "That doesn't look like a valid email address.",
  try_later: "We're getting a lot of signups right now. Please try again in a little while.",
  not_configured: "Newsletter signup isn't available yet. Please check back soon.",
  send_failed: "We couldn't send the confirmation email. Please try again in a moment.",
};

/** One email field with a honeypot, shared by the newsletter box and the trip pack offer. */
export function EmailSignupForm({
  source, buttonLabel, submittingLabel, doneMessage, intro, privacy, className, onSubscribed, optInLabel, topic,
}: EmailSignupFormProps) {
  const [email, setEmail] = useState("");
  // Honeypot: hidden from people, tempting to bots. Anything in here => the
  // server silently discards the signup.
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [optIn, setOptIn] = useState(false);
  const inputId = useId();
  const optInId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === "submitting") return;
    setError(null);
    setStatus("submitting");
    const result = await callNewsletter({
      action: "subscribe",
      email,
      source,
      website,
      ...(optInLabel ? { newsletter_opt_in: optIn } : {}),
      // Audience plan (2027-01-01): page, destination, topic and landing
      // campaign, for Kit tags. The server keeps the topic only while the
      // KIT_TOPIC_TAGS switch is on (docs/audience-data-plan.md).
      ...audienceFields(topic),
    });
    if (result.ok) {
      setStatus("done");
      onSubscribed?.(optInLabel ? optIn : true);
      return;
    }
    setStatus("idle");
    setError(ERROR_MESSAGES[result.code ?? ""] ?? "Something went wrong. Please try again.");
  };

  if (status === "done") {
    return (
      <div className={className} role="status">
        <p className="flex items-start gap-2 text-sm text-foreground">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-600" aria-hidden="true" />
          <span>{doneMessage}</span>
        </p>
      </div>
    );
  }

  return (
    <div className={className}>
      {intro}
      <form onSubmit={handleSubmit} noValidate className="flex flex-col sm:flex-row gap-2">
        <label htmlFor={inputId} className="sr-only">
          Email address
        </label>
        <Input
          id={inputId}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={status === "submitting"}
          className="bg-white"
        />
        {/* Honeypot — keep out of the accessibility tree and tab order. */}
        <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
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
        <Button type="submit" disabled={status === "submitting"} className="shrink-0">
          {status === "submitting" ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
              {submittingLabel}
            </>
          ) : (
            buttonLabel
          )}
        </Button>
      </form>
      {optInLabel && (
        <div className="flex items-start gap-2 mt-3">
          <input
            id={optInId}
            type="checkbox"
            checked={optIn}
            onChange={(e) => setOptIn(e.target.checked)}
            disabled={status === "submitting"}
            className="mt-1 h-4 w-4 shrink-0 accent-teal-700"
          />
          <label htmlFor={optInId} className="text-sm text-foreground">
            {optInLabel}
          </label>
        </div>
      )}
      {error && (
        <p className="text-sm text-red-600 mt-2" role="alert">
          {error}
        </p>
      )}
      <p className="text-xs text-muted-foreground mt-2">{privacy}</p>
    </div>
  );
}
