import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { Shipment, type CarrierId, type ShipmentSnapshot } from '../../../../domain/shipping';
import type { ShipmentStatus } from '../../../../domain/shipping';
import type { ShipmentRepository } from '../../../../application/shipping/ports/shipment-repository.port';

function toSnapshot(row: {
  id: string;
  orderId: string;
  carrier: string;
  carrierHandle: string;
  status: string;
  codAmountMinor: number | null;
  createdAt: Date;
  updatedAt: Date;
  deliveredAt: Date | null;
}): ShipmentSnapshot {
  return {
    id: row.id,
    orderId: row.orderId,
    carrier: row.carrier as CarrierId,
    carrierHandle: row.carrierHandle,
    status: row.status as ShipmentStatus,
    codAmountMinor: row.codAmountMinor,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deliveredAt: row.deliveredAt,
  };
}

@Injectable()
export class PostgresShipmentRepository implements ShipmentRepository {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async save(shipment: Shipment): Promise<void> {
    const snap = shipment.snapshot();
    await this.prisma.shipment.upsert({
      where: { id: snap.id },
      create: {
        id: snap.id,
        orderId: snap.orderId,
        carrier: snap.carrier,
        carrierHandle: snap.carrierHandle,
        status: snap.status,
        codAmountMinor: snap.codAmountMinor,
        deliveredAt: snap.deliveredAt,
      },
      update: {
        status: snap.status,
        deliveredAt: snap.deliveredAt,
      },
    });
  }

  async findById(id: string): Promise<Shipment | null> {
    const row = await this.prisma.shipment.findUnique({ where: { id } });
    return row ? Shipment.rehydrate(toSnapshot(row)) : null;
  }

  async findByOrderId(orderId: string): Promise<Shipment | null> {
    const row = await this.prisma.shipment.findUnique({ where: { orderId } });
    return row ? Shipment.rehydrate(toSnapshot(row)) : null;
  }

  async findByCarrierHandle(handle: string): Promise<Shipment | null> {
    const row = await this.prisma.shipment.findUnique({ where: { carrierHandle: handle } });
    return row ? Shipment.rehydrate(toSnapshot(row)) : null;
  }
}
