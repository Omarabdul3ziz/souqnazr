import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { Product, ProductId } from '../../../domain/catalog';
import type { FrameShape, FrameMaterial, Gender } from '../../../domain/catalog';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../../ports/tokens';
import type { ProductRepository } from '../ports/product-repository.port';
import { PRODUCT_REPOSITORY } from '../tokens';

export interface CreateProductInput {
  sellerId: string;
  name: { ar: string; en?: string };
  description: { ar: string; en?: string };
  frame: {
    brand: string;
    shape: FrameShape;
    material: FrameMaterial;
    color: string;
    gender: Gender;
  };
  priceMinor: number;
  stock: number;
}

export interface CreateProductOutput {
  id: string;
}

@Injectable()
export class CreateProductUseCase implements UseCase<CreateProductInput, CreateProductOutput> {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: CreateProductInput): Promise<CreateProductOutput> {
    const now = this.clock.now();
    const product = Product.create({
      id: ProductId.of(this.ids.next()),
      sellerId: input.sellerId,
      name: input.name,
      description: input.description,
      frame: input.frame,
      priceMinor: input.priceMinor,
      stock: input.stock,
      now,
    });
    await this.products.save(product);
    await this.events.publishAll(product.pullPendingEvents());
    return { id: product.id.value };
  }
}
