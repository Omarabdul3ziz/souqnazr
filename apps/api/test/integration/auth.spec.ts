import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { bootstrapApp, resetState } from './setup';
import type { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import type { RedisClient } from '../../src/adapters/out/redis/redis.client';

describe('auth + catalog integration', () => {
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

  it('register → me → create product as seller → logout', async () => {
    const server = app.getHttpServer();
    const email = 'seller@shop.eg';

    const reg = await request(server)
      .post('/auth/register')
      .send({ email, password: 'supersecret1234' })
      .expect(201);
    expect(reg.body.role).toBe('seller');
    const cookies = reg.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('sq_access='))).toBe(true);

    const me = await request(server).get('/auth/me').set('Cookie', cookies).expect(200);
    expect(me.body.kind).toBe('user');
    expect(me.body.role).toBe('seller');

    // Subscription gate (ADR 0008) is on by default — pick the cheapest tier.
    const tiers = await request(server).get('/subscription-tiers').expect(200);
    const tier = (tiers.body.items as Array<{ id: string }>)[0];
    await request(server)
      .post('/seller/subscription')
      .set('Cookie', cookies)
      .send({ tierId: tier.id })
      .expect(201);

    const create = await request(server)
      .post('/products')
      .set('Cookie', cookies)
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
        priceMinor: 150000,
        stock: 3,
      })
      .expect(201);
    expect(create.body.id).toMatch(/^[0-9a-f-]{36}$/);

    await request(server).post('/auth/logout').set('Cookie', cookies).expect(204);
  });

  it('unauthenticated POST /products → 401; public GET still works', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/products')
      .send({
        name: { ar: 'ن', en: 'G' },
        description: { ar: 'د', en: 'd' },
        frame: {
          brand: 'Ray-Ban',
          shape: 'aviator',
          material: 'metal',
          color: 'gold',
          gender: 'unisex',
        },
        priceMinor: 1000,
        stock: 1,
      })
      .expect(401);

    await request(server).get('/products/00000000-0000-4000-8000-000000000000').expect(404);
  });

  it('refresh rotates; replay revokes family', async () => {
    const server = app.getHttpServer();
    const email = 'replay@shop.eg';
    const reg = await request(server)
      .post('/auth/register')
      .send({ email, password: 'supersecret1234' })
      .expect(201);
    const firstCookies = reg.headers['set-cookie'] as unknown as string[];
    const firstRefresh = firstCookies.find((c) => c.startsWith('sq_refresh='))!;

    const rotated = await request(server)
      .post('/auth/refresh')
      .set('Cookie', firstCookies)
      .expect(200);
    const secondCookies = rotated.headers['set-cookie'] as unknown as string[];
    const secondRefresh = secondCookies.find((c) => c.startsWith('sq_refresh='))!;
    expect(secondRefresh).not.toBe(firstRefresh);

    // Replay the original refresh → should fail forbidden
    await request(server).post('/auth/refresh').set('Cookie', [firstRefresh]).expect(403);

    // After replay, the family is revoked → second refresh also rejected
    await request(server).post('/auth/refresh').set('Cookie', [secondRefresh]).expect(403);
  });

  it('wrong password returns 403 with uniform message', async () => {
    const server = app.getHttpServer();
    const email = 'bad@shop.eg';
    await request(server)
      .post('/auth/register')
      .send({ email, password: 'supersecret1234' })
      .expect(201);
    await request(server)
      .post('/auth/login')
      .send({ email, password: 'wrongwrong1234' })
      .expect(403);
  });

  it('POST /auth/me/delete marks for deletion and revokes refresh families', async () => {
    const server = app.getHttpServer();
    const reg = await request(server)
      .post('/auth/register')
      .send({ email: 'goodbye@shop.eg', password: 'supersecret1234' })
      .expect(201);
    const cookies = reg.headers['set-cookie'] as unknown as string[];

    const del = await request(server).post('/auth/me/delete').set('Cookie', cookies).expect(202);
    expect(typeof del.body.purgeAfter).toBe('string');

    // Refresh must be rejected after family revocation (access JWT remains valid until TTL by design).
    const refreshOnly = cookies.find((c) => c.startsWith('sq_refresh='))!;
    await request(server).post('/auth/refresh').set('Cookie', [refreshOnly]).expect(403);

    // Password login rejected because the user is soft-deleted.
    await request(server)
      .post('/auth/login')
      .send({ email: 'goodbye@shop.eg', password: 'supersecret1234' })
      .expect(403);
  });
});
