import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { Order, type OrderStatus, type OwnerId } from '../../../../domain/orders';
import type { OrderRepository } from '../../../../application/orders/ports/order-repository.port';

@Injectable()
export class PostgresOrderRepository implements OrderRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(order: Order): Promise<void> {
    const snap = order.snapshot();
    const buyerId = snap.buyer.kind === 'user' ? snap.buyer.userId : snap.buyer.guestId;
    await this.prisma.$transaction(async (tx) => {
      await tx.order.upsert({
        where: { id: snap.id },
        create: {
          id: snap.id,
          buyerKind: snap.buyer.kind,
          buyerId,
          subtotalMinor: snap.subtotalMinor,
          shippingFeeMinor: snap.shippingFeeMinor,
          totalMinor: snap.totalMinor,
          currency: snap.currency,
          paymentMethod: snap.paymentMethod,
          status: snap.status,
        },
        update: {
          status: snap.status,
          subtotalMinor: snap.subtotalMinor,
          shippingFeeMinor: snap.shippingFeeMinor,
          totalMinor: snap.totalMinor,
        },
      });
      await tx.orderItem.deleteMany({ where: { orderId: snap.id } });
      await tx.orderItem.createMany({
        data: snap.items.map((i) => ({
          orderId: snap.id,
          productId: i.productId,
          sellerId: i.sellerId,
          quantity: i.quantity,
          unitPriceMinor: i.unitPriceMinor,
          subtotalMinor: i.subtotalMinor,
        })),
      });
    });
  }

  async findById(id: string): Promise<Order | null> {
    const row = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!row) return null;
    const owner: OwnerId =
      row.buyerKind === 'user'
        ? { kind: 'user', userId: row.buyerId }
        : { kind: 'guest', guestId: row.buyerId };
    return Order.rehydrate({
      id: row.id,
      buyer: owner,
      items: row.items.map((i) => ({
        productId: i.productId,
        sellerId: i.sellerId,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        subtotalMinor: i.subtotalMinor,
      })),
      subtotalMinor: row.subtotalMinor,
      shippingFeeMinor: row.shippingFeeMinor,
      totalMinor: row.totalMinor,
      currency: 'EGP',
      paymentMethod: row.paymentMethod as 'cod' | 'online',
      status: row.status as OrderStatus,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    });
  }
}
