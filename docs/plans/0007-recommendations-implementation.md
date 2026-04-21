# Implementation Plan — ADR 0007 (Recommendations v1)

**Status**: Ready to execute
**Date**: 2026-04-21
**Depends on**: Plans 0001, 0004
**Goal**: Content-based similar-products + frequently-bought-together via SQL + recently-viewed (in-memory). Event capture table feeds the Phase-2 adapter later.

---

## Definition of done

- `GET /products/:id/similar` returns content-based matches.
- `GET /products/:id/frequently-bought-together` returns co-occurrence pairs from completed orders.
- `POST /products/:id/view` records a view event keyed on the principal (auto from middleware).
- `GET /me/recently-viewed` returns the caller's last-viewed products.
- Recommendation engine is behind a port; swap to a Phase-2 adapter by changing composition.

---

## Milestones

| #   | Milestone                                                                                                                       | Gates next? |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Application ports: `RecommendationEngine`, `ProductEventRepository`                                                             | Yes         |
| M2  | Prisma: `product_events` migration                                                                                              | Yes         |
| M3  | Adapters out: PostgresProductEventRepository, ContentBasedRecommendationEngine (SQL)                                            | Yes         |
| M4  | Checkout subscriber writes `purchased` product_events                                                                           | Yes         |
| M5  | HTTP: POST /products/:id/view, GET /products/:id/similar, GET /products/:id/frequently-bought-together, GET /me/recently-viewed | Yes         |
| M6  | Integration test covering view + similar + FBT happy paths                                                                      | Yes         |

---

## Notes

- Similar-products: SQL over `products` filtered by shape/material/gender/brand with a weighted score.
- FBT: SQL across `order_items`. Empty result → empty array (UI falls back on similar).
- Recently-viewed: simple query over `product_events` for this principal, `event_type = 'viewed'`, last 20.
- No ML, no caching yet; v1 is intentionally naive.
  EOF
