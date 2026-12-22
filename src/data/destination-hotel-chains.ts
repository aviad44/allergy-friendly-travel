
import { DestinationContent } from '@/types/definitions';

export const hotelChainsContent: DestinationContent = {
  intro: "A general overview of global hotel chains for travelers with food allergies. Not a review-based recommendation: allergy handling depends on the individual property, so confirm your allergen with the specific hotel.",
  hotels: [
    {
      id: "four-seasons",
      name: "Four Seasons Hotels and Resorts",
      location: "Global",
      address: "Global Locations",
      features: ["⭐ 5-star luxury chain", "ℹ️ General overview, no guest review in our guides yet"],
      description: "Luxury hotel chain. We have no guest review from a Four Seasons hotel in our guides that mentions a food allergy yet; ask the specific property how it handles your allergen.",
      bookingUrl: "https://www.fourseasons.com/?utm_source=allergy-free-travel.com&utm_medium=hotel_listing&utm_campaign=hotel_chains",
      allergenFriendly: [],
      amenities: ["WiFi", "Fine Dining", "24-hour Room Service", "Spa Services"],
      isPurelyAllergyFriendly: false,
      stars: 5
    },
    {
      id: "hyatt",
      name: "Hyatt Hotels",
      location: "Global",
      address: "Global Locations",
      features: ["⭐ 4-5 star luxury chain", "ℹ️ General overview, no guest review in our guides yet"],
      description: "Hotel chain with a published food program. We have no guest review from a Hyatt hotel in our guides that mentions a food allergy yet; ask the specific property how it handles your allergen.",
      bookingUrl: "https://www.hyatt.com/?utm_source=allergy-free-travel.com&utm_medium=hotel_listing&utm_campaign=hotel_chains",
      allergenFriendly: [],
      amenities: ["WiFi", "Restaurant", "Room Service", "Business Centers"],
      isPurelyAllergyFriendly: false,
      stars: 5
    }
  ],
  faqs: [
    {
      question: "Is one hotel chain safer for food allergies than another?",
      answer: "We can't say. Allergy handling depends on each property and its kitchen team, not the brand. Our city guides list individual hotels with real guest reviews that mention food allergies; always confirm your allergen with the specific hotel."
    },
    {
      question: "Do hotel chain loyalty programs offer any special allergy accommodations?",
      answer: "Some loyalty programs let you note preferences in your profile, but that does not guarantee how a kitchen will handle your allergy. Tell each hotel directly before booking and again on arrival."
    }
  ]
};
