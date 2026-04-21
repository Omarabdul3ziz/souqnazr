import type { OwnerId } from '../../../domain/orders';

export interface ProductRef {
  productId: string;
  score: number;
}

export interface RecommendationEngine {
  readonly id: string;
  similarProducts(productId: string, limit: number): Promise<ProductRef[]>;
  frequentlyBoughtTogether(productId: string, limit: number): Promise<ProductRef[]>;
  recentlyViewed(viewer: OwnerId, limit: number): Promise<ProductRef[]>;
}
