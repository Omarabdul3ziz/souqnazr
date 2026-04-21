import type { OwnerId } from '../../../domain/orders';

export type ProductEventType =
  | 'viewed'
  | 'cart_added'
  | 'cart_removed'
  | 'wishlisted'
  | 'purchased';

export interface ProductEventRecord {
  id: string;
  viewer: OwnerId;
  productId: string;
  eventType: ProductEventType;
  occurredAt: Date;
}

export interface ProductEventRepository {
  record(event: ProductEventRecord): Promise<void>;
}
