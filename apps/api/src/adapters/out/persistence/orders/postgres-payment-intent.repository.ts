import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import {
  PaymentIntent,
  type PaymentGatewayId,
  type PaymentIntentStatus,
} from '../../../../domain/payments';
import type { PaymentIntentRepository } from '../../../../application/orders/ports/payment-intent-repository.port';

@Injectable()
export class PostgresPaymentIntentRepository implements PaymentIntentRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(intent: PaymentIntent): Promise<void> {
    const snap = intent.snapshot();
    await this.prisma.paymentIntent.upsert({
      where: { id: snap.id },
      create: {
        id: snap.id,
        orderId: snap.orderId,
        gateway: snap.gateway,
        providerIntentId: snap.providerIntentId,
        amountMinor: snap.amountMinor,
        status: snap.status,
      },
      update: {
        status: snap.status,
        providerIntentId: snap.providerIntentId,
      },
    });
  }

  async findById(id: string): Promise<PaymentIntent | null> {
    const row = await this.prisma.paymentIntent.findUnique({ where: { id } });
    return row
      ? PaymentIntent.rehydrate({
          id: row.id,
          orderId: row.orderId,
          gateway: row.gateway as PaymentGatewayId,
          providerIntentId: row.providerIntentId,
          amountMinor: row.amountMinor,
          status: row.status as PaymentIntentStatus,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        })
      : null;
  }

  async findByOrderId(orderId: string): Promise<PaymentIntent | null> {
    const row = await this.prisma.paymentIntent.findFirst({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
    return row
      ? PaymentIntent.rehydrate({
          id: row.id,
          orderId: row.orderId,
          gateway: row.gateway as PaymentGatewayId,
          providerIntentId: row.providerIntentId,
          amountMinor: row.amountMinor,
          status: row.status as PaymentIntentStatus,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        })
      : null;
  }
}
