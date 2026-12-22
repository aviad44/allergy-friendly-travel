// Details a restaurant's owner sent us directly, shown on its guide card in a
// separate box labelled as owner-provided and not guest-verified
// (OwnerProvidedDetails). Never a reason to list a place: the stored guest
// review stays the only evidence for that. Never used for the card's tags, the
// "At a glance" table, the Quick answer or JSON-LD, which are all guest-based.
//
// Add an entry only from a message the owner really sent and Aviad approved.
// Keep to what the owner wrote, never add a safety promise, and keep the
// sender's name and email out of this file (it ships in the site's bundle).

export interface OwnerDetails {
  /** When the owner's message arrived, as shown on the page. */
  receivedOn: string;
  items: { label: string; text: string }[];
  /** Instagram handle without the @. */
  instagram?: string;
}

/** Keyed by restaurants.id. */
const OWNER_DETAILS: Record<string, OwnerDetails> = {
  // OLYN - Pure only, Athens
  '3e470c1b-fcc4-4579-847f-fa8ffb72cd00': {
    receivedOn: '22 December 2026',
    items: [
      {
        label: 'Gluten-free',
        text: 'Certified 100% gluten-free bistro with only a gluten-free menu. All raw materials are designated gluten-free, and the kitchen is a dedicated gluten-free kitchen.',
      },
      { label: 'Chef', text: 'Coeliac himself.' },
      { label: 'Serves', text: 'Breakfast and brunch, with dishes to order and ready-made pies and desserts.' },
      { label: 'Vegan options', text: 'Ratatouille sandwich, avocado sandwich, mushroom, zucchini pie and apple pie.' },
      {
        label: 'Lactose-free options',
        text: 'Almost the whole menu, by taking out the dairy ingredients, plus Italian pizza with lactose-free mozzarella and desserts such as chocolate mousse.',
      },
    ],
    instagram: 'olyn_pureonly',
  },
};

export const ownerDetailsFor = (restaurantId: string): OwnerDetails | undefined => OWNER_DETAILS[restaurantId];
