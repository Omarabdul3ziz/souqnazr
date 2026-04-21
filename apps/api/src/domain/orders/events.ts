import { DomainEvent } from '../shared';
import type { OrderStatus } from './order-status';

export class OrderPlaced extends DomainEvent {
  readonly name = 'orders.order.placed';
  constructor(
    readonly orderId: string,
    readonly totalMinor: number,
    readonly paymentMethod: 'cod' | 'online',
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

export class OrderStatusChanged extends DomainEvent {
  readonly name = 'orders.order.status_changed';
  constructor(
    readonly orderId: string,
    readonly from: OrderStatus,
    readonly to: OrderStatus,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}
