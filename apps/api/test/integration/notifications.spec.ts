import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';
import { DispatchOutboxUseCase } from '../../src/application/notifications/use-cases/dispatch-outbox.use-case';

describe('notifications integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisClient;
  let dispatch: DispatchOutboxUseCase;

  beforeAll(async () => {
    process.env.NOTIFICATIONS_WORKER_DISABLED = 'true';
    ({ app, prisma, redis } = await bootstrapApp());
    dispatch = app.get(DispatchOutboxUseCase);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.NOTIFICATIONS_WORKER_DISABLED;
  });

  beforeEach(async () => {
    await resetState(prisma, redis);
  });

  it('placing a COD order enqueues outbox rows to buyer + seller, worker dispatches them', async () => {
    const server = app.getHttpServer();

    const sellerReg = await request(server)
      .post('/auth/register')
      .send({ email: 'seller-notif@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const sellerId = sellerReg.body.userId as string;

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
        stock: 5,
        status: 'active',
      },
    });

    const buyerReg = await request(server)
      .post('/auth/register')
      .send({ email: 'buyer-notif@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const buyerCookies = buyerReg.headers['set-cookie'] as unknown as string[];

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
    expect(ch.body.orderId).toBeTruthy();

    // Subscribers ran synchronously in the in-process bus, so outbox rows should exist
    const pending = await prisma.notificationOutbox.findMany({ where: { status: 'pending' } });
    expect(pending.length).toBeGreaterThanOrEqual(2);
    const buyerRow = pending.find(
      (r) => r.toEmail === 'buyer-notif@shop.eg' && r.channel === 'email',
    );
    const sellerRow = pending.find(
      (r) => r.toEmail === 'seller-notif@shop.eg' && r.channel === 'email',
    );
    expect(buyerRow).toBeTruthy();
    expect(sellerRow).toBeTruthy();

    // Manually tick the worker
    const result = await dispatch.tick();
    expect(result.processed).toBeGreaterThanOrEqual(2);

    const sent = await prisma.notificationOutbox.findMany({ where: { status: 'sent' } });
    expect(sent.length).toBeGreaterThanOrEqual(2);
  });
});
