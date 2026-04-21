import { ValidationError } from '../../application/shared/errors';

export const PRODUCT_STATUSES = ['pending_moderation', 'active', 'hidden', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  pending_moderation: ['active', 'hidden', 'archived'],
  active: ['hidden', 'archived'],
  hidden: ['active', 'archived'],
  archived: [],
};

export function assertTransition(from: ProductStatus, to: ProductStatus): void {
  if (from === to) return;
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new ValidationError(`cannot transition product from ${from} to ${to}`);
  }
}
