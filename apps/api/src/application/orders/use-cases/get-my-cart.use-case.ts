import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type { CartSnapshot, OwnerId } from '../../../domain/orders';
import type { CartRepository } from '../ports/cart-repository.port';
import { CART_REPOSITORY } from '../tokens';

@Injectable()
export class GetMyCartUseCase implements UseCase<{ owner: OwnerId }, CartSnapshot | null> {
  constructor(@Inject(CART_REPOSITORY) private readonly carts: CartRepository) {}

  async execute(input: { owner: OwnerId }): Promise<CartSnapshot | null> {
    const cart = await this.carts.findByOwner(input.owner);
    return cart ? cart.snapshot() : null;
  }
}
