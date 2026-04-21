import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule } from './shared/config/config.module';
import { InfrastructureModule } from './composition/infrastructure.module';
import { CatalogModule } from './composition/catalog.module';
import { IdentityModule } from './composition/identity.module';
import { OrdersModule } from './composition/orders.module';
import { HealthController } from './adapters/in/http/health/health.controller';
import { AppErrorFilter } from './adapters/in/http/shared/app-error.filter';

@Module({
  imports: [ConfigModule, InfrastructureModule, OrdersModule, IdentityModule, CatalogModule],
  controllers: [HealthController],
  providers: [{ provide: APP_FILTER, useClass: AppErrorFilter }],
})
export class AppModule {}
