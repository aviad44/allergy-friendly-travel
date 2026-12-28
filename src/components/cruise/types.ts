
export interface CruiseLine {
  name: string;
  familyFriendly: boolean;
  buffetLabels: boolean | 'partial';
  chefConsult: boolean;
  notableFeature: string;
  destinations?: string;
  features?: string[];
}
