import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus, EventHandler } from '../../ports/event-bus.port';
import type { DomainEvent } from '../../../domain/shared';

export class FixedClock implements Clock {
  constructor(private readonly fixed: Date) {}
  now(): Date {
    return this.fixed;
  }
}

export class SequenceIdGenerator implements IdGenerator {
  private i = 0;
  constructor(private readonly prefix = '550e8400-e29b-41d4-a716-44665544') {}
  next(): string {
    this.i += 1;
    return `${this.prefix}${this.i.toString().padStart(4, '0')}`;
  }
}

export class RecordingEventBus implements EventBus {
  readonly published: DomainEvent[] = [];
  private readonly handlers = new Map<string, EventHandler[]>();

  async publish(event: DomainEvent): Promise<void> {
    this.published.push(event);
    for (const h of this.handlers.get(event.name) ?? []) await h(event);
  }
  async publishAll(events: DomainEvent[]): Promise<void> {
    for (const e of events) await this.publish(e);
  }
  subscribe<E extends DomainEvent>(eventName: string, handler: EventHandler<E>): void {
    const list = this.handlers.get(eventName) ?? [];
    list.push(handler as EventHandler);
    this.handlers.set(eventName, list);
  }
}
