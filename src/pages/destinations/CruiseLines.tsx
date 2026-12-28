
import React from 'react';
import { MetaManager } from "@/components/MetaManager";
import { DESTINATION_OG_IMAGES } from '@/utils/socialSharing';
import { CruiseHero } from '@/components/cruise/CruiseHero';
import { CruiseIntro } from '@/components/cruise/CruiseIntro';
import { ComparisonTable } from '@/components/cruise/ComparisonTable';
import { CruiseDetails } from '@/components/cruise/CruiseDetails';
import { CruiseLine } from '@/components/cruise/types';
import { AllergyCardPromo } from '@/components/AllergyCardPromo';

const cruiseLines: CruiseLine[] = [
  {
    name: "Disney Cruise Line",
    familyFriendly: true,
    buffetLabels: true,
    chefConsult: true,
    notableFeature: "Best for severe allergies & kids",
    destinations: "Caribbean, Europe, Alaska, Mediterranean",
    features: ["Online pre-cruise allergy form", "Dedicated allergy menu", "Staff trained to handle common allergens", "Allergy orders marked and monitored from kitchen to table", "Onboard medical team familiar with anaphylaxis protocols"]
  }, {
    name: "Celebrity Cruises",
    familyFriendly: true,
    buffetLabels: true,
    chefConsult: true,
    notableFeature: "Great gluten-free options",
    destinations: "Worldwide (Asia, Europe, Caribbean)",
    features: ["Dedicated gluten-free, vegetarian, and vegan menus", "\"Special Needs\" form required pre-cruise", "Trained staff and chefs in dietary restrictions", "Food labeled at buffets and main dining rooms"]
  }, {
    name: "Royal Caribbean",
    familyFriendly: true,
    buffetLabels: true,
    chefConsult: true,
    notableFeature: "Large fleet, consistent allergy support",
    destinations: "Global (Europe, Caribbean, Asia, Australia)",
    features: ["Dietary needs noted at time of booking and during check-in", "Allergy icons on menus", "Option to speak directly with chef or dining manager", "Offers gluten-free bread, pasta, and desserts upon request"]
  }, {
    name: "Holland America",
    familyFriendly: false,
    buffetLabels: true,
    chefConsult: true,
    notableFeature: "Personalized dining plans",
    destinations: "Alaska, Northern Europe, South Pacific, Mediterranean",
    features: ["Personalized meal planning", "Menus with allergy info available at dining rooms", "Servers alert kitchen of allergy guests", "Gluten-free and low-sodium meals available daily"]
  }, {
    name: "MSC Cruises",
    familyFriendly: true,
    buffetLabels: 'partial',
    chefConsult: true,
    notableFeature: "Good value, moderate allergy handling",
    destinations: "Europe, Middle East, Caribbean, Asia",
    features: ["Pre-cruise dietary form available", "Can accommodate gluten-free and lactose-free diets", "Some limitations on more complex allergy combinations", "Buffets include ingredient tags (though guests report inconsistency)"]
  }
];

const CruiseLines = () => {
  const pageTitle = "Cruise Lines for Food Allergies: What Each One Offers";
  const pageDescription = "Compare cruise lines for travelers with food allergies: allergen labels at the buffet, talking to the chef, and what to arrange before you sail.";
  const canonicalUrl = "https://www.allergy-free-travel.com/destinations/cruise-lines";
  const imageUrl = DESTINATION_OG_IMAGES['cruise-lines'];

  return (
    <div className="min-h-screen bg-background pb-12">
      <MetaManager
        routeKey="/destinations/cruise-lines"
        dynamicData={{
          title: pageTitle,
          description: pageDescription,
          image: imageUrl,
          canonical: canonicalUrl,
          type: "article",
        }}
      />

      <CruiseHero baseUrl={canonicalUrl} />
      
      <div className="container mx-auto px-4 py-8 max-w-4xl -mt-10 relative z-10">
        <CruiseIntro />
        <ComparisonTable cruiseLines={cruiseLines} />
        <CruiseDetails cruiseLines={cruiseLines} />
        <div className="mt-10">
          <AllergyCardPromo />
        </div>
      </div>
    </div>
  );
};

export default CruiseLines;
