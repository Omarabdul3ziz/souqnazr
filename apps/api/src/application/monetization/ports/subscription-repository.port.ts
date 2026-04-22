import type { SubscriptionTier } from './subscription-tier-repository.port';

export interface Subscription {
  id: string;
  sellerId: string;
  tier: SubscriptionTier;
  status: 'active' | 'past_due' | 'cancelled';
  currentPeriodStart: Date;
  currentPeriodEnd: Date | null;
}

export interface SubscriptionRepository {
  findActiveForSeller(sellerId: string): Promise<Subscription | null>;
  upsertForSeller(input: { id: string; sellerId: string; tierId: string }): Promise<void>;
}
