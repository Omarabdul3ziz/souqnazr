import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';

async function seedActiveProduct(
  prisma: PrismaService,
  overrides: Partial<{ sellerId: string; priceMinor: number; stock: number }> = {},
): Promise<{ id: string; sellerId: string; priceMinor: number }> {
  const id = randomUUID();
  const sellerId = overrides.sellerId ?? randomUUID();
  const priceMinor = overrides.priceMinor ?? 150000;
  const stock = overrides.stock ?? 10;
  await prisma.product.create({
    data: {
      id,
      sellerId,
      nameAr: 'نظارة',
      nameEn: 'Glasses',
      descriptionAr: 'وصف',
      descriptionEn: 'desc',
      brand: 'Ray-Ban',
      frameShape: 'aviator',
      frameMaterial: 'metal',
      frameColor: 'gold',
      gender: 'unisex',
      priceMinor,
      stock,
      status: 'active',
    },
  });
  return { id, sellerId, priceMinor };
}

describe('orders integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisClient;

  beforeAll(async () => {
    ({ app, prisma, redis } = await bootstrapApp());
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetState(prisma, redis);
  });

  it('guest adds to cart → sign in merges → checkout COD → mark delivered → order paid', async () => {
    const server = app.getHttpServer();
    const product = await seedActiveProduct(prisma);

    // First request: server assigns a guest cookie
    const first = await request(server).get('/cart').expect(200);
    const guestCookie = (first.headers['set-cookie'] as unknown as string[])?.find((c) =>
      c.startsWith('sq_guest='),
    );
    expect(guestCookie).toBeTruthy();

    // Add to guest cart
    await request(server)
      .post('/cart/items')
      .set('Cookie', [guestCookie!])
      .send({ productId: product.id, quantity: 2 })
      .expect(201);

    // Register a seller-role user (re-using the only self-serve role); merge should pull in the guest cart
    const reg = await request(server)
      .post('/auth/register')
      .set('Cookie', [guestCookie!])
      .send({ email: 'buyer-merge@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const userCookies = reg.headers['set-cookie'] as unknown as string[];

    const mergedCart = await request(server).get('/cart').set('Cookie', userCookies).expect(200);
    expect(mergedCart.body.items).toHaveLength(1);
    expect(mergedCart.body.items[0].quantity).toBe(2);

    // Checkout as COD
    const checkout = await request(server)
      .post('/checkout')
      .set('Cookie', userCookies)
      .send({ paymentMethod: 'cod' })
      .expect(201);
    expect(checkout.body.paymentMethod).toBe('cod');
    // Default-governorate rule = 10000 piastres (seeded).
    expect(checkout.body.totalMinor).toBe(2 * product.priceMinor + 10000);
    const orderId = checkout.body.orderId as string;

    // Cart should be empty post-checkout
    const afterCart = await request(server).get('/cart').set('Cookie', userCookies).expect(200);
    expect(afterCart.body.items ?? []).toHaveLength(0);

    // Deliver the COD order
    await request(server).post('/webhooks/payments/cod-delivered').send({ orderId }).expect(200);

    // DB state: order paid
    const row = await prisma.order.findUnique({ where: { id: orderId } });
    expect(row?.status).toBe('paid');
    const intent = await prisma.paymentIntent.findFirst({ where: { orderId } });
    expect(intent?.status).toBe('succeeded');
  });

  it('online checkout → stub webhook succeeds → order paid (webhook is idempotent)', async () => {
    const server = app.getHttpServer();
    const product = await seedActiveProduct(prisma);

    const reg = await request(server)
      .post('/auth/register')
      .send({ email: 'online-buyer@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const cookies = reg.headers['set-cookie'] as unknown as string[];

    await request(server)
      .post('/cart/items')
      .set('Cookie', cookies)
      .send({ productId: product.id, quantity: 1 })
      .expect(201);
    const checkout = await request(server)
      .post('/checkout')
      .set('Cookie', cookies)
      .send({ paymentMethod: 'online' })
      .expect(201);
    expect(checkout.body.intentHandle?.providerIntentId).toMatch(/^stub_pi_/);

    const eventId = randomUUID();
    const apply = await request(server)
      .post('/webhooks/payments/stub')
      .send({
        eventId,
        intentId: checkout.body.paymentIntentId,
        outcome: 'succeeded',
      })
      .expect(200);
    expect(apply.body.applied).toBe(true);

    // Replay the same webhook: should no-op
    const replay = await request(server)
      .post('/webhooks/payments/stub')
      .send({
        eventId,
        intentId: checkout.body.paymentIntentId,
        outcome: 'succeeded',
      })
      .expect(200);
    expect(replay.body.applied).toBe(false);

    const row = await prisma.order.findUnique({ where: { id: checkout.body.orderId } });
    expect(row?.status).toBe('paid');
  });

  it('checkout rejects an empty cart with 409', async () => {
    const server = app.getHttpServer();
    const reg = await request(server)
      .post('/auth/register')
      .send({ email: 'empty-buyer@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const cookies = reg.headers['set-cookie'] as unknown as string[];
    await request(server)
      .post('/checkout')
      .set('Cookie', cookies)
      .send({ paymentMethod: 'cod' })
      .expect(409);
  });
});
