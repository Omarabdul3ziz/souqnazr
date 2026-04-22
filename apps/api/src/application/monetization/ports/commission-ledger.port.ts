export interface CommissionRule {
  id: string;
  scope: 'platform' | 'seller' | 'category';
  scopeId: string | null;
  rateBasisPoints: number;
  validFrom: Date;
  validTo: Date | null;
}

export interface LedgerEntryInput {
  id: string;
  orderId: string;
  sellerId: string;
  grossMinor: number;
  commissionMinor: number;
  netMinor: number;
  rateBasisPoints: number;
}

export interface CommissionRuleRepository {
  findActiveFor(sellerId: string): Promise<CommissionRule | null>;
}

export interface CommissionLedger {
  record(entries: LedgerEntryInput[]): Promise<void>;
  countByOrder(orderId: string): Promise<number>;
}
