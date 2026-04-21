# Implementation Plan — ADR 0008 (Monetization flags + Subscription)

**Status**: Ready to execute
**Date**: 2026-04-21
**Depends on**: Plans 0001, 0003, 0004
**Goal**: `FeatureFlags` port + DB-backed flag store (subscription_enabled default on, commission_enabled off, promoted_listings_enabled off). Active seller subscription with tiered enforcement at listing creation (max active products). Commission + promoted-listings scaffolded behind flags.

---

## Definition of done

- `GET /admin/flags` returns the three flags; `POST /admin/flags/:key { value }` updates them (admin role).
- `POST /seller/subscription { tierId }` activates a subscription.
- `POST /products` (when `subscription_enabled` is true) checks active subscription and respects `max_active_products`.
- Commission ledger rows are computed at order payment-success (behind `commission_enabled`).

---

## Milestones

| #   | Milestone                                                                                                                        | Gates next? |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Prisma: `feature_flags`, `subscription_tiers`, `subscriptions`, `commission_rules`, `commission_ledger`. Seed 3 tiers + 3 flags. | Yes         |
| M2  | Ports: `FeatureFlags`, `SubscriptionRepository`, `SubscriptionTierRepository`, `CommissionLedger`                                | Yes         |
| M3  | Adapters out: PostgresFeatureFlags, PostgresSubscription\*, PostgresCommissionLedger                                             | Yes         |
| M4  | Use cases: GetFlags, SetFlag, ListTiers, SubscribeToTier, computeCommission (pure function)                                      | Yes         |
| M5  | Wire listing-creation enforcement into CreateProductUseCase (skip when flag off)                                                 | Yes         |
| M6  | Wire commission ledger subscription to PaymentSucceeded (skip when flag off)                                                     | Yes         |
| M7  | HTTP: admin flags controller, seller subscription controller, public GET /subscription-tiers                                     | Yes         |
| M8  | Integration: flag default behavior; tier cap blocks creation; commission rows appear when flag on                                | Yes         |

---

## Notes

- Admin role: tests boot as seller by default; to seed an admin row we insert via Prisma directly.
- Tier limits JSON: `{ maxActiveProducts: number | null, storefrontBranding: boolean }`.
- Commission rule: `rate_basis_points` (1% = 100). Applied per line on OrderSnapshot at payment success.
  EOF
