import type { Shipment } from '../../../domain/shipping';

export interface ShipmentRepository {
  save(shipment: Shipment): Promise<void>;
  findById(id: string): Promise<Shipment | null>;
  findByOrderId(orderId: string): Promise<Shipment | null>;
  findByCarrierHandle(handle: string): Promise<Shipment | null>;
}
