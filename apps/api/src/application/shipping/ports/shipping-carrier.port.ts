import type { CarrierId } from '../../../domain/shipping';

export interface CreateShipmentRequest {
  orderId: string;
  codAmountMinor: number | null;
  address: { governorate: string; street: string; name: string; phone: string };
}

export interface ShipmentHandle {
  carrier: CarrierId;
  carrierHandle: string;
  waybillUrl?: string;
  trackingUrl?: string;
}

export interface ShippingCarrier {
  readonly id: CarrierId;
  createShipment(req: CreateShipmentRequest): Promise<ShipmentHandle>;
}
