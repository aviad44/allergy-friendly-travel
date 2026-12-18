import { useId, useState, type FormEvent } from "react";
import { useLocation } from "react-router-dom";
import { Link } from "react-router-dom";
import { Star, Loader2, CheckCircle2, AlertCircle, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  REVIEW_ALLERGENS,
  allergenLabel,
  callPlaceReview,
  formatVisitMonth,
  type PlaceReview,
  type PlaceType,
} from "@/utils/placeReviews";

const SUBMIT_ERRORS: Record<string, string> = {
  invalid_name: "Please enter a name to show with your review (no links or email addresses).",
  invalid_email: "Please enter a valid email address. We only use it to confirm your review.",
  invalid_allergens: "Please pick at least one allergy.",
  invalid_month: "Please pick a month that isn't in the future.",
  invalid_rating: "Please rate how well they handled your allergy.",
  too_short: "Please write at least 30 characters about your experience.",
  too_many_links: "Please leave out links. Reviews with several links can't be published.",
  already_reviewed: "You've already sent a review for this place from this email address.",
  try_later: "We're getting a lot of reviews right now. Please try again in an hour.",
  invalid_place: "This place can't take reviews right now.",
};

const GENERIC_ERROR = "Something went wrong. Please try again in a moment.";

interface PlaceReviewsProps {
  placeType: PlaceType;
  placeId: string;
  placeName: string;
  reviews: PlaceReview[];
}

const Stars = ({ value, label }: { value: number; label: string }) => (
  <span className="inline-flex items-center gap-0.5" role="img" aria-label={label}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Star
        key={n}
        className={`h-3.5 w-3.5 ${n <= value ? "fill-amber-400 text-amber-400" : "text-gray-300"}`}
        aria-hidden="true"
      />
    ))}
  </span>
);

const ReviewItem = ({ review }: { review: PlaceReview }) => {
  const month = formatVisitMonth(review.visit_month);
  return (
    <li className="rounded-lg bg-teal-50/60 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-semibold text-gray-900">{review.author_name}</span>
        {month && <span className="text-xs text-muted-foreground">visited {month}</span>}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-700">
        <span className="inline-flex items-center gap-1">
          Allergy handling: <Stars value={review.rating} label={`${review.rating} out of 5`} />
        </span>
        {review.would_return !== null && (
          <span>{review.would_return ? "Would go back" : "Wouldn't go back"}</span>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        {review.allergens.map((a) => (
          <span key={a} className="rounded-full bg-white px-2 py-0.5 text-xs text-teal-800 border border-teal-100">
            {allergenLabel(a)}
          </span>
        ))}
      </div>
      <p className="mt-2 whitespace-pre-line text-gray-800" dir="auto">{review.body}</p>
    </li>
  );
};

const thisMonth = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const ReviewFormInline = ({
  placeType,
  placeId,
  placeName,
  onCancel,
}: {
  placeType: PlaceType;
  placeId: string;
  placeName: string;
  onCancel: () => void;
}) => {
  const formId = useId();
  const { pathname } = useLocation();
  const [authorName, setAuthorName] = useState("");
  const [email, setEmail] = useState("");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [visitMonth, setVisitMonth] = useState("");
  const [rating, setRating] = useState(0);
  const [wouldReturn, setWouldReturn] = useState<"yes" | "no" | "">("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const toggleAllergen = (value: string, checked: boolean) =>
    setAllergens((prev) => (checked ? [...new Set([...prev, value])] : prev.filter((a) => a !== value)));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (allergens.length === 0) {
      setErrorMessage(SUBMIT_ERRORS.invalid_allergens);
      setStatus("error");
      return;
    }
    if (rating === 0) {
      setErrorMessage(SUBMIT_ERRORS.invalid_rating);
      setStatus("error");
      return;
    }
    if (body.trim().length < 30) {
      setErrorMessage(SUBMIT_ERRORS.too_short);
      setStatus("error");
      return;
    }
    setStatus("working");
    const result = await callPlaceReview({
      action: "submit",
      placeType,
      placeId,
      authorName,
      email,
      allergens,
      visitMonth,
      rating,
      wouldReturn: wouldReturn === "" ? null : wouldReturn === "yes",
      body,
      sourcePage: pathname.replace(/\/+$/, ""),
      website,
    });
    if (result.ok) {
      setStatus("done");
    } else {
      setErrorMessage(SUBMIT_ERRORS[result.code ?? ""] ?? GENERIC_ERROR);
      setStatus("error");
    }
  };

  if (status === "done") {
    return (
      <p className="flex items-start gap-2 rounded-lg bg-teal-50 p-3 text-sm text-teal-900" role="status">
        <CheckCircle2 className="h-5 w-5 mt-0.5 shrink-0 text-teal-600" aria-hidden="true" />
        <span>
          Thank you. We've emailed you a link to confirm your review. After you confirm, we read it and it appears
          here once it's approved.
        </span>
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-teal-100 bg-white p-4 text-sm" noValidate>
      <p className="font-semibold text-gray-900">Your experience at {placeName}</p>

      <fieldset>
        <legend className="mb-2 font-medium">Which allergies were you managing?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {REVIEW_ALLERGENS.map((a) => {
            const id = `${formId}-allergen-${a.value}`;
            return (
              <div key={a.value} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  checked={allergens.includes(a.value)}
                  onCheckedChange={(c) => toggleAllergen(a.value, c === true)}
                />
                <Label htmlFor={id} className="font-normal">{a.label}</Label>
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-medium">How well did they handle your allergy?</legend>
        <div className="flex items-center gap-1" role="radiogroup" aria-label="Allergy handling, 1 to 5 stars">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} out of 5`}
              onClick={() => setRating(n)}
              className="p-1"
            >
              <Star className={`h-6 w-6 ${n <= rating ? "fill-amber-400 text-amber-400" : "text-gray-300"}`} aria-hidden="true" />
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-medium">Would you go back?</legend>
        <div className="flex gap-4">
          {(["yes", "no"] as const).map((v) => (
            <label key={v} className="flex items-center gap-2">
              <input
                type="radio"
                name={`${formId}-return`}
                value={v}
                checked={wouldReturn === v}
                onChange={() => setWouldReturn(v)}
              />
              {v === "yes" ? "Yes" : "No"}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="space-y-1">
        <Label htmlFor={`${formId}-body`}>What happened? How did the staff or kitchen handle it?</Label>
        <Textarea
          id={`${formId}-body`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={2000}
          rows={5}
          dir="auto"
          placeholder="For example: who you spoke to, what they did to keep your food safe, anything you'd tell another traveler."
        />
        <p className="text-xs text-muted-foreground">{body.trim().length}/2000, at least 30 characters</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${formId}-month`}>When did you visit? (optional)</Label>
          <Input
            id={`${formId}-month`}
            type="month"
            value={visitMonth}
            max={thisMonth()}
            onChange={(e) => setVisitMonth(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${formId}-name`}>Name to show with your review</Label>
          <Input
            id={`${formId}-name`}
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            maxLength={40}
            autoComplete="given-name"
            placeholder="For example: Dana, celiac traveler"
            required
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`${formId}-email`}>Email</Label>
        <Input
          id={`${formId}-email`}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
        <p className="text-xs text-muted-foreground">
          We'll email you a link to confirm. Your email is never shown and isn't added to any mailing list.
        </p>
      </div>

      {/* Honeypot: hidden from people, filled in by naive bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      <p className="text-xs text-muted-foreground">
        We read every review before it appears on the site. Please describe your own visit only. See our{" "}
        <Link to="/privacy/" className="underline">privacy policy</Link>.
      </p>

      {status === "error" && (
        <p className="flex items-start gap-2 text-red-600" role="alert">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={status === "working"}>
          {status === "working" && <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />}
          Send my review
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
};

const VISIBLE_BY_DEFAULT = 3;

/**
 * Approved reviews from travelers with food allergies for one hotel or
 * restaurant, plus a button that opens the review form. Rendered inside the
 * venue cards on guide pages. Reviews are plain text in the page (prerendered),
 * with no review structured data: Google's review snippets need a page about
 * one item, and a guide lists several.
 */
export const PlaceReviews = ({ placeType, placeId, placeName, reviews }: PlaceReviewsProps) => {
  const [formOpen, setFormOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? reviews : reviews.slice(0, VISIBLE_BY_DEFAULT);

  return (
    <section className="space-y-3 border-t border-primary/10 pt-3" aria-label={`Reviews of ${placeName} from travelers with food allergies`}>
      {reviews.length > 0 && (
        <>
          <h3 className="text-sm font-semibold text-gray-900">
            From travelers with food allergies on this site ({reviews.length})
          </h3>
          <ul className="space-y-2">
            {visible.map((r) => (
              <ReviewItem key={r.id} review={r} />
            ))}
          </ul>
          {reviews.length > VISIBLE_BY_DEFAULT && !showAll && (
            <button type="button" className="text-xs text-teal-700 underline" onClick={() => setShowAll(true)}>
              Show all {reviews.length} reviews
            </button>
          )}
        </>
      )}

      {formOpen ? (
        <ReviewFormInline
          placeType={placeType}
          placeId={placeId}
          placeName={placeName}
          onCancel={() => setFormOpen(false)}
        />
      ) : (
        <Button type="button" variant="outline" size="sm" className="h-auto whitespace-normal py-2 text-left" onClick={() => setFormOpen(true)}>
          <MessageSquarePlus className="h-4 w-4 mr-2 shrink-0" aria-hidden="true" />
          Been here with a food allergy? Share your experience
        </Button>
      )}
    </section>
  );
};
