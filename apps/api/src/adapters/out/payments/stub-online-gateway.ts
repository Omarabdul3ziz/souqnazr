import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  CreateIntentInput,
  IntentHandle,
  PaymentGateway,
  RefundResult,
} from '../../../application/orders/ports/payment-gateway.port';

// Stand-in for Stripe/Paymob until real creds arrive. The StubOnlineGateway returns a
// synthetic clientSecret; finalization is driven by a test-only webhook endpoint so the
// happy path can be exercised end-to-end.
@Injectable()
export class StubOnlineGateway implements PaymentGateway {
  readonly id = 'stub' as const;

  async createIntent(_input: CreateIntentInput): Promise<IntentHandle> {
    const providerIntentId = `stub_pi_${randomUUID().replace(/-/g, '')}`;
    return {
      providerIntentId,
      clientAction: { type: 'confirm', clientSecret: `${providerIntentId}_secret_stub` },
    };
  }

  async refund(providerIntentId: string, amountMinor: number): Promise<RefundResult> {
    return { refundId: `stub_refund_${providerIntentId}`, amountMinor, status: 'succeeded' };
  }
}
