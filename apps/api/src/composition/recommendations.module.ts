import { Module } from '@nestjs/common';
import {
  PRODUCT_EVENT_REPOSITORY,
  RECOMMENDATION_ENGINE,
} from '../application/recommendations/tokens';
import { RecordProductViewUseCase } from '../application/recommendations/use-cases/record-product-view.use-case';
import { PostgresProductEventRepository } from '../adapters/out/persistence/recommendations/postgres-product-event.repository';
import { ContentBasedRecommendationEngine } from '../adapters/out/recommendations/content-based.engine';
import { RecommendationsController } from '../adapters/in/http/recommendations/recommendations.controller';
import { RecommendationsSubscribers } from './recommendations-subscribers';

@Module({
  controllers: [RecommendationsController],
  providers: [
    RecordProductViewUseCase,
    { provide: PRODUCT_EVENT_REPOSITORY, useClass: PostgresProductEventRepository },
    { provide: RECOMMENDATION_ENGINE, useClass: ContentBasedRecommendationEngine },
    RecommendationsSubscribers,
  ],
})
export class RecommendationsModule {}
