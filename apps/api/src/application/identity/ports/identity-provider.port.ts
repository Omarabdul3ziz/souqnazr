export interface ExternalIdentity {
  provider: 'google' | 'apple' | 'facebook';
  externalId: string;
  email: string | null;
  emailVerified: boolean;
}

export interface AuthorizeStart {
  redirectUrl: string;
  state: string;
  pkceVerifier: string;
}

export interface CompleteAuthorizeInput {
  code: string;
  pkceVerifier: string;
  state: string;
}

export interface IdentityProvider {
  readonly id: 'google' | 'apple' | 'facebook';
  startAuthorize(returnUrl: string): Promise<AuthorizeStart>;
  completeAuthorize(input: CompleteAuthorizeInput): Promise<ExternalIdentity>;
}

export interface IdentityProviderRegistry {
  for(providerId: IdentityProvider['id']): IdentityProvider;
  all(): IdentityProvider[];
}
