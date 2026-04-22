import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type {
  SubscriptionTier,
  SubscriptionTierRepository,
} from '../ports/subscription-tier-repository.port';
import { SUBSCRIPTION_TIER_REPOSITORY } from '../tokens';

@Injectable()
export class ListSubscriptionTiersUseCase implements UseCase<void, SubscriptionTier[]> {
  constructor(
    @Inject(SUBSCRIPTION_TIER_REPOSITORY) private readonly tiers: SubscriptionTierRepository,
  ) {}
  async execute(): Promise<SubscriptionTier[]> {
    return this.tiers.listActive();
  }
}
