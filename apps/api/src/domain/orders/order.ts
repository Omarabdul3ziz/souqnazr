import { ValidationError } from '../../application/shared/errors';
import { AggregateRoot } from '../shared';
import type { OwnerId } from './owner-id';
import { assertOrderTransition, type OrderStatus } from './order-status';
import { OrderPlaced, OrderStatusChanged } from './events';

export interface OrderItemSnapshot {
  productId: string;
  sellerId: string;
  quantity: number;
  unitPriceMinor: number;
  subtotalMinor: number;
}

export interface OrderSnapshot {
  id: string;
  buyer: OwnerId;
  items: OrderItemSnapshot[];
  subtotalMinor: number;
  shippingFeeMinor: number;
  totalMinor: number;
  currency: 'EGP';
  paymentMethod: 'cod' | 'online';
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

class OrderId {
  constructor(readonly value: string) {}
}

export class Order extends AggregateRoot<OrderId> {
  private _buyer: OwnerId;
  private _items: OrderItemSnapshot[];
  private _shippingFeeMinor: number;
  private _status: OrderStatus;
  private _paymentMethod: 'cod' | 'online';
  private _createdAt: Date;
  private _updatedAt: Date;

  private constructor(params: {
    id: OrderId;
    buyer: OwnerId;
    items: OrderItemSnapshot[];
    shippingFeeMinor: number;
    status: OrderStatus;
    paymentMethod: 'cod' | 'online';
    createdAt: Date;
    updatedAt: Date;
  }) {
    super(params.id);
    this._buyer = params.buyer;
    this._items = params.items;
    this._shippingFeeMinor = params.shippingFeeMinor;
    this._status = params.status;
    this._paymentMethod = params.paymentMethod;
    this._createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  static place(params: {
    id: string;
    buyer: OwnerId;
    items: Array<{ productId: string; sellerId: string; quantity: number; unitPriceMinor: number }>;
    shippingFeeMinor: number;
    paymentMethod: 'cod' | 'online';
    now: Date;
  }): Order {
    if (params.items.length === 0) {
      throw new ValidationError('cannot place an empty order');
    }
    if (!Number.isInteger(params.shippingFeeMinor) || params.shippingFeeMinor < 0) {
      throw new ValidationError('invalid shipping fee');
    }
    const items: OrderItemSnapshot[] = params.items.map((i) => {
      if (!Number.isInteger(i.quantity) || i.quantity < 1) {
        throw new ValidationError('quantity must be a positive integer');
      }
      if (!Number.isInteger(i.unitPriceMinor) || i.unitPriceMinor < 0) {
        throw new ValidationError('invalid unit price');
      }
      return {
        productId: i.productId,
        sellerId: i.sellerId,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        subtotalMinor: i.unitPriceMinor * i.quantity,
      };
    });

    const initialStatus: OrderStatus =
      params.paymentMethod === 'cod' ? 'awaiting_cod' : 'pending_payment';

    const order = new Order({
      id: new OrderId(params.id),
      buyer: params.buyer,
      items,
      shippingFeeMinor: params.shippingFeeMinor,
      status: initialStatus,
      paymentMethod: params.paymentMethod,
      createdAt: params.now,
      updatedAt: params.now,
    });
    order.recordEvent(
      new OrderPlaced(order.id.value, order.totalMinor, order.paymentMethod, params.now),
    );
    return order;
  }

  static rehydrate(snap: OrderSnapshot): Order {
    return new Order({
      id: new OrderId(snap.id),
      buyer: snap.buyer,
      items: snap.items,
      shippingFeeMinor: snap.shippingFeeMinor,
      status: snap.status,
      paymentMethod: snap.paymentMethod,
      createdAt: snap.createdAt,
      updatedAt: snap.updatedAt,
    });
  }

  markPaid(now: Date): void {
    this.transition('paid', now);
  }
  cancel(now: Date): void {
    this.transition('cancelled', now);
  }
  refund(now: Date): void {
    this.transition('refunded', now);
  }

  private transition(to: OrderStatus, now: Date): void {
    const from = this._status;
    if (from === to) return;
    assertOrderTransition(from, to);
    this._status = to;
    this._updatedAt = now;
    this.recordEvent(new OrderStatusChanged(this.id.value, from, to, now));
  }

  get status(): OrderStatus {
    return this._status;
  }
  get paymentMethod(): 'cod' | 'online' {
    return this._paymentMethod;
  }
  get subtotalMinor(): number {
    return this._items.reduce((acc, i) => acc + i.subtotalMinor, 0);
  }
  get totalMinor(): number {
    return this.subtotalMinor + this._shippingFeeMinor;
  }

  snapshot(): OrderSnapshot {
    return {
      id: this.id.value,
      buyer: this._buyer,
      items: this._items.map((i) => ({ ...i })),
      subtotalMinor: this.subtotalMinor,
      shippingFeeMinor: this._shippingFeeMinor,
      totalMinor: this.totalMinor,
      currency: 'EGP',
      paymentMethod: this._paymentMethod,
      status: this._status,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }
}
