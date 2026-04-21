import { Injectable, Logger } from '@nestjs/common';
import type { DomainEvent } from '../../../domain/shared';
import type { EventBus, EventHandler } from '../../../application/ports/event-bus.port';

@Injectable()
export class InProcessEventBus implements EventBus {
  private readonly logger = new Logger(InProcessEventBus.name);
  private readonly handlers = new Map<string, EventHandler[]>();

  subscribe<E extends DomainEvent>(eventName: string, handler: EventHandler<E>): void {
    const list = this.handlers.get(eventName) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(eventName, list);
  }

  async publish(event: DomainEvent): Promise<void> {
    const handlers = this.handlers.get(event.name) ?? [];
    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (err) {
        this.logger.error(`handler for ${event.name} failed`, err as Error);
      }
    }
  }

  async publishAll(events: DomainEvent[]): Promise<void> {
    for (const event of events) {
      await this.publish(event);
    }
  }
}
