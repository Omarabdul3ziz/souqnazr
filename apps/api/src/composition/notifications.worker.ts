import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { DispatchOutboxUseCase } from '../application/notifications/use-cases/dispatch-outbox.use-case';

@Injectable()
export class NotificationsOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationsOutboxWorker.name);
  private timer: NodeJS.Timeout | null = null;
  private tickInFlight = false;

  constructor(@Inject(DispatchOutboxUseCase) private readonly dispatch: DispatchOutboxUseCase) {}

  onModuleInit(): void {
    const intervalMs = Number(process.env.NOTIFICATIONS_TICK_MS ?? '2000');
    if (process.env.NOTIFICATIONS_WORKER_DISABLED === 'true') {
      this.logger.log('outbox worker disabled via env');
      return;
    }
    this.timer = setInterval(() => void this.safeTick(), intervalMs);
    this.logger.log(`outbox worker started (every ${intervalMs}ms)`);
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private async safeTick(): Promise<void> {
    if (this.tickInFlight) return;
    this.tickInFlight = true;
    try {
      await this.dispatch.tick();
    } catch (err) {
      this.logger.error('outbox tick failed', err as Error);
    } finally {
      this.tickInFlight = false;
    }
  }
}
