import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { ForbiddenError, ValidationError } from '../../shared/errors';
import { Email, type Role } from '../../../domain/identity';
import type { UserRepository } from '../ports/user-repository.port';
import type { PasswordCredentialRepository } from '../ports/password-credential-repository.port';
import type { PasswordHasher } from '../ports/password-hasher.port';
import type { SessionPair, SessionStore } from '../ports/session-store.port';
import {
  PASSWORD_CREDENTIAL_REPOSITORY,
  PASSWORD_HASHER,
  SESSION_STORE,
  USER_REPOSITORY,
} from '../tokens';
import type { MergeGuestSessionUseCase } from './merge-guest-session.use-case';
import { MERGE_GUEST_SESSION_USE_CASE } from './tokens';

export interface SignInWithEmailInput {
  email: string;
  password: string;
  guestId?: string | undefined;
}

export interface SignInWithEmailOutput {
  userId: string;
  role: Role;
  session: SessionPair;
}

@Injectable()
export class SignInWithEmailUseCase implements UseCase<
  SignInWithEmailInput,
  SignInWithEmailOutput
> {
  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(PASSWORD_CREDENTIAL_REPOSITORY)
    private readonly credentials: PasswordCredentialRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    @Inject(SESSION_STORE) private readonly sessions: SessionStore,
    @Inject(MERGE_GUEST_SESSION_USE_CASE) private readonly mergeGuest: MergeGuestSessionUseCase,
  ) {}

  async execute(input: SignInWithEmailInput): Promise<SignInWithEmailOutput> {
    if (!input.email || !input.password) {
      throw new ValidationError('email and password are required');
    }
    const email = Email.of(input.email);
    const user = await this.users.findByEmail(email.value);
    if (!user || user.isDeleted) {
      // uniform error to avoid user enumeration
      throw new ForbiddenError('invalid credentials');
    }
    const credential = await this.credentials.findByUserId(user.id);
    if (!credential) throw new ForbiddenError('invalid credentials');
    const ok = await this.hasher.verify(input.password, credential);
    if (!ok) throw new ForbiddenError('invalid credentials');

    if (input.guestId) {
      await this.mergeGuest.execute({ guestId: input.guestId, userId: user.id.value });
    }
    const session = await this.sessions.issue({ userId: user.id, role: user.primaryRole });
    return { userId: user.id.value, role: user.primaryRole, session };
  }
}
