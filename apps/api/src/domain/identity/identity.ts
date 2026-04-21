import { ValidationError } from '../../application/shared/errors';

export const IDENTITY_PROVIDERS = ['password', 'google', 'apple', 'facebook'] as const;
export type IdentityProvider = (typeof IDENTITY_PROVIDERS)[number];

export class Identity {
  readonly provider: IdentityProvider;
  readonly externalId: string;
  readonly emailAtLink: string | undefined;

  private constructor(provider: IdentityProvider, externalId: string, emailAtLink?: string) {
    this.provider = provider;
    this.externalId = externalId;
    this.emailAtLink = emailAtLink;
  }

  static of(input: {
    provider: IdentityProvider;
    externalId: string;
    emailAtLink?: string;
  }): Identity {
    if (!IDENTITY_PROVIDERS.includes(input.provider)) {
      throw new ValidationError(`unknown identity provider: ${input.provider}`);
    }
    const ext = input.externalId?.trim();
    if (!ext || ext.length === 0) {
      throw new ValidationError('identity externalId is required');
    }
    return new Identity(input.provider, ext, input.emailAtLink);
  }

  sameAs(other: Identity): boolean {
    return this.provider === other.provider && this.externalId === other.externalId;
  }
}
