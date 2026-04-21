import { Module } from '@nestjs/common';
import { ConfigModule } from './shared/config/config.module';
import { InfrastructureModule } from './composition/infrastructure.module';
import { HealthController } from './adapters/in/http/health/health.controller';

@Module({
  imports: [ConfigModule, InfrastructureModule],
  controllers: [HealthController],
})
export class AppModule {}
