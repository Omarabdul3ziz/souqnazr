import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError } from '../../shared/errors';
import { UserId } from '../../../domain/identity';
import type { Clock } from '../../ports/clock.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS } from '../../ports/tokens';
import type { UserRepository } from '../ports/user-repository.port';
import type { SessionStore } from '../ports/session-store.port';
import { SESSION_STORE, USER_REPOSITORY } from '../tokens';

export interface RequestAccountDeletionInput {
  userId: string;
}

export interface RequestAccountDeletionOutput {
  purgeAfter: Date;
}

@Injectable()
export class RequestAccountDeletionUseCase implements UseCase<
  RequestAccountDeletionInput,
  RequestAccountDeletionOutput
> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(SESSION_STORE) private readonly sessions: SessionStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: RequestAccountDeletionInput): Promise<RequestAccountDeletionOutput> {
    const user = await this.users.findById(UserId.of(input.userId));
    if (!user) throw new NotFoundError('user not found');
    user.markForDeletion(this.clock.now());
    await this.users.save(user);
    await this.events.publishAll(user.pullPendingEvents());
    await this.sessions.revokeFamilyByUser(user.id);
    const snap = user.snapshot();
    return { purgeAfter: snap.purgeAfter! };
  }
}
