import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { ConflictError, ValidationError } from '../../shared/errors';
import { Order, type OwnerId } from '../../../domain/orders';
import { PaymentIntent } from '../../../domain/payments';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../../ports/tokens';
import type { CartRepository } from '../ports/cart-repository.port';
import type { OrderRepository } from '../ports/order-repository.port';
import type { PaymentIntentRepository } from '../ports/payment-intent-repository.port';
import type { IntentHandle, PaymentGatewayRegistry } from '../ports/payment-gateway.port';
import type { ShippingFeeRepository } from '../../shipping/ports/shipping-fee-repository.port';
import { SHIPPING_FEE_REPOSITORY } from '../../shipping/tokens';
import {
  CART_REPOSITORY,
  ORDER_REPOSITORY,
  PAYMENT_GATEWAY_REGISTRY,
  PAYMENT_INTENT_REPOSITORY,
} from '../tokens';

const FLAT_FALLBACK_MINOR = 10000;

export interface CheckoutInput {
  buyer: OwnerId;
  paymentMethod: 'cod' | 'online';
  shippingAddress?: { governorate: string };
}

export interface CheckoutOutput {
  orderId: string;
  paymentIntentId: string;
  totalMinor: number;
  shippingFeeMinor: number;
  paymentMethod: 'cod' | 'online';
  intentHandle: IntentHandle | null;
}

@Injectable()
export class CheckoutUseCase implements UseCase<CheckoutInput, CheckoutOutput> {
  constructor(
    @Inject(CART_REPOSITORY) private readonly carts: CartRepository,
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(PAYMENT_INTENT_REPOSITORY) private readonly intents: PaymentIntentRepository,
    @Inject(PAYMENT_GATEWAY_REGISTRY) private readonly gateways: PaymentGatewayRegistry,
    @Inject(SHIPPING_FEE_REPOSITORY) private readonly shippingFees: ShippingFeeRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: CheckoutInput): Promise<CheckoutOutput> {
    if (input.paymentMethod !== 'cod' && input.paymentMethod !== 'online') {
      throw new ValidationError('invalid paymentMethod');
    }
    const cart = await this.carts.findByOwner(input.buyer);
    if (!cart || cart.isEmpty) {
      throw new ConflictError('cart is empty');
    }
    const now = this.clock.now();

    const governorate = input.shippingAddress?.governorate ?? 'default';
    const shippingFeeMinor =
      (await this.shippingFees.lookup({ governorate, weightBandKg: '0-1' })) ?? FLAT_FALLBACK_MINOR;

    const order = Order.place({
      id: this.ids.next(),
      buyer: input.buyer,
      items: cart.items.map((i) => ({
        productId: i.productId,
        sellerId: i.sellerId,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
      })),
      shippingFeeMinor,
      paymentMethod: input.paymentMethod,
      now,
    });

    const gateway = this.gateways.forMethod(input.paymentMethod);
    const initialStatus = input.paymentMethod === 'cod' ? 'awaiting_cod' : 'requires_confirmation';
    const intent = PaymentIntent.create({
      id: this.ids.next(),
      orderId: order.snapshot().id,
      gateway: gateway.id,
      amountMinor: order.totalMinor,
      status: initialStatus,
      now,
    });

    let handle: IntentHandle | null = null;
    if (input.paymentMethod === 'online') {
      handle = await gateway.createIntent({
        orderId: order.snapshot().id,
        amountMinor: order.totalMinor,
      });
      intent.attachProviderIntentId(handle.providerIntentId, now);
    } else {
      intent.attachProviderIntentId(`cod:${order.snapshot().id}`, now);
    }

    await this.orders.save(order);
    await this.intents.save(intent);
    await this.carts.deleteByOwner(input.buyer);
    await this.events.publishAll(order.pullPendingEvents());
    await this.events.publishAll(intent.pullPendingEvents());

    return {
      orderId: order.snapshot().id,
      paymentIntentId: intent.snapshot().id,
      totalMinor: order.totalMinor,
      shippingFeeMinor,
      paymentMethod: input.paymentMethod,
      intentHandle: handle,
    };
  }
}
