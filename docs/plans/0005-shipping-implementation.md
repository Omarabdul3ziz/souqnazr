# Implementation Plan — ADR 0005 (Shipping + Bosta Stub)

**Status**: Ready to execute
**Date**: 2026-04-21
**Depends on**: Plans 0001, 0003, 0004
**Goal**: A `ShippingCarrier` port, a Bosta-stub adapter, a `Shipment` aggregate, per-governorate flat fees, and order lifecycle integration. Replace the temporary flat EGP 50 shipping from plan 0004 with the rule-driven fee table.

---

## Definition of done

- Checkout looks up shipping fee from `shipping_fee_rules` based on buyer-provided governorate + weight band (default 0-1kg).
- `POST /orders/:id/ready-to-ship` (seller) creates a `Shipment` via the carrier, returning a (stub) waybill + tracking id.
- `POST /webhooks/shipping/bosta-stub` applies a state transition (picked_up, out_for_delivery, delivered). Delivery auto-triggers `MarkCodDelivered` for COD orders.
- Ports isolated: no Bosta class names in application/orders/\*\*.
- Unit tests for `Shipment` state machine; integration covers seller-flags-ready → stub-delivered → order paid.

---

## Milestones

| #   | Milestone                                                                                                                 | Gates next? |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Shipping domain: `Shipment`, `ShipmentStatus`, events                                                                     | Yes         |
| M2  | Application: `ShippingCarrier` port, `ShippingFeeService`, use cases (CreateShipment, ApplyCarrierEvent)                  | Yes         |
| M3  | Prisma: `shipments`, `shipment_events`, `shipping_fee_rules` + migration + seed                                           | Yes         |
| M4  | Adapters out: BostaStubCarrier, PostgresShipmentRepository, PostgresShippingFeeRepository                                 | Yes         |
| M5  | Checkout integrates real shipping fee from rules table (falls back to flat rate if governorate not found)                 | Yes         |
| M6  | Adapters in: seller `/orders/:id/ready-to-ship`, `/webhooks/shipping/bosta-stub`, `/orders/:id` reader for buyer + seller | Yes         |
| M7  | Wire shipment.delivered event to trigger MarkCodDelivered for COD orders                                                  | Yes         |
| M8  | Integration test: full COD + shipping flow (seller ships → stub carrier webhook → order paid)                             | Yes         |

---

## Notes

- Shipment state machine: `created → picked_up → in_transit → out_for_delivery → delivered | failed | returned | cancelled`.
- Seed `shipping_fee_rules` with a handful of Egyptian governorates (Cairo, Giza, Alexandria) and a default fallback of 5000 piastres.
- The existing `/webhooks/payments/cod-delivered` stays during migration; once shipping is wired, it's redundant and can be removed in a follow-up.
- No multi-parcel support in v1 — one shipment per order.
  EOF
