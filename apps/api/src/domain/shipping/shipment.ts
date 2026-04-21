import { ValidationError } from '../../application/shared/errors';
import { AggregateRoot, DomainEvent } from '../shared';
import { assertShipmentTransition, type ShipmentStatus } from './shipment-status';

export type CarrierId = 'bosta' | 'bosta_stub' | 'aramex';

export interface ShipmentSnapshot {
  id: string;
  orderId: string;
  carrier: CarrierId;
  carrierHandle: string;
  status: ShipmentStatus;
  codAmountMinor: number | null;
  createdAt: Date;
  updatedAt: Date;
  deliveredAt: Date | null;
}

export class ShipmentDelivered extends DomainEvent {
  readonly name = 'shipping.shipment.delivered';
  constructor(
    readonly shipmentId: string,
    readonly orderId: string,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

export class ShipmentStatusChanged extends DomainEvent {
  readonly name = 'shipping.shipment.status_changed';
  constructor(
    readonly shipmentId: string,
    readonly orderId: string,
    readonly from: ShipmentStatus,
    readonly to: ShipmentStatus,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

class ShipmentId {
  constructor(readonly value: string) {}
}

export class Shipment extends AggregateRoot<ShipmentId> {
  private _orderId: string;
  private _carrier: CarrierId;
  private _carrierHandle: string;
  private _status: ShipmentStatus;
  private _codAmountMinor: number | null;
  private _createdAt: Date;
  private _updatedAt: Date;
  private _deliveredAt: Date | null;

  private constructor(params: {
    id: ShipmentId;
    orderId: string;
    carrier: CarrierId;
    carrierHandle: string;
    status: ShipmentStatus;
    codAmountMinor: number | null;
    createdAt: Date;
    updatedAt: Date;
    deliveredAt: Date | null;
  }) {
    super(params.id);
    this._orderId = params.orderId;
    this._carrier = params.carrier;
    this._carrierHandle = params.carrierHandle;
    this._status = params.status;
    this._codAmountMinor = params.codAmountMinor;
    this._createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
    this._deliveredAt = params.deliveredAt;
  }

  static create(params: {
    id: string;
    orderId: string;
    carrier: CarrierId;
    carrierHandle: string;
    codAmountMinor: number | null;
    now: Date;
  }): Shipment {
    if (params.codAmountMinor !== null && params.codAmountMinor < 0) {
      throw new ValidationError('invalid cod amount');
    }
    return new Shipment({
      id: new ShipmentId(params.id),
      orderId: params.orderId,
      carrier: params.carrier,
      carrierHandle: params.carrierHandle,
      status: 'created',
      codAmountMinor: params.codAmountMinor,
      createdAt: params.now,
      updatedAt: params.now,
      deliveredAt: null,
    });
  }

  static rehydrate(snap: ShipmentSnapshot): Shipment {
    return new Shipment({
      id: new ShipmentId(snap.id),
      orderId: snap.orderId,
      carrier: snap.carrier,
      carrierHandle: snap.carrierHandle,
      status: snap.status,
      codAmountMinor: snap.codAmountMinor,
      createdAt: snap.createdAt,
      updatedAt: snap.updatedAt,
      deliveredAt: snap.deliveredAt,
    });
  }

  transitionTo(to: ShipmentStatus, now: Date): void {
    const from = this._status;
    if (from === to) return;
    assertShipmentTransition(from, to);
    this._status = to;
    this._updatedAt = now;
    if (to === 'delivered') this._deliveredAt = now;
    this.recordEvent(new ShipmentStatusChanged(this.id.value, this._orderId, from, to, now));
    if (to === 'delivered') {
      this.recordEvent(new ShipmentDelivered(this.id.value, this._orderId, now));
    }
  }

  get status(): ShipmentStatus {
    return this._status;
  }
  get orderId(): string {
    return this._orderId;
  }

  snapshot(): ShipmentSnapshot {
    return {
      id: this.id.value,
      orderId: this._orderId,
      carrier: this._carrier,
      carrierHandle: this._carrierHandle,
      status: this._status,
      codAmountMinor: this._codAmountMinor,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
      deliveredAt: this._deliveredAt,
    };
  }
}
