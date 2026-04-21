import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { RedisClient } from '../redis/redis.client';
import { ConfigService } from '../../../shared/config/config.service';
import type {
  AuthorizeStart,
  CompleteAuthorizeInput,
  ExternalIdentity,
  IdentityProvider,
} from '../../../application/identity/ports/identity-provider.port';
import { ForbiddenError } from '../../../application/shared/errors';

const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const STATE_KEY = (state: string) => `oauth:google:state:${state}`;
const STATE_TTL_SEC = 600;

@Injectable()
export class GoogleIdentityProvider implements IdentityProvider {
  readonly id = 'google' as const;
  private readonly logger = new Logger(GoogleIdentityProvider.name);
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  constructor(
    @Inject(ConfigService) config: ConfigService,
    @Inject(RedisClient) private readonly redis: RedisClient,
  ) {
    this.clientId = config.get('GOOGLE_CLIENT_ID') ?? '';
    this.clientSecret = config.get('GOOGLE_CLIENT_SECRET') ?? '';
    this.redirectUri = config.get('GOOGLE_REDIRECT_URI') ?? '';
  }

  static configured(config: ConfigService): boolean {
    return Boolean(
      config.get('GOOGLE_CLIENT_ID') &&
      config.get('GOOGLE_CLIENT_SECRET') &&
      config.get('GOOGLE_REDIRECT_URI'),
    );
  }

  async startAuthorize(returnUrl: string): Promise<AuthorizeStart> {
    const state = randomBytes(16).toString('base64url');
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    await this.redis.client.set(
      STATE_KEY(state),
      JSON.stringify({ verifier, returnUrl }),
      'EX',
      STATE_TTL_SEC,
    );
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      scope: 'openid email profile',
      code_challenge: challenge,
      code_challenge_method: 'S256',
      state,
      access_type: 'online',
      prompt: 'select_account',
    });
    return {
      redirectUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      state,
      pkceVerifier: verifier,
    };
  }

  async completeAuthorize(input: CompleteAuthorizeInput): Promise<ExternalIdentity> {
    const raw = await this.redis.client.get(STATE_KEY(input.state));
    if (!raw) throw new ForbiddenError('oauth state expired or invalid');
    await this.redis.client.del(STATE_KEY(input.state));
    const stored = JSON.parse(raw) as { verifier: string; returnUrl: string };
    if (stored.verifier !== input.pkceVerifier) {
      throw new ForbiddenError('oauth pkce verifier mismatch');
    }

    const body = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      code: input.code,
      code_verifier: input.pkceVerifier,
      grant_type: 'authorization_code',
      redirect_uri: this.redirectUri,
    });
    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!resp.ok) {
      const text = await resp.text();
      this.logger.warn(`google token exchange failed: ${resp.status} ${text}`);
      throw new ForbiddenError('google token exchange failed');
    }
    const tokens = (await resp.json()) as { id_token?: string };
    if (!tokens.id_token) throw new ForbiddenError('google did not return an id_token');

    const { payload } = await jwtVerify(tokens.id_token, JWKS, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: this.clientId,
    });
    const externalId = typeof payload.sub === 'string' ? payload.sub : null;
    if (!externalId) throw new ForbiddenError('google id_token missing sub');
    return {
      provider: 'google',
      externalId,
      email: typeof payload.email === 'string' ? payload.email : null,
      emailVerified: payload.email_verified === true,
    };
  }
}
