import { Module } from '@nestjs/common';
import { SHIPMENT_REPOSITORY, SHIPPING_CARRIER } from '../application/shipping/tokens';
import { CreateShipmentUseCase } from '../application/shipping/use-cases/create-shipment.use-case';
import { ApplyCarrierEventUseCase } from '../application/shipping/use-cases/apply-carrier-event.use-case';
import { PostgresShipmentRepository } from '../adapters/out/persistence/shipping/postgres-shipment.repository';
import { BostaStubCarrier } from '../adapters/out/shipping/bosta-stub.carrier';
import { ShippingController } from '../adapters/in/http/shipping/shipping.controller';
import { OrdersModule } from './orders.module';
import { ShippingSubscribers } from './shipping-subscribers';

@Module({
  imports: [OrdersModule],
  controllers: [ShippingController],
  providers: [
    CreateShipmentUseCase,
    ApplyCarrierEventUseCase,
    { provide: SHIPMENT_REPOSITORY, useClass: PostgresShipmentRepository },
    { provide: SHIPPING_CARRIER, useClass: BostaStubCarrier },
    ShippingSubscribers,
  ],
})
export class ShippingModule {}
