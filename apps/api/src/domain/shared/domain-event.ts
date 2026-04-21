export abstract class DomainEvent {
  readonly occurredAt: Date;

  constructor(occurredAt: Date = new Date()) {
    this.occurredAt = occurredAt;
  }

  abstract readonly name: string;
}
