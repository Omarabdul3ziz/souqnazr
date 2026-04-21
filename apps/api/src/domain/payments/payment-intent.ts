import { ValidationError } from '../../application/shared/errors';
import { AggregateRoot, DomainEvent } from '../shared';

export const PAYMENT_INTENT_STATUSES = [
  'requires_confirmation', // online: waiting for webhook
  'awaiting_cod', // cod: collected on delivery
  'succeeded',
  'failed',
  'cancelled',
] as const;
export type PaymentIntentStatus = (typeof PAYMENT_INTENT_STATUSES)[number];

export type PaymentGatewayId = 'cod' | 'stub' | 'stripe' | 'paymob';

export interface PaymentIntentSnapshot {
  id: string;
  orderId: string;
  gateway: PaymentGatewayId;
  providerIntentId: string | null;
  amountMinor: number;
  status: PaymentIntentStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class PaymentSucceeded extends DomainEvent {
  readonly name = 'payments.intent.succeeded';
  constructor(
    readonly intentId: string,
    readonly orderId: string,
    readonly amountMinor: number,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

export class PaymentFailed extends DomainEvent {
  readonly name = 'payments.intent.failed';
  constructor(
    readonly intentId: string,
    readonly orderId: string,
    readonly reason: string,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

class IntentId {
  constructor(readonly value: string) {}
}

const ALLOWED: Record<PaymentIntentStatus, PaymentIntentStatus[]> = {
  requires_confirmation: ['succeeded', 'failed', 'cancelled'],
  awaiting_cod: ['succeeded', 'cancelled'],
  succeeded: [],
  failed: [],
  cancelled: [],
};

export class PaymentIntent extends AggregateRoot<IntentId> {
  private _orderId: string;
  private _gateway: PaymentGatewayId;
  private _providerIntentId: string | null;
  private _amountMinor: number;
  private _status: PaymentIntentStatus;
  private _createdAt: Date;
  private _updatedAt: Date;

  private constructor(params: {
    id: IntentId;
    orderId: string;
    gateway: PaymentGatewayId;
    providerIntentId: string | null;
    amountMinor: number;
    status: PaymentIntentStatus;
    createdAt: Date;
    updatedAt: Date;
  }) {
    super(params.id);
    this._orderId = params.orderId;
    this._gateway = params.gateway;
    this._providerIntentId = params.providerIntentId;
    this._amountMinor = params.amountMinor;
    this._status = params.status;
    this._createdAt = params.createdAt;
    this._updatedAt = params.updatedAt;
  }

  static create(params: {
    id: string;
    orderId: string;
    gateway: PaymentGatewayId;
    amountMinor: number;
    status: PaymentIntentStatus;
    now: Date;
  }): PaymentIntent {
    if (!Number.isInteger(params.amountMinor) || params.amountMinor < 0) {
      throw new ValidationError('invalid amount');
    }
    return new PaymentIntent({
      id: new IntentId(params.id),
      orderId: params.orderId,
      gateway: params.gateway,
      providerIntentId: null,
      amountMinor: params.amountMinor,
      status: params.status,
      createdAt: params.now,
      updatedAt: params.now,
    });
  }

  static rehydrate(snap: PaymentIntentSnapshot): PaymentIntent {
    return new PaymentIntent({
      id: new IntentId(snap.id),
      orderId: snap.orderId,
      gateway: snap.gateway,
      providerIntentId: snap.providerIntentId,
      amountMinor: snap.amountMinor,
      status: snap.status,
      createdAt: snap.createdAt,
      updatedAt: snap.updatedAt,
    });
  }

  attachProviderIntentId(id: string, now: Date): void {
    this._providerIntentId = id;
    this._updatedAt = now;
  }

  succeed(now: Date): void {
    this.transition('succeeded', now);
    this.recordEvent(new PaymentSucceeded(this.id.value, this._orderId, this._amountMinor, now));
  }

  fail(reason: string, now: Date): void {
    this.transition('failed', now);
    this.recordEvent(new PaymentFailed(this.id.value, this._orderId, reason, now));
  }

  cancel(now: Date): void {
    this.transition('cancelled', now);
  }

  private transition(to: PaymentIntentStatus, now: Date): void {
    if (this._status === to) return;
    if (!ALLOWED[this._status].includes(to)) {
      throw new ValidationError(`cannot transition intent from ${this._status} to ${to}`);
    }
    this._status = to;
    this._updatedAt = now;
  }

  get orderId(): string {
    return this._orderId;
  }
  get status(): PaymentIntentStatus {
    return this._status;
  }
  get gateway(): PaymentGatewayId {
    return this._gateway;
  }
  get amountMinor(): number {
    return this._amountMinor;
  }

  snapshot(): PaymentIntentSnapshot {
    return {
      id: this.id.value,
      orderId: this._orderId,
      gateway: this._gateway,
      providerIntentId: this._providerIntentId,
      amountMinor: this._amountMinor,
      status: this._status,
      createdAt: this._createdAt,
      updatedAt: this._updatedAt,
    };
  }
}
