import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  Subscription,
  SubscriptionRepository,
} from '../../../../application/monetization/ports/subscription-repository.port';
import type { TierLimits } from '../../../../application/monetization/ports/subscription-tier-repository.port';

@Injectable()
export class PostgresSubscriptionRepository implements SubscriptionRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findActiveForSeller(sellerId: string): Promise<Subscription | null> {
    const row = await this.prisma.subscription.findUnique({
      where: { sellerId },
      include: { tier: true },
    });
    if (!row || row.status !== 'active') return null;
    return {
      id: row.id,
      sellerId: row.sellerId,
      status: row.status as Subscription['status'],
      currentPeriodStart: row.currentPeriodStart,
      currentPeriodEnd: row.currentPeriodEnd,
      tier: {
        id: row.tier.id,
        name: row.tier.name,
        priceMinor: row.tier.priceMinor,
        limits: (row.tier.limits as unknown as TierLimits) ?? {
          maxActiveProducts: null,
          storefrontBranding: false,
        },
        active: row.tier.active,
      },
    };
  }

  async upsertForSeller(input: { id: string; sellerId: string; tierId: string }): Promise<void> {
    await this.prisma.subscription.upsert({
      where: { sellerId: input.sellerId },
      create: { id: input.id, sellerId: input.sellerId, tierId: input.tierId, status: 'active' },
      update: { tierId: input.tierId, status: 'active' },
    });
  }
}
