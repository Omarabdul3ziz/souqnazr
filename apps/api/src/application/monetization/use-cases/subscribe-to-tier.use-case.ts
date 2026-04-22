import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError, ValidationError } from '../../shared/errors';
import type { IdGenerator } from '../../ports/id-generator.port';
import { ID_GENERATOR } from '../../ports/tokens';
import type { SubscriptionTierRepository } from '../ports/subscription-tier-repository.port';
import type { SubscriptionRepository } from '../ports/subscription-repository.port';
import { SUBSCRIPTION_REPOSITORY, SUBSCRIPTION_TIER_REPOSITORY } from '../tokens';

export interface SubscribeToTierInput {
  sellerId: string;
  tierId: string;
}

@Injectable()
export class SubscribeToTierUseCase implements UseCase<
  SubscribeToTierInput,
  { subscriptionId: string }
> {
  constructor(
    @Inject(SUBSCRIPTION_TIER_REPOSITORY) private readonly tiers: SubscriptionTierRepository,
    @Inject(SUBSCRIPTION_REPOSITORY) private readonly subscriptions: SubscriptionRepository,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async execute(input: SubscribeToTierInput): Promise<{ subscriptionId: string }> {
    const tier = await this.tiers.findById(input.tierId);
    if (!tier) throw new NotFoundError('tier not found');
    if (!tier.active) throw new ValidationError('tier is not active');
    const id = this.ids.next();
    await this.subscriptions.upsertForSeller({ id, sellerId: input.sellerId, tierId: tier.id });
    return { subscriptionId: id };
  }
}
