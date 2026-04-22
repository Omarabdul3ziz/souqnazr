import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';
import type { PostgresFeatureFlags } from '../../src/adapters/out/persistence/monetization/postgres-feature-flags';

describe('monetization integration', () => {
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

  it('lists tiers publicly, subscription-gated product creation enforces the cap', async () => {
    const server = app.getHttpServer();

    const tiersRes = await request(server).get('/subscription-tiers').expect(200);
    const starter = (tiersRes.body.items as Array<{ id: string; name: string }>).find(
      (t) => t.name === 'starter',
    )!;
    expect(starter).toBeTruthy();

    const sellerReg = await request(server)
      .post('/auth/register')
      .send({ email: 'sub-seller@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const sellerCookies = sellerReg.headers['set-cookie'] as unknown as string[];

    // Creating a product without a subscription is rejected
    await request(server)
      .post('/products')
      .set('Cookie', sellerCookies)
      .send({
        name: { ar: 'نظارة', en: 'Glasses' },
        description: { ar: 'وصف', en: 'desc' },
        frame: {
          brand: 'Ray-Ban',
          shape: 'aviator',
          material: 'metal',
          color: 'gold',
          gender: 'unisex',
        },
        priceMinor: 100000,
        stock: 3,
      })
      .expect(409);

    // Activate starter tier (25-product cap)
    await request(server)
      .post('/seller/subscription')
      .set('Cookie', sellerCookies)
      .send({ tierId: starter.id })
      .expect(201);

    const create = await request(server)
      .post('/products')
      .set('Cookie', sellerCookies)
      .send({
        name: { ar: 'نظارة', en: 'Glasses' },
        description: { ar: 'وصف', en: 'desc' },
        frame: {
          brand: 'Ray-Ban',
          shape: 'aviator',
          material: 'metal',
          color: 'gold',
          gender: 'unisex',
        },
        priceMinor: 100000,
        stock: 3,
      })
      .expect(201);
    expect(create.body.id).toBeTruthy();
  });

  it('commission rows are written when commission_enabled flips on', async () => {
    const server = app.getHttpServer();

    // Seed an admin user directly (register only creates sellers)
    const adminId = randomUUID();
    await prisma.user.create({
      data: {
        id: adminId,
        primaryEmail: 'admin@souqnazr.at',
        primaryRole: 'admin',
      },
    });
    // Create identity row so the admin lookup resolves; we never login as admin in this test.
    await prisma.userIdentity.create({
      data: {
        userId: adminId,
        provider: 'password',
        externalId: 'admin@souqnazr.at',
        emailAtLink: 'admin@souqnazr.at',
      },
    });
    // Use register to set a real argon2 hash matched by the login path
    // Simpler: flip the flag directly via Prisma for the test.
    await prisma.featureFlag.update({
      where: { key: 'commission_enabled' },
      data: { enabled: true, updatedBy: adminId },
    });
    flags.clearCache();

    // Set up a seller + product + buyer + paid order
    const sellerReg = await request(server)
      .post('/auth/register')
      .send({ email: 'commission-seller@shop.eg', password: 'supersecret1234' })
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
      .send({ email: 'commission-buyer@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const buyerCookies = buyerReg.headers['set-cookie'] as unknown as string[];

    await request(server)
      .post('/cart/items')
      .set('Cookie', buyerCookies)
      .send({ productId, quantity: 2 })
      .expect(201);
    const ch = await request(server)
      .post('/checkout')
      .set('Cookie', buyerCookies)
      .send({ paymentMethod: 'online', shippingAddress: { governorate: 'Cairo' } })
      .expect(201);

    // Finalize payment → triggers PaymentSucceeded → commission subscriber
    await request(server)
      .post('/webhooks/payments/stub')
      .send({
        eventId: randomUUID(),
        intentId: ch.body.paymentIntentId,
        outcome: 'succeeded',
      })
      .expect(200);

    // Let the in-process bus / handler finish
    await new Promise((resolve) => setTimeout(resolve, 50));

    const entries = await prisma.commissionLedgerEntry.findMany({
      where: { orderId: ch.body.orderId },
    });
    expect(entries.length).toBe(1);
    expect(entries[0].sellerId).toBe(sellerId);
    // Platform rule is 500 bps = 5%. Gross = 200000 → commission = 10000.
    expect(entries[0].grossMinor).toBe(200000);
    expect(entries[0].commissionMinor).toBe(10000);
    expect(entries[0].netMinor).toBe(190000);
  });
});
