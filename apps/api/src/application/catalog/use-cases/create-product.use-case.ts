import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { ConflictError } from '../../shared/errors';
import { Product, ProductId } from '../../../domain/catalog';
import type { FrameShape, FrameMaterial, Gender } from '../../../domain/catalog';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../../ports/tokens';
import type { ProductRepository } from '../ports/product-repository.port';
import { PRODUCT_REPOSITORY } from '../tokens';
import type { FeatureFlags } from '../../monetization/ports/feature-flags.port';
import type { SubscriptionRepository } from '../../monetization/ports/subscription-repository.port';
import { FEATURE_FLAGS, SUBSCRIPTION_REPOSITORY } from '../../monetization/tokens';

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
    @Inject(FEATURE_FLAGS) private readonly flags: FeatureFlags,
    @Inject(SUBSCRIPTION_REPOSITORY)
    private readonly subscriptions: SubscriptionRepository,
  ) {}

  async execute(input: CreateProductInput): Promise<CreateProductOutput> {
    const now = this.clock.now();

    if (await this.flags.isEnabled('subscription_enabled')) {
      const sub = await this.subscriptions.findActiveForSeller(input.sellerId);
      if (!sub) {
        throw new ConflictError('an active seller subscription is required to list products');
      }
      const cap = sub.tier.limits.maxActiveProducts;
      if (cap !== null) {
        const listed = await this.products.listBySeller(input.sellerId, { limit: 1, offset: 0 });
        // Reuse the existing pagination (total) to count — cheap for small catalogs.
        if (listed.total >= cap) {
          throw new ConflictError(
            `tier ${sub.tier.name} allows up to ${cap} listings (current: ${listed.total})`,
          );
        }
      }
    }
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
