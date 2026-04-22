import { Global, Module } from '@nestjs/common';
import {
  COMMISSION_LEDGER,
  COMMISSION_RULE_REPOSITORY,
  FEATURE_FLAGS,
  SUBSCRIPTION_REPOSITORY,
  SUBSCRIPTION_TIER_REPOSITORY,
} from '../application/monetization/tokens';
import { ListSubscriptionTiersUseCase } from '../application/monetization/use-cases/list-tiers.use-case';
import { SubscribeToTierUseCase } from '../application/monetization/use-cases/subscribe-to-tier.use-case';
import { PostgresFeatureFlags } from '../adapters/out/persistence/monetization/postgres-feature-flags';
import { PostgresSubscriptionRepository } from '../adapters/out/persistence/monetization/postgres-subscription.repository';
import { PostgresSubscriptionTierRepository } from '../adapters/out/persistence/monetization/postgres-subscription-tier.repository';
import {
  PostgresCommissionLedger,
  PostgresCommissionRuleRepository,
} from '../adapters/out/persistence/monetization/postgres-commission';
import { MonetizationController } from '../adapters/in/http/monetization/monetization.controller';
import { CommissionSubscribers } from './commission-subscribers';

// Global so CatalogModule's CreateProductUseCase can depend on FEATURE_FLAGS /
// SUBSCRIPTION_REPOSITORY without a circular module import.
@Global()
@Module({
  controllers: [MonetizationController],
  providers: [
    ListSubscriptionTiersUseCase,
    SubscribeToTierUseCase,
    PostgresFeatureFlags,
    { provide: FEATURE_FLAGS, useExisting: PostgresFeatureFlags },
    { provide: SUBSCRIPTION_REPOSITORY, useClass: PostgresSubscriptionRepository },
    { provide: SUBSCRIPTION_TIER_REPOSITORY, useClass: PostgresSubscriptionTierRepository },
    { provide: COMMISSION_RULE_REPOSITORY, useClass: PostgresCommissionRuleRepository },
    { provide: COMMISSION_LEDGER, useClass: PostgresCommissionLedger },
    CommissionSubscribers,
  ],
  exports: [
    FEATURE_FLAGS,
    PostgresFeatureFlags,
    SUBSCRIPTION_REPOSITORY,
    SUBSCRIPTION_TIER_REPOSITORY,
    COMMISSION_RULE_REPOSITORY,
    COMMISSION_LEDGER,
  ],
})
export class MonetizationModule {}
