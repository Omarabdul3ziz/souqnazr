import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { Email, Identity, User, UserId, type Role } from '../../../domain/identity';
import type { Clock } from '../../ports/clock.port';
import type { IdGenerator } from '../../ports/id-generator.port';
import type { EventBus } from '../../ports/event-bus.port';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../../ports/tokens';
import type {
  CompleteAuthorizeInput,
  IdentityProvider,
  IdentityProviderRegistry,
} from '../ports/identity-provider.port';
import type { UserRepository } from '../ports/user-repository.port';
import type { SessionPair, SessionStore } from '../ports/session-store.port';
import { IDENTITY_PROVIDER_REGISTRY, SESSION_STORE, USER_REPOSITORY } from '../tokens';
import type { MergeGuestSessionUseCase } from './merge-guest-session.use-case';
import { MERGE_GUEST_SESSION_USE_CASE } from './tokens';

export interface CompleteSocialSignInInput extends CompleteAuthorizeInput {
  provider: IdentityProvider['id'];
  guestId?: string | undefined;
}

export interface CompleteSocialSignInOutput {
  userId: string;
  role: Role;
  session: SessionPair;
  isNewUser: boolean;
}

@Injectable()
export class CompleteSocialSignInUseCase implements UseCase<
  CompleteSocialSignInInput,
  CompleteSocialSignInOutput
> {
  constructor(
    @Inject(IDENTITY_PROVIDER_REGISTRY) private readonly registry: IdentityProviderRegistry,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(SESSION_STORE) private readonly sessions: SessionStore,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(EVENT_BUS) private readonly events: EventBus,
    @Inject(MERGE_GUEST_SESSION_USE_CASE) private readonly mergeGuest: MergeGuestSessionUseCase,
  ) {}

  async execute(input: CompleteSocialSignInInput): Promise<CompleteSocialSignInOutput> {
    const external = await this.registry.for(input.provider).completeAuthorize({
      code: input.code,
      pkceVerifier: input.pkceVerifier,
      state: input.state,
    });
    const now = this.clock.now();

    let user = await this.users.findBySocialIdentity(external.provider, external.externalId);
    let isNewUser = false;

    if (!user && external.email && external.emailVerified) {
      // Second chance: match by verified email and link a new identity.
      const email = Email.of(external.email);
      const existing = await this.users.findByEmail(email.value);
      if (existing && !existing.isDeleted) {
        existing.linkIdentity(
          Identity.of({
            provider: external.provider,
            externalId: external.externalId,
            emailAtLink: email.value,
          }),
          now,
        );
        await this.users.save(existing);
        await this.events.publishAll(existing.pullPendingEvents());
        user = existing;
      }
    }

    if (!user) {
      const newUser = User.register({
        id: UserId.of(this.ids.next()),
        primaryEmail: external.email ? Email.of(external.email) : null,
        primaryRole: 'buyer',
        firstIdentity: Identity.of({
          provider: external.provider,
          externalId: external.externalId,
          ...(external.email ? { emailAtLink: external.email.toLowerCase() } : {}),
        }),
        now,
      });
      await this.users.save(newUser);
      await this.events.publishAll(newUser.pullPendingEvents());
      user = newUser;
      isNewUser = true;
    }

    if (input.guestId) {
      await this.mergeGuest.execute({ guestId: input.guestId, userId: user.id.value });
    }
    const session = await this.sessions.issue({ userId: user.id, role: user.primaryRole });
    return { userId: user.id.value, role: user.primaryRole, session, isNewUser };
  }
}
