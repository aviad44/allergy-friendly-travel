// Single source of truth for the allergy translation card's language count,
// shared by the card page and the gluten-free & celiac hub (/gluten-free/).
// The card page used to say "50+ languages" while the generator supported
// 28 (languageMap in src/components/allergy-card/utils/translationService.ts).
// Update this together with that map.
export const SUPPORTED_LANGUAGE_COUNT = 28;
