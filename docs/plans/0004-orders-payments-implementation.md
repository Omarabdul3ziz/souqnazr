# Implementation Plan — ADR 0004 (Payments) + Orders Context

**Status**: Ready to execute
**Date**: 2026-04-21
**Depends on**: Plans 0001, 0003 shipped
**Goal**: A slim Orders context plus a `PaymentGateway` port with COD, Stripe-stub, and Paymob-stub adapters. Buyer can check out a cart as guest or user with COD or (stubbed) online, the order state machine runs, and a webhook path finalizes online payments. Real Stripe/Paymob creds arrive later — the ports already fit them.

---

## Definition of done

- `POST /cart/items` adds a product to the current principal's cart (guest cart by `sq_guest`, user cart by `userId`).
- `POST /checkout` creates an Order from the cart, returns the payment-intent handle.
- COD orders land in `awaiting_cod` and transition to `paid` when a `shipment.delivered` event is received (from a test-only route for now).
- Online-stub orders finalize via `POST /webhooks/payments/stub` and land in `paid`.
- Ports isolated: no Stripe/Paymob/COD class names inside `application/orders/**`.
- Unit tests for Order + PaymentIntent aggregates and use cases; integration test for the full checkout happy path.

---

## Milestones

| #   | Milestone                                                                                                                                                                           | Gates next? |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Orders domain: `Order`, `OrderItem`, `Money` reused, state machine, events                                                                                                          | Yes         |
| M2  | Payments domain: `PaymentIntent` aggregate, events                                                                                                                                  | Yes         |
| M3  | Application: `PaymentGateway` port + registry, use cases (Checkout, ApplyPaymentEvent, MarkCodDelivered, AddToCart, GetMyCart)                                                      | Yes         |
| M4  | Prisma: `carts`, `cart_items`, `orders`, `order_items`, `payment_intents`, `webhook_events` + migration                                                                             | Yes         |
| M5  | Adapters out: CodGateway, StubOnlineGateway (records intents, finalizes via webhook endpoint), PaymentGatewayRegistry reading the `active_online_gateway` flag (defaults to `stub`) | Yes         |
| M6  | Adapters in: `CartController`, `CheckoutController`, `PaymentsWebhookController`, `ShipmentTestController` (temp, for COD testing)                                                  | Yes         |
| M7  | Wire Catalog stock check at checkout (decrement reservation on order create)                                                                                                        | Yes         |
| M8  | Integration test: guest adds to cart → sign-in merges cart → checkout COD → mark delivered → order paid                                                                             | Yes         |

---

## Notes

- Guest cart lives on the `sq_guest` id; logged-in cart on `userId`. The Identity `MergeGuestSession` owner gets a new implementation from the Orders context.
- Money stays integer piastres, currency frozen to EGP.
- `webhook_events` table dedupes by `(provider, provider_event_id)` per ADR.
- StubOnlineGateway's webhook accepts `{ intentId, outcome: 'succeeded' | 'failed' }` — real Stripe/Paymob adapters will plug in later.
- No shipping-fee calc yet (per ADR 0005 not shipped) — hardcode a flat EGP 50 fee until Plan 0005 lands.

EOF
