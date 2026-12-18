import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetaManager } from "@/components/MetaManager";
import { allergenLabel, callPlaceReview, formatVisitMonth, type PlaceReviewResult } from "@/utils/placeReviews";

const CONFIRM_ERRORS: Record<string, string> = {
  invalid_token: "This link isn't valid. It may be incomplete.",
  expired: "This confirmation link has expired. You're welcome to send your review again from the guide page.",
};

/**
 * Landing pages for the links in review emails (Edge Function `place-review`).
 * Like the newsletter pages, nothing happens on page load: mail scanners
 * prefetch links, so confirming and moderating need a button click.
 *   /reviews/confirm/?token=   the visitor confirms their email address
 *   /reviews/moderate/?token=  the owner approves or rejects (Hebrew, owner-only)
 */
export default function PlaceReviewAction({ mode }: { mode: "confirm" | "moderate" }) {
  return mode === "confirm" ? <ConfirmReview /> : <ModerateReview />;
}

function ConfirmReview() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const run = async () => {
    setStatus("working");
    const result = await callPlaceReview({ action: "confirm", token });
    if (result.ok) {
      setStatus("done");
    } else {
      setErrorMessage(CONFIRM_ERRORS[result.code ?? ""] ?? "Something went wrong. Please try again in a moment.");
      setStatus("error");
    }
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-xl">
      <MetaManager
        routeKey="/reviews/confirm"
        dynamicData={{
          title: "Confirm your review | Allergy-Free Travel",
          description: "Confirm the review you wrote on Allergy-Free Travel.",
          robots: "noindex, nofollow",
        }}
      />
      <h1 className="font-display text-3xl font-bold mb-4">Confirm your review</h1>
      {status === "done" ? (
        <p className="flex items-start gap-2" role="status">
          <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0 text-teal-600" aria-hidden="true" />
          <span>
            Thank you, your review is confirmed. We read every review before it appears on the site, so it will show
            on the guide page once it's approved.
          </span>
        </p>
      ) : !token ? (
        <p className="flex items-start gap-2 text-red-600" role="alert">
          <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{CONFIRM_ERRORS.invalid_token}</span>
        </p>
      ) : (
        <>
          <p className="mb-6 text-muted-foreground">
            One last step: confirm that you wrote this review, so other travelers know it comes from a real person.
          </p>
          <Button onClick={run} disabled={status === "working"}>
            {status === "working" && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
            Confirm my review
          </Button>
          {status === "error" && (
            <p className="flex items-start gap-2 text-red-600 mt-4" role="alert">
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </p>
          )}
        </>
      )}
      <p className="mt-10 text-sm">
        <Link to="/" className="text-teal-700 underline hover:text-teal-900">
          Back to Allergy-Free Travel
        </Link>
      </p>
    </div>
  );
}

const STATUS_HE: Record<string, string> = {
  pending_email: "הגולש עוד לא אישר את המייל שלו",
  pending_review: "ממתינה לאישור שלך",
  approved: "מאושרת ומופיעה באתר",
  rejected: "נדחתה ולא מופיעה באתר",
};

function ModerateReview() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [loading, setLoading] = useState(true);
  const [review, setReview] = useState<PlaceReviewResult["review"] | null>(null);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError("הקישור לא תקין.");
      return;
    }
    // Reading only: the preview changes nothing.
    callPlaceReview({ action: "preview", token }).then((r) => {
      if (r.ok && r.review) setReview(r.review);
      else setError(r.code === "invalid_token" ? "הקישור לא תקין." : "לא הצלחתי לטעון את הביקורת. נסה שוב בעוד רגע.");
      setLoading(false);
    });
  }, [token]);

  const decide = async (decision: "approve" | "reject") => {
    setWorking(true);
    setError("");
    const r = await callPlaceReview({ action: "moderate", token, decision });
    if (r.ok && r.status && review) setReview({ ...review, status: r.status });
    else setError(r.code === "not_confirmed" ? STATUS_HE.pending_email : "משהו השתבש. נסה שוב בעוד רגע.");
    setWorking(false);
  };

  return (
    <div className="container mx-auto px-4 py-16 max-w-xl" dir="rtl">
      <MetaManager
        routeKey="/reviews/moderate"
        dynamicData={{
          title: "Review moderation | Allergy-Free Travel",
          description: "Owner-only review moderation page.",
          robots: "noindex, nofollow",
        }}
      />
      <h1 className="font-display text-3xl font-bold mb-4">אישור ביקורת של גולש</h1>
      {loading ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> טוען…
        </p>
      ) : review ? (
        <div className="space-y-4">
          <p className="text-sm">
            <span className="text-muted-foreground">סטטוס: </span>
            <strong>{STATUS_HE[review.status] ?? review.status}</strong>
          </p>
          <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">{review.placeType === "hotel" ? "מלון" : "מסעדה"}</dt>
            <dd>
              {review.placeName ?? "(כבר לא מופיע באתר)"}
              {review.sourcePage && (
                <>
                  {" · "}
                  <Link to={`${review.sourcePage}/`} className="underline">לעמוד המדריך</Link>
                </>
              )}
            </dd>
            <dt className="text-muted-foreground">שם לתצוגה</dt>
            <dd>{review.authorName}</dd>
            <dt className="text-muted-foreground">אלרגנים</dt>
            <dd>{review.allergens.map(allergenLabel).join(", ")}</dd>
            <dt className="text-muted-foreground">חודש הביקור</dt>
            <dd>{formatVisitMonth(review.visitMonth) || "לא צוין"}</dd>
            <dt className="text-muted-foreground">טיפול באלרגיה</dt>
            <dd>{review.rating}/5</dd>
            <dt className="text-muted-foreground">יחזור</dt>
            <dd>{review.wouldReturn === null ? "לא ענה" : review.wouldReturn ? "כן" : "לא"}</dd>
          </dl>
          <p className="whitespace-pre-line rounded-lg bg-slate-50 p-4 text-sm leading-relaxed" dir="auto">
            {review.body}
          </p>
          {review.status !== "pending_email" && (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => decide("approve")} disabled={working || review.status === "approved"}>
                {working && <Loader2 className="h-4 w-4 ml-2 animate-spin" aria-hidden="true" />}
                לאשר ולפרסם
              </Button>
              <Button variant="outline" onClick={() => decide("reject")} disabled={working || review.status === "rejected"}>
                לדחות
              </Button>
            </div>
          )}
          {error && (
            <p className="flex items-start gap-2 text-red-600" role="alert">
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}
        </div>
      ) : (
        <p className="flex items-start gap-2 text-red-600" role="alert">
          <AlertCircle className="h-5 w-5 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
