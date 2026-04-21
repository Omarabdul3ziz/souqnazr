import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import { ForbiddenError } from '../../shared/errors';
import type { SessionPair, SessionStore } from '../ports/session-store.port';
import { SESSION_STORE } from '../tokens';

export interface RefreshSessionInput {
  refreshToken: string;
}

@Injectable()
export class RefreshSessionUseCase implements UseCase<RefreshSessionInput, SessionPair> {
  constructor(@Inject(SESSION_STORE) private readonly sessions: SessionStore) {}

  async execute(input: RefreshSessionInput): Promise<SessionPair> {
    const pair = await this.sessions.rotate(input.refreshToken);
    if (!pair) throw new ForbiddenError('refresh token invalid or reused');
    return pair;
  }
}
