import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateShipmentRequest,
  ShipmentHandle,
  ShippingCarrier,
} from '../../../application/shipping/ports/shipping-carrier.port';
import type { IdGenerator } from '../../../application/ports/id-generator.port';
import { ID_GENERATOR } from '../../../application/ports/tokens';

// Stand-in for Bosta. Returns a carrierHandle that equals a freshly-minted uuid so we
// can later use the same id as the Shipment aggregate id (bypassing the "create, then
// attach the handle" dance for the stub).
@Injectable()
export class BostaStubCarrier implements ShippingCarrier {
  readonly id = 'bosta_stub' as const;

  constructor(@Inject(ID_GENERATOR) private readonly ids: IdGenerator) {}

  async createShipment(_req: CreateShipmentRequest): Promise<ShipmentHandle> {
    const handle = this.ids.next();
    return {
      carrier: 'bosta_stub',
      carrierHandle: handle,
      waybillUrl: `stub://waybill/${handle}`,
      trackingUrl: `stub://tracking/${randomUUID()}`,
    };
  }
}
