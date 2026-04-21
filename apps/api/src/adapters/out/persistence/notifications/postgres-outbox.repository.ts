import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  OutboxEntry,
  OutboxRepository,
} from '../../../../application/notifications/ports/outbox-repository.port';
import type {
  ChannelId,
  Locale,
} from '../../../../application/notifications/ports/notification-channel.port';

function toEntry(row: {
  id: string;
  eventName: string;
  eventId: string;
  channel: string;
  locale: string;
  toEmail: string | null;
  toPhone: string | null;
  vars: unknown;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  sentAt: Date | null;
}): OutboxEntry {
  return {
    id: row.id,
    eventName: row.eventName,
    eventId: row.eventId,
    channel: row.channel as ChannelId,
    locale: row.locale as Locale,
    toEmail: row.toEmail,
    toPhone: row.toPhone,
    vars: (row.vars as Record<string, string | number>) ?? {},
    status: row.status as OutboxEntry['status'],
    attempts: row.attempts,
    lastError: row.lastError,
    createdAt: row.createdAt,
    sentAt: row.sentAt,
  };
}

@Injectable()
export class PostgresOutboxRepository implements OutboxRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async create(
    entry: Omit<OutboxEntry, 'createdAt' | 'attempts' | 'lastError' | 'sentAt'>,
  ): Promise<void> {
    await this.prisma.notificationOutbox.create({
      data: {
        id: entry.id,
        eventName: entry.eventName,
        eventId: entry.eventId,
        channel: entry.channel,
        locale: entry.locale,
        toEmail: entry.toEmail,
        toPhone: entry.toPhone,
        vars: entry.vars,
        status: entry.status,
      },
    });
  }

  async claimBatch(limit: number): Promise<OutboxEntry[]> {
    // Atomically move up to `limit` pending rows into claimed status so concurrent
    // workers cannot pick the same row. Returning rows gives us what we just claimed.
    const rows = await this.prisma.$queryRawUnsafe<
      Array<{
        id: string;
        eventName: string;
        eventId: string;
        channel: string;
        locale: string;
        toEmail: string | null;
        toPhone: string | null;
        vars: unknown;
        status: string;
        attempts: number;
        lastError: string | null;
        createdAt: Date;
        sentAt: Date | null;
      }>
    >(
      `
      WITH claimed AS (
        SELECT id FROM notification_outbox
        WHERE status = 'pending'
        ORDER BY "createdAt" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT $1
      )
      UPDATE notification_outbox
      SET status = 'claimed', attempts = attempts + 1
      FROM claimed
      WHERE notification_outbox.id = claimed.id
      RETURNING notification_outbox.*;
      `,
      limit,
    );
    return rows.map(toEntry);
  }

  async markSent(id: string, providerId: string | null): Promise<void> {
    await this.prisma.notificationOutbox.update({
      where: { id },
      data: { status: 'sent', providerId, sentAt: new Date() },
    });
  }

  async markFailed(id: string, error: string): Promise<void> {
    await this.prisma.notificationOutbox.update({
      where: { id },
      data: { status: 'failed', lastError: error },
    });
  }

  async countByStatus(status: OutboxEntry['status']): Promise<number> {
    return this.prisma.notificationOutbox.count({ where: { status } });
  }
}
