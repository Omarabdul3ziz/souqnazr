# 0008 — Monetization Feature Flags

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- Revenue is a **mix**, each mechanism independently toggleable:
  - **Monthly seller subscription** — active in v1, **tiered**.
  - **Commission per sale** — scaffolded in v1, off by default, turned on later.
  - **Promoted listings** — scaffolded in v1 (UI placeholders and placement logic reserved), activated in Phase 2.
- Subscription tier definitions (count, pricing, limits) are a pre-launch business decision; the **capability** to enforce tiers must exist from day one.
- Solo dev, MVP ASAP — keep scaffolds cheap but correct enough that turning a flag on does not require a rewrite.

---

## Decision

Introduce three top-level feature flags owned by admins, plus a **Subscription** bounded context (live in v1) and scaffolded **Commission** and **PromotedListings** contexts. Each monetization mechanism is its own context so they can be activated, billed, and reported independently.

- Flags: `subscription_enabled` (default **on**), `commission_enabled` (default **off**), `promoted_listings_enabled` (default **off**).
- **Subscription is active in v1** — tiered, enforced at seller-action time (listing creation, storefront customization, etc.).
- **Commission context is scaffolded**: domain model (commission rate rules per seller/category, calculation at order finalization, ledger entries, payout math) exists and is unit-tested, but the order-finalization pipeline only calls it when the flag is on.
- **Promoted listings context is scaffolded**: schema for ad slots and placement rules exists, surfaces reserve ad positions in the UI, but the placement engine only returns results when the flag is on.
- **Feature flag port** — simple, deterministic. No external provider in v1 (LaunchDarkly etc.). Flag values live in the DB, cached in memory with a short TTL.

---

## Architecture Overview

### Feature flag port

```ts
interface FeatureFlags {
  isEnabled(key: FlagKey, ctx?: FlagContext): boolean;
}
```

- Backed by a `feature_flags` table: `key, value (bool|json), updated_at, updated_by`.
- Admin UI edits flags; audit log entry per change.
- In-memory cache with 30-second TTL to keep the port cheap.

### Subscription context (v1, active)

Entities:

- `SubscriptionTier` — `id, name, price_minor, currency, period (month), limits (jsonb)`.
- `Subscription` — `seller_id, tier_id, status (active|past_due|cancelled), current_period_start/end, gateway_intent_id`.

Enforcement points:

- **Listing creation**: check `tier.limits.max_active_products`.
- **Storefront customization**: check `tier.limits.storefront_features`.
- **Analytics depth**: check `tier.limits.analytics_tier`.
- **Promoted listing eligibility** (when Phase 2 flag on): check `tier.limits.promoted_credits_per_month`.

Billing:

- Monthly subscription charged via the same `PaymentGateway` port (ADR 0004) — a recurring intent per cycle.
- On payment failure: grace period, then `past_due`, then automatic downgrade to a free/trial tier (if defined) or suspension of listing creation.

### Commission context (v1, scaffolded)

Entities:

- `CommissionRule` — `scope (platform|seller|category), rate_basis_points, valid_from, valid_to`.
- `CommissionLedgerEntry` — per order item: `order_id, seller_id, gross_minor, commission_minor, net_minor, created_at, released_at`.
- `PayoutBatch` — groups ledger entries into a payout to a seller.

Hook:

- At order finalization (payment succeeded), if `commission_enabled`:
  - Compute commission per line using the most-specific matching rule.
  - Write ledger entries.
- When flag is off: skip the ledger write. Net-to-seller equals gross.

Payouts:

- v1 (flag off): not needed.
- Phase 2 activation: operator-driven at first (CSV export, manual bank transfer). Automated payouts later.

### Promoted listings context (v1, scaffolded)

Entities:

- `AdSlot` — defined placements (search results, category page top, homepage tile).
- `PromotedListing` — `product_id, seller_id, slot_id, bid_minor | flat_fee_minor, status, starts_at, ends_at, impressions, clicks`.
- `PlacementRule` — how slots are filled (rotation, bid-based, editorially curated).

UI:

- Reserved positions exist in the grid from v1 but are hidden behind the flag.

Engine:

- `PlacementEngine` returns zero slots when the flag is off.
- When the flag is on: fills slots per `PlacementRule`, logs impressions, attributes clicks, emits billing events.

### Admin controls

- Flags page with toggle + audit trail.
- Tier editor (create / edit / archive tiers).
- Commission rule editor (disabled while `commission_enabled = false` but visible).
- Promoted-listing slot + rule editor (disabled while flag off).

---

## Alternatives Considered

| Alternative                                                         | Pros                                 | Cons                                                               | Why Not                                                                                         |
| ------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| External flag service (LaunchDarkly, Unleash)                       | Rich targeting, audit out of the box | Cost + extra dep for what is essentially three booleans            | DB-backed flags are sufficient at this scale                                                    |
| Implement commission and promoted listings only when Phase 2 starts | Less code now                        | Domain reshuffle at Phase 2; lose data we could be capturing       | Scaffolding cost is modest; data capture (impressions, orders) should start day one             |
| Subscription via a third-party (Stripe Billing) exclusively         | Off-the-shelf recurring logic        | Ties subscription to one gateway; conflicts with gateway-swap goal | Use our `PaymentGateway` port; Stripe Billing can be a future adapter choice for the sub-domain |
| Single "active mechanism" enum instead of independent flags         | Simple                               | Prevents running e.g. commission **and** subscription together     | PRD explicitly wants a mix                                                                      |

---

## Consequences

### Positive

- Revenue model can evolve (sub → sub+commission → sub+commission+ads) without code changes.
- Data capture starts early; activation later is data-backed, not guesswork.
- Each mechanism has a clear domain home and clear activation point.

### Negative

- More initial code than a "subscription-only" MVP — but only modestly so, and all of it is unit-testable without flag flips.
- Admins now have to understand flag semantics.

### Risks

- **Flag misconfiguration** (commission turned on with no rules defined) → zero commissions silently. Mitigation: enabling the flag requires at least one active rule; admin UI blocks the toggle otherwise.
- **Scaffolded code rots** before activation. Mitigation: every scaffolded context has unit tests that run in CI regardless of flag state.
- **Subscription enforcement leaks into domain** everywhere. Mitigation: enforcement is a policy object consulted at specific application-service entry points, not a decorator everywhere.

---

## Implementation Plan

1. `feature_flags` table + port + admin UI + audit.
2. Subscription domain model, tier editor, enforcement policy at listing creation.
3. Subscription billing via `PaymentGateway` port, grace period, downgrade.
4. Commission domain model + ledger + hook at order finalization (no-op unless flag on).
5. Promoted-listings schema + UI slot reservation + placement engine stub returning empty.
6. Admin UI for commission rules and promotion slots (editable even while flags are off).
7. Dashboards surfacing current revenue mix per mechanism.

---

## Open Questions

- [ ] Tier count, names, prices, and limits — business decision before launch.
- [ ] Is there a free tier, a trial period, or neither? Default proposal: 14-day trial on the lowest paid tier; no permanent free tier.
- [ ] Commission basis — per order, per item, or per seller-category? Leaning per item with rule-based resolution.
- [ ] Payout cadence when commission activates — weekly, bi-weekly, monthly? Leaning monthly to match subscription cycle and Bosta COD settlement.
