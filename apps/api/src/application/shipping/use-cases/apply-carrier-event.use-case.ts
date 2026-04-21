import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError } from '../../shared/errors';
import type { ShipmentStatus } from '../../../domain/shipping';
import type { Clock } from '../../ports/clock.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS } from '../../ports/tokens';
import type { ShipmentRepository } from '../ports/shipment-repository.port';
import type { WebhookEventStore } from '../../orders/ports/webhook-event-store.port';
import { WEBHOOK_EVENT_STORE } from '../../orders/tokens';
import { SHIPMENT_REPOSITORY } from '../tokens';

export interface ApplyCarrierEventInput {
  provider: string;
  providerEventId: string;
  carrierHandle: string;
  toStatus: ShipmentStatus;
}

@Injectable()
export class ApplyCarrierEventUseCase implements UseCase<
  ApplyCarrierEventInput,
  { applied: boolean }
> {
  constructor(
    @Inject(SHIPMENT_REPOSITORY) private readonly shipments: ShipmentRepository,
    @Inject(WEBHOOK_EVENT_STORE) private readonly webhooks: WebhookEventStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: ApplyCarrierEventInput): Promise<{ applied: boolean }> {
    const fresh = await this.webhooks.recordOnce(input.provider, input.providerEventId);
    if (!fresh) return { applied: false };

    const shipment = await this.shipments.findByCarrierHandle(input.carrierHandle);
    if (!shipment) throw new NotFoundError('shipment not found for carrier handle');

    const now = this.clock.now();
    shipment.transitionTo(input.toStatus, now);
    await this.shipments.save(shipment);
    await this.events.publishAll(shipment.pullPendingEvents());
    return { applied: true };
  }
}
