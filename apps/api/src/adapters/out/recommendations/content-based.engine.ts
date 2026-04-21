import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../persistence/prisma.service';
import type {
  ProductRef,
  RecommendationEngine,
} from '../../../application/recommendations/ports/recommendation-engine.port';
import type { OwnerId } from '../../../domain/orders';

@Injectable()
export class ContentBasedRecommendationEngine implements RecommendationEngine {
  readonly id = 'content-based-v1';

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async similarProducts(productId: string, limit: number): Promise<ProductRef[]> {
    const seed = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!seed) return [];
    // Weighted SQL score: brand (3) + shape (2) + material (1) + color (1) + gender (1)
    // + price within ±25% (1). Excludes the seed product. Active only. Higher is better.
    const rows = await this.prisma.$queryRawUnsafe<Array<{ id: string; score: number }>>(
      `
      SELECT id, (
        (CASE WHEN brand = $2 THEN 3 ELSE 0 END) +
        (CASE WHEN "frameShape" = $3 THEN 2 ELSE 0 END) +
        (CASE WHEN "frameMaterial" = $4 THEN 1 ELSE 0 END) +
        (CASE WHEN "frameColor" = $5 THEN 1 ELSE 0 END) +
        (CASE WHEN gender = $6 THEN 1 ELSE 0 END) +
        (CASE WHEN "priceMinor" BETWEEN ($7 * 0.75)::int AND ($7 * 1.25)::int THEN 1 ELSE 0 END)
      )::int AS score
      FROM products
      WHERE id <> $1::uuid AND status = 'active'
      ORDER BY score DESC, "createdAt" DESC
      LIMIT $8
      `,
      productId,
      seed.brand,
      seed.frameShape,
      seed.frameMaterial,
      seed.frameColor,
      seed.gender,
      seed.priceMinor,
      limit,
    );
    return rows
      .filter((r) => r.score > 0)
      .map((r) => ({ productId: r.id, score: Number(r.score) }));
  }

  async frequentlyBoughtTogether(productId: string, limit: number): Promise<ProductRef[]> {
    const rows = await this.prisma.$queryRawUnsafe<Array<{ productId: string; score: bigint }>>(
      `
      SELECT oi2."productId" AS "productId", COUNT(*)::bigint AS score
      FROM order_items oi1
      JOIN order_items oi2 ON oi1."orderId" = oi2."orderId"
      JOIN orders o ON o.id = oi1."orderId"
      WHERE oi1."productId" = $1::uuid
        AND oi2."productId" <> $1::uuid
        AND o.status IN ('paid', 'awaiting_cod')
      GROUP BY oi2."productId"
      ORDER BY score DESC
      LIMIT $2
      `,
      productId,
      limit,
    );
    return rows.map((r) => ({ productId: r.productId, score: Number(r.score) }));
  }

  async recentlyViewed(viewer: OwnerId, limit: number): Promise<ProductRef[]> {
    const viewerId = viewer.kind === 'user' ? viewer.userId : viewer.guestId;
    const rows = await this.prisma.$queryRawUnsafe<Array<{ productId: string; occurredAt: Date }>>(
      `
      SELECT DISTINCT ON ("productId") "productId", "occurredAt"
      FROM product_events
      WHERE "viewerKind" = $1 AND "viewerId" = $2 AND "eventType" = 'viewed'
      ORDER BY "productId", "occurredAt" DESC
      LIMIT $3
      `,
      viewer.kind,
      viewerId,
      limit,
    );
    // Convert to ProductRef ordered by most recent first.
    return rows
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .map((r) => ({ productId: r.productId, score: r.occurredAt.getTime() }));
  }
}
