import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError, ValidationError } from '../../shared/errors';
import type { Clock } from '../../ports/clock.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS } from '../../ports/tokens';
import type { OrderRepository } from '../ports/order-repository.port';
import type { PaymentIntentRepository } from '../ports/payment-intent-repository.port';
import { ORDER_REPOSITORY, PAYMENT_INTENT_REPOSITORY } from '../tokens';

export interface MarkCodDeliveredInput {
  orderId: string;
}

@Injectable()
export class MarkCodDeliveredUseCase implements UseCase<MarkCodDeliveredInput, void> {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(PAYMENT_INTENT_REPOSITORY) private readonly intents: PaymentIntentRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: MarkCodDeliveredInput): Promise<void> {
    const order = await this.orders.findById(input.orderId);
    if (!order) throw new NotFoundError(`order ${input.orderId} not found`);
    if (order.paymentMethod !== 'cod') {
      throw new ValidationError('order is not a COD order');
    }
    const intent = await this.intents.findByOrderId(input.orderId);
    const now = this.clock.now();
    if (order.status === 'awaiting_cod') order.markPaid(now);
    if (intent && intent.status === 'awaiting_cod') intent.succeed(now);
    await this.orders.save(order);
    if (intent) await this.intents.save(intent);
    await this.events.publishAll(order.pullPendingEvents());
    if (intent) await this.events.publishAll(intent.pullPendingEvents());
  }
}
