import { ValidationError } from '../../application/shared/errors';

export const SHIPMENT_STATUSES = [
  'created',
  'picked_up',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'failed',
  'returned',
  'cancelled',
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

const ALLOWED: Record<ShipmentStatus, ShipmentStatus[]> = {
  created: ['picked_up', 'cancelled'],
  picked_up: ['in_transit', 'failed', 'returned'],
  in_transit: ['out_for_delivery', 'failed', 'returned'],
  out_for_delivery: ['delivered', 'failed', 'returned'],
  delivered: ['returned'],
  failed: [],
  returned: [],
  cancelled: [],
};

export function assertShipmentTransition(from: ShipmentStatus, to: ShipmentStatus): void {
  if (from === to) return;
  if (!ALLOWED[from].includes(to)) {
    throw new ValidationError(`cannot transition shipment from ${from} to ${to}`);
  }
}
