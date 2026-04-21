import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { ConflictError, NotFoundError } from '../../shared/errors';
import { Shipment } from '../../../domain/shipping';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../../ports/tokens';
import type { OrderRepository } from '../../orders/ports/order-repository.port';
import { ORDER_REPOSITORY } from '../../orders/tokens';
import type { ShipmentRepository } from '../ports/shipment-repository.port';
import type { ShippingCarrier } from '../ports/shipping-carrier.port';
import { SHIPMENT_REPOSITORY, SHIPPING_CARRIER } from '../tokens';

export interface CreateShipmentInput {
  orderId: string;
  address: { governorate: string; street: string; name: string; phone: string };
  // Caller must be verified as the seller for the order (HTTP layer enforces).
  callerUserId: string;
}

@Injectable()
export class CreateShipmentUseCase implements UseCase<
  CreateShipmentInput,
  { shipmentId: string; carrierHandle: string }
> {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(SHIPMENT_REPOSITORY) private readonly shipments: ShipmentRepository,
    @Inject(SHIPPING_CARRIER) private readonly carrier: ShippingCarrier,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(
    input: CreateShipmentInput,
  ): Promise<{ shipmentId: string; carrierHandle: string }> {
    const order = await this.orders.findById(input.orderId);
    if (!order) throw new NotFoundError(`order ${input.orderId} not found`);
    const snap = order.snapshot();
    if (snap.status !== 'awaiting_cod' && snap.status !== 'paid') {
      throw new ConflictError(`order is not shippable in status ${snap.status}`);
    }
    const existing = await this.shipments.findByOrderId(snap.id);
    if (existing) throw new ConflictError('order already has a shipment');
    // Seller authorization: every order item must belong to the caller.
    const mismatchedSeller = snap.items.find((i) => i.sellerId !== input.callerUserId);
    if (mismatchedSeller) throw new ConflictError('order contains items from another seller');

    const codAmountMinor = snap.paymentMethod === 'cod' ? snap.totalMinor : null;
    const handle = await this.carrier.createShipment({
      orderId: snap.id,
      codAmountMinor,
      address: input.address,
    });
    const shipment = Shipment.create({
      id: this.ids.next(),
      orderId: snap.id,
      carrier: handle.carrier,
      carrierHandle: handle.carrierHandle,
      codAmountMinor,
      now: this.clock.now(),
    });
    await this.shipments.save(shipment);
    await this.events.publishAll(shipment.pullPendingEvents());
    return { shipmentId: shipment.snapshot().id, carrierHandle: handle.carrierHandle };
  }
}
