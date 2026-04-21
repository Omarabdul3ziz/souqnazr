import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { ConflictError, ValidationError } from '../../shared/errors';
import { Email, Identity, User, UserId, type Role } from '../../../domain/identity';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../../ports/tokens';
import type { UserRepository } from '../ports/user-repository.port';
import type { PasswordCredentialRepository } from '../ports/password-credential-repository.port';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { SessionPair, SessionStore } from '../ports/session-store.port';
import type { MergeGuestSessionUseCase } from './merge-guest-session.use-case';
import { MERGE_GUEST_SESSION_USE_CASE } from './tokens';
import {
  PASSWORD_CREDENTIAL_REPOSITORY,
  PASSWORD_HASHER,
  SESSION_STORE,
  USER_REPOSITORY,
} from '../tokens';

export interface RegisterWithEmailInput {
  email: string;
  password: string;
  intendedRole: 'seller';
  guestId?: string | undefined;
}

export interface RegisterWithEmailOutput {
  userId: string;
  role: Role;
  session: SessionPair;
}

@Injectable()
export class RegisterWithEmailUseCase implements UseCase<
  RegisterWithEmailInput,
  RegisterWithEmailOutput
> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_CREDENTIAL_REPOSITORY)
    private readonly credentials: PasswordCredentialRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(SESSION_STORE) private readonly sessions: SessionStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(MERGE_GUEST_SESSION_USE_CASE)
    private readonly mergeGuest: MergeGuestSessionUseCase,
  ) {}

  async execute(input: RegisterWithEmailInput): Promise<RegisterWithEmailOutput> {
    if (input.intendedRole !== 'seller') {
      throw new ValidationError('only seller role is self-registrable');
    }
    if (!input.password || input.password.length < 10) {
      throw new ValidationError('password must be at least 10 characters');
    }
    const email = Email.of(input.email);
    const existing = await this.users.findByEmail(email.value);
    if (existing) {
      throw new ConflictError('email already registered');
    }

    const user = User.register({
      id: UserId.of(this.ids.next()),
      primaryEmail: email,
      primaryRole: input.intendedRole,
      firstIdentity: Identity.of({
        provider: 'password',
        externalId: email.value,
        emailAtLink: email.value,
      }),
      now: this.clock.now(),
    });

    const credential = await this.hasher.hash(input.password);
    await this.users.save(user);
    await this.credentials.save(user.id, credential);
    await this.events.publishAll(user.pullPendingEvents());

    if (input.guestId) {
      await this.mergeGuest.execute({ guestId: input.guestId, userId: user.id.value });
    }

    const session = await this.sessions.issue({ userId: user.id, role: user.primaryRole });
    return { userId: user.id.value, role: user.primaryRole, session };
  }
}
