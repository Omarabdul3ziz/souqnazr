import { Entity } from './entity';
import type { DomainEvent } from './domain-event';

export abstract class AggregateRoot<Id> extends Entity<Id> {
  private _pendingEvents: DomainEvent[] = [];

  protected recordEvent(event: DomainEvent): void {
    this._pendingEvents.push(event);
  }

  pullPendingEvents(): DomainEvent[] {
    const events = this._pendingEvents;
    this._pendingEvents = [];
    return events;
  }

  get pendingEventsCount(): number {
    return this._pendingEvents.length;
  }
}
