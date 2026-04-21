import { DomainEvent } from '../shared';
import type { UserId } from './user-id';
import type { Role } from './role';
import type { IdentityProvider } from './identity';

export class UserRegistered extends DomainEvent {
  readonly name = 'identity.user.registered';
  constructor(
    readonly userId: UserId,
    readonly role: Role,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

export class IdentityLinked extends DomainEvent {
  readonly name = 'identity.identity.linked';
  constructor(
    readonly userId: UserId,
    readonly provider: IdentityProvider,
    readonly externalId: string,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

export class UserUpgradedToSeller extends DomainEvent {
  readonly name = 'identity.user.upgraded_to_seller';
  constructor(
    readonly userId: UserId,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}

export class UserMarkedForDeletion extends DomainEvent {
  readonly name = 'identity.user.marked_for_deletion';
  constructor(
    readonly userId: UserId,
    readonly purgeAfter: Date,
    occurredAt?: Date,
  ) {
    super(occurredAt);
  }
}
