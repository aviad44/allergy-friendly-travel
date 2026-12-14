interface QuickAnswerProps {
  kind: "hotel" | "restaurant";
  city?: string | null;
  names: string[];
  /** The article's own Markdown — if it already opens with a "Quick answer", this line is skipped. */
  markdown?: string | null;
}

// Answer-first line at the top of every guide page: the direct answer to
// "where can I stay/eat in <city> with a food allergy", short enough for an
// AI answer engine (or a skimming reader) to lift verbatim.
//
// Shortened 2026-12-14 (owner feedback): it used to be a boxed panel that
// also listed up to five place names, which filled a whole phone screen and
// repeated the list right below it. Now it is one plain paragraph in body
// text style, with only the count and the city.
//
// Built ONLY from data already on the page — the number of places listed
// below and the city — so it can never state something the evidence doesn't
// (no-fabrication policy, CLAUDE.md). It makes no safety claim; it tells the
// reader to confirm with the venue, same as every guide's tips section.
export function QuickAnswer({ kind, city, names, markdown }: QuickAnswerProps) {
  const count = names.map((n) => n.trim()).filter(Boolean).length;
  if (count === 0) return null;
  if (markdown && /^\s*\*{0,2}\s*quick answer/i.test(markdown)) return null;

  const noun = kind === "hotel"
    ? (count === 1 ? "hotel" : "hotels")
    : (count === 1 ? "restaurant" : "restaurants");
  const venue = kind === "hotel" ? "hotel" : "restaurant";
  const where = city ? ` in ${city}` : "";

  return (
    <p data-quick-answer className="mb-6 text-base text-gray-700">
      We found {count} {noun}{where} where real guest reviews mention food allergies or dietary
      needs. Always confirm your needs with the {venue} before you book.
    </p>
  );
}
