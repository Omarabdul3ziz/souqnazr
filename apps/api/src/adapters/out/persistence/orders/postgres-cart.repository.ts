import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { Cart, type OwnerId } from '../../../../domain/orders';
import type { CartRepository } from '../../../../application/orders/ports/cart-repository.port';

@Injectable()
export class PostgresCartRepository implements CartRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async findByOwner(owner: OwnerId): Promise<Cart | null> {
    const row = await this.prisma.cart.findUnique({
      where: {
        ownerKind_ownerId: {
          ownerKind: owner.kind,
          ownerId: owner.kind === 'user' ? owner.userId : owner.guestId,
        },
      },
      include: { items: true },
    });
    if (!row) return null;
    return Cart.rehydrate({
      id: row.id,
      owner,
      items: row.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        sellerId: i.sellerId,
      })),
      updatedAt: row.updatedAt,
    });
  }

  async save(cart: Cart): Promise<void> {
    const snap = cart.snapshot();
    const ownerId = snap.owner.kind === 'user' ? snap.owner.userId : snap.owner.guestId;
    await this.prisma.$transaction(async (tx) => {
      await tx.cart.upsert({
        where: { id: snap.id },
        create: { id: snap.id, ownerKind: snap.owner.kind, ownerId },
        update: { ownerKind: snap.owner.kind, ownerId },
      });
      await tx.cartItem.deleteMany({ where: { cartId: snap.id } });
      if (snap.items.length > 0) {
        await tx.cartItem.createMany({
          data: snap.items.map((i) => ({
            cartId: snap.id,
            productId: i.productId,
            quantity: i.quantity,
            unitPriceMinor: i.unitPriceMinor,
            sellerId: i.sellerId,
          })),
        });
      }
    });
  }

  async deleteByOwner(owner: OwnerId): Promise<void> {
    await this.prisma.cart.deleteMany({
      where: {
        ownerKind: owner.kind,
        ownerId: owner.kind === 'user' ? owner.userId : owner.guestId,
      },
    });
  }

  async reassignOwner(from: OwnerId, to: OwnerId): Promise<void> {
    const fromId = from.kind === 'user' ? from.userId : from.guestId;
    const toId = to.kind === 'user' ? to.userId : to.guestId;
    // If destination already has a cart, merge by moving items and dropping source.
    await this.prisma.$transaction(async (tx) => {
      const source = await tx.cart.findUnique({
        where: { ownerKind_ownerId: { ownerKind: from.kind, ownerId: fromId } },
        include: { items: true },
      });
      if (!source) return;
      const dest = await tx.cart.findUnique({
        where: { ownerKind_ownerId: { ownerKind: to.kind, ownerId: toId } },
        include: { items: true },
      });
      if (!dest) {
        await tx.cart.update({
          where: { id: source.id },
          data: { ownerKind: to.kind, ownerId: toId },
        });
        return;
      }
      for (const item of source.items) {
        const existing = dest.items.find((d) => d.productId === item.productId);
        if (existing) {
          await tx.cartItem.update({
            where: { cartId_productId: { cartId: dest.id, productId: item.productId } },
            data: { quantity: existing.quantity + item.quantity },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: dest.id,
              productId: item.productId,
              quantity: item.quantity,
              unitPriceMinor: item.unitPriceMinor,
              sellerId: item.sellerId,
            },
          });
        }
      }
      await tx.cart.delete({ where: { id: source.id } });
    });
  }
}
