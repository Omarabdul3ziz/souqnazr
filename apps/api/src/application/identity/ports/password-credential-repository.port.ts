import type { PasswordCredential, UserId } from '../../../domain/identity';

export interface PasswordCredentialRepository {
  save(userId: UserId, credential: PasswordCredential): Promise<void>;
  findByUserId(userId: UserId): Promise<PasswordCredential | null>;
  deleteByUserId(userId: UserId): Promise<void>;
}
