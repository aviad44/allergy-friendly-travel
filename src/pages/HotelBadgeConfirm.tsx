import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetaManager } from "@/components/MetaManager";
import { LEVEL_NAMES, badgeEmbedCode, callHotelBadge } from "@/lib/hotelBadge";

const ERRORS: Record<string, string> = {
  invalid_token: "This link isn't valid. It may be incomplete.",
  expired: "This confirmation link has expired. Please fill in the questionnaire again.",
};

interface Result {
  status: string;
  level: number;
  score: number;
  badge_slug: string | null;
}

/**
 * Landing page for the confirmation link in the badge email. Requires a click,
 * like the newsletter pages: mail scanners prefetch links and must not
 * confirm anything on their own.
 */
export default function HotelBadgeConfirm() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [state, setState] = useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);

  const run = async () => {
    setState("working");
    const r = await callHotelBadge({ action: "confirm", token });
    if (r.ok) {
      setResult({
        status: String(r.status ?? ""),
        level: Number(r.level ?? 0),
        score: Number(r.score ?? 0),
        badge_slug: (r.badge_slug as string | null) ?? null,
      });
      setState("done");
    } else {
      setError(ERRORS[r.code ?? ""] ?? "Something went wrong. Please try again in a moment.");
      setState("error");
    }
  };

  const embed = result?.badge_slug ? badgeEmbedCode(result.badge_slug, result.level) : "";

  return (
    <div className="container mx-auto px-4 py-16 max-w-2xl">
      <MetaManager
        routeKey="/get-the-badge/confirm"
        dynamicData={{ title: "Confirm your badge application | Allergy-Free Travel", robots: "noindex, nofollow" }}
      />
      <h1 className="text-3xl font-bold mb-4">Confirm your badge application</h1>

      {state !== "done" && (
        <>
          <p className="mb-6 text-muted-foreground">Click below to confirm your answers and see your result.</p>
          <Button onClick={run} disabled={state === "working" || !token}>
            {state === "working" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Confirm my answers
          </Button>
          {state === "error" && (
            <p className="mt-4 flex items-center gap-2 text-sm text-red-700" role="alert">
              <AlertCircle className="h-4 w-4" aria-hidden="true" /> {error}{" "}
              {error === ERRORS.expired && <Link to="/get-the-badge/" className="underline">Start again</Link>}
            </p>
          )}
        </>
      )}

      {state === "done" && result && (
        <div className="space-y-4" role="status">
          <p className="flex items-center gap-2 text-lg">
            <CheckCircle2 className="h-6 w-6 text-teal-600" aria-hidden="true" /> Confirmed. Your score is {result.score} out of 100.
          </p>

          {result.status === "issued" && result.badge_slug && (
            <>
              <p>
                Your hotel qualifies for the <strong>{LEVEL_NAMES[result.level]}</strong> badge, valid for 12 months.
                Add this code to your website to show it:
              </p>
              <img src={`/badges/${result.badge_slug}.svg`} alt={LEVEL_NAMES[result.level]} width={160} height={160} />
              <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-4 text-xs">{embed}</pre>
              <Button
                variant="outline"
                onClick={() => {
                  navigator.clipboard?.writeText(embed).then(() => setCopied(true));
                }}
              >
                {copied ? "Copied" : "Copy the code"}
              </Button>
              <p className="text-sm text-muted-foreground">
                Your hotel now appears on our <Link to="/verified/" className="underline">allergy-friendly hotels page</Link>.
              </p>
            </>
          )}

          {result.status === "awaiting_review" && (
            <p>
              Your answers qualify for the <strong>{LEVEL_NAMES[result.level]}</strong> level. We review this level by
              hand and will email you once the badge is ready.
            </p>
          )}

          {result.status === "no_badge" && (
            <p>
              Your hotel doesn't qualify for a badge yet: the first level needs a score of 50. Your answers still help
              us describe your hotel accurately, and you're welcome to apply again once your practices change.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
