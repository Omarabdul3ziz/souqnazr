import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type { SessionStore } from '../ports/session-store.port';
import { SESSION_STORE } from '../tokens';

export interface SignOutInput {
  refreshToken: string;
}

@Injectable()
export class SignOutUseCase implements UseCase<SignOutInput, void> {
  constructor(@Inject(SESSION_STORE) private readonly sessions: SessionStore) {}

  async execute(input: SignOutInput): Promise<void> {
    await this.sessions.revoke(input.refreshToken);
  }
}
