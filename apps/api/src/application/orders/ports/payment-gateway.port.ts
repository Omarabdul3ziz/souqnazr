import type { PaymentGatewayId } from '../../../domain/payments';

export interface CreateIntentInput {
  orderId: string;
  amountMinor: number;
}

export interface IntentHandle {
  providerIntentId: string;
  // Client-side confirmation hints (never contains secrets).
  clientAction?: { type: 'redirect'; url: string } | { type: 'confirm'; clientSecret: string };
}

export interface RefundResult {
  refundId: string;
  amountMinor: number;
  status: 'succeeded' | 'pending_manual';
}

export interface PaymentGateway {
  readonly id: PaymentGatewayId;
  createIntent(input: CreateIntentInput): Promise<IntentHandle>;
  refund(providerIntentId: string, amountMinor: number, reason: string): Promise<RefundResult>;
}

export interface PaymentGatewayRegistry {
  forMethod(method: 'cod' | 'online'): PaymentGateway;
  byId(id: PaymentGatewayId): PaymentGateway | null;
}
