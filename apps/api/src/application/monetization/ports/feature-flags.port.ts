export type FlagKey = 'subscription_enabled' | 'commission_enabled' | 'promoted_listings_enabled';

export interface FlagRow {
  key: FlagKey;
  enabled: boolean;
  payload: unknown | null;
  updatedAt: Date;
  updatedBy: string | null;
}

export interface FeatureFlags {
  isEnabled(key: FlagKey): Promise<boolean>;
  setEnabled(key: FlagKey, enabled: boolean, updatedBy: string): Promise<void>;
  all(): Promise<FlagRow[]>;
}
