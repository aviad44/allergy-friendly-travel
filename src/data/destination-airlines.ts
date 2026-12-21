import { DestinationContent } from '@/types/definitions';

// The /destinations/airlines/ page is now its own component
// (src/pages/destinations/Airlines.tsx, table data in src/data/airlinePolicies.ts).
// The old "best airlines" ranking that lived here (2026-12-21) was removed: its
// rankings and a quote credited to a social media handle could not be traced to
// an official source. Only the image and a one-line intro remain, for any list
// that still reads destinationData['airlines'].
export const airlinesContent: Partial<DestinationContent> = {
  imageUrl: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=1200&q=80",
  intro: [
    "The official food allergy policies of 56 airlines compared: nuts, other allergens, buffer zones and early boarding to wipe your seat."
  ],
};
