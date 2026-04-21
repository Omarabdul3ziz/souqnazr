import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { EVENT_BUS } from '../application/ports/tokens';
import type { EventBus } from '../application/ports/event-bus.port';
import type { ShipmentDelivered } from '../domain/shipping';
import { MarkCodDeliveredUseCase } from '../application/orders/use-cases/mark-cod-delivered.use-case';

@Injectable()
export class ShippingSubscribers implements OnModuleInit {
  private readonly logger = new Logger(ShippingSubscribers.name);

  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(MarkCodDeliveredUseCase)
    private readonly markCodDelivered: MarkCodDeliveredUseCase,
  ) {}

  onModuleInit(): void {
    this.bus.subscribe<ShipmentDelivered>('shipping.shipment.delivered', async (event) => {
      try {
        await this.markCodDelivered.execute({ orderId: event.orderId });
      } catch (err) {
        // Non-COD orders hit a ValidationError — noop. Other errors propagate up to logs.
        if ((err as Error).name !== 'ValidationError') {
          this.logger.error(`mark-cod-delivered failed for ${event.orderId}`, err as Error);
        }
      }
    });
  }
}
