import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { EVENT_BUS, ID_GENERATOR } from '../application/ports/tokens';
import type { EventBus } from '../application/ports/event-bus.port';
import type { IdGenerator } from '../application/ports/id-generator.port';
import type { PaymentSucceeded } from '../domain/payments';
import {
  FEATURE_FLAGS,
  COMMISSION_RULE_REPOSITORY,
  COMMISSION_LEDGER,
} from '../application/monetization/tokens';
import type { FeatureFlags } from '../application/monetization/ports/feature-flags.port';
import type {
  CommissionLedger,
  CommissionRuleRepository,
  LedgerEntryInput,
} from '../application/monetization/ports/commission-ledger.port';
import { PrismaService } from '../adapters/out/persistence/prisma.service';

@Injectable()
export class CommissionSubscribers implements OnModuleInit {
  private readonly logger = new Logger(CommissionSubscribers.name);

  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(FEATURE_FLAGS) private readonly flags: FeatureFlags,
    @Inject(COMMISSION_RULE_REPOSITORY) private readonly rules: CommissionRuleRepository,
    @Inject(COMMISSION_LEDGER) private readonly ledger: CommissionLedger,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.bus.subscribe<PaymentSucceeded>('payments.intent.succeeded', async (event) => {
      try {
        if (!(await this.flags.isEnabled('commission_enabled'))) return;
        const order = await this.prisma.order.findUnique({
          where: { id: event.orderId },
          include: { items: true },
        });
        if (!order) return;
        // Group order items by seller.
        const bySeller = new Map<string, typeof order.items>();
        for (const item of order.items) {
          const list = bySeller.get(item.sellerId) ?? [];
          list.push(item);
          bySeller.set(item.sellerId, list);
        }
        const entries: LedgerEntryInput[] = [];
        for (const [sellerId, items] of bySeller.entries()) {
          const rule = await this.rules.findActiveFor(sellerId);
          if (!rule) continue;
          const gross = items.reduce((acc, i) => acc + i.subtotalMinor, 0);
          const commission = Math.floor((gross * rule.rateBasisPoints) / 10_000);
          entries.push({
            id: this.ids.next(),
            orderId: order.id,
            sellerId,
            grossMinor: gross,
            commissionMinor: commission,
            netMinor: gross - commission,
            rateBasisPoints: rule.rateBasisPoints,
          });
        }
        if (entries.length > 0) await this.ledger.record(entries);
      } catch (err) {
        this.logger.error('commission subscriber failed', err as Error);
      }
    });
  }
}
