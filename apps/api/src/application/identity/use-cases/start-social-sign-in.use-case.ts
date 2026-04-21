import { Inject, Injectable } from '@nestjs/common';
import type { UseCase } from '../../shared/use-case';
import type {
  AuthorizeStart,
  IdentityProvider,
  IdentityProviderRegistry,
} from '../ports/identity-provider.port';
import { IDENTITY_PROVIDER_REGISTRY } from '../tokens';

export interface StartSocialSignInInput {
  provider: IdentityProvider['id'];
  returnUrl: string;
}

@Injectable()
export class StartSocialSignInUseCase implements UseCase<StartSocialSignInInput, AuthorizeStart> {
  constructor(
    @Inject(IDENTITY_PROVIDER_REGISTRY) private readonly registry: IdentityProviderRegistry,
  ) {}

  async execute(input: StartSocialSignInInput): Promise<AuthorizeStart> {
    return this.registry.for(input.provider).startAuthorize(input.returnUrl);
  }
}
