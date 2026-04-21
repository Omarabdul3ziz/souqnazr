# 0001 — Hexagonal Architecture

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

The PRD requires swappable providers for payment, shipping, notifications, recommendations, search, and authentication. Business rules (ordering, moderation, subscriptions, commissions, promoted listings) must stay stable while the infrastructure around them changes. A solo developer cannot afford a rewrite in a year when Paymob is replaced, Bosta is supplemented by Aramex, or the recommendation engine switches from content-based to collaborative.

Hexagonal architecture (ports and adapters) is the explicit constraint in the PRD.

---

## Decision

The system is organized as a **domain-centric application** with explicit ports and adapters.

- **Domain layer** — pure business logic. No framework, no I/O, no SDKs. Expressed as aggregates, value objects, domain events, and domain services.
- **Application layer** — use cases that orchestrate the domain. Depend on ports, never on concrete adapters.
- **Ports** — interfaces that describe capabilities the application needs (e.g. `PaymentGateway`, `ShippingCarrier`, `NotificationChannel`). Owned by the application layer.
- **Adapters** — concrete implementations of ports (Stripe adapter, Paymob adapter, Bosta adapter, SES adapter…). Replaceable without touching domain or application code.
- **Composition root** — one place per deployable (API, worker, CLI) wires concrete adapters into ports. Driven by config and feature flags.

Domain is split by bounded contexts (see below). Contexts communicate via **domain events** on an internal event bus (also a port), not by calling each other's use cases directly.

---

## Architecture Overview

### Bounded contexts

| Context             | Responsibility                                                   |
| ------------------- | ---------------------------------------------------------------- |
| **Identity**        | Users, roles, sessions, OAuth linking, guest sessions.           |
| **Catalog**         | Products, categories, eyewear metadata, stock, moderation state. |
| **Storefront**      | Seller stores, branding, store-level settings.                   |
| **Orders**          | Cart, checkout, orders, order lifecycle, returns.                |
| **Payments**        | Payment intents, webhooks, refunds, COD.                         |
| **Shipping**        | Shipment creation, tracking, carrier webhooks.                   |
| **Reviews**         | Ratings, reviews, verified-purchase gating.                      |
| **Recommendations** | Similar, FBT, recently-viewed.                                   |
| **Subscriptions**   | Seller tiers, billing cycles, activation/deactivation.           |
| **Monetization**    | Commission calculation, promoted-listing slots (scaffolded).     |
| **Moderation**      | First-listing approvals, reports, disputes.                      |
| **Notifications**   | Transactional messages across channels.                          |
| **Analytics**       | Seller dashboards, event capture.                                |

### Driving ports (inbound — how the outside calls the app)

- `HttpController` — REST/JSON via the API adapter.
- `Webhook` — payment / shipping / OAuth callbacks.
- `BackgroundJob` — queued tasks (notifications, recs rebuild, outbox, reporting).

### Driven ports (outbound — what the app needs from the outside)

- `PaymentGateway` (see ADR 0004)
- `ShippingCarrier` (see ADR 0005)
- `NotificationChannel` — `EmailChannel`, `SmsChannel`, `WhatsappChannel` (see ADR 0006)
- `RecommendationEngine` (see ADR 0007)
- `SearchIndex`
- `BlobStorage`
- `IdentityProvider` — Google / Apple / Facebook OAuth (see ADR 0003)
- `Clock`, `IdGenerator`, `EventBus`
- `Repository<Aggregate>` — one per aggregate root
- `FeatureFlags` (see ADR 0008)
- `Localization` — translations + locale-aware formatters (see ADR 0009)

### Data flow

```
HTTP request
  → API adapter (validate, authn)
  → Application use case
  → Domain (pure)
  → Repository port → DB adapter
  → Outbound port (PaymentGateway, NotificationChannel, …) → provider adapter
  → Domain event → EventBus port → handlers (in-process or async)
```

### Directory layout (language-agnostic sketch)

```
/src
  /domain
    /catalog
    /orders
    /payments
    ...
  /application
    /catalog
    /orders
    ...
    /ports
  /adapters
    /in
      /http
      /webhooks
      /jobs
    /out
      /persistence   (Postgres repos)
      /payments      (stripe/, paymob/, cod/)
      /shipping      (bosta/)
      /notifications (email/, sms/, whatsapp/)
      /search
      /storage
      /identity
  /composition       (wiring, DI container, feature-flag-driven)
  /shared            (types, errors, clock, ids)
```

---

## Alternatives Considered

| Alternative                                    | Pros                    | Cons                                                                                | Why Not                                                                                |
| ---------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Layered / N-tier (controller → service → repo) | Familiar, fast to start | Domain bleeds into SDKs and DB concerns; swapping Paymob requires touching services | Conflicts with explicit "swap without rewrite" goal                                    |
| Clean Architecture (very strict, many layers)  | Maximum isolation       | Heavier ceremony for a solo dev MVP                                                 | Hexagonal gives the same isolation with less boilerplate                               |
| Microservices from day one                     | Independent deploys     | Operational cost is lethal for a solo dev MVP                                       | Revisit only after scale demands it; hexagonal lets us extract later without a rewrite |
| Monolithic modular with no ports               | Simple                  | Kills swap-ability and testability                                                  | Fails PRD constraint                                                                   |

---

## Consequences

### Positive

- Providers swap by changing one adapter and one composition entry.
- Domain is unit-testable with fakes; no DB or HTTP needed in most tests.
- Bounded contexts give clear merge-conflict boundaries even with a solo dev.
- Future extraction to services is possible per context without rewriting domain logic.

### Negative

- More files and more indirection than a plain Rails-style controller → model flow.
- Solo dev must resist the urge to reach into adapters from use cases.
- Some short-term velocity cost; pays off by month 3.

### Risks

- Over-engineering risk: introducing ports for things we will never swap. Mitigation: start only with the ports listed in the PRD; add more only when a second adapter appears.
- Anemic domain: use cases do all the work and entities become data bags. Mitigation: put invariants and transitions on aggregates, review quarterly.

---

## Implementation Plan

1. Scaffold the folder layout in the stack chosen in ADR 0002.
2. Set up DI / composition root driven by env + feature-flag config.
3. Implement the first bounded context end-to-end (Catalog) to validate the pattern.
4. Add Orders, Identity, Payments next — they unlock checkout.
5. Add the remaining contexts iteratively.
6. Enforce architectural boundaries with a lint rule (e.g. dependency-cruiser) so domain/application never import adapters.

---

## Open Questions

- [ ] Should the event bus be in-process only for v1, or back it with a durable broker from day one? Leaning in-process + transactional outbox for v1.
- [ ] Per-context database schemas vs. one shared schema? Leaning one schema with clear prefixes until a context is extracted.
