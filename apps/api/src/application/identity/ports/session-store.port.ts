import type { Role, UserId } from '../../../domain/identity';

export interface SessionPair {
  accessToken: string;
  accessTokenExpiresAt: Date;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

export interface SessionPrincipal {
  userId: string;
  role: Role;
}

export interface SessionStore {
  issue(user: { userId: UserId; role: Role }): Promise<SessionPair>;
  verifyAccess(accessToken: string): Promise<SessionPrincipal | null>;
  rotate(refreshToken: string): Promise<SessionPair | null>;
  revoke(refreshToken: string): Promise<void>;
  revokeFamilyByUser(userId: UserId): Promise<void>;
}
