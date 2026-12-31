import { DestinationReviews } from "@/components/reviews/DestinationReviews";
const WarmWinterDestinations = () => {
  const pageTitle = "Warm Winter & Christmas Getaways for Food-Allergic Travelers";
  const pageDescription = "Discover the best warm winter destinations for food-allergic travelers. Hotels and restaurants with positive allergy reviews in Madeira, Hurghada, Canary Islands, and Israel.";
  const canonicalUrl = "https://www.allergy-free-travel.com/destinations/warm-winter-destinations";
  const imageUrl = "https://www.allergy-free-travel.com/lovable-uploads/warm-winter-hero.jpg";

  return (
    <>
      <DestinationReviews destinationId="warm-winter-destinations" />
    </>
  );
};

export default WarmWinterDestinations;
