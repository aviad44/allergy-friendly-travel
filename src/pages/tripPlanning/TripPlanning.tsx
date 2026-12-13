import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, Loader2, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MetaManager } from "@/components/MetaManager";
import { TRIP_ALLERGENS, TRIP_PACKAGES, TRIP_PLAN_DISCLAIMER, callTripPlan, type PackageId } from "@/lib/tripPlan";

// /trip-planning/: paid personal trip-planning service. Nothing is charged
// here: the request is reviewed first (do we have real evidence for that
// city and allergy?), and only then the traveler gets a payment link by
// email. See docs/trip-planning-service.md.

const ERRORS: Record<string, string> = {
  invalid_name: "Please enter your name.",
  invalid_email: "Please enter a valid email address.",
  invalid_destination: "Please tell us where you're going.",
  invalid_dates: "The return date is before the start date.",
  invalid_travelers: "Please check the number of travelers.",
  invalid_allergens: "Please choose at least one allergy.",
  consent_required: "Please agree so we can use these details to plan your trip.",
  recently_submitted: "We already have a request from this email address in the last day. We'll reply to it soon.",
  try_later: "We're receiving a lot of requests right now. Please try again in an hour.",
  not_configured: "Requests are paused for a moment. Please try again later or use the contact page.",
};

const STEPS = [
  { title: "Tell us about the trip", text: "Destination, dates, who's traveling and what to avoid. Takes 3 minutes. No payment yet." },
  { title: "We check our data", text: "Within 2 working days we tell you honestly if we have real evidence for your destination and allergy. If we don't, we say so and you pay nothing." },
  { title: "Pay and we plan", text: "If we can help, you get a secure payment link. Your plan arrives by email as a private page you can save as a PDF." },
  { title: "Questions until you fly", text: "Reply to the email any time before the trip. After you're back we'll ask how it went." },
];

export default function TripPlanning() {
  const [pkg, setPkg] = useState<PackageId>("complete");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [flexible, setFlexible] = useState(false);
  const [adults, setAdults] = useState(2);
  const [childrenAges, setChildrenAges] = useState("");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [severity, setSeverity] = useState("");
  const [budget, setBudget] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const toggleAllergen = (id: string) =>
    setAllergens((prev) => (prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("working");
    setError("");
    const ages = childrenAges
      .split(/[,\s]+/)
      .map((s) => parseInt(s, 10))
      .filter((n) => Number.isFinite(n));
    const r = await callTripPlan({
      action: "submit",
      package: pkg,
      contact_name: name,
      contact_email: email,
      destination,
      start_date: startDate || null,
      end_date: endDate || null,
      dates_flexible: flexible,
      adults,
      children_ages: ages,
      allergens,
      severity: severity || null,
      budget: budget || null,
      notes,
      consent,
      company: honeypot,
      source: typeof document !== "undefined" ? document.referrer.slice(0, 200) : "",
    });
    if (r.ok) {
      setStatus("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setError(ERRORS[r.code ?? ""] ?? "Something went wrong. Please try again in a moment.");
      setStatus("error");
    }
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <MetaManager routeKey="/trip-planning" />

      <header className="mb-10 text-center">
        <Map className="mx-auto mb-4 h-12 w-12 text-teal-600" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold md:text-4xl">A trip plan built around your food allergy</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Tell us where you're going and what you can't eat. We find the hotels and restaurants where real guests with the
          same allergy had a good experience, plan your days around them, and, on the full plan, ask the venues
          directly. You pay only after we've confirmed we can help.
        </p>
        <p className="mt-4">
          <Link to="/trip-planning/sample-rome/" className="font-medium text-primary underline">
            See a sample plan: 5 days in Rome with a celiac child
          </Link>
        </p>
      </header>

      {status === "done" ? (
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-6 text-center" role="status">
          <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-teal-600" aria-hidden="true" />
          <h2 className="mb-2 text-xl font-semibold">Thanks, we have your request</h2>
          <p>
            We've emailed you a copy. Within 2 working days we'll tell you whether we have good evidence for your
            destination and allergy, and if we do, send a payment link. Nothing has been charged.
          </p>
        </div>
      ) : (
        <>
          <section className="mb-12">
            <h2 className="mb-4 text-2xl font-semibold">How it works</h2>
            <ol className="grid gap-4 sm:grid-cols-2">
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

          <section className="mb-12">
            <h2 className="mb-4 text-2xl font-semibold">Choose a plan</h2>
            <div className="grid gap-4 md:grid-cols-2" role="radiogroup" aria-label="Plan">
              {TRIP_PACKAGES.map((p) => (
                <label
                  key={p.id}
                  className={`cursor-pointer rounded-xl border-2 p-5 ${pkg === p.id ? "border-teal-600 bg-teal-50/50" : "border-border"}`}
                >
                  <input
                    type="radio"
                    name="package"
                    value={p.id}
                    checked={pkg === p.id}
                    onChange={() => setPkg(p.id)}
                    className="sr-only"
                  />
                  <span className="flex items-baseline justify-between">
                    <span className="text-lg font-semibold">{p.name}</span>
                    <span className="text-2xl font-bold">${p.priceUsd}</span>
                  </span>
                  <span className="block text-sm text-muted-foreground">Launch price, per trip. Delivered {p.turnaround} after payment</span>
                  <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                    {p.includes.map((i) => (
                      <li key={i}>{i}</li>
                    ))}
                  </ul>
                </label>
              ))}
            </div>
          </section>

          <form onSubmit={submit} className="space-y-10" noValidate>
            <section>
              <h2 className="mb-4 text-2xl font-semibold">Your trip</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium sm:col-span-2">
                  Where are you going? *
                  <Input className="mt-1" value={destination} onChange={(e) => setDestination(e.target.value)} placeholder="e.g. Rome, Italy" required maxLength={120} />
                </label>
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
                  My dates are flexible or not decided yet
                </label>
                <label className="block text-sm font-medium">
                  Adults *
                  <Input className="mt-1" type="number" min={1} max={10} value={adults} onChange={(e) => setAdults(parseInt(e.target.value, 10) || 1)} />
                </label>
                <label className="block text-sm font-medium">
                  Children's ages
                  <Input className="mt-1" value={childrenAges} onChange={(e) => setChildrenAges(e.target.value)} placeholder="e.g. 4, 9" maxLength={40} />
                </label>
                <label className="block text-sm font-medium">
                  Hotel budget per night
                  <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2" value={budget} onChange={(e) => setBudget(e.target.value)}>
                    <option value="">No preference</option>
                    <option value="under_150">Under $150</option>
                    <option value="150_300">$150 to $300</option>
                    <option value="over_300">Over $300</option>
                  </select>
                </label>
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-2xl font-semibold">Allergies *</h2>
              <p className="mb-4 text-sm text-muted-foreground">Choose everything someone in your group needs to avoid.</p>
              <div className="flex flex-wrap gap-3">
                {TRIP_ALLERGENS.map((a) => (
                  <label key={a.id} className={`cursor-pointer rounded-full border px-4 py-2 text-sm ${allergens.includes(a.id) ? "border-teal-600 bg-teal-50" : ""}`}>
                    <input type="checkbox" className="sr-only" checked={allergens.includes(a.id)} onChange={() => toggleAllergen(a.id)} />
                    {a.label}
                  </label>
                ))}
              </div>
              <label className="mt-4 block text-sm font-medium">
                How severe?
                <select className="mt-1 block w-full rounded-md border bg-background px-3 py-2 sm:w-1/2" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="">Choose</option>
                  <option value="anaphylaxis">Anaphylaxis, carries an epinephrine auto-injector</option>
                  <option value="celiac">Celiac disease, no cross-contact</option>
                  <option value="severe">Severe, but no auto-injector</option>
                  <option value="intolerance">Intolerance</option>
                </select>
              </label>
              <label className="mt-4 block text-sm font-medium">
                Anything else we should know?
                <textarea
                  className="mt-1 block w-full rounded-md border bg-background px-3 py-2"
                  rows={4}
                  maxLength={2000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Other allergies, cross-contact limits, kitchenette needed, must-see sights, places you're already considering..."
                />
              </label>
            </section>

            <section>
              <h2 className="mb-4 text-2xl font-semibold">Where we send your reply</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Your name *
                  <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
                </label>
                <label className="block text-sm font-medium">
                  Email *
                  <Input className="mt-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={254} />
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
                  I agree that Allergy Free Travel uses these details, including the allergy information, only to reply to
                  this request and plan this trip (see our{" "}
                  <Link to="/privacy/" className="underline">
                    privacy policy
                  </Link>
                  ). On the full plan, we may tell hotels or restaurants about the allergy, without your name or email.
                </span>
              </label>
              <p className="text-xs text-muted-foreground">{TRIP_PLAN_DISCLAIMER}</p>

              {status === "error" && error && (
                <p className="flex items-center gap-2 text-sm text-red-700" role="alert">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" /> {error}
                </p>
              )}

              <Button type="submit" disabled={status === "working" || !consent} className="w-full sm:w-auto">
                {status === "working" ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Sending
                  </>
                ) : (
                  "Send my request (no payment yet)"
                )}
              </Button>
            </section>
          </form>
        </>
      )}
    </div>
  );
}
