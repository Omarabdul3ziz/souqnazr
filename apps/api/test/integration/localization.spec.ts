import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';
import type { PostgresFeatureFlags } from '../../src/adapters/out/persistence/monetization/postgres-feature-flags';

describe('localization integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisClient;
  let flags: PostgresFeatureFlags;

  beforeAll(async () => {
    process.env.NOTIFICATIONS_WORKER_DISABLED = 'true';
    ({ app, prisma, redis, flags } = await bootstrapApp());
  });

  afterAll(async () => {
    await app.close();
    delete process.env.NOTIFICATIONS_WORKER_DISABLED;
  });

  beforeEach(async () => {
    await resetState(prisma, redis, flags);
  });

  it('sets locale from query param on public routes', async () => {
    const res = await request(app.getHttpServer()).get('/auth/me?locale=en').expect(200);
    expect(res.body.locale).toBe('en');
  });

  it('returns bilingual error payload on 404', async () => {
    const res = await request(app.getHttpServer())
      .get('/products/00000000-0000-4000-8000-000000000000')
      .expect(404);
    expect(res.body).toMatchObject({
      code: 'NOT_FOUND',
      messageEn: expect.stringContaining('not found'),
      messageAr: expect.any(String),
    });
  });

  it('persists locale via PATCH /auth/me/locale; new orders are notified in that locale', async () => {
    const server = app.getHttpServer();

    // Seed a product directly so we skip the moderation/subscription dance
    const sellerId = randomUUID();
    await prisma.user.create({
      data: { id: sellerId, primaryEmail: 'locale-seller@shop.eg', primaryRole: 'seller' },
    });
    const productId = randomUUID();
    await prisma.product.create({
      data: {
        id: productId,
        sellerId,
        nameAr: 'نظارة',
        descriptionAr: 'وصف',
        brand: 'Ray-Ban',
        frameShape: 'aviator',
        frameMaterial: 'metal',
        frameColor: 'gold',
        gender: 'unisex',
        priceMinor: 100000,
        stock: 3,
        status: 'active',
      },
    });

    const buyerReg = await request(server)
      .post('/auth/register')
      .send({ email: 'locale-buyer@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const buyerCookies = buyerReg.headers['set-cookie'] as unknown as string[];

    // Switch locale to en
    await request(server)
      .patch('/auth/me/locale')
      .set('Cookie', buyerCookies)
      .send({ locale: 'en' })
      .expect(200);

    await request(server)
      .post('/cart/items')
      .set('Cookie', buyerCookies)
      .send({ productId, quantity: 1 })
      .expect(201);
    const ch = await request(server)
      .post('/checkout')
      .set('Cookie', buyerCookies)
      .send({ paymentMethod: 'cod', shippingAddress: { governorate: 'Cairo' } })
      .expect(201);

    const rows = await prisma.notificationOutbox.findMany({ where: { eventId: ch.body.orderId } });
    const buyerRow = rows.find((r) => r.toEmail === 'locale-buyer@shop.eg');
    expect(buyerRow?.locale).toBe('en');
  });
});
