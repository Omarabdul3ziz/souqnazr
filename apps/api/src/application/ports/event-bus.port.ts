import type { DomainEvent } from '../../domain/shared';

export type EventHandler<E extends DomainEvent = DomainEvent> = (event: E) => Promise<void> | void;

export interface EventBus {
  publish(event: DomainEvent): Promise<void>;
  publishAll(events: DomainEvent[]): Promise<void>;
  subscribe<E extends DomainEvent>(eventName: string, handler: EventHandler<E>): void;
}
