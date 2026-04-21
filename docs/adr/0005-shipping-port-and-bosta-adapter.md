# 0005 — Shipping Port and Bosta Adapter

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- Platform handles shipping by integrating with **Bosta**. Carrier must be swappable (Aramex, R2S, DHL, etc. in the future).
- Sellers ship from their own address; Bosta picks up from them.
- COD is supported end-to-end — Bosta collects cash on delivery and remits to the platform.
- Returns are per-seller policy; the shipping flow must support return pickups.
- EGP only, Egypt only in v1.

Shipping state is the authoritative signal for COD completion (ADR 0004), so this integration is load-bearing.

---

## Decision

Introduce a `ShippingCarrier` port. Bosta is the v1 adapter. Shipping is its own bounded context with its own aggregate (`Shipment`) tied to an order.

- **Shipment aggregate** wraps the carrier-specific tracking id and state.
- **Shipment state machine**: `created → picked_up → in_transit → out_for_delivery → delivered | failed | returned | cancelled`.
- **Tracking updates** flow through Bosta webhooks (preferred) with a polling fallback for any shipments stale beyond a threshold.
- **Rate/quote** is not exposed to buyers as a live lookup in v1. Platform charges a flat shipping fee per governorate (configurable), reconciled against Bosta's actual cost in a monthly report.
- **Label creation** happens when seller marks order as `ready_to_ship` — Bosta returns a waybill id and QR; seller prints and hands to Bosta courier on pickup.
- **COD collection**: Bosta collects cash, remits to platform bank account per Bosta's settlement schedule. Platform reconciles and pays sellers per payout cadence (ADR 0008).
- **Returns**: when a buyer initiates an approved return, the shipping context creates a reverse-direction shipment (`return_pickup → return_in_transit → returned_to_seller`).

---

## Architecture Overview

### Port

```ts
interface ShippingCarrier {
  readonly id: 'bosta' | 'aramex' | ...
  createShipment(req: CreateShipmentRequest): Promise<ShipmentHandle>
  cancelShipment(handleId: string): Promise<void>
  createReturnShipment(req: CreateReturnRequest): Promise<ShipmentHandle>
  fetchTracking(handleId: string): Promise<TrackingSnapshot>
  applyWebhook(raw: RawWebhook): Promise<ShipmentEvent | null>
}

type CreateShipmentRequest = {
  orderId: string
  pickup: Address
  dropoff: Address
  parcel: { weightKg: number, dimensionsCm?: Dim }
  cod?: { amountMinor: number, currency: 'EGP' }
  notes?: string
}
```

### Adapter — Bosta

- Wraps Bosta's REST API: `POST /deliveries` to create, `GET /deliveries/{id}` to fetch, webhook endpoint for state changes.
- Maps Bosta delivery states to our internal enum (documented in a single mapping table inside the adapter).
- Signs/verifies webhooks per Bosta's signature scheme.

### Flow

```
seller marks "ready to ship"
  → OrderService.markReadyToShip(orderId)
  → ShippingService.createShipment(order)
    → ShippingCarrier.createShipment(...)
    → Shipment aggregate created with carrier handle
  → seller sees waybill / QR in dashboard
  → Bosta picks up → webhook → Shipment.picked_up
  → ... → webhook → Shipment.delivered
    → emit DomainEvent(ShipmentDelivered)
    → PaymentApplicationService consumes event → for COD, mark order paid
    → NotificationService consumes event → notify buyer + seller
```

### Data model

- `shipments` — order_id, carrier, carrier_handle, state, cod_amount_minor, created_at, delivered_at.
- `shipment_events` — append-only audit log of every state change.
- `carrier_webhook_events` — dedupe table keyed by `(carrier, carrier_event_id)`.

### Fees

- `shipping_fee_rules` table: `governorate, weight_band, fee_minor`. Editable by admin.
- Quote is computed at checkout from this table, not from Bosta. Reconciliation against actual Bosta charges happens monthly (out of scope for v1 code — a CSV export plus ops review).

---

## Alternatives Considered

| Alternative                                          | Pros         | Cons                                                                  | Why Not                                                     |
| ---------------------------------------------------- | ------------ | --------------------------------------------------------------------- | ----------------------------------------------------------- |
| Live rate lookup to Bosta at checkout                | Accurate     | Extra latency per checkout, Bosta API dependency on the critical path | Flat-fee table is simpler and predictable for buyers        |
| No Shipment aggregate — put tracking fields on Order | Fewer tables | Returns become awkward (need a second shipment); multi-parcel breaks  | A dedicated aggregate is cleaner                            |
| Polling only, no webhooks                            | Simpler code | Slower status updates; Bosta webhooks are reliable                    | Use webhooks with polling as safety net for stale shipments |
| Platform-operated fleet                              | Full control | Impossible for solo dev                                               | Out of the question                                         |
| Charge shipping as a separate payment step           | Flexible     | Bad UX, fragmented refunds                                            | Bundle into the order total                                 |

---

## Consequences

### Positive

- Swapping Bosta for Aramex is a new adapter plus a config flip.
- COD settlement has a clear audit trail (`shipment_events`).
- Returns have a first-class path.

### Negative

- Flat-fee table can drift from Bosta's real cost. Monthly reconciliation is manual.
- Webhook reliability is now part of our SLO.

### Risks

- **Bosta API outage** during label creation — seller is blocked from shipping. Mitigation: retry queue + graceful error to seller ("try again in a few minutes"); keep orders in `ready_to_ship` so they do not leak.
- **Webhook signature changes / key rotation** — mitigation: document rotation procedure, store key in secrets manager.
- **COD settlement delays** — mitigation: separate `cod_settlement` ledger so seller payouts are not blocked on Bosta remittance timing.

---

## Implementation Plan

1. `Shipment` aggregate, state machine, repository, event log.
2. Bosta adapter — create, fetch, cancel, webhook.
3. Shipping-fee table + quote service.
4. Integration with Order lifecycle (`markReadyToShip` → create shipment).
5. Webhook endpoint + dedupe + event application.
6. Return-shipment path.
7. Seller dashboard: waybill download, tracking view.
8. Stale-shipment reconciliation job (polling fallback).

---

## Open Questions

- [ ] Weight bands and initial flat-fee values per governorate — business input needed before launch.
- [ ] Multi-parcel orders (rare for eyewear but possible for bulk accessories) — v1 forces one parcel per order; revisit later.
- [ ] Should buyers be offered self-pickup from a seller's store as an alternative to Bosta? Not in v1; revisit.
- [ ] Do we surface estimated delivery date from Bosta, or compute from a static per-governorate SLA table? Start with the static table.
