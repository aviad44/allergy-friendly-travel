// Gluten-free city guides (2027-01-02): a guide whose title or slug is about
// gluten-free / coeliac travel, e.g. "Gluten-Free Restaurants in Turin" or
// "Gluten-Free & Food Allergy Hotels in Rome". These guides link to the two
// gluten-free hub pages and offer the free gluten-free hotels PDF.
//
// Why: in GA4 for 2026-11-30..2026-12-27, 40 of 76 Booking clicks came from
// gluten-free pages, but no guide page linked to /gluten-free-hotels/ or
// /gluten-free/, which had almost no Google traffic (TASKS.md, 2027-01-02).
// Only the title and slug are read: both are in the build-time guide snapshot.

const GLUTEN_RE = /\bgluten\b|\bceliac\b|\bcoeliac\b/i;

export const isGlutenFreeGuide = (title: string | null | undefined, slug: string | null | undefined): boolean =>
  GLUTEN_RE.test(title || "") || GLUTEN_RE.test((slug || "").replace(/-/g, " "));
