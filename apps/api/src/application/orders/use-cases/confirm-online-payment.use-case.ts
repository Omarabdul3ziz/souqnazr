import { Inject, Injectable, Logger } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError } from '../../shared/errors';
import type { Clock } from '../../ports/clock.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS } from '../../ports/tokens';
import type { OrderRepository } from '../ports/order-repository.port';
import type { PaymentIntentRepository } from '../ports/payment-intent-repository.port';
import type { WebhookEventStore } from '../ports/webhook-event-store.port';
import { ORDER_REPOSITORY, PAYMENT_INTENT_REPOSITORY, WEBHOOK_EVENT_STORE } from '../tokens';

export interface ConfirmOnlinePaymentInput {
  provider: string;
  providerEventId: string;
  intentId: string;
  outcome: 'succeeded' | 'failed';
  reason?: string;
}

@Injectable()
export class ConfirmOnlinePaymentUseCase implements UseCase<
  ConfirmOnlinePaymentInput,
  { applied: boolean }
> {
  private readonly logger = new Logger(ConfirmOnlinePaymentUseCase.name);

  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(PAYMENT_INTENT_REPOSITORY) private readonly intents: PaymentIntentRepository,
    @Inject(WEBHOOK_EVENT_STORE) private readonly webhooks: WebhookEventStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: ConfirmOnlinePaymentInput): Promise<{ applied: boolean }> {
    const fresh = await this.webhooks.recordOnce(input.provider, input.providerEventId);
    if (!fresh) {
      this.logger.debug(`duplicate webhook ${input.provider}/${input.providerEventId}`);
      return { applied: false };
    }

    const intent = await this.intents.findById(input.intentId);
    if (!intent) throw new NotFoundError(`intent ${input.intentId} not found`);
    const order = await this.orders.findById(intent.orderId);
    if (!order) throw new NotFoundError(`order ${intent.orderId} not found`);

    const now = this.clock.now();
    if (input.outcome === 'succeeded') {
      if (intent.status === 'requires_confirmation') intent.succeed(now);
      if (order.status === 'pending_payment') order.markPaid(now);
    } else {
      if (intent.status === 'requires_confirmation') intent.fail(input.reason ?? 'failed', now);
      if (order.status === 'pending_payment') order.cancel(now);
    }
    await this.intents.save(intent);
    await this.orders.save(order);
    await this.events.publishAll(intent.pullPendingEvents());
    await this.events.publishAll(order.pullPendingEvents());
    return { applied: true };
  }
}
