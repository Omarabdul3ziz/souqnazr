import { randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type {
  AuthorizeStart,
  CompleteAuthorizeInput,
  ExternalIdentity,
  IdentityProvider,
} from '../../../application/identity/ports/identity-provider.port';

// Development-only stand-in for Google when env creds are absent.
// Accepts `code` of the form "<email>|<externalId>" and trusts it blindly.
@Injectable()
export class DevIdentityProvider implements IdentityProvider {
  readonly id = 'google' as const;
  private readonly logger = new Logger(DevIdentityProvider.name);

  async startAuthorize(_returnUrl: string): Promise<AuthorizeStart> {
    this.logger.warn('DevIdentityProvider is active — DO NOT ship to production');
    const state = randomBytes(8).toString('hex');
    return {
      redirectUrl: `/auth/google/callback?code=dev|dev-user-1&state=${state}`,
      state,
      pkceVerifier: 'dev-verifier',
    };
  }

  async completeAuthorize(input: CompleteAuthorizeInput): Promise<ExternalIdentity> {
    const [email, externalId] = input.code.split('|');
    if (!externalId) throw new Error('dev provider expects code "<email>|<externalId>"');
    return {
      provider: 'google',
      externalId,
      email: email && email !== 'dev' ? email : `${externalId}@dev.local`,
      emailVerified: true,
    };
  }
}
