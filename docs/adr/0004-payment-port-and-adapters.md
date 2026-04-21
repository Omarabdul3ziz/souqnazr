# 0004 — Payment Port and Adapters

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- Online payment via **Stripe** and **Paymob**, one active at a time, admin-toggleable.
- **Cash on delivery (COD)** supported.
- No installments.
- EGP only.
- No card data stored on our side.
- Payment provider swappable without touching checkout logic.
- Refunds must flow through the same provider that took the payment (or be handled offline for COD).

---

## Decision

Introduce a `PaymentGateway` port and three adapters: **Stripe**, **Paymob**, **COD**. Active online provider chosen by feature flag (`active_online_gateway`); COD is always an available option and is its own adapter, not a fallback.

- **Payment is order-centric**: a `PaymentIntent` aggregate belongs to an order. An order moves through `pending_payment → paid | awaiting_cod | cancelled` states. For COD, the intent is immediately `authorized_offline`; actual collection is confirmed by shipping webhook (`delivered`).
- **Idempotency keys** on every provider call. Order id + attempt number is the seed.
- **Webhooks are the source of truth** for state changes. Signed, verified, idempotent handlers. Duplicate webhook delivery cannot cause double-charge or double-fulfill.
- **Refunds** go through the adapter that captured the payment. COD refunds are marked as offline and tracked for ops action.
- **No card data** touches our servers. We use hosted checkout / tokenized elements from the provider.

---

## Architecture Overview

### Port

```ts
interface PaymentGateway {
  readonly id: 'stripe' | 'paymob' | 'cod';
  createIntent(order: OrderSnapshot): Promise<IntentHandle>;
  // returns client_secret / iframe URL / redirect URL for the frontend to finalize
  confirmFromWebhook(event: RawWebhook): Promise<PaymentEvent | null>;
  // idempotent; returns a domain event or null if the webhook was noise
  refund(intentId: string, amountMinor: number, reason: string): Promise<RefundResult>;
}
```

### Adapters

- **StripeAdapter** — PaymentIntents API, Stripe Checkout or Elements on frontend, webhook on `/webhooks/stripe`.
- **PaymobAdapter** — Paymob Accept iframe / unified checkout. Webhook on `/webhooks/paymob`.
- **CodAdapter** — no external call. `createIntent` returns a synthetic handle marking the intent as `awaiting_cod`. `refund` marks the refund as `pending_manual`.

### Composition

- `PaymentGatewayRegistry` holds all three adapters.
- At checkout, domain asks: `registry.for(order.paymentMethod)` where `paymentMethod ∈ { 'online', 'cod' }`. If online, the registry returns the adapter named by feature flag `active_online_gateway`.
- Admin switches providers by toggling the flag; the toggle applies to new orders only.

### Order state machine (payment-relevant)

```
cart → order placed
  ├── if method = online
  │     → pending_payment
  │     → (webhook) paid | failed
  └── if method = cod
        → awaiting_cod
        → (shipment.delivered webhook) paid
        → (shipment.returned / cancelled) cancelled
```

### Webhook handling

- All webhook handlers verify signature, then pass the raw event to the relevant adapter's `confirmFromWebhook`.
- Adapter returns a `PaymentEvent` like `PaymentSucceeded { intentId, amount }` or `null`.
- `PaymentApplicationService` applies the event idempotently. Duplicate delivery hits a `webhook_events` table keyed by `(provider, provider_event_id)`.

### Money

- All amounts are integer minor units (EGP piastres). No floats anywhere in the pipeline.
- `Money` value object enforces currency; v1 rejects anything other than `EGP`.

---

## Alternatives Considered

| Alternative                                               | Pros                 | Cons                                                             | Why Not                                                                         |
| --------------------------------------------------------- | -------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Support Stripe + Paymob simultaneously at checkout        | Buyer choice         | More QA, more UI, more reconciliation surface for a solo dev     | Start with one online provider at a time per config; flag lets admins switch    |
| One generic "PSP" adapter that internally calls whichever | Hides complexity     | Swaps the adapter model for a giant switch                       | Defeats the purpose of ports                                                    |
| No COD adapter — special-case it in the order service     | Less code            | Domain leaks the "COD is different" concept into every code path | A COD adapter is cleaner: uniform interface                                     |
| Store cards on our side via PCI-DSS SAQ-D                 | Flexibility          | PCI scope is a nightmare for solo dev                            | Out of the question                                                             |
| Use provider-hosted checkout URLs only                    | Simplest integration | Weaker UX, redirect flow                                         | Allow hosted checkout as a fallback, prefer embedded where provider supports it |

---

## Consequences

### Positive

- Domain is payment-provider-agnostic.
- COD is a first-class citizen, not a special case.
- Webhook-driven state prevents races between client "payment success" callbacks and actual capture.
- Refund path is uniform.

### Negative

- Every provider integration means two places to implement: `createIntent` and `confirmFromWebhook`. Missing one breaks the flow silently.
- Idempotency requires a `webhook_events` table and careful keys.

### Risks

- **Partial capture / double capture**: mitigated by provider idempotency keys and our own webhook dedupe table.
- **Webhook lost / delayed**: mitigated by a periodic reconciliation job that polls provider for pending intents older than N minutes.
- **COD false-positives** (marked delivered but actually not): mitigated by Bosta's confirmation flow being authoritative; any dispute is opened through moderation.
- **Flag flip mid-order**: by design, the flag binds to the order at creation time, not at payment confirmation.

---

## Implementation Plan

1. Implement port, `PaymentIntent` aggregate, order payment state machine, `webhook_events` dedupe table.
2. CodAdapter (trivial, unlocks the whole COD flow).
3. StripeAdapter (test-mode first, hosted checkout or Elements).
4. PaymobAdapter.
5. Reconciliation job for pending intents.
6. Admin UI for the `active_online_gateway` flag.
7. Refund flows (admin- and seller-initiated).
8. Integration tests per adapter using the provider's sandbox.

---

## Open Questions

- [ ] Paymob Accept: iframe vs redirect — pick one as the default UX, keep the other as adapter option?
- [ ] Do we need 3DS fallback handling separately for Stripe, or does PaymentIntents cover it? Expected: PaymentIntents covers it; confirm during integration.
- [ ] Reconciliation cadence — every 5 minutes is a reasonable default; tune later.
- [ ] Do sellers see gross or net (after gateway fees) in their seller analytics? Decision: gross in v1; net added when commission goes live (ADR 0008).
