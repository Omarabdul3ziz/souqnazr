import { Inject, Injectable } from '@nestjs/common';
import type { GuestDataOwner } from '../../../../application/identity/ports/guest-data-owner.port';
import type { CartRepository } from '../../../../application/orders/ports/cart-repository.port';
import { CART_REPOSITORY } from '../../../../application/orders/tokens';

@Injectable()
export class OrdersGuestDataOwner implements GuestDataOwner {
  readonly name = 'orders.cart';

  constructor(@Inject(CART_REPOSITORY) private readonly carts: CartRepository) {}

  async reassignOwner(guestId: string, userId: string): Promise<void> {
    await this.carts.reassignOwner({ kind: 'guest', guestId }, { kind: 'user', userId });
  }
}
