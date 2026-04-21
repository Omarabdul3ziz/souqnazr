import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';

async function seedProduct(
  prisma: PrismaService,
  overrides: Partial<{
    sellerId: string;
    brand: string;
    frameShape: string;
    frameMaterial: string;
    frameColor: string;
    gender: string;
    priceMinor: number;
  }> = {},
): Promise<string> {
  const id = randomUUID();
  await prisma.product.create({
    data: {
      id,
      sellerId: overrides.sellerId ?? randomUUID(),
      nameAr: 'نظارة',
      descriptionAr: 'وصف',
      brand: overrides.brand ?? 'Ray-Ban',
      frameShape: overrides.frameShape ?? 'aviator',
      frameMaterial: overrides.frameMaterial ?? 'metal',
      frameColor: overrides.frameColor ?? 'gold',
      gender: overrides.gender ?? 'unisex',
      priceMinor: overrides.priceMinor ?? 100000,
      stock: 5,
      status: 'active',
    },
  });
  return id;
}

describe('recommendations integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisClient;

  beforeAll(async () => {
    process.env.NOTIFICATIONS_WORKER_DISABLED = 'true';
    ({ app, prisma, redis } = await bootstrapApp());
  });

  afterAll(async () => {
    await app.close();
    delete process.env.NOTIFICATIONS_WORKER_DISABLED;
  });

  beforeEach(async () => {
    await resetState(prisma, redis);
  });

  it('similar products ranks by metadata overlap', async () => {
    const server = app.getHttpServer();
    const seed = await seedProduct(prisma, { brand: 'Ray-Ban', frameShape: 'aviator' });
    const strong = await seedProduct(prisma, { brand: 'Ray-Ban', frameShape: 'aviator' }); // brand + shape
    const partial = await seedProduct(prisma, { brand: 'Ray-Ban', frameShape: 'round' }); // brand only
    const none = await seedProduct(prisma, {
      brand: 'Oakley',
      frameShape: 'round',
      frameMaterial: 'plastic',
      frameColor: 'black',
      gender: 'men',
      priceMinor: 500000,
    });

    const res = await request(server).get(`/products/${seed}/similar`).expect(200);
    const items = res.body.items as Array<{ productId: string; score: number }>;
    expect(items.map((i) => i.productId)).toContain(strong);
    const strongScore = items.find((i) => i.productId === strong)!.score;
    const partialScore = items.find((i) => i.productId === partial)?.score ?? 0;
    expect(strongScore).toBeGreaterThan(partialScore);
    expect(items.map((i) => i.productId)).not.toContain(none);
  });

  it('view + recently-viewed + FBT happy path', async () => {
    const server = app.getHttpServer();
    const sellerA = randomUUID();
    const sellerB = randomUUID();
    const productA = await seedProduct(prisma, { sellerId: sellerA });
    const productB = await seedProduct(prisma, { sellerId: sellerB });

    // Guest views both
    const first = await request(server).get('/cart').expect(200);
    const guestCookie = (first.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('sq_guest='),
    )!;
    await request(server)
      .post(`/products/${productA}/view`)
      .set('Cookie', [guestCookie])
      .expect(204);
    await request(server)
      .post(`/products/${productB}/view`)
      .set('Cookie', [guestCookie])
      .expect(204);

    const recent = await request(server)
      .get('/me/recently-viewed')
      .set('Cookie', [guestCookie])
      .expect(200);
    const ids = (recent.body.items as Array<{ productId: string }>).map((i) => i.productId);
    expect(ids).toContain(productA);
    expect(ids).toContain(productB);

    // Simulate a paid order containing both products to feed FBT
    const buyer = await request(server)
      .post('/auth/register')
      .send({ email: 'fbt-buyer@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const buyerCookies = buyer.headers['set-cookie'] as unknown as string[];
    await request(server)
      .post('/cart/items')
      .set('Cookie', buyerCookies)
      .send({ productId: productA, quantity: 1 })
      .expect(201);
    await request(server)
      .post('/cart/items')
      .set('Cookie', buyerCookies)
      .send({ productId: productB, quantity: 1 })
      .expect(201);
    const ch = await request(server)
      .post('/checkout')
      .set('Cookie', buyerCookies)
      .send({ paymentMethod: 'cod', shippingAddress: { governorate: 'Cairo' } })
      .expect(201);
    // Mark delivered to reach 'paid' (shipment subscriber takes care of COD via the webhook).
    // Simpler: direct COD webhook stand-in.
    await request(server)
      .post('/webhooks/payments/cod-delivered')
      .send({ orderId: ch.body.orderId })
      .expect(200);

    const fbt = await request(server)
      .get(`/products/${productA}/frequently-bought-together`)
      .expect(200);
    const fbtIds = (fbt.body.items as Array<{ productId: string }>).map((i) => i.productId);
    expect(fbtIds).toContain(productB);
  });
});
