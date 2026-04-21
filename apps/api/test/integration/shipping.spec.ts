import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';

describe('shipping integration', () => {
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

  it('checkout uses governorate fee table', async () => {
    const server = app.getHttpServer();
    const sellerReg = await request(server)
      .post('/auth/register')
      .send({ email: 'seller-ship@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const sellerCookies = sellerReg.headers['set-cookie'] as unknown as string[];
    const sellerId = sellerReg.body.userId as string;

    // Seed a product owned by this seller (via DB to skip moderation)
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
      .send({ email: 'buyer-ship@shop.eg', password: 'supersecret1234' })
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
      .send({ paymentMethod: 'cod', shippingAddress: { governorate: 'Alexandria' } })
      .expect(201);
    // Alexandria 0-1kg = 7500 piastres per seed
    expect(ch.body.shippingFeeMinor).toBe(7500);
    expect(ch.body.totalMinor).toBe(100000 + 7500);

    // Seller marks order ready to ship
    const ready = await request(server)
      .post(`/orders/${ch.body.orderId}/ready-to-ship`)
      .set('Cookie', sellerCookies)
      .send({
        address: {
          governorate: 'Alexandria',
          street: '1 Corniche',
          name: 'Buyer',
          phone: '+201234567890',
        },
      })
      .expect(201);
    const handle = ready.body.carrierHandle as string;

    // Bosta-stub webhook walks the status machine to delivered
    const eventA = randomUUID();
    await request(server)
      .post('/webhooks/shipping/bosta-stub')
      .send({ eventId: eventA, carrierHandle: handle, toStatus: 'picked_up' })
      .expect(200);
    const eventB = randomUUID();
    await request(server)
      .post('/webhooks/shipping/bosta-stub')
      .send({ eventId: eventB, carrierHandle: handle, toStatus: 'in_transit' })
      .expect(200);
    const eventBb = randomUUID();
    await request(server)
      .post('/webhooks/shipping/bosta-stub')
      .send({ eventId: eventBb, carrierHandle: handle, toStatus: 'out_for_delivery' })
      .expect(200);
    const eventC = randomUUID();
    await request(server)
      .post('/webhooks/shipping/bosta-stub')
      .send({ eventId: eventC, carrierHandle: handle, toStatus: 'delivered' })
      .expect(200);

    // ShipmentDelivered → MarkCodDelivered subscriber → order paid
    const orderRow = await prisma.order.findUnique({ where: { id: ch.body.orderId } });
    expect(orderRow?.status).toBe('paid');
    const shipment = await prisma.shipment.findUnique({ where: { orderId: ch.body.orderId } });
    expect(shipment?.status).toBe('delivered');
  });
});
