import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '../../../shared/config/config.service';
import type {
  IdentityProvider,
  IdentityProviderRegistry,
} from '../../../application/identity/ports/identity-provider.port';
import { GoogleIdentityProvider } from './google-identity.provider';
import { DevIdentityProvider } from './dev-identity.provider';

@Injectable()
export class StaticIdentityProviderRegistry implements IdentityProviderRegistry {
  private readonly providers: Map<string, IdentityProvider>;

  constructor(
    @Inject(ConfigService) config: ConfigService,
    @Inject(GoogleIdentityProvider) google: GoogleIdentityProvider,
    @Inject(DevIdentityProvider) dev: DevIdentityProvider,
  ) {
    this.providers = new Map();
    const useReal = GoogleIdentityProvider.configured(config);
    this.providers.set('google', useReal ? google : dev);
  }

  for(providerId: IdentityProvider['id']): IdentityProvider {
    const p = this.providers.get(providerId);
    if (!p) throw new Error(`identity provider not registered: ${providerId}`);
    return p;
  }

  all(): IdentityProvider[] {
    return Array.from(this.providers.values());
  }
}
