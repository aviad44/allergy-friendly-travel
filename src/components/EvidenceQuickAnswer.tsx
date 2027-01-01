import { quickAnswerFacts } from "@/utils/venueEvidence";

interface EvidenceQuickAnswerProps {
  kind: "hotel" | "restaurant";
  venues: { name: string; city?: string | null; excerpt?: string | null }[];
}

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

// "Quick answer" built from the guide's own evidence (2026-12-21): up to three
// places, each with one sentence quoted word for word from the guest review on
// its card below. No new places, quotes or facts; places whose review carries
// any warning are never used. Returns null when no review has a quotable
// sentence, so the page can fall back to the generic answer. Plain function
// (no hooks): the page calls it to know whether it rendered anything.
export function EvidenceQuickAnswer({ kind, venues }: EvidenceQuickAnswerProps) {
  const facts = quickAnswerFacts(venues);
  if (facts.length === 0) return null;
  const venue = kind === "hotel" ? "hotel" : "restaurant";
  // Name the city only when the guide spans several and the name doesn't say it.
  const cities = new Set(venues.map((v) => fold(v.city || "")).filter(Boolean));
  const showCity = cities.size > 1;

  return (
    <section aria-label="Quick answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-4 text-gray-800">
      <p className="font-semibold mb-2">Quick answer</p>
      <ul className="space-y-2 list-disc pl-5">
        {facts.map((f) => {
          const city = (f.city || "").trim();
          const withCity = showCity && city && !fold(f.name).includes(fold(city));
          return (
            <li key={f.name}>
              At <strong>{f.name}</strong>{withCity ? ` (${city})` : ""}, a guest wrote: “{f.quote}”
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm">
        These are single guest reports from public Google reviews, not a safety guarantee. Each card below
        says when we retrieved the review and links to it on Google Maps. Always confirm your allergen
        directly with the {venue} before booking and again on arrival.
      </p>
    </section>
  );
}
