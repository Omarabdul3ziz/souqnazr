import { ValidationError } from '../../application/shared/errors';

// Opaque hash + algorithm tag. The domain never sees plaintext.
export class PasswordCredential {
  readonly algo: 'argon2id';
  readonly hash: string;

  private constructor(hash: string) {
    this.algo = 'argon2id';
    this.hash = hash;
  }

  static of(hash: string): PasswordCredential {
    if (!hash || hash.length < 10) {
      throw new ValidationError('password hash looks empty or malformed');
    }
    return new PasswordCredential(hash);
  }
}
