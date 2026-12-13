import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, Loader2, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MetaManager } from "@/components/MetaManager";
import { BUDGET_OPTIONS, LODGING_AREA_OPTIONS, TRIP_PILOT, TRIP_PLAN_DISCLAIMER, callTripPlan } from "@/lib/tripPlan";

// /trip-planning/: the "Rome Celiac Shortlist" pilot ($19, at most 3 paid
// orders). Nothing is charged here: we check our data first and the owner
// decides by hand whether to send a payment link. The form asks only for
// trip details (no children's ages, severity or medical notes), and nothing
// from it is sent to analytics. See docs/trip-planning-service.md.

const ERRORS: Record<string, string> = {
  invalid_name: "Please enter your name.",
  invalid_email: "Please enter a valid email address.",
  invalid_destination: "Please tell us which city you're going to.",
  invalid_dates: "The return date is before the start date.",
  invalid_travelers: "Please check the number of travelers.",
  consent_required: "Please agree so we can use these details to reply to you.",
  recently_submitted: "We already have a request from this email address in the last day. We'll reply to it soon.",
  try_later: "We're receiving a lot of requests right now. Please try again in an hour.",
  pilot_full: "The pilot is full: all paid places are taken. Thank you for your interest.",
  not_configured: "Requests are paused for a moment. Please try again later or use the contact page.",
};

const STEPS = [
  { title: "Send a request", text: "Free, about 2 minutes. No payment details." },
  { title: "We check our data", text: "Within 2 working days we tell you if we have enough matching places. If we don't, you get an answer without a payment link." },
  { title: "Pay $19 if it's a match", text: "Only then do we send a secure payment link." },
  { title: "Get your shortlist", text: "Within 3 working days of payment, as a private page you can save as a PDF." },
];

export default function TripPlanning() {
  const [params] = useSearchParams();
  const ref = params.get("ref") === "rome-guide" ? "rome-guide" : "";

  const [goingToRome, setGoingToRome] = useState(true);
  const [otherCity, setOtherCity] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [flexible, setFlexible] = useState(false);
  const [area, setArea] = useState("");
  const [budget, setBudget] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [doneInScope, setDoneInScope] = useState(true);
  const [error, setError] = useState("");
  const [pilotOpen, setPilotOpen] = useState<boolean | null>(null);

  useEffect(() => {
    callTripPlan({ action: "pilot_status" }).then((r) => setPilotOpen(r.ok ? r.open === true : null));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("working");
    setError("");
    const r = await callTripPlan({
      action: "submit",
      contact_name: name,
      contact_email: email,
      destination: goingToRome ? "Rome" : otherCity,
      start_date: startDate || null,
      end_date: endDate || null,
      dates_flexible: flexible,
      lodging_area: goingToRome ? area : "",
      budget,
      adults,
      children_count: children,
      consent,
      company: honeypot,
      source: ref,
    });
    if (r.ok) {
      setDoneInScope(r.in_scope !== false);
      setStatus("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      if (r.code === "pilot_full") setPilotOpen(false);
      setError(ERRORS[r.code ?? ""] ?? "Something went wrong. Please try again in a moment.");
      setStatus("error");
    }
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-12">
      <MetaManager routeKey="/trip-planning" />

      <header className="mb-10 text-center">
        <Map className="mx-auto mb-4 h-12 w-12 text-teal-600" aria-hidden="true" />
        <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Pilot · up to {TRIP_PILOT.maxPaidOrders} paid orders</p>
        <h1 className="mt-2 font-display text-3xl font-bold md:text-4xl">
          {TRIP_PILOT.name}: ${TRIP_PILOT.priceUsd}
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          For families planning a trip to Rome with someone who has celiac disease. A personal list of {TRIP_PILOT.hotels} hotels
          and at least {TRIP_PILOT.restaurants} restaurants where guests report gluten-free options, matched to where you'll stay
          and your budget if you tell us.
        </p>
        <p className="mt-4">
          <Link to="/trip-planning/sample-rome/" className="font-medium text-primary underline">
            See a sample
          </Link>{" "}
          <span className="text-sm text-muted-foreground">(the sample also shows a day-by-day plan, which isn't part of the $19 shortlist)</span>
        </p>
      </header>

      {status === "done" ? (
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-6 text-center" role="status">
          <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-teal-600" aria-hidden="true" />
          <h2 className="mb-2 text-xl font-semibold">Thanks, we have your request</h2>
          {doneInScope ? (
            <p>
              We've sent you a confirmation email. Within 2 working days we'll tell you whether we have enough matching
              places. Only if we do will we send a payment link. Nothing has been charged.
            </p>
          ) : (
            <p>
              This pilot only covers Rome, so we can't offer a paid shortlist for that city. Nothing has been charged.
              We've noted the city to help decide where to go next.
            </p>
          )}
        </div>
      ) : (
        <>
          <section className="mb-10">
            <h2 className="mb-4 text-2xl font-semibold">What you get for each place</h2>
            <ul className="list-disc space-y-2 pl-6">
              <li>The source and the guest report that's relevant to celiac disease, quoted word for word with a link.</li>
              <li>What that report doesn't confirm (for example, a separate kitchen or no cross-contact).</li>
              <li>Warnings from other guests that contradict a positive report, when we have them.</li>
              <li>Questions to ask the place before you book.</li>
            </ul>
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
              A positive review is one guest's experience. It doesn't mean a place is safe for celiac disease or free of
              cross-contact, and we never present it that way.
            </p>
          </section>

          <section className="mb-10">
            <h2 className="mb-4 text-2xl font-semibold">How it works</h2>
            <ol className="grid gap-3 sm:grid-cols-2">
              {STEPS.map((s, i) => (
                <li key={s.title} className="rounded-lg border p-4">
                  <p className="font-semibold">
                    {i + 1}. {s.title}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {pilotOpen === false ? (
            <div className="rounded-xl border p-6 text-center" role="status">
              <h2 className="text-xl font-semibold">The pilot is full</h2>
              <p className="mt-2 text-muted-foreground">All paid places are taken, so we're not taking requests right now.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-8" noValidate>
              <section>
                <h2 className="mb-4 text-2xl font-semibold">Your trip</h2>
                <fieldset className="mb-4">
                  <legend className="mb-2 text-sm font-medium">Where are you going?</legend>
                  <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="radio" name="dest" checked={goingToRome} onChange={() => setGoingToRome(true)} className="h-4 w-4 accent-teal-600" />
                      Rome, Italy
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="radio" name="dest" checked={!goingToRome} onChange={() => setGoingToRome(false)} className="h-4 w-4 accent-teal-600" />
                      Another city
                    </label>
                  </div>
                  {!goingToRome && (
                    <div className="mt-3">
                      <Input value={otherCity} onChange={(e) => setOtherCity(e.target.value)} placeholder="Which city?" maxLength={120} aria-label="Which city?" />
                      <p className="mt-1 text-sm text-muted-foreground">
                        This pilot only covers Rome. You can still tell us, but we won't offer a paid shortlist for another city.
                      </p>
                    </div>
                  )}
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    From
                    <Input className="mt-1" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium">
                    To
                    <Input className="mt-1" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                  </label>
                  <label className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} className="h-4 w-4 accent-teal-600" />
                    Dates are flexible or not decided yet
                  </label>
                  {goingToRome && (
                    <label className="block text-sm font-medium">
                      Where you'll stay
                      <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={area} onChange={(e) => setArea(e.target.value)}>
                        {LODGING_AREA_OPTIONS.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label className="block text-sm font-medium">
                    Hotel budget
                    <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={budget} onChange={(e) => setBudget(e.target.value)}>
                      {BUDGET_OPTIONS.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium">
                    Adults
                    <Input className="mt-1" type="number" inputMode="numeric" min={1} max={10} value={adults} onChange={(e) => setAdults(parseInt(e.target.value, 10) || 1)} />
                  </label>
                  <label className="block text-sm font-medium">
                    Children
                    <Input className="mt-1" type="number" inputMode="numeric" min={0} max={8} value={children} onChange={(e) => setChildren(parseInt(e.target.value, 10) || 0)} />
                  </label>
                </div>
              </section>

              <section>
                <h2 className="mb-4 text-2xl font-semibold">Where we send our reply</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Your name *
                    <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="name" />
                  </label>
                  <label className="block text-sm font-medium">
                    Email *
                    <Input className="mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} autoComplete="email" />
                  </label>
                </div>
                {/* Honeypot: hidden from people, bots fill it in. */}
                <div aria-hidden="true" className="absolute -left-[9999px]">
                  <label>
                    Company
                    <input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
                  </label>
                </div>
              </section>

              <section className="space-y-4">
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-teal-600" />
                  <span>
                    I agree that Allergy Free Travel uses these details only to reply to this request and prepare the shortlist
                    (see our{" "}
                    <Link to="/privacy/" className="underline">
                      privacy policy
                    </Link>
                    ).
                  </span>
                </label>
                <p className="text-xs text-muted-foreground">{TRIP_PLAN_DISCLAIMER}</p>

                {status === "error" && error && (
                  <p className="flex items-center gap-2 text-sm text-red-700" role="alert">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" /> {error}
                  </p>
                )}

                <Button type="submit" disabled={status === "working" || !consent} className="w-full sm:w-auto">
                  {status === "working" ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Sending
                    </>
                  ) : (
                    "Send my request (free)"
                  )}
                </Button>
              </section>
            </form>
          )}
        </>
      )}
    </div>
  );
}
