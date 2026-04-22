import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { EVENT_BUS, ID_GENERATOR } from '../application/ports/tokens';
import type { EventBus } from '../application/ports/event-bus.port';
import type { IdGenerator } from '../application/ports/id-generator.port';
import type { OrderPlaced } from '../domain/orders';
import type { ShipmentDelivered } from '../domain/shipping';
import type { PaymentSucceeded } from '../domain/payments';
import { OUTBOX_REPOSITORY } from '../application/notifications/tokens';
import type { OutboxRepository } from '../application/notifications/ports/outbox-repository.port';
import { PrismaService } from '../adapters/out/persistence/prisma.service';

import type { Locale } from '../shared/i18n/locale';
import { isLocale } from '../shared/i18n/locale';

interface Recipient {
  email: string | null;
  phone: string | null;
  locale: Locale;
}

@Injectable()
export class NotificationsSubscribers implements OnModuleInit {
  private readonly logger = new Logger(NotificationsSubscribers.name);

  constructor(
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(OUTBOX_REPOSITORY) private readonly outbox: OutboxRepository,
    @Inject(PrismaService) private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.bus.subscribe<OrderPlaced>('orders.order.placed', (e) => this.onOrderPlaced(e));
    this.bus.subscribe<ShipmentDelivered>('shipping.shipment.delivered', (e) =>
      this.onShipmentDelivered(e),
    );
    this.bus.subscribe<PaymentSucceeded>('payments.intent.succeeded', (e) =>
      this.onPaymentSucceeded(e),
    );
  }

  private async onOrderPlaced(event: OrderPlaced): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: event.orderId },
      include: { items: true },
    });
    if (!order) return;
    const buyer = await this.buyerRecipient(order.buyerKind, order.buyerId);
    const sellerIds = Array.from(new Set(order.items.map((i) => i.sellerId)));
    const sellers = await this.usersRecipients(sellerIds);
    const vars = { orderId: order.id, totalMinor: order.totalMinor };

    if (buyer.email) await this.enqueue('orders.order.placed', order.id, 'email', buyer, vars);
    if (buyer.phone) await this.enqueue('orders.order.placed', order.id, 'sms', buyer, vars);

    for (const seller of sellers) {
      if (seller.email) await this.enqueue('orders.order.placed', order.id, 'email', seller, vars);
    }
  }

  private async onShipmentDelivered(event: ShipmentDelivered): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: event.orderId },
      include: { items: true },
    });
    if (!order) return;
    const buyer = await this.buyerRecipient(order.buyerKind, order.buyerId);
    const vars = { orderId: order.id };
    if (buyer.email)
      await this.enqueue('shipping.shipment.delivered', order.id, 'email', buyer, vars);
    if (buyer.phone)
      await this.enqueue('shipping.shipment.delivered', order.id, 'sms', buyer, vars);
  }

  private async onPaymentSucceeded(event: PaymentSucceeded): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { id: event.orderId } });
    if (!order) return;
    const buyer = await this.buyerRecipient(order.buyerKind, order.buyerId);
    if (buyer.email) {
      await this.enqueue('payments.intent.succeeded', order.id, 'email', buyer, {
        orderId: order.id,
      });
    }
  }

  private async buyerRecipient(kind: string, id: string): Promise<Recipient> {
    if (kind !== 'user') return { email: null, phone: null, locale: 'ar' };
    const u = await this.prisma.user.findUnique({ where: { id } });
    return {
      email: u?.primaryEmail ?? null,
      phone: null,
      locale: isLocale(u?.locale) ? (u!.locale as Locale) : 'ar',
    };
  }

  private async usersRecipients(ids: string[]): Promise<Recipient[]> {
    if (ids.length === 0) return [];
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } } });
    return users.map((u) => ({
      email: u.primaryEmail,
      phone: null,
      locale: isLocale(u.locale) ? (u.locale as Locale) : 'ar',
    }));
  }

  private async enqueue(
    eventName: string,
    eventId: string,
    channel: 'email' | 'sms' | 'whatsapp',
    recipient: Recipient,
    vars: Record<string, string | number>,
  ): Promise<void> {
    try {
      await this.outbox.create({
        id: this.ids.next(),
        eventName,
        eventId,
        channel,
        locale: recipient.locale,
        toEmail: recipient.email,
        toPhone: recipient.phone,
        vars,
        status: 'pending',
      });
    } catch (err) {
      this.logger.error(`failed to enqueue ${eventName}/${channel}`, err as Error);
    }
  }
}
