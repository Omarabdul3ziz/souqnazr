import type { ChannelId, Locale } from './notification-channel.port';

export interface OutboxEntry {
  id: string;
  eventName: string;
  eventId: string;
  channel: ChannelId;
  locale: Locale;
  toEmail: string | null;
  toPhone: string | null;
  vars: Record<string, string | number>;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  lastError: string | null;
  createdAt: Date;
  sentAt: Date | null;
}

export interface OutboxRepository {
  create(
    entry: Omit<OutboxEntry, 'createdAt' | 'attempts' | 'lastError' | 'sentAt'>,
  ): Promise<void>;
  claimBatch(limit: number): Promise<OutboxEntry[]>;
  markSent(id: string, providerId: string | null): Promise<void>;
  markFailed(id: string, error: string): Promise<void>;
  countByStatus(status: OutboxEntry['status']): Promise<number>;
}
