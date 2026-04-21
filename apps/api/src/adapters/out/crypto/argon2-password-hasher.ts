import { Inject, Injectable } from '@nestjs/common';
import * as argon2 from '@node-rs/argon2';
import { PasswordCredential } from '../../../domain/identity';
import type { PasswordHasher } from '../../../application/identity/ports/password-hasher.port';
import { ConfigService } from '../../../shared/config/config.service';

@Injectable()
export class Argon2PasswordHasher implements PasswordHasher {
  private readonly options: argon2.Options;

  constructor(@Inject(ConfigService) config: ConfigService) {
    // Argon2id is the default in @node-rs/argon2; omit `algorithm` to avoid
    // touching the ambient const enum under isolatedModules.
    this.options = {
      memoryCost: Number(config.get('ARGON2_MEMORY_KIB')),
      timeCost: Number(config.get('ARGON2_ITERATIONS')),
      parallelism: Number(config.get('ARGON2_PARALLELISM')),
    };
  }

  async hash(plaintext: string): Promise<PasswordCredential> {
    const hash = await argon2.hash(plaintext, this.options);
    return PasswordCredential.of(hash);
  }

  async verify(plaintext: string, credential: PasswordCredential): Promise<boolean> {
    try {
      return await argon2.verify(credential.hash, plaintext);
    } catch {
      return false;
    }
  }
}
