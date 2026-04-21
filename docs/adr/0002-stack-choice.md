# 0002 — Stack Choice

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

Constraints from the PRD:

- Solo developer, MVP as fast as possible, cloud-hosted.
- Headless: separate API server + PWA frontend.
- Hexagonal architecture (ADR 0001).
- Bilingual Arabic / English with true RTL, mobile-first PWA, installable, performant on low-end Android.
- Marketplace workload: product catalog, search/filter, orders, reviews, recommendations. Relational data dominates. SEO matters for buyer discovery.
- Must support swappable payment / shipping / notification / recommendation adapters.

The stack decision cascades into every other ADR, so it must be made first.

---

## Decision

| Concern                       | Choice                                                                 |
| ----------------------------- | ---------------------------------------------------------------------- |
| Language (frontend + backend) | **TypeScript**                                                         |
| Backend framework             | **NestJS**                                                             |
| Frontend framework            | **Next.js** (App Router)                                               |
| Database                      | **PostgreSQL**                                                         |
| Cache + queue                 | **Redis** (BullMQ for queues)                                          |
| Object storage                | **S3-compatible** (Cloudflare R2 preferred for zero egress)            |
| Search (v1)                   | **PostgreSQL full-text + trigram**                                     |
| Search (later)                | **Meilisearch** via the same `SearchIndex` port                        |
| Package layout                | **pnpm workspace monorepo**: `apps/api`, `apps/web`, `packages/shared` |
| ORM                           | **Prisma** for migrations + queries; repositories wrap it behind ports |
| i18n                          | `next-intl` (frontend), `@nestjs/i18n` (backend)                       |
| PWA                           | `next-pwa` or native Next service-worker config                        |
| Testing                       | Vitest (unit), Playwright (e2e), supertest (API contract)              |
| Container                     | Docker, one image per app                                              |
| CI                            | GitHub Actions                                                         |

**Key rationale**: TypeScript on both ends lets a solo dev share domain types, DTOs, and validators via the `packages/shared` workspace. NestJS's module system and DI container map 1:1 to bounded contexts + ports/adapters in ADR 0001. Next.js App Router gives SSR for SEO, Edge caching, first-class i18n/RTL, and the strongest PWA story in the React ecosystem.

---

## Architecture Overview

### Monorepo layout

```
/apps
  /api     (NestJS, hexagonal layout from ADR 0001)
  /web     (Next.js App Router, PWA)
/packages
  /shared  (DTOs, zod schemas, i18n keys, enums)
  /ui      (React components, Tailwind tokens, RTL-safe)
  /config  (eslint, tsconfig, tailwind presets)
/docs
  /prd
  /adr
```

### Runtime

- `apps/api` is the only system of record. Frontend does not talk to the DB.
- `apps/web` is stateless: SSR on the edge/server runtime for pages that need SEO, client-side rendering elsewhere.
- Background jobs run as a second Nest bootstrap mode (`workers` app) fed by BullMQ.

### Database

- PostgreSQL managed by the cloud host (Neon / Supabase / RDS — deployment choice, not an ADR).
- Prisma as the single migration tool. Repositories wrap Prisma so domain never imports it.
- All money stored as integer minor units (EGP piastres).

---

## Alternatives Considered

| Alternative                            | Pros                                                      | Cons                                                                      | Why Not                                                           |
| -------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Ruby on Rails                          | Proven marketplace stack (Shopify), fastest CRUD velocity | Two-language stack with React frontend; less natural fit for hexagonal DI | Solo dev benefit of single language + shared types wins           |
| Django + DRF                           | Mature, admin panel out of the box                        | Same two-language cost; async support weaker than Node                    | Same reason as Rails                                              |
| Go (Gin/Chi)                           | Performance, simple deploys                               | Verbose for CRUD, slower dev velocity, smaller ecosystem for e-commerce   | Wrong cost/benefit for MVP speed                                  |
| Rust (Axum)                            | Safety, performance                                       | Solo-dev velocity is the bottleneck; Rust pays off at scale, not at MVP   | Revisit only if concrete perf need emerges                        |
| Express / Fastify bare                 | Maximum flexibility                                       | Have to hand-roll DI, validation, module structure                        | NestJS gives all of that for free and matches hexagonal naturally |
| SvelteKit frontend                     | Smaller bundles, faster                                   | Smaller ecosystem, fewer RTL / i18n recipes, smaller talent pool          | Next.js is the safer choice for a marketplace PWA                 |
| Remix frontend                         | Great data story                                          | Ecosystem smaller than Next, PWA support weaker                           | Next.js wins on ecosystem                                         |
| MongoDB                                | Schema flex                                               | Marketplace data is relational: orders × items × sellers × payments       | PostgreSQL is the right default                                   |
| Dedicated search (Meilisearch) from v1 | Better ranking, faster                                    | Extra service to operate                                                  | Postgres FTS is good enough for v1; port lets us swap later       |

---

## Consequences

### Positive

- One language end-to-end; one `tsconfig` mental model.
- Prisma + Postgres is the lowest-ops relational setup available.
- NestJS modules map cleanly to bounded contexts.
- Next.js App Router RTL + i18n + PWA are first-class.
- Cloudflare R2 eliminates egress cost — important when product images dominate bandwidth.

### Negative

- TypeScript / Node is less CPU-efficient than Go / Rust. Fine for a marketplace MVP; revisit if hot paths show up.
- Prisma is an opinionated ORM; to keep domain pure, every entity needs a mapper to/from Prisma types.
- NestJS decorators can leak into domain if we are not disciplined. ADR 0001 lint rule blocks this.

### Risks

- Over-relying on Nest magic in the domain. Mitigation: domain layer has zero `@nestjs/*` imports, enforced by `dependency-cruiser`.
- Prisma migration drift in a solo-dev setup. Mitigation: all migrations via `prisma migrate`, checked in, reviewed in PRs.
- Edge runtime differences between local and prod. Mitigation: pick Node runtime (not Edge) by default for pages that hit the API.

---

## Implementation Plan

1. Init pnpm workspace, `apps/api` (NestJS), `apps/web` (Next.js), shared packages.
2. Set up ESLint, Prettier, `dependency-cruiser`, commit hooks.
3. Provision Postgres + Redis locally via Docker Compose.
4. Scaffold one bounded context end-to-end (Catalog) to prove the hexagonal layout.
5. Add CI: typecheck, lint, unit, contract tests on every PR.
6. Add PWA manifest + service worker to `apps/web`.
7. Set up i18n routes (`/ar`, `/en`) and Tailwind logical properties.

---

## Open Questions

- [ ] Hosting provider — Railway / Fly / Render / AWS. Separate ops decision, not an ADR.
- [ ] Managed Postgres — Neon / Supabase / Aiven / RDS. Separate ops decision.
- [ ] Error tracking — Sentry. Operational decision.
