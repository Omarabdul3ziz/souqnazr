import type { Cart, OwnerId } from '../../../domain/orders';

export interface CartRepository {
  findByOwner(owner: OwnerId): Promise<Cart | null>;
  save(cart: Cart): Promise<void>;
  deleteByOwner(owner: OwnerId): Promise<void>;
  reassignOwner(from: OwnerId, to: OwnerId): Promise<void>;
}
