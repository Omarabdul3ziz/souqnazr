import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import type {
  ProductEventRecord,
  ProductEventRepository,
} from '../../../../application/recommendations/ports/product-event-repository.port';

@Injectable()
export class PostgresProductEventRepository implements ProductEventRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async record(event: ProductEventRecord): Promise<void> {
    const viewerId = event.viewer.kind === 'user' ? event.viewer.userId : event.viewer.guestId;
    await this.prisma.productEvent.create({
      data: {
        id: event.id,
        viewerKind: event.viewer.kind,
        viewerId,
        productId: event.productId,
        eventType: event.eventType,
        occurredAt: event.occurredAt,
      },
    });
  }
}
