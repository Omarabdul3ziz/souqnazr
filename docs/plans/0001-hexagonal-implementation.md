# Implementation Plan — ADR 0001 (Hexagonal Architecture)

**Status**: Ready to execute
**Date**: 2026-04-20
**Depends on**: ADR 0001 (hexagonal), ADR 0002 (stack: TS + NestJS + Next.js + Postgres + pnpm workspace)
**Goal**: Deliver a working hexagonal skeleton where exactly one bounded context (**Catalog**) runs end-to-end — HTTP → use case → domain → Postgres — so the pattern is proven and every subsequent context copies it.

This plan is deliberately scoped narrow: set up the skeleton, prove it with one context, lock in the boundaries. Feature depth (orders, payments, shipping, etc.) comes after this plan ships.

---

## Definition of done

- `pnpm install && pnpm dev` brings the API + DB up.
- `POST /products` creates a product and `GET /products/:id` fetches it, both end-to-end through the hexagonal layers.
- Zero `@nestjs/*` imports in `domain/`, zero `@prisma/*` imports in `domain/` or `application/`, enforced by CI.
- Unit tests for the Catalog domain pass without a DB.
- Integration test hits real Postgres via Docker.
- CI runs typecheck + lint + dep-cruiser + unit + integration on every PR.

---

## Milestones

| #   | Milestone                                  | Output                                                    | Gates the next step? |
| --- | ------------------------------------------ | --------------------------------------------------------- | -------------------- |
| M1  | Workspace + tooling                        | Repo boots, pnpm workspace resolves                       | Yes                  |
| M2  | Infra: Postgres + Redis via Docker Compose | `docker compose up` gives us DB + Redis                   | Yes                  |
| M3  | API app skeleton (NestJS, empty)           | Nest boots, `/health` returns 200                         | Yes                  |
| M4  | Hexagonal folder layout + composition root | Empty but wired                                           | Yes                  |
| M5  | Base infra ports + adapters                | Clock, IdGenerator, EventBus, Config all available via DI | Yes                  |
| M6  | Prisma + first migration                   | DB schema for `products` exists                           | Yes                  |
| M7  | Catalog context — domain layer             | Pure TS, no framework, fully unit-tested                  | Yes                  |
| M8  | Catalog context — application layer        | Use cases + ports, tested with fakes                      | Yes                  |
| M9  | Catalog context — adapters                 | HTTP in + Postgres out, integration tested                | Yes                  |
| M10 | Architectural enforcement                  | dependency-cruiser + ESLint rules green                   | Yes                  |
| M11 | CI pipeline                                | GitHub Actions runs all checks on PR                      | No (stretch)         |
| M12 | Web app skeleton (optional in this plan)   | Next.js boots, calls `/health`                            | No                   |

M1 → M10 are the load-bearing work. M11 and M12 can slip to a follow-up plan if needed.

---

## Prerequisites

Local environment:

- Node 20 LTS
- pnpm 9+
- Docker + Docker Compose
- Git

Accounts / access: none yet. No cloud provider or third-party SDK is needed for this plan — that comes in later ADR plans.

---

## M1 — Workspace & tooling

**Output**: empty pnpm monorepo that passes `pnpm -r typecheck`.

Steps:

1. `pnpm init` at repo root. Set `"packageManager": "pnpm@9.x"`.
2. Create `pnpm-workspace.yaml`:
   ```yaml
   packages:
     - apps/*
     - packages/*
   ```
3. Create top-level folders: `apps/`, `packages/`, `docker/`, `.github/workflows/`.
4. Root `tsconfig.base.json` — strict mode on, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `moduleResolution: "bundler"`, path aliases for `@shared/*`.
5. Root `.editorconfig`, `.gitignore`, `.nvmrc`.
6. Root dev dependencies: `typescript`, `eslint`, `@typescript-eslint/*`, `prettier`, `eslint-config-prettier`, `husky`, `lint-staged`, `dependency-cruiser`, `vitest`.
7. ESLint flat config at root. Prettier config.
8. Husky + lint-staged: on commit, run `eslint --fix` and `prettier --write` on staged files.
9. Root scripts:
   ```
   "typecheck": "pnpm -r typecheck"
   "lint": "pnpm -r lint"
   "test": "pnpm -r test"
   ```

**Success**: `pnpm install` works; `pnpm typecheck` succeeds on the empty workspace.

---

## M2 — Docker Compose for infra

**Output**: `docker compose up` gives Postgres 16 + Redis 7 with stable volumes.

File: `docker/docker-compose.dev.yml`

- `postgres:16-alpine` with healthcheck, `POSTGRES_DB=souqnazr_dev`, named volume `pgdata`.
- `redis:7-alpine` with healthcheck.
- `.env.example` at repo root listing `DATABASE_URL` and `REDIS_URL` for local dev.

**Success**: `psql $DATABASE_URL -c "select 1"` returns `1`; `redis-cli ping` returns `PONG`.

---

## M3 — API app skeleton

**Output**: `apps/api` is a working NestJS app exposing `GET /health`.

Steps:

1. `mkdir -p apps/api && cd apps/api && pnpm init`.
2. Install: `@nestjs/core @nestjs/common @nestjs/platform-express reflect-metadata rxjs`.
3. Install dev: `@nestjs/cli @nestjs/testing ts-node tsconfig-paths vitest @vitest/coverage-v8`.
4. Install OpenAPI: `@nestjs/swagger swagger-ui-express`.
5. `apps/api/tsconfig.json` extends root base, outputs to `dist/`.
6. `apps/api/src/main.ts` — bootstrap Nest app, mount Swagger at `/docs` with `SwaggerModule.setup('docs', app, document)`, `app.listen(3000)`.
7. `apps/api/src/app.module.ts` — empty root module importing nothing yet.
8. Add a trivial `HealthController` returning `{ ok: true, ts: Date.now() }` with `@ApiTags('health')` and a response schema.
9. `pnpm --filter api dev` runs with `tsx watch`.

**Success**: `curl localhost:3000/health` returns `{"ok":true,...}`; `http://localhost:3000/docs` renders the Swagger UI with the health endpoint documented.

---

## M4 — Hexagonal folder layout + composition root

**Output**: the directory skeleton from ADR 0001 exists, even if most folders are empty.

Create inside `apps/api/src/`:

```
domain/
  shared/              (ValueObject, Entity, AggregateRoot, DomainEvent base classes)
  catalog/             (empty for now; filled in M7)
application/
  shared/              (UseCase base, Result type, error hierarchy)
  ports/               (shared ports: Clock, IdGenerator, EventBus, FeatureFlags)
  catalog/             (empty; filled in M8)
adapters/
  in/
    http/              (controllers, DTOs, guards, interceptors)
    webhooks/          (empty)
    jobs/              (empty)
  out/
    persistence/       (Prisma client, repo mappers)
    events/            (InProcessEventBus)
    system/            (SystemClock, UuidIdGenerator)
composition/           (root module wires adapters → ports)
shared/                (errors, logger, types)
```

Composition pattern:

- Each bounded context is a NestJS module (`CatalogModule`, future `OrdersModule`, etc.).
- Each module declares its use cases as providers and binds its ports to concrete adapters via `{ provide: TOKEN, useClass: Adapter }`.
- `AppModule` imports the context modules + an `InfrastructureModule` (shared adapters: Prisma, Redis, Clock, EventBus).

**Success**: `pnpm --filter api build` compiles with the new structure; `/health` still works.

---

## M5 — Base infra ports + adapters

**Output**: Clock, IdGenerator, EventBus, Config are DI-injectable, usable from any context.

Steps:

1. `application/ports/clock.port.ts` — `interface Clock { now(): Date }`.
2. `application/ports/id-generator.port.ts` — `interface IdGenerator { next(): string }`.
3. `application/ports/event-bus.port.ts` — `interface EventBus { publish(event: DomainEvent): Promise<void>; subscribe(...): void }`.
4. Symbol tokens for each port in `application/ports/tokens.ts`.
5. Adapters:
   - `adapters/out/system/system-clock.ts` → uses `new Date()`.
   - `adapters/out/system/uuid-id-generator.ts` → uses `crypto.randomUUID()`.
   - `adapters/out/events/in-process-event-bus.ts` → simple sync pub/sub, in-memory.
6. `InfrastructureModule` wires them.
7. Config module: `@nestjs/config` + Zod-validated schema (`DATABASE_URL`, `REDIS_URL`, `NODE_ENV`, `PORT`). Fail-fast on boot if invalid.

**Success**: a throwaway test controller resolves `Clock` and `IdGenerator` via DI.

---

## M6 — Prisma + first migration

**Output**: `products` table exists; Prisma client is generated.

Steps:

1. Install Prisma in `apps/api`: `prisma @prisma/client`.
2. `npx prisma init` → `apps/api/prisma/schema.prisma` and `.env` wiring.
3. Define `Product` model (minimum viable for M7):
   ```
   model Product {
     id              String   @id @db.Uuid
     sellerId        String   @db.Uuid
     nameAr          String
     nameEn          String?
     descriptionAr   String
     descriptionEn   String?
     brand           String
     frameShape      String
     frameMaterial   String
     frameColor      String
     gender          String
     priceMinor      Int
     currency        String   // "EGP" in v1
     stock           Int
     status          String   // pending_moderation | active | hidden | archived
     createdAt       DateTime @default(now())
     updatedAt       DateTime @updatedAt
   }
   ```
4. `pnpm prisma migrate dev --name init_product` runs against the Docker Compose DB.
5. Create `adapters/out/persistence/prisma.service.ts` wrapping `PrismaClient` with Nest lifecycle hooks.
6. Add `PrismaService` to `InfrastructureModule`.

**Success**: `psql` shows the `Product` table; Prisma client types resolve.

**Discipline**: Prisma types never leak into `domain/` or `application/`. Only `adapters/out/persistence/` imports `@prisma/client`.

---

## M7 — Catalog domain layer

**Output**: pure TS product model + invariants + domain events, fully unit-tested.

Files in `domain/catalog/`:

- `product.ts` — `Product` aggregate root. Factory `Product.create(...)`, mutators `rename`, `changePrice`, `adjustStock`, `submitForModeration`, `approve`, `hide`, `archive`. All transitions enforce invariants and emit domain events.
- `product-id.ts` — `ProductId` value object (brand + validate UUID).
- `money.ts` — `Money` VO: amount in minor units + currency (v1 constrains to `EGP`). Arithmetic, equality.
- `localized-text.ts` — `LocalizedText` VO: `{ ar, en? }` with `render(locale)` and invariant that `ar` is required.
- `frame-metadata.ts` — VO bundling `shape`, `material`, `color`, `gender` with allowed-value enums.
- `product-status.ts` — enum + transition table.
- `events/` — `ProductCreated`, `ProductPriceChanged`, `ProductApproved`, etc. Each is a plain class extending `DomainEvent` base.

Invariants to enforce in domain:

- `priceMinor > 0`.
- `currency === 'EGP'` in v1 (throw `UnsupportedCurrencyError` otherwise).
- `stock >= 0`.
- `nameAr` non-empty; trimmed length ≥ 2.
- Status transitions follow the table (e.g. cannot go from `archived` → `active`).

Tests (`vitest`) — each invariant is a test. Each transition is a test. No NestJS, no Prisma, no HTTP — pure objects.

**Success**: `pnpm --filter api test domain/catalog` runs with zero infra and passes.

---

## M8 — Catalog application layer

**Output**: use cases + ports + fakes, tested without a DB.

Files in `application/catalog/`:

- `ports/product-repository.port.ts`:
  ```ts
  interface ProductRepository {
    save(product: Product): Promise<void>;
    findById(id: ProductId): Promise<Product | null>;
    listBySeller(sellerId: string, page: Page): Promise<Paginated<Product>>;
  }
  ```
- `use-cases/create-product.use-case.ts` — input DTO (typed), calls `Product.create`, persists via repo, publishes events.
- `use-cases/get-product.use-case.ts`.
- `use-cases/list-seller-products.use-case.ts`.
- `errors.ts` — application-level errors (not HTTP errors).

Ports in this layer are just interfaces. DI tokens declared in `application/catalog/tokens.ts`.

Tests:

- `in-memory-product-repository.ts` test double in `application/catalog/__testing__/`.
- Use-case tests use in-memory repo + fixed `Clock` + deterministic `IdGenerator`.

**Discipline**: `application/` may import `domain/` and port interfaces only. It must not import `@nestjs/*` except for token symbols (which can live in a zero-dependency file).

**Success**: every use case has a happy-path and at least one failure-path test; no adapter code runs during tests.

---

## M9 — Catalog adapters

**Output**: HTTP-in and Postgres-out adapters wire Catalog end-to-end.

### HTTP-in

Files in `adapters/in/http/catalog/`:

- `create-product.dto.ts` — Zod schema + inferred type + matching `@nestjs/swagger` class (or use `nestjs-zod` to generate OpenAPI from Zod in one place).
- `product.controller.ts` — Nest controller, decorated with `@ApiTags('catalog')`, `@ApiOperation`, `@ApiResponse`:
  - `POST /products` → validate with Zod pipe → call `CreateProductUseCase`.
  - `GET /products/:id` → `GetProductUseCase`.
  - `GET /stores/:sellerId/products` → `ListSellerProductsUseCase`.
- `product.serializer.ts` — maps domain `Product` → external JSON (never leak domain objects as-is); serializer's response type is referenced by the Swagger decorators so OpenAPI reflects reality.
- Global exception filter translates domain errors → HTTP status codes with stable error codes; error shape is part of the OpenAPI spec.

### Postgres-out

Files in `adapters/out/persistence/catalog/`:

- `product.mapper.ts` — `toDomain(row): Product` and `toPersistence(product): PrismaProductRow`.
- `postgres-product.repository.ts` — implements `ProductRepository` via `PrismaService`.

### Wiring

`CatalogModule`:

```ts
providers: [
  CreateProductUseCase,
  GetProductUseCase,
  ListSellerProductsUseCase,
  { provide: PRODUCT_REPOSITORY, useClass: PostgresProductRepository },
];
```

### Integration tests

- `apps/api/test/integration/catalog.spec.ts` — starts Nest with a real DB connection (Docker Compose), calls controllers via `supertest`, asserts persisted state.
- Truncate tables between tests.

**Success**: from a cold start, `POST /products` + `GET /products/:id` works via curl against the running API.

---

## M10 — Architectural enforcement

**Output**: boundary violations fail CI.

Steps:

1. Install `dependency-cruiser` at root.
2. `dependency-cruiser.config.cjs` with forbidden rules:
   - `domain/**` → `@nestjs/*` (forbidden).
   - `domain/**` → `@prisma/*` (forbidden).
   - `domain/**` → `adapters/**` (forbidden).
   - `application/**` → `@prisma/*` (forbidden).
   - `application/**` → `adapters/**` (forbidden).
   - `adapters/**` → `domain/**` (allowed only via `application/ports/*` or explicit domain exports).
3. Add ESLint rule banning physical CSS properties for when `apps/web` lands (foreshadowing ADR 0009).
4. Pre-commit hook runs `pnpm depcruise` on changed files.
5. CI job runs full `pnpm depcruise`.

**Success**: adding `import { PrismaClient } from '@prisma/client'` anywhere in `domain/` fails `pnpm depcruise`.

---

## M11 — CI pipeline (GitHub Actions)

**Output**: `.github/workflows/ci.yml` runs on every PR.

Jobs:

1. **install-and-cache** — checkout, setup-node@20, setup-pnpm, `pnpm install --frozen-lockfile`, cache `~/.pnpm-store`.
2. **typecheck** — `pnpm typecheck`.
3. **lint** — `pnpm lint`.
4. **boundaries** — `pnpm depcruise`.
5. **unit** — `pnpm test --filter ./apps/api -- --coverage` (domain + application only, no infra).
6. **integration** — spin up Postgres + Redis as service containers, run `pnpm test:integration`.

All jobs run in parallel after install. PR merges blocked on red checks.

**Success**: a PR that breaks any rule above is blocked.

---

## M12 — (Optional) Web app skeleton

Not required to prove ADR 0001 but logical to include in the same setup PR.

Steps:

1. `pnpm create next-app apps/web` with TypeScript, App Router, Tailwind.
2. Strip boilerplate to a single page that calls `/api/health` via the backend (for now, hardcode `NEXT_PUBLIC_API_URL`).
3. Configure Tailwind with logical properties (preview of ADR 0009).
4. Keep empty `packages/shared` and `packages/ui` for now — fill in as features arrive.

**Success**: `pnpm --filter web dev` renders a page that displays the API health status.

---

## Work ordering & commits

Recommended commit breakdown (PR per milestone, or one big PR split by commits):

1. `chore: pnpm workspace + tooling` (M1)
2. `chore: docker compose for postgres + redis` (M2)
3. `feat(api): nestjs skeleton + health endpoint` (M3)
4. `feat(api): hexagonal folder layout + empty modules` (M4)
5. `feat(api): infra ports (clock, idgen, eventbus, config)` (M5)
6. `feat(api): prisma + initial product schema` (M6)
7. `feat(catalog): domain layer with invariants + events` (M7)
8. `feat(catalog): application layer + use cases + fakes` (M8)
9. `feat(catalog): http + postgres adapters + integration tests` (M9)
10. `chore: dependency-cruiser + boundary rules` (M10)
11. `ci: github actions pipeline` (M11)
12. `feat(web): next.js skeleton` (M12, optional)

Keep commits small enough to review in isolation even though you are solo — Future You will thank you.

---

## Risks & mitigations

| Risk                                                    | Mitigation                                                                                    |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Overbuilding before proving the pattern                 | Stop at Catalog. Do not add Orders/Payments/Shipping in this plan.                            |
| Prisma types leaking into domain                        | Mapper layer + dependency-cruiser rule from day one.                                          |
| NestJS decorators creeping into domain                  | Zero `@nestjs/*` imports rule in domain; use symbol tokens in a plain TS file.                |
| Test suite getting slow because unit tests hit Postgres | Separate `test` (unit, no DB) and `test:integration` (real DB) scripts from M8 onward.        |
| Event bus pressure later                                | In-process sync for M5; outbox + durable broker is a follow-up plan, not this one.            |
| Prisma migration drift in a solo-dev setup              | Every migration committed; `prisma migrate deploy` (not `dev`) in CI against a disposable DB. |

---

## What this plan explicitly does NOT do

Keeping the scope honest:

- No auth (ADR 0003 plan).
- No payments (ADR 0004 plan).
- No shipping (ADR 0005 plan).
- No notifications (ADR 0006 plan).
- No recommendations (ADR 0007 plan).
- No monetization (ADR 0008 plan).
- No i18n beyond `LocalizedText` VO stub (ADR 0009 plan).
- No seller onboarding, moderation, orders, cart, reviews.
- No deployment beyond local Docker Compose.

All of the above land in their own implementation plans once ADR 0001 is done and the pattern is stable.

---

## Resolved decisions

- **OpenAPI**: in from day one via `@nestjs/swagger`. Setup in M3, real decorators in M9.
- **Test runner**: Vitest.
- **`LocalizedText`**: strict from day one — `ar` required, `en` optional.
- **Hosting**: Docker only for the foreseeable future. Postgres runs as a container. No managed-DB tuning needed now; reassess if traffic forces it.
