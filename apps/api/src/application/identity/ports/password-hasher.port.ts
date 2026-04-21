import type { PasswordCredential } from '../../../domain/identity';

export interface PasswordHasher {
  hash(plaintext: string): Promise<PasswordCredential>;
  verify(plaintext: string, credential: PasswordCredential): Promise<boolean>;
}
