import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type { WebhookEventStore } from '../../../../application/orders/ports/webhook-event-store.port';

@Injectable()
export class PostgresWebhookEventStore implements WebhookEventStore {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async recordOnce(provider: string, providerEventId: string): Promise<boolean> {
    try {
      await this.prisma.webhookEvent.create({ data: { provider, providerEventId } });
      return true;
    } catch (err) {
      // P2002: unique constraint violation → already processed
      if ((err as { code?: string }).code === 'P2002') return false;
      throw err;
    }
  }
}
