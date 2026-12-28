import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle2, AlertCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MetaManager } from "@/components/MetaManager";
import {
  BADGE_ALLERGENS,
  BADGE_DISCLAIMER,
  BADGE_QUESTIONS,
  LEVEL_NAMES,
  callHotelBadge,
  type AllergenSupport,
  type Answer,
} from "@/lib/hotelBadge";

const ERRORS: Record<string, string> = {
  invalid_hotel_name: "Please enter the hotel's name.",
  invalid_website: "Please enter the hotel's website address.",
  invalid_email: "Please enter a valid email address.",
  accuracy_not_confirmed: "Please confirm that the answers are accurate.",
  incomplete_answers: "Please answer every question.",
  invalid_evidence_url: "The evidence link doesn't look like a web address.",
  recently_submitted: "A questionnaire for this website was submitted in the last hour. Please check that inbox for the confirmation email.",
  try_later: "We're receiving a lot of applications right now. Please try again in an hour.",
};

const ANSWER_LABELS: { value: Answer; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "partial", label: "Partly" },
  { value: "no", label: "No" },
];

const SUPPORT_LABELS: { value: AllergenSupport; label: string }[] = [
  { value: "full", label: "Fully supported" },
  { value: "on_request", label: "On request" },
  { value: "not_supported", label: "Not supported" },
];

export default function GetTheBadge() {
  const [params] = useSearchParams();
  const invite = params.get("invite") ?? "";

  const [hotelName, setHotelName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [website, setWebsite] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactRole, setContactRole] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [allergens, setAllergens] = useState<Record<string, AllergenSupport>>({});
  const [accurate, setAccurate] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [domainMatch, setDomainMatch] = useState(true);

  useEffect(() => {
    if (!invite) return;
    callHotelBadge({ action: "prefill", invite }).then((r) => {
      const h = r.ok ? (r.hotel as Record<string, string | null>) : null;
      if (!h) return;
      setHotelName((v) => v || h.name || "");
      setCity((v) => v || h.city || "");
      setCountry((v) => v || h.country || "");
      setWebsite((v) => v || h.website_url || "");
    });
  }, [invite]);

  const sections = useMemo(() => {
    const out: { name: string; questions: typeof BADGE_QUESTIONS }[] = [];
    for (const q of BADGE_QUESTIONS) {
      const last = out[out.length - 1];
      if (last && last.name === q.section) last.questions.push(q);
      else out.push({ name: q.section, questions: [q] });
    }
    return out;
  }, []);

  const answeredCount = BADGE_QUESTIONS.filter((q) => answers[q.id]).length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (answeredCount < BADGE_QUESTIONS.length) {
      setError(ERRORS.incomplete_answers);
      setStatus("error");
      return;
    }
    setStatus("working");
    setError("");
    const r = await callHotelBadge({
      action: "submit",
      invite: invite || undefined,
      hotel_name: hotelName,
      city,
      country,
      website_url: website,
      contact_name: contactName,
      contact_role: contactRole,
      contact_email: contactEmail,
      evidence_url: evidenceUrl,
      answers,
      allergens,
      accuracy_confirmed: accurate,
      company: honeypot,
    });
    if (r.ok) {
      setDomainMatch(r.email_domain_match !== false);
      setStatus("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setError(ERRORS[r.code ?? ""] ?? "Something went wrong. Please try again in a moment.");
      setStatus("error");
    }
  };

  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <MetaManager routeKey="/get-the-badge" />

      <header className="text-center mb-10">
        <ShieldCheck className="mx-auto h-12 w-12 text-teal-600 mb-4" aria-hidden="true" />
        <h1 className="font-display text-3xl md:text-4xl font-bold mb-4">
          Allergy-friendly hotel badge: show allergy travelers how you handle food allergies
        </h1>
        <p className="text-lg text-muted-foreground">
          Answer 8 questions about how your hotel handles food allergies. It takes about 3 minutes and it's free. You can also forward it to your kitchen or F&amp;B manager.
          Hotels that qualify get a badge for their website and a listing on our page of badged hotels, where allergy travelers look for a place to stay.
        </p>
      </header>

      {status === "done" ? (
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-6 text-center" role="status">
          <CheckCircle2 className="mx-auto h-10 w-10 text-teal-600 mb-3" aria-hidden="true" />
          <h2 className="text-xl font-semibold mb-2">Check your inbox</h2>
          <p>
            We've sent a confirmation link to the address you entered. Open it within 7 days to confirm your answers
            and see your result.
          </p>
          {!domainMatch && (
            <p className="mt-3 text-sm text-muted-foreground">
              The address isn't on your hotel's website domain, so after you confirm, we'll check the application by
              hand before any badge is issued.
            </p>
          )}
        </div>
      ) : (
        <>
          <section className="mb-10">
            <h2 className="text-2xl font-semibold mb-4">How the badge works</h2>
            <ol className="list-decimal pl-6 space-y-2 text-muted-foreground">
              <li>Fill in the questionnaire below.</li>
              <li>Confirm from the email we send to the address you enter.</li>
              <li>Get your badge level, the code to show it on your website, and your listing.</li>
            </ol>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[1, 2, 3].map((l) => (
                <div key={l} className="rounded-lg border p-4">
                  <p className="font-semibold">{LEVEL_NAMES[l]}</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {l === 1 && "Score 50 or more."}
                    {l === 2 && "Score 70 or more, with separate preparation and trained kitchen staff."}
                    {l === 3 && "Score 85 or more, plus an allergen menu or certificate that we review."}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">Badges are valid for 12 months and can be renewed.</p>
          </section>

          <form onSubmit={submit} className="space-y-10" noValidate>
            <section>
              <h2 className="text-2xl font-semibold mb-4">Your hotel</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  Hotel name *
                  <Input className="mt-1" value={hotelName} onChange={(e) => setHotelName(e.target.value)} required maxLength={200} />
                </label>
                <label className="block text-sm font-medium">
                  Hotel website *
                  <Input className="mt-1" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" required maxLength={500} />
                </label>
                <label className="block text-sm font-medium">
                  City
                  <Input className="mt-1" value={city} onChange={(e) => setCity(e.target.value)} maxLength={120} />
                </label>
                <label className="block text-sm font-medium">
                  Country
                  <Input className="mt-1" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={120} />
                </label>
                <label className="block text-sm font-medium">
                  Your name
                  <Input className="mt-1" value={contactName} onChange={(e) => setContactName(e.target.value)} maxLength={120} />
                </label>
                <label className="block text-sm font-medium">
                  Your role
                  <Input className="mt-1" value={contactRole} onChange={(e) => setContactRole(e.target.value)} placeholder="e.g. F&B manager" maxLength={120} />
                </label>
                <label className="block text-sm font-medium sm:col-span-2">
                  Email for allergy questions *
                  <Input className="mt-1" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required maxLength={254} />
                  <span className="block mt-1 font-normal text-muted-foreground">
                    Use an address on your hotel's website domain so we can issue the badge right away.
                  </span>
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

            {sections.map((s) => (
              <section key={s.name}>
                <h2 className="text-2xl font-semibold mb-4">{s.name}</h2>
                <div className="space-y-4">
                  {s.questions.map((q) => (
                    <fieldset key={q.id} className="rounded-lg border p-4">
                      <legend className="px-1 font-medium">{q.text}</legend>
                      <div className="mt-2 flex flex-wrap gap-4">
                        {ANSWER_LABELS.map((a) => (
                          <label key={a.value} className="flex items-center gap-2 text-sm cursor-pointer">
                            <input
                              type="radio"
                              name={q.id}
                              value={a.value}
                              checked={answers[q.id] === a.value}
                              onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: a.value }))}
                              className="h-4 w-4 accent-teal-600"
                            />
                            {a.label}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>
              </section>
            ))}

            <section>
              <h2 className="text-2xl font-semibold mb-2">Allergens you can cater for</h2>
              <p className="text-sm text-muted-foreground mb-4">
                Allergens marked "Fully supported" are shown next to your badge.
              </p>
              <div className="space-y-3">
                {BADGE_ALLERGENS.map((a) => (
                  <fieldset key={a.id} className="flex flex-wrap items-center gap-4 border-b pb-3">
                    <legend className="sr-only">{a.label}</legend>
                    <span className="w-36 font-medium" aria-hidden="true">{a.label}</span>
                    {SUPPORT_LABELS.map((s) => (
                      <label key={s.value} className="flex items-center gap-2 text-sm cursor-pointer">
                        <input
                          type="radio"
                          name={`allergen-${a.id}`}
                          value={s.value}
                          checked={allergens[a.id] === s.value}
                          onChange={() => setAllergens((prev) => ({ ...prev, [a.id]: s.value }))}
                          className="h-4 w-4 accent-teal-600"
                        />
                        {s.label}
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-semibold mb-2">Evidence (needed for the top level)</h2>
              <label className="block text-sm font-medium">
                Link to your allergen menu, allergen matrix or certificate
                <Input className="mt-1" value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} placeholder="https://" maxLength={500} />
              </label>
            </section>

            <section className="space-y-4">
              <label className="flex items-start gap-3 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={accurate}
                  onChange={(e) => setAccurate(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-teal-600"
                />
                <span>
                  I work for this hotel, and the answers above are accurate. We'll update them if our practices change,
                  and we understand the badge can be paused if guests report a problem.
                </span>
              </label>
              <p className="text-xs text-muted-foreground">{BADGE_DISCLAIMER}</p>

              {status === "error" && error && (
                <p className="flex items-center gap-2 text-sm text-red-700" role="alert">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" /> {error}
                </p>
              )}

              <Button type="submit" disabled={status === "working" || !accurate} className="w-full sm:w-auto">
                {status === "working" ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Sending
                  </>
                ) : (
                  `Submit (${answeredCount}/${BADGE_QUESTIONS.length} answered)`
                )}
              </Button>
            </section>
          </form>
        </>
      )}
    </div>
  );
}
