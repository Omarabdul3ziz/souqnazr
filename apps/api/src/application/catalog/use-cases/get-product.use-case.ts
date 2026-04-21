import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError } from '../../shared/errors';
import { ProductId, type ProductSnapshot } from '../../../domain/catalog';
import type { ProductRepository } from '../ports/product-repository.port';
import { PRODUCT_REPOSITORY } from '../tokens';

export interface GetProductInput {
  id: string;
}

@Injectable()
export class GetProductUseCase implements UseCase<GetProductInput, ProductSnapshot> {
  constructor(@Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository) {}

  async execute(input: GetProductInput): Promise<ProductSnapshot> {
    const product = await this.products.findById(ProductId.of(input.id));
    if (!product) {
      throw new NotFoundError(`product ${input.id} not found`);
    }
    return product.snapshot();
  }
}
