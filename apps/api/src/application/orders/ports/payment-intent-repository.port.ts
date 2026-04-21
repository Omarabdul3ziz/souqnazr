import type { PaymentIntent } from '../../../domain/payments';

export interface PaymentIntentRepository {
  save(intent: PaymentIntent): Promise<void>;
  findById(id: string): Promise<PaymentIntent | null>;
  findByOrderId(orderId: string): Promise<PaymentIntent | null>;
}
