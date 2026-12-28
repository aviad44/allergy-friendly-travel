import { DestinationReviews } from "@/components/reviews/DestinationReviews";
const Madrid = () => {
  // SEO metadata with absolute URLs for proper social sharing
  const pageTitle = "Allergy-Friendly Hotels in Madrid | Guest-Reviewed";
  const pageDescription = "Madrid hotels where a guest's own review mentions food allergies or an intolerance, with the guest's words quoted.";
  const canonicalUrl = "https://www.allergy-free-travel.com/destinations/madrid";
  
  // Use the generated Madrid hero image
  const imageUrl = "https://www.allergy-free-travel.com/src/assets/madrid-hero.jpg";

  return (
    <>
      <DestinationReviews destinationId="madrid" />
    </>
  );
};

export default Madrid;