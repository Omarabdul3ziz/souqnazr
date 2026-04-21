import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type { OwnerId } from '../../../domain/orders';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import { CLOCK, ID_GENERATOR } from '../../ports/tokens';
import type { ProductEventRepository } from '../ports/product-event-repository.port';
import { PRODUCT_EVENT_REPOSITORY } from '../tokens';

export interface RecordProductViewInput {
  viewer: OwnerId;
  productId: string;
}

@Injectable()
export class RecordProductViewUseCase implements UseCase<RecordProductViewInput, void> {
  constructor(
    @Inject(PRODUCT_EVENT_REPOSITORY) private readonly events: ProductEventRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async execute(input: RecordProductViewInput): Promise<void> {
    await this.events.record({
      id: this.ids.next(),
      viewer: input.viewer,
      productId: input.productId,
      eventType: 'viewed',
      occurredAt: this.clock.now(),
    });
  }
}
