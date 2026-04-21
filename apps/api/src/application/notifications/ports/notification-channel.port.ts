export type ChannelId = 'email' | 'sms' | 'whatsapp';
export type Locale = 'ar' | 'en';

export interface OutgoingMessage {
  contextId: string; // outbox row id — used for dedupe + logging
  channel: ChannelId;
  to: { email?: string; phone?: string };
  locale: Locale;
  subject?: string;
  body: string;
}

export interface NotificationChannel {
  readonly id: ChannelId;
  send(msg: OutgoingMessage): Promise<{ ok: boolean; providerId?: string; error?: string }>;
}
