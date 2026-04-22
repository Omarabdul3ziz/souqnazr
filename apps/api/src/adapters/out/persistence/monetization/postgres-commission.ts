import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  CommissionLedger,
  CommissionRule,
  CommissionRuleRepository,
  LedgerEntryInput,
} from '../../../../application/monetization/ports/commission-ledger.port';

@Injectable()
export class PostgresCommissionRuleRepository implements CommissionRuleRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findActiveFor(sellerId: string): Promise<CommissionRule | null> {
    const now = new Date();
    const candidates = await this.prisma.commissionRule.findMany({
      where: {
        AND: [
          {
            OR: [{ scope: 'seller', scopeId: sellerId }, { scope: 'platform' }],
          },
          { validFrom: { lte: now } },
          { OR: [{ validTo: null }, { validTo: { gt: now } }] },
        ],
      },
    });
    // Most specific first (seller over platform), then newest validFrom.
    const applicable = candidates.sort((a, b) => {
      if (a.scope !== b.scope) return a.scope === 'seller' ? -1 : 1;
      return b.validFrom.getTime() - a.validFrom.getTime();
    });
    const pick = applicable[0];
    if (!pick) return null;
    return {
      id: pick.id,
      scope: pick.scope as CommissionRule['scope'],
      scopeId: pick.scopeId,
      rateBasisPoints: pick.rateBasisPoints,
      validFrom: pick.validFrom,
      validTo: pick.validTo,
    };
  }
}

@Injectable()
export class PostgresCommissionLedger implements CommissionLedger {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async record(entries: LedgerEntryInput[]): Promise<void> {
    if (entries.length === 0) return;
    await this.prisma.commissionLedgerEntry.createMany({ data: entries, skipDuplicates: true });
  }

  async countByOrder(orderId: string): Promise<number> {
    return this.prisma.commissionLedgerEntry.count({ where: { orderId } });
  }
}
