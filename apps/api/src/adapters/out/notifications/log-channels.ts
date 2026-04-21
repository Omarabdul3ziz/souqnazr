import { Injectable, Logger } from '@nestjs/common';
import type {
  NotificationChannel,
  OutgoingMessage,
} from '../../../application/notifications/ports/notification-channel.port';

@Injectable()
export class LogEmailChannel implements NotificationChannel {
  readonly id = 'email' as const;
  private readonly logger = new Logger('LogEmailChannel');

  async send(msg: OutgoingMessage): Promise<{ ok: boolean; providerId?: string; error?: string }> {
    if (!msg.to.email) {
      return { ok: false, error: 'missing email recipient' };
    }
    this.logger.log(
      `EMAIL [${msg.locale}] to=${msg.to.email} subject="${msg.subject ?? ''}" body="${msg.body}" ctx=${msg.contextId}`,
    );
    return { ok: true, providerId: `log:${msg.contextId}` };
  }
}

@Injectable()
export class LogSmsChannel implements NotificationChannel {
  readonly id = 'sms' as const;
  private readonly logger = new Logger('LogSmsChannel');

  async send(msg: OutgoingMessage): Promise<{ ok: boolean; providerId?: string; error?: string }> {
    if (!msg.to.phone) {
      return { ok: false, error: 'missing phone recipient' };
    }
    this.logger.log(
      `SMS [${msg.locale}] to=${msg.to.phone} body="${msg.body}" ctx=${msg.contextId}`,
    );
    return { ok: true, providerId: `log:${msg.contextId}` };
  }
}

@Injectable()
export class LogWhatsappChannel implements NotificationChannel {
  readonly id = 'whatsapp' as const;
  private readonly logger = new Logger('LogWhatsappChannel');

  async send(msg: OutgoingMessage): Promise<{ ok: boolean; providerId?: string; error?: string }> {
    if (!msg.to.phone) {
      return { ok: false, error: 'missing phone recipient' };
    }
    this.logger.log(
      `WHATSAPP [${msg.locale}] to=${msg.to.phone} body="${msg.body}" ctx=${msg.contextId}`,
    );
    return { ok: true, providerId: `log:${msg.contextId}` };
  }
}
