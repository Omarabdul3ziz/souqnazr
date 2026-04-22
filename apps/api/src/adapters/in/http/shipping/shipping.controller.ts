import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { z } from 'zod';
import { CreateShipmentUseCase } from '../../../../application/shipping/use-cases/create-shipment.use-case';
import { ApplyCarrierEventUseCase } from '../../../../application/shipping/use-cases/apply-carrier-event.use-case';
import { ZodValidationPipe } from '../shared/zod-validation.pipe';
import { Roles } from '../identity/roles.guard';
import { PrismaService } from '../../../out/persistence/prisma.service';

const readyBody = z.object({
  address: z.object({
    governorate: z.string().min(2),
    street: z.string().min(2),
    name: z.string().min(2),
    phone: z.string().min(6),
  }),
});
type ReadyBody = z.infer<typeof readyBody>;

const webhookBody = z.object({
  eventId: z.string().min(1),
  carrierHandle: z.string().min(1),
  toStatus: z.enum([
    'picked_up',
    'in_transit',
    'out_for_delivery',
    'delivered',
    'failed',
    'returned',
  ]),
});
type WebhookBody = z.infer<typeof webhookBody>;

@ApiTags('shipping')
@Controller()
export class ShippingController {
  constructor(
    @Inject(CreateShipmentUseCase) private readonly createShipment: CreateShipmentUseCase,
    @Inject(ApplyCarrierEventUseCase) private readonly applyEvent: ApplyCarrierEventUseCase,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  @Post('orders/:id/ready-to-ship')
  @Roles('seller')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Seller: mark an order ready-to-ship and create a carrier shipment' })
  async markReady(
    @Param('id', new ParseUUIDPipe({ version: '4' })) orderId: string,
    @Body(new ZodValidationPipe(readyBody)) body: ReadyBody,
    @Req() req: Request,
  ) {
    if (req.principal?.kind !== 'user') throw new UnauthorizedException();
    return this.createShipment.execute({
      orderId,
      address: body.address,
      callerUserId: req.principal.userId,
    });
  }

  @Post('webhooks/shipping/bosta-stub')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stand-in for Bosta state-change webhook' })
  async webhook(@Body(new ZodValidationPipe(webhookBody)) body: WebhookBody) {
    return this.applyEvent.execute({
      provider: 'bosta_stub',
      providerEventId: body.eventId,
      carrierHandle: body.carrierHandle,
      toStatus: body.toStatus,
    });
  }

  @Get('seller/orders')
  @Roles('seller')
  @ApiOperation({ summary: 'List orders that contain items from the signed-in seller' })
  async sellerOrders(@Req() req: Request) {
    if (req.principal?.kind !== 'user') throw new UnauthorizedException();
    const sellerId = req.principal.userId;
    const rows = await this.prisma.orderItem.findMany({
      where: { sellerId },
      include: { order: true },
    });
    const seen = new Set<string>();
    const orders = [];
    for (const row of rows) {
      if (seen.has(row.orderId)) continue;
      seen.add(row.orderId);
      orders.push({
        id: row.order.id,
        status: row.order.status,
        totalMinor: row.order.totalMinor,
        paymentMethod: row.order.paymentMethod,
        createdAt: row.order.createdAt.toISOString(),
      });
    }
    orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return { items: orders };
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Get an order the caller owns (buyer or seller of any line)' })
  async getOrder(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Req() req: Request,
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true, intents: true },
    });
    if (!order) throw new NotFoundException('order not found');
    const p = req.principal;
    const isBuyer =
      (p?.kind === 'user' && order.buyerKind === 'user' && order.buyerId === p.userId) ||
      (p?.kind === 'guest' && order.buyerKind === 'guest' && order.buyerId === p.guestId);
    const isSeller = p?.kind === 'user' && order.items.some((i) => i.sellerId === p.userId);
    if (!isBuyer && !isSeller) throw new UnauthorizedException();
    const shipment = await this.prisma.shipment.findUnique({ where: { orderId: id } });
    return { order, shipment };
  }
}
