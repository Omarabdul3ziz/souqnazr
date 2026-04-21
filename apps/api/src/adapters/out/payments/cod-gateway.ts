import { Injectable } from '@nestjs/common';
import type {
  CreateIntentInput,
  IntentHandle,
  PaymentGateway,
  RefundResult,
} from '../../../application/orders/ports/payment-gateway.port';

@Injectable()
export class CodGateway implements PaymentGateway {
  readonly id = 'cod' as const;

  async createIntent(input: CreateIntentInput): Promise<IntentHandle> {
    return { providerIntentId: `cod:${input.orderId}` };
  }

  async refund(_providerIntentId: string, amountMinor: number): Promise<RefundResult> {
    return { refundId: `cod-refund:${Date.now()}`, amountMinor, status: 'pending_manual' };
  }
}
