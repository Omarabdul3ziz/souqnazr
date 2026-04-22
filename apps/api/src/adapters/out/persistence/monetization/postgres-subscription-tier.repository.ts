import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  SubscriptionTier,
  SubscriptionTierRepository,
  TierLimits,
} from '../../../../application/monetization/ports/subscription-tier-repository.port';

@Injectable()
export class PostgresSubscriptionTierRepository implements SubscriptionTierRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async listActive(): Promise<SubscriptionTier[]> {
    const rows = await this.prisma.subscriptionTier.findMany({
      where: { active: true },
      orderBy: { priceMinor: 'asc' },
    });
    return rows.map(this.toTier);
  }

  async findById(id: string): Promise<SubscriptionTier | null> {
    const row = await this.prisma.subscriptionTier.findUnique({ where: { id } });
    return row ? this.toTier(row) : null;
  }

  private toTier(row: {
    id: string;
    name: string;
    priceMinor: number;
    limits: unknown;
    active: boolean;
  }): SubscriptionTier {
    return {
      id: row.id,
      name: row.name,
      priceMinor: row.priceMinor,
      limits: (row.limits as TierLimits) ?? { maxActiveProducts: null, storefrontBranding: false },
      active: row.active,
    };
  }
}
