import { Inject, Injectable } from '@nestjs/common';
import type {
  PaymentGateway,
  PaymentGatewayRegistry,
} from '../../../application/orders/ports/payment-gateway.port';
import type { PaymentGatewayId } from '../../../domain/payments';
import { CodGateway } from './cod-gateway';
import { StubOnlineGateway } from './stub-online-gateway';

@Injectable()
export class StaticPaymentGatewayRegistry implements PaymentGatewayRegistry {
  private readonly online: PaymentGateway;
  private readonly cod: PaymentGateway;

  constructor(
    @Inject(CodGateway) cod: CodGateway,
    @Inject(StubOnlineGateway) stub: StubOnlineGateway,
  ) {
    this.cod = cod;
    // Today the stub is the only online option. Real Stripe / Paymob adapters plug in here,
    // picked by the `active_online_gateway` flag landing in ADR 0008.
    this.online = stub;
  }

  forMethod(method: 'cod' | 'online'): PaymentGateway {
    return method === 'cod' ? this.cod : this.online;
  }

  byId(id: PaymentGatewayId): PaymentGateway | null {
    if (id === 'cod') return this.cod;
    if (id === 'stub') return this.online;
    return null;
  }
}
