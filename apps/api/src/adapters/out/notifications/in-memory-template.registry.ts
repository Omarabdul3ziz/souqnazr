import { Injectable } from '@nestjs/common';
import type {
  RenderedTemplate,
  TemplateRegistry,
} from '../../../application/notifications/ports/template-registry.port';
import type {
  ChannelId,
  Locale,
} from '../../../application/notifications/ports/notification-channel.port';

interface TemplateDef {
  subject?: string;
  body: string;
}

const TEMPLATES: Record<string, Record<Locale, TemplateDef>> = {
  'orders.order.placed.email': {
    ar: {
      subject: 'تأكيد طلبك {{orderId}}',
      body: 'شكرا لطلبك. رقم الطلب: {{orderId}}. الإجمالي: {{totalMinor}} قرش.',
    },
    en: {
      subject: 'Order confirmation {{orderId}}',
      body: 'Thanks for your order {{orderId}}. Total: {{totalMinor}} piastres.',
    },
  },
  'orders.order.placed.sms': {
    ar: { body: 'تم استلام طلبك {{orderId}}' },
    en: { body: 'Order {{orderId}} received' },
  },
  'orders.order.placed.whatsapp': {
    ar: { body: 'تم استلام طلبك {{orderId}}' },
    en: { body: 'Order {{orderId}} received' },
  },
  'shipping.shipment.delivered.email': {
    ar: {
      subject: 'تم تسليم طلبك {{orderId}}',
      body: 'تم تسليم شحنتك. رقم الطلب: {{orderId}}.',
    },
    en: {
      subject: 'Your order {{orderId}} has been delivered',
      body: 'Your shipment for order {{orderId}} was delivered.',
    },
  },
  'shipping.shipment.delivered.sms': {
    ar: { body: 'تم تسليم طلبك {{orderId}}' },
    en: { body: 'Order {{orderId}} delivered' },
  },
  'payments.intent.succeeded.email': {
    ar: { subject: 'تم الدفع', body: 'تم استلام دفعتك للطلب {{orderId}}.' },
    en: { subject: 'Payment received', body: 'Payment for order {{orderId}} captured.' },
  },
};

function interpolate(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    key in vars ? String(vars[key as keyof typeof vars]) : '',
  );
}

@Injectable()
export class InMemoryTemplateRegistry implements TemplateRegistry {
  render(input: {
    eventName: string;
    channel: ChannelId;
    locale: Locale;
    vars: Record<string, string | number>;
  }): RenderedTemplate | null {
    const key = `${input.eventName}.${input.channel}`;
    const byLocale = TEMPLATES[key];
    if (!byLocale) return null;
    const def = byLocale[input.locale] ?? byLocale.en ?? byLocale.ar;
    if (!def) return null;
    return {
      ...(def.subject ? { subject: interpolate(def.subject, input.vars) } : {}),
      body: interpolate(def.body, input.vars),
    };
  }
}
