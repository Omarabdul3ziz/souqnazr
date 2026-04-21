import { Module } from '@nestjs/common';
import {
  CART_REPOSITORY,
  ORDER_REPOSITORY,
  PAYMENT_GATEWAY_REGISTRY,
  PAYMENT_INTENT_REPOSITORY,
  WEBHOOK_EVENT_STORE,
} from '../application/orders/tokens';
import { AddToCartUseCase } from '../application/orders/use-cases/add-to-cart.use-case';
import { GetMyCartUseCase } from '../application/orders/use-cases/get-my-cart.use-case';
import { CheckoutUseCase } from '../application/orders/use-cases/checkout.use-case';
import { ConfirmOnlinePaymentUseCase } from '../application/orders/use-cases/confirm-online-payment.use-case';
import { MarkCodDeliveredUseCase } from '../application/orders/use-cases/mark-cod-delivered.use-case';
import { PostgresCartRepository } from '../adapters/out/persistence/orders/postgres-cart.repository';
import { PostgresOrderRepository } from '../adapters/out/persistence/orders/postgres-order.repository';
import { PostgresPaymentIntentRepository } from '../adapters/out/persistence/orders/postgres-payment-intent.repository';
import { PostgresWebhookEventStore } from '../adapters/out/persistence/orders/postgres-webhook-event.store';
import { CodGateway } from '../adapters/out/payments/cod-gateway';
import { StubOnlineGateway } from '../adapters/out/payments/stub-online-gateway';
import { StaticPaymentGatewayRegistry } from '../adapters/out/payments/payment-gateway.registry';
import { OrdersGuestDataOwner } from '../adapters/out/persistence/orders/orders-guest-data-owner';
import { CartController } from '../adapters/in/http/orders/cart.controller';
import { CheckoutController } from '../adapters/in/http/orders/checkout.controller';
import { PaymentsWebhookController } from '../adapters/in/http/orders/payments-webhook.controller';
// We depend on the Catalog product repository for checkout stock checks.
import { PRODUCT_REPOSITORY } from '../application/catalog/tokens';
import { PostgresProductRepository } from '../adapters/out/persistence/catalog/postgres-product.repository';

@Module({
  controllers: [CartController, CheckoutController, PaymentsWebhookController],
  providers: [
    AddToCartUseCase,
    GetMyCartUseCase,
    CheckoutUseCase,
    ConfirmOnlinePaymentUseCase,
    MarkCodDeliveredUseCase,
    { provide: CART_REPOSITORY, useClass: PostgresCartRepository },
    { provide: ORDER_REPOSITORY, useClass: PostgresOrderRepository },
    { provide: PAYMENT_INTENT_REPOSITORY, useClass: PostgresPaymentIntentRepository },
    { provide: WEBHOOK_EVENT_STORE, useClass: PostgresWebhookEventStore },
    { provide: PRODUCT_REPOSITORY, useClass: PostgresProductRepository },
    CodGateway,
    StubOnlineGateway,
    { provide: PAYMENT_GATEWAY_REGISTRY, useClass: StaticPaymentGatewayRegistry },
    OrdersGuestDataOwner,
  ],
  exports: [
    OrdersGuestDataOwner,
    ORDER_REPOSITORY,
    PAYMENT_INTENT_REPOSITORY,
    WEBHOOK_EVENT_STORE,
    MarkCodDeliveredUseCase,
  ],
})
export class OrdersModule {}
