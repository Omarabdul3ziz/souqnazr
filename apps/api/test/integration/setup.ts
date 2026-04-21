import { config as loadDotenv } from 'dotenv';
import { resolve } from 'node:path';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/adapters/out/persistence/prisma.service';
import { RedisClient } from '../../src/adapters/out/redis/redis.client';

loadDotenv({ path: resolve(__dirname, '../../../../.env') });

export async function bootstrapApp(): Promise<{
  app: INestApplication;
  prisma: PrismaService;
  redis: RedisClient;
}> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  await app.init();
  const prisma = moduleRef.get(PrismaService);
  const redis = moduleRef.get(RedisClient);
  return { app, prisma, redis };
}

export async function resetState(prisma: PrismaService, redis: RedisClient): Promise<void> {
  await prisma.$transaction([
    prisma.notificationOutbox.deleteMany(),
    prisma.productEvent.deleteMany(),
    prisma.webhookEvent.deleteMany(),
    prisma.shipment.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.paymentIntent.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.cart.deleteMany(),
    prisma.userIdentity.deleteMany(),
    prisma.passwordCredential.deleteMany(),
    prisma.sellerProfile.deleteMany(),
    prisma.product.deleteMany(),
    prisma.user.deleteMany(),
  ]);
  // Drop only keys under our namespaces; avoid flushing the whole DB.
  for (const pattern of ['session:*', 'guest:*', 'oauth:*']) {
    let cursor = '0';
    do {
      const [next, keys] = await redis.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      if (keys.length > 0) await redis.client.del(...keys);
      cursor = next;
    } while (cursor !== '0');
  }
}
