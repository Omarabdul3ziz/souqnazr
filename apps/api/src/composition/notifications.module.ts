import { Module } from '@nestjs/common';
import {
  NOTIFICATION_CHANNELS,
  OUTBOX_REPOSITORY,
  TEMPLATE_REGISTRY,
} from '../application/notifications/tokens';
import { DispatchOutboxUseCase } from '../application/notifications/use-cases/dispatch-outbox.use-case';
import { PostgresOutboxRepository } from '../adapters/out/persistence/notifications/postgres-outbox.repository';
import { InMemoryTemplateRegistry } from '../adapters/out/notifications/in-memory-template.registry';
import {
  LogEmailChannel,
  LogSmsChannel,
  LogWhatsappChannel,
} from '../adapters/out/notifications/log-channels';
import { NotificationsOutboxWorker } from './notifications.worker';
import { NotificationsSubscribers } from './notifications-subscribers';

@Module({
  providers: [
    DispatchOutboxUseCase,
    { provide: OUTBOX_REPOSITORY, useClass: PostgresOutboxRepository },
    { provide: TEMPLATE_REGISTRY, useClass: InMemoryTemplateRegistry },
    LogEmailChannel,
    LogSmsChannel,
    LogWhatsappChannel,
    {
      provide: NOTIFICATION_CHANNELS,
      useFactory: (email: LogEmailChannel, sms: LogSmsChannel, wa: LogWhatsappChannel) => [
        email,
        sms,
        wa,
      ],
      inject: [LogEmailChannel, LogSmsChannel, LogWhatsappChannel],
    },
    NotificationsOutboxWorker,
    NotificationsSubscribers,
  ],
  exports: [DispatchOutboxUseCase],
})
export class NotificationsModule {}
