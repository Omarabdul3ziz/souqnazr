import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { EVENT_BUS, ID_GENERATOR } from '../application/ports/tokens';
import type { EventBus } from '../application/ports/event-bus.port';
import type { IdGenerator } from '../application/ports/id-generator.port';
import type { OrderPlaced } from '../domain/orders';
import { PRODUCT_EVENT_REPOSITORY } from '../application/recommendations/tokens';
import type { ProductEventRepository } from '../application/recommendations/ports/product-event-repository.port';
import { PrismaService } from '../adapters/out/persistence/prisma.service';

@Injectable()
export class RecommendationsSubscribers implements OnModuleInit {
  private readonly logger = new Logger(RecommendationsSubscribers.name);

  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(PRODUCT_EVENT_REPOSITORY) private readonly events: ProductEventRepository,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.bus.subscribe<OrderPlaced>('orders.order.placed', async (event) => {
      try {
        const order = await this.prisma.order.findUnique({
          where: { id: event.orderId },
          include: { items: true },
        });
        if (!order) return;
        const viewer =
          order.buyerKind === 'user'
            ? ({ kind: 'user', userId: order.buyerId } as const)
            : ({ kind: 'guest', guestId: order.buyerId } as const);
        const now = new Date();
        for (const item of order.items) {
          await this.events.record({
            id: this.ids.next(),
            viewer,
            productId: item.productId,
            eventType: 'purchased',
            occurredAt: now,
          });
        }
      } catch (err) {
        this.logger.error('failed to record purchased events', err as Error);
      }
    });
  }
}
