import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type { ProductSnapshot } from '../../../domain/catalog';
import type { Paginated, ProductRepository } from '../ports/product-repository.port';
import { PRODUCT_REPOSITORY } from '../tokens';

export interface ListActiveProductsInput {
  limit: number;
  offset: number;
}

@Injectable()
export class ListActiveProductsUseCase implements UseCase<
  ListActiveProductsInput,
  Paginated<ProductSnapshot>
> {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(input: ListActiveProductsInput): Promise<Paginated<ProductSnapshot>> {
    const { items, total } = await this.products.listActive({
      limit: input.limit,
      offset: input.offset,
    });
    return { items: items.map((p) => p.snapshot()), total };
  }
}
