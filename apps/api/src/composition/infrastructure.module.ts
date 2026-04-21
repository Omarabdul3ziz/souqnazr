import { Global, Module } from '@nestjs/common';
import { CLOCK, EVENT_BUS, ID_GENERATOR } from '../application/ports/tokens';
import { SystemClock } from '../adapters/out/system/system-clock';
import { UuidIdGenerator } from '../adapters/out/system/uuid-id-generator';
import { InProcessEventBus } from '../adapters/out/events/in-process-event-bus';
import { PrismaService } from '../adapters/out/persistence/prisma.service';

@Global()
@Module({
  providers: [
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: UuidIdGenerator },
    { provide: EVENT_BUS, useClass: InProcessEventBus },
    PrismaService,
  ],
  exports: [CLOCK, ID_GENERATOR, EVENT_BUS, PrismaService],
})
export class InfrastructureModule {}
