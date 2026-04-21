import { ValidationError } from '../../application/shared/errors';

export const ORDER_STATUSES = [
  'pending_payment', // online: waiting for webhook
  'awaiting_cod', // cod: will flip to paid on delivery
  'paid',
  'cancelled',
  'refunded',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const ALLOWED: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['paid', 'cancelled'],
  awaiting_cod: ['paid', 'cancelled'],
  paid: ['refunded'],
  cancelled: [],
  refunded: [],
};

export function assertOrderTransition(from: OrderStatus, to: OrderStatus): void {
  if (from === to) return;
  if (!ALLOWED[from].includes(to)) {
    throw new ValidationError(`cannot transition order from ${from} to ${to}`);
  }
}
