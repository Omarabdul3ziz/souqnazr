import { Inject, Injectable, Logger } from '@nestjs/common';
import type { NotificationChannel } from '../ports/notification-channel.port';
import type { OutboxRepository } from '../ports/outbox-repository.port';
import type { TemplateRegistry } from '../ports/template-registry.port';
import { NOTIFICATION_CHANNELS, OUTBOX_REPOSITORY, TEMPLATE_REGISTRY } from '../tokens';

@Injectable()
export class DispatchOutboxUseCase {
  private readonly logger = new Logger(DispatchOutboxUseCase.name);
  private readonly byId: Map<string, NotificationChannel>;

  constructor(
    @Inject(OUTBOX_REPOSITORY) private readonly outbox: OutboxRepository,
    @Inject(TEMPLATE_REGISTRY) private readonly templates: TemplateRegistry,
    @Inject(NOTIFICATION_CHANNELS) channels: NotificationChannel[],
  ) {
    this.byId = new Map(channels.map((c) => [c.id, c]));
  }

  async tick(batchSize = 50): Promise<{ processed: number }> {
    const batch = await this.outbox.claimBatch(batchSize);
    for (const entry of batch) {
      try {
        const rendered = this.templates.render({
          eventName: entry.eventName,
          channel: entry.channel,
          locale: entry.locale,
          vars: entry.vars,
        });
        if (!rendered) {
          await this.outbox.markFailed(
            entry.id,
            `no template for ${entry.eventName}.${entry.channel}`,
          );
          continue;
        }
        const channel = this.byId.get(entry.channel);
        if (!channel) {
          await this.outbox.markFailed(entry.id, `no channel registered: ${entry.channel}`);
          continue;
        }
        const res = await channel.send({
          contextId: entry.id,
          channel: entry.channel,
          to: {
            ...(entry.toEmail ? { email: entry.toEmail } : {}),
            ...(entry.toPhone ? { phone: entry.toPhone } : {}),
          },
          locale: entry.locale,
          ...(rendered.subject ? { subject: rendered.subject } : {}),
          body: rendered.body,
        });
        if (res.ok) {
          await this.outbox.markSent(entry.id, res.providerId ?? null);
        } else {
          await this.outbox.markFailed(entry.id, res.error ?? 'unknown channel error');
        }
      } catch (err) {
        this.logger.error(`dispatch failed for ${entry.id}`, err as Error);
        await this.outbox.markFailed(entry.id, (err as Error).message);
      }
    }
    return { processed: batch.length };
  }
}
