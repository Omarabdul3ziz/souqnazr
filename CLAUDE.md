# CLAUDE.md

Guidance for Claude Code (claude.ai/code) when working in this repository.

## Project overview

souqnazr.at is a bilingual (AR/EN, RTL-first) eyewear marketplace for Egypt. Two
apps share a pnpm workspace:

- `apps/api` — NestJS + Prisma + Postgres + Redis. Hexagonal architecture with
  explicit ports and adapters. Every bounded context (Identity, Catalog, Orders,
  Payments, Shipping, Notifications, Recommendations, Monetization) lives under
  `src/domain/<context>` and `src/application/<context>`; infrastructure sits in
  `src/adapters/in` and `src/adapters/out`.
- `apps/web` — Next.js 15 App Router PWA. Server components forward cookies to
  the API; client components handle interactive forms. `/ar` default, `/en`
  alternate, true RTL via logical CSS properties.

Docs live under `docs/`:

- `docs/prd/` — product requirements
- `docs/adr/` — architecture decision records (0001 hexagonal, 0002 stack, 0003
  auth, 0004 payments, 0005 shipping, 0006 notifications, 0007 recommendations,
  0008 monetization, 0009 localization)
- `docs/plans/` — implementation plans per ADR; each plan was shipped
  commit-by-commit with integration coverage

## Working rules

### Architecture

- **Never leak framework or infrastructure into the domain.**
  `dependency-cruiser` enforces:
  - `apps/api/src/domain/**` cannot import `@nestjs/*`, `@prisma/*`, or
    `adapters/**`
  - `apps/api/src/application/**` cannot import `@prisma/*` or `adapters/**`
  - No circular dependencies anywhere

  Run `pnpm depcruise` before committing; CI fails on violations.

- New bounded contexts follow the same layout: `domain/<name>/`,
  `application/<name>/` (with `ports/`, `use-cases/`, `tokens.ts`,
  `__testing__/` fakes), and an adapters pair in `adapters/out/<name>/`.
- Register a Symbol DI token for every port; adapters are bound in the relevant
  composition module under `src/composition/`.

### DI quirks

`tsx` / esbuild don't emit `design:paramtypes` reliably, so class-typed
constructor params need **explicit `@Inject(Class)`** decorators. Ports already
use `@Inject(TOKEN)`. When adding a new injection site, use `@Inject` — do not
rely on reflection.

### Tests

- Unit tests (`pnpm --filter '@souqnazr/api' test`) run against pure domain +
  in-memory fakes. No DB, no HTTP.
- Integration tests (`pnpm --filter '@souqnazr/api' test:integration`) boot the
  real AppModule against Postgres + Redis containers.
  `test/integration/setup.ts` truncates tables and resets feature-flag defaults
  between tests. New feature flags belong in that reset block.
- Add at least one integration test per new endpoint or subscriber.

### Migrations

- `pnpm --filter '@souqnazr/api' exec prisma migrate dev --name <slug>` for any
  schema change. Commit the generated migration folder along with the schema
  edit. Don't edit applied migration SQL after the fact.
- Seed-data SQL (tiers, feature flags, shipping-fee rules, commission rule) is
  run via `docker exec` (see the README quickstart); when the containers are
  recreated, the named volumes preserve it.

### Frontend

- **Logical CSS only**: use the `ms-*`, `me-*`, `ps-*`, `pe-*`,
  `text-start/end` utilities registered in `tailwind.config.ts`. No
  `margin-left` or `margin-right`, no `text-left/right`. RTL in Arabic is
  non-negotiable.
- Translations live in `apps/web/src/lib/locale.ts` keyed by strings like
  `home.title`. Add both `AR` and `EN` entries when you add a key.
- **Server components read through `apiFetch`**. It forwards cookies so the API
  sees the right principal. Mutating actions go through `/[locale]/api/*` route
  handlers, which also forward `Set-Cookie` back to the browser.
- No direct DB access from the frontend — everything goes through the API.

### Monetization gates

`subscription_enabled` is on by default; new product creation requires an
active seller subscription. Tests that create products via the HTTP endpoint
must subscribe to a tier first (see `apps/api/test/integration/auth.spec.ts`).
Tests that seed products directly via Prisma bypass the gate.

### Commits

Follow the existing conventional-commit style per plan. Reference the plan in
the body when relevant. Never commit `.env`, secrets, or anything under
`docker/.data/`.

## Common commands

```bash
# Bring up infra
docker compose -f docker/docker-compose.dev.yml up -d

# API
pnpm --filter '@souqnazr/api' dev                   # http://localhost:3000 (+ /docs)
pnpm --filter '@souqnazr/api' test                  # unit
pnpm --filter '@souqnazr/api' test:integration      # integration
pnpm --filter '@souqnazr/api' exec prisma migrate dev --name <slug>

# Web
pnpm --filter '@souqnazr/web' dev                   # http://localhost:3001
pnpm --filter '@souqnazr/web' typecheck

# Whole repo
pnpm typecheck && pnpm lint && pnpm format:check && pnpm depcruise && pnpm test
```
