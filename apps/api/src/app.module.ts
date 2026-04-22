import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule } from './shared/config/config.module';
import { InfrastructureModule } from './composition/infrastructure.module';
import { CatalogModule } from './composition/catalog.module';
import { IdentityModule } from './composition/identity.module';
import { OrdersModule } from './composition/orders.module';
import { ShippingFeesModule } from './composition/shipping-fees.module';
import { ShippingModule } from './composition/shipping.module';
import { NotificationsModule } from './composition/notifications.module';
import { RecommendationsModule } from './composition/recommendations.module';
import { MonetizationModule } from './composition/monetization.module';
import { HealthController } from './adapters/in/http/health/health.controller';
import { AppErrorFilter } from './adapters/in/http/shared/app-error.filter';

@Module({
  imports: [
    ConfigModule,
    InfrastructureModule,
    MonetizationModule,
    ShippingFeesModule,
    OrdersModule,
    ShippingModule,
    IdentityModule,
    CatalogModule,
    NotificationsModule,
    RecommendationsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: AppErrorFilter }],
})
export class AppModule {}
