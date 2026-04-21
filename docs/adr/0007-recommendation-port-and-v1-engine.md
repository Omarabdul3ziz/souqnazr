# 0007 — Recommendation Port and v1 Engine

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- v1 recommendations: **similar products** (content-based) + **frequently bought together** (co-occurrence) + **recently viewed**.
- Phase 2: collaborative filtering using views, cart adds, purchases, similar users.
- Engine must be swappable — v1 to Phase 2 without rewriting callers.
- Solo dev, MVP ASAP — v1 must not require a separate ML stack.

---

## Decision

Introduce a `RecommendationEngine` port with three methods matching v1 surfaces. The v1 adapter is **content-based + SQL co-occurrence**, no ML infrastructure. All user signals are captured from day one into an event table so Phase 2 can be built on the same data.

- **Port** exposes the question the UI asks ("give me 12 similar products"), not the algorithm.
- **Event capture is eager**: `viewed`, `added_to_cart`, `purchased`, `wishlisted` events are written regardless of which engine is active. This unlocks Phase 2 without a data migration.
- **v1 adapter** computes similarity from product metadata (shape, material, color, brand, style, price band). FBT is a SQL query over completed orders. Recently viewed is a per-session/per-user list.
- **Cold start**: for new buyers with no history, "recently viewed" is empty → fall back to curated popular products by category.
- **Swap plan**: a Phase 2 adapter (e.g. matrix-factorization or embedding-based) implements the same port. Feature flag `active_recommender` picks which is used per surface.

---

## Architecture Overview

### Port

```ts
interface RecommendationEngine {
  readonly id: string;
  similarProducts(productId: string, limit: number): Promise<ProductRef[]>;
  frequentlyBoughtTogether(productId: string, limit: number): Promise<ProductRef[]>;
  recentlyViewed(viewerId: ViewerId, limit: number): Promise<ProductRef[]>;
}

type ViewerId = { kind: 'user'; userId: string } | { kind: 'guest'; guestId: string };
```

### v1 adapter — content-based + SQL

**Similar products**

- Precomputed similarity score using metadata overlap:
  - Same brand: +w1
  - Same frame shape: +w2
  - Same material: +w3
  - Similar color family: +w4
  - Same gender target: +w5
  - Price within ±25%: +w6
- Stored in a `product_similarity` table (`product_id, similar_id, score`), refreshed nightly and on product updates.
- Query: `SELECT similar_id FROM product_similarity WHERE product_id = $1 ORDER BY score DESC LIMIT $2`.

**Frequently bought together**

- SQL over completed orders:
  ```sql
  SELECT oi2.product_id, COUNT(*) AS co_occurrences
  FROM order_items oi1
  JOIN order_items oi2 ON oi1.order_id = oi2.order_id
  WHERE oi1.product_id = $1 AND oi2.product_id <> $1
  GROUP BY oi2.product_id
  ORDER BY co_occurrences DESC
  LIMIT $2
  ```
- Materialized into `product_fbt` nightly for fast reads. Online fallback to the live query if the view is stale.

**Recently viewed**

- Per-viewer list (bounded, LRU) persisted in Redis with a TTL, mirrored to Postgres for logged-in users.

### Event stream (feeds v1 and Phase 2)

`product_events` table:

| column      | notes                                     |
| ----------- | ----------------------------------------- | ---------- | ------------ | ---------- | ---------- |
| id          | uuid                                      |
| viewer_id   | user or guest                             |
| session_id  | optional, ties views across a session     |
| product_id  |                                           |
| event_type  | `viewed                                   | cart_added | cart_removed | wishlisted | purchased` |
| occurred_at |                                           |
| context     | jsonb (referrer page, search query, etc.) |

This is the raw signal. v1 barely uses it (only `viewed` for "recently viewed"); Phase 2 will consume it fully.

### Cold start

- New buyer, no history: "recently viewed" returns empty; UI substitutes `popularProducts(category)` which reads a cached top-N from a nightly materialization of purchase + view counts per category.

### Refresh schedule

- Nightly job recomputes `product_similarity` and `product_fbt`.
- On product create / edit, the specific product's similarity row is recomputed immediately (incremental).

---

## Alternatives Considered

| Alternative                                                     | Pros           | Cons                                                   | Why Not                                           |
| --------------------------------------------------------------- | -------------- | ------------------------------------------------------ | ------------------------------------------------- |
| ML service from day one (e.g. TensorFlow Recommenders, LightFM) | Higher quality | Requires data we do not have yet + model serving infra | Wrong phase — capture the data first, learn later |
| Third-party recommender SaaS (Recombee, Algolia Recommend)      | Instant setup  | Monthly cost, data lives elsewhere, vendor lock-in     | Revisit if in-house becomes a bottleneck          |
| Real-time recompute on every product change                     | Always fresh   | Compute cost and DB load                               | Nightly + incremental is enough                   |
| Compute similarity in the app layer on read                     | Simple         | Won't scale past a few hundred products                | Precompute into a table                           |
| Skip FBT in v1                                                  | Less code      | Core PRD requirement                                   | Keep it — SQL version is cheap                    |

---

## Consequences

### Positive

- No ML stack in v1.
- Same port and same event stream flow into Phase 2.
- Feature-flagged swap means we can A/B v1 vs Phase 2 engines on the same traffic.

### Negative

- Quality of v1 similarity depends entirely on metadata richness. Sellers must fill the fields.
- Nightly freshness means brand-new products are recommended-as-similar only after the next refresh (mitigated by on-create incremental update).

### Risks

- **Sparse metadata** (sellers skip fields) → weak similarity. Mitigation: make key fields (shape, material, color, gender) required at listing time.
- **FBT cold start** (few completed orders) → empty results. Mitigation: fall back to "similar products" when FBT has fewer than N results.
- **Phase 2 swap breaks UI contracts**. Mitigation: port defines the exact return shape; adapter-specific tests guard it.

---

## Implementation Plan

1. `product_events` table and event-write hooks from Catalog, Orders, Wishlist.
2. `product_similarity` table + nightly job + on-update incremental.
3. `product_fbt` materialization + nightly job.
4. Redis-backed recently-viewed per viewer.
5. `ContentBasedRecommender` adapter implementing the port.
6. Wire into product-detail surfaces.
7. Cold-start popularity fallback.
8. Metrics: CTR on recommendation tiles, recommendation → purchase conversion.

---

## Open Questions

- [ ] Weights for the similarity score — start with equal weights, tune against CTR once data exists.
- [ ] How long should `recently_viewed` retain items — 30 days default, review after launch.
- [ ] Do we filter out out-of-stock products from recommendations? Default yes in v1, admin flag to show them as "notify when available" in Phase 2.
