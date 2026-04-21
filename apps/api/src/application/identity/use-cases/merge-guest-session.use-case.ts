import { Inject, Injectable, Logger } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type { GuestSessionStore } from '../ports/guest-session-store.port';
import type { GuestDataOwner } from '../ports/guest-data-owner.port';
import { GUEST_DATA_OWNERS, GUEST_SESSION_STORE } from '../tokens';

export interface MergeGuestSessionInput {
  guestId: string;
  userId: string;
  tx?: unknown; // optional tx client; adapter may ignore if in-memory
}

@Injectable()
export class MergeGuestSessionUseCase implements UseCase<MergeGuestSessionInput, void> {
  private readonly logger = new Logger(MergeGuestSessionUseCase.name);

  constructor(
    @Inject(GUEST_SESSION_STORE) private readonly guests: GuestSessionStore,
    @Inject(GUEST_DATA_OWNERS) private readonly owners: GuestDataOwner[],
  ) {}

  async execute(input: MergeGuestSessionInput): Promise<void> {
    const snapshot = await this.guests.get(input.guestId);
    if (!snapshot || snapshot.consumed) return;

    for (const owner of this.owners) {
      try {
        await owner.reassignOwner(input.guestId, input.userId, input.tx);
      } catch (err) {
        this.logger.error(`guest-data-owner ${owner.name} failed during merge`, err as Error);
        throw err;
      }
    }
    await this.guests.markConsumed(input.guestId);
  }
}
