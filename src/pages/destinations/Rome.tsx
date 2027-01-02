
import React from 'react';
import { DestinationReviews } from '@/components/reviews/DestinationReviews';
import { DESTINATION_OG_IMAGES } from '@/utils/socialSharing';

const Rome = () => {
  const pageTitle = "Top 5 Allergy-Friendly Hotels in Rome – Guest Reviews";
  const pageDescription = "Discover the top allergy-friendly hotels in Rome. Accommodations with real guest reviews and personalized dining options.";
  const canonicalUrl = "https://www.allergy-free-travel.com/destinations/rome";
  const imageUrl = DESTINATION_OG_IMAGES['rome'];
  
  return (
    <>
      <DestinationReviews destinationId="rome" />
    </>
  );
};

export default Rome;
