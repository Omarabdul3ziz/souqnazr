import type { FeatureFlags, FlagKey, FlagRow } from '../../monetization/ports/feature-flags.port';
import type {
  Subscription,
  SubscriptionRepository,
} from '../../monetization/ports/subscription-repository.port';

export class OffFeatureFlags implements FeatureFlags {
  async isEnabled(_key: FlagKey): Promise<boolean> {
    return false;
  }
  async setEnabled(): Promise<void> {}
  async all(): Promise<FlagRow[]> {
    return [];
  }
}

export class NullSubscriptionRepository implements SubscriptionRepository {
  async findActiveForSeller(_sellerId: string): Promise<Subscription | null> {
    return null;
  }
  async upsertForSeller(): Promise<void> {}
}
