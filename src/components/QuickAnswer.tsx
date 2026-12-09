interface QuickAnswerProps {
  kind: "hotel" | "restaurant";
  city?: string | null;
  names: string[];
  /** The article's own Markdown — if it already opens with a "Quick answer", this box is skipped. */
  markdown?: string | null;
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// Answer-first summary at the top of every guide page: the direct answer to
// "where can I stay/eat in <city> with a food allergy", in one or two short
// sentences an AI answer engine (or a skimming reader) can lift verbatim.
//
// Built ONLY from data already on the page — the names of the places listed
// below and the city — so it can never state something the evidence doesn't
// (no-fabrication policy, CLAUDE.md). It makes no safety claim; it tells the
// reader to confirm with the venue, same as every guide's tips section.
export function QuickAnswer({ kind, city, names, markdown }: QuickAnswerProps) {
  const clean = names.map((n) => n.trim()).filter(Boolean);
  if (clean.length === 0) return null;
  if (markdown && /^\s*\*{0,2}\s*quick answer/i.test(markdown)) return null;

  const noun = kind === "hotel"
    ? (clean.length === 1 ? "hotel" : "hotels")
    : (clean.length === 1 ? "restaurant" : "restaurants");
  const venue = kind === "hotel" ? "hotel" : "restaurant";
  const shown = clean.slice(0, 5);
  const more = clean.length - shown.length;
  const where = city ? ` in ${city}` : "";

  return (
    <section aria-label="Quick answer" className="mb-8 rounded-lg border border-blue-100 bg-blue-50 p-4">
      <p className="text-base text-gray-800">
        <strong>Quick answer:</strong> This guide lists {clean.length} {noun}{where} where
        real guest reviews mention food allergies or dietary needs:{" "}
        {joinNames(shown)}{more > 0 ? `, plus ${more} more` : ""}. Each one is below with the
        guest's own words. Always confirm your allergy needs directly with the {venue} before
        you book.
      </p>
    </section>
  );
}
