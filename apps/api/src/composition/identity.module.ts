import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import {
  GUEST_DATA_OWNERS,
  GUEST_SESSION_STORE,
  IDENTITY_PROVIDER_REGISTRY,
  PASSWORD_CREDENTIAL_REPOSITORY,
  PASSWORD_HASHER,
  SESSION_STORE,
  USER_REPOSITORY,
} from '../application/identity/tokens';
import { MERGE_GUEST_SESSION_USE_CASE } from '../application/identity/use-cases/tokens';
import { RegisterWithEmailUseCase } from '../application/identity/use-cases/register-with-email.use-case';
import { SignInWithEmailUseCase } from '../application/identity/use-cases/sign-in-with-email.use-case';
import { RefreshSessionUseCase } from '../application/identity/use-cases/refresh-session.use-case';
import { SignOutUseCase } from '../application/identity/use-cases/sign-out.use-case';
import { StartSocialSignInUseCase } from '../application/identity/use-cases/start-social-sign-in.use-case';
import { CompleteSocialSignInUseCase } from '../application/identity/use-cases/complete-social-sign-in.use-case';
import { MergeGuestSessionUseCase } from '../application/identity/use-cases/merge-guest-session.use-case';
import { UpgradeToSellerUseCase } from '../application/identity/use-cases/upgrade-to-seller.use-case';
import { RequestAccountDeletionUseCase } from '../application/identity/use-cases/request-account-deletion.use-case';
import { ExportMyDataUseCase } from '../application/identity/use-cases/export-my-data.use-case';

import { PostgresUserRepository } from '../adapters/out/persistence/identity/postgres-user.repository';
import { PostgresPasswordCredentialRepository } from '../adapters/out/persistence/identity/postgres-password-credential.repository';
import { Argon2PasswordHasher } from '../adapters/out/crypto/argon2-password-hasher';
import { RedisSessionStore } from '../adapters/out/identity/redis-session-store';
import { RedisGuestSessionStore } from '../adapters/out/identity/redis-guest-session-store';
import { GoogleIdentityProvider } from '../adapters/out/identity/google-identity.provider';
import { DevIdentityProvider } from '../adapters/out/identity/dev-identity.provider';
import { StaticIdentityProviderRegistry } from '../adapters/out/identity/identity-provider.registry';
import { CatalogGuestDataOwner } from '../adapters/out/persistence/catalog/catalog-guest-data-owner';
import { OrdersGuestDataOwner } from '../adapters/out/persistence/orders/orders-guest-data-owner';
import { OrdersModule } from './orders.module';

import { AuthController } from '../adapters/in/http/identity/auth.controller';
import { PrincipalMiddleware } from '../adapters/in/http/identity/principal.middleware';
import { LocaleMiddleware } from '../adapters/in/http/shared/locale.middleware';
import { RolesGuard } from '../adapters/in/http/identity/roles.guard';

@Module({
  imports: [OrdersModule],
  controllers: [AuthController],
  providers: [
    // Use cases
    RegisterWithEmailUseCase,
    SignInWithEmailUseCase,
    RefreshSessionUseCase,
    SignOutUseCase,
    StartSocialSignInUseCase,
    CompleteSocialSignInUseCase,
    UpgradeToSellerUseCase,
    RequestAccountDeletionUseCase,
    ExportMyDataUseCase,
    MergeGuestSessionUseCase,
    { provide: MERGE_GUEST_SESSION_USE_CASE, useExisting: MergeGuestSessionUseCase },

    // Adapters for ports
    { provide: USER_REPOSITORY, useClass: PostgresUserRepository },
    { provide: PASSWORD_CREDENTIAL_REPOSITORY, useClass: PostgresPasswordCredentialRepository },
    { provide: PASSWORD_HASHER, useClass: Argon2PasswordHasher },
    { provide: SESSION_STORE, useClass: RedisSessionStore },
    { provide: GUEST_SESSION_STORE, useClass: RedisGuestSessionStore },

    // OAuth providers + registry
    GoogleIdentityProvider,
    DevIdentityProvider,
    { provide: IDENTITY_PROVIDER_REGISTRY, useClass: StaticIdentityProviderRegistry },

    // Guest-data-owner aggregation
    CatalogGuestDataOwner,
    {
      provide: GUEST_DATA_OWNERS,
      useFactory: (catalog: CatalogGuestDataOwner, orders: OrdersGuestDataOwner) => [
        catalog,
        orders,
      ],
      inject: [CatalogGuestDataOwner, OrdersGuestDataOwner],
    },

    // Global guard
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class IdentityModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(PrincipalMiddleware, LocaleMiddleware).forRoutes('*');
  }
}
