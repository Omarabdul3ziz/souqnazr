export interface TierLimits {
  maxActiveProducts: number | null;
  storefrontBranding: boolean;
}

export interface SubscriptionTier {
  id: string;
  name: string;
  priceMinor: number;
  limits: TierLimits;
  active: boolean;
}

export interface SubscriptionTierRepository {
  listActive(): Promise<SubscriptionTier[]>;
  findById(id: string): Promise<SubscriptionTier | null>;
}
