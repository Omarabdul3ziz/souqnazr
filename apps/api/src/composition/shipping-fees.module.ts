import { Global, Module } from '@nestjs/common';
import { SHIPPING_FEE_REPOSITORY } from '../application/shipping/tokens';
import { PostgresShippingFeeRepository } from '../adapters/out/persistence/shipping/postgres-shipping-fee.repository';

// Shipping fees are used at checkout (OrdersModule) and owned by Shipping. Exposing
// this tiny module globally avoids a module cycle between OrdersModule and ShippingModule.
@Global()
@Module({
  providers: [{ provide: SHIPPING_FEE_REPOSITORY, useClass: PostgresShippingFeeRepository }],
  exports: [SHIPPING_FEE_REPOSITORY],
})
export class ShippingFeesModule {}
