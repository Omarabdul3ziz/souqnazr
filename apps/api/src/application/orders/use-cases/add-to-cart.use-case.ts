import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError, ValidationError } from '../../shared/errors';
import { Cart, type OwnerId } from '../../../domain/orders';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import { CLOCK, ID_GENERATOR } from '../../ports/tokens';
import type { CartRepository } from '../ports/cart-repository.port';
import { CART_REPOSITORY } from '../tokens';
import type { ProductRepository } from '../../catalog/ports/product-repository.port';
import { PRODUCT_REPOSITORY } from '../../catalog/tokens';
import { ProductId } from '../../../domain/catalog';

export interface AddToCartInput {
  owner: OwnerId;
  productId: string;
  quantity: number;
}

@Injectable()
export class AddToCartUseCase implements UseCase<AddToCartInput, { cartId: string }> {
  constructor(
    @Inject(CART_REPOSITORY) private readonly carts: CartRepository,
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async execute(input: AddToCartInput): Promise<{ cartId: string }> {
    if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      throw new ValidationError('quantity must be a positive integer');
    }
    const product = await this.products.findById(ProductId.of(input.productId));
    if (!product) throw new NotFoundError(`product ${input.productId} not found`);
    const snap = product.snapshot();
    if (snap.status !== 'active') {
      throw new ValidationError('product is not available for purchase');
    }
    if (snap.stock < input.quantity) {
      throw new ValidationError(`insufficient stock: ${snap.stock} available`);
    }

    const now = this.clock.now();
    let cart = await this.carts.findByOwner(input.owner);
    if (!cart) {
      cart = Cart.create(this.ids.next(), input.owner, now);
    }
    cart.addOrBumpItem(
      {
        productId: snap.id,
        quantity: input.quantity,
        unitPriceMinor: snap.priceMinor,
        sellerId: snap.sellerId,
      },
      now,
    );
    await this.carts.save(cart);
    return { cartId: cart.snapshot().id };
  }
}
