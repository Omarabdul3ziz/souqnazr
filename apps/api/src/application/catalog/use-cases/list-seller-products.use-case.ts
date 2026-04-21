import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type { ProductSnapshot } from '../../../domain/catalog';
import type { Paginated, ProductRepository } from '../ports/product-repository.port';
import { PRODUCT_REPOSITORY } from '../tokens';

export interface ListSellerProductsInput {
  sellerId: string;
  limit: number;
  offset: number;
}

@Injectable()
export class ListSellerProductsUseCase implements UseCase<
  ListSellerProductsInput,
  Paginated<ProductSnapshot>
> {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(input: ListSellerProductsInput): Promise<Paginated<ProductSnapshot>> {
    const { items, total } = await this.products.listBySeller(input.sellerId, {
      limit: input.limit,
      offset: input.offset,
    });
    return {
      items: items.map((p) => p.snapshot()),
      total,
    };
  }
}
