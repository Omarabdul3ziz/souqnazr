import { DomainEvent } from '../shared';
import type { ProductId } from './product-id';
import type { ProductStatus } from './product-status';

export class ProductCreated extends DomainEvent {
  readonly name = 'catalog.product.created';
  readonly productId: ProductId;
  readonly sellerId: string;

  constructor(productId: ProductId, sellerId: string, occurredAt?: Date) {
    super(occurredAt);
    this.productId = productId;
    this.sellerId = sellerId;
  }
}

export class ProductPriceChanged extends DomainEvent {
  readonly name = 'catalog.product.price_changed';
  readonly productId: ProductId;
  readonly oldPriceMinor: number;
  readonly newPriceMinor: number;

  constructor(
    productId: ProductId,
    oldPriceMinor: number,
    newPriceMinor: number,
    occurredAt?: Date,
  ) {
    super(occurredAt);
    this.productId = productId;
    this.oldPriceMinor = oldPriceMinor;
    this.newPriceMinor = newPriceMinor;
  }
}

export class ProductStatusChanged extends DomainEvent {
  readonly name = 'catalog.product.status_changed';
  readonly productId: ProductId;
  readonly from: ProductStatus;
  readonly to: ProductStatus;

  constructor(productId: ProductId, from: ProductStatus, to: ProductStatus, occurredAt?: Date) {
    super(occurredAt);
    this.productId = productId;
    this.from = from;
    this.to = to;
  }
}
