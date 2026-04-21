import type { IdentityProvider, User, UserId } from '../../../domain/identity';

export interface UserRepository {
  save(user: User): Promise<void>;
  findById(id: UserId): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findBySocialIdentity(provider: IdentityProvider, externalId: string): Promise<User | null>;
}
