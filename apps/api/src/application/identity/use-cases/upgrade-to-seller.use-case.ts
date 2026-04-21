import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { NotFoundError } from '../../shared/errors';
import { UserId } from '../../../domain/identity';
import type { Clock } from '../../ports/clock.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS } from '../../ports/tokens';
import type { UserRepository } from '../ports/user-repository.port';
import { USER_REPOSITORY } from '../tokens';

export interface UpgradeToSellerInput {
  userId: string;
}

@Injectable()
export class UpgradeToSellerUseCase implements UseCase<UpgradeToSellerInput, void> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(EVENT_BUS) private readonly events: EventBus,
  ) {}

  async execute(input: UpgradeToSellerInput): Promise<void> {
    const user = await this.users.findById(UserId.of(input.userId));
    if (!user || user.isDeleted) throw new NotFoundError('user not found');
    user.upgradeToSeller(this.clock.now());
    if (user.pendingEventsCount > 0) {
      await this.users.save(user);
      await this.events.publishAll(user.pullPendingEvents());
    }
  }
}
