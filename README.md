# souqnazr.at

Eyewear marketplace for Egypt — bilingual (AR/EN, RTL-first), hexagonal
architecture, NestJS API + Next.js PWA.

## What's in the box

| Surface | Path                         | Stack                                                     |
| ------- | ---------------------------- | --------------------------------------------------------- |
| API     | `apps/api`                   | NestJS 10, Prisma 6, Postgres 16, Redis 7, jose, argon2id |
| Web     | `apps/web`                   | Next 15 App Router, React 19, Tailwind 3, logical CSS     |
| Infra   | `docker/`                    | Postgres + Redis via `docker compose`                     |
| Docs    | `docs/prd`, `/adr`, `/plans` | Product requirements, 9 ADRs, 10 implementation plans     |

## Features (MVP)

- **Buyer**: browse active products, guest cart, COD or online (stub) checkout,
  locale toggle between Arabic (RTL) and English, PDPL export / account
  deletion, receive localized email/SMS/WhatsApp notifications (logged in dev).
- **Seller**: self-serve signup, subscribe to a tier (starter / growth / pro),
  list products (subscription-gated), view own orders, mark ready-to-ship and
  drive a stub-Bosta flow to delivered.
- **Platform**: tiered subscription + scaffolded commission ledger + promoted
  listings behind feature flags, content-based product recommendations,
  frequently-bought-together SQL, transactional notification outbox.

Architectural guarantees, enforced in CI:

- Hexagonal: no `@nestjs/*` / `@prisma/*` / adapter imports inside `domain/` or
  `application/` (verified by `dependency-cruiser`, **189 modules / 721 deps /
  0 violations**).
- Bilingual: locale resolution middleware + per-recipient outbox locale + AR
  error messages + Intl formatters.
- Swappable providers (one-adapter-change-away): **Stripe / Paymob** (today a
  `StubOnlineGateway`), **Bosta** (today a `BostaStubCarrier`), **Google OAuth**
  (today `DevIdentityProvider`), **SES / SMSMisr / Meta WhatsApp Cloud**
  (today `LogEmailChannel` / `LogSmsChannel` / `LogWhatsappChannel`).

## Quickstart

### Prerequisites

- Node 20 LTS (or any version with `corepack`)
- pnpm 9 (`corepack prepare pnpm@9.15.9 --activate`)
- Docker + Docker Compose

### First-time setup

```bash
# 1. Install workspace deps
pnpm install

# 2. Boot Postgres + Redis
docker compose -f docker/docker-compose.dev.yml up -d

# 3. Copy env and fill any optional creds (Google OAuth is auto-stubbed if empty)
cp .env.example .env

# 4. Apply migrations
pnpm --filter '@souqnazr/api' exec prisma migrate deploy

# 5. Seed monetization + shipping rules (one-time, persists in the named volume)
docker exec souqnazr-postgres psql -U souqnazr -d souqnazr_dev <<'SQL'
INSERT INTO feature_flags (key, enabled, "updatedAt") VALUES
  ('subscription_enabled', true, NOW()),
  ('commission_enabled', false, NOW()),
  ('promoted_listings_enabled', false, NOW())
ON CONFLICT (key) DO NOTHING;

INSERT INTO subscription_tiers (id, name, "priceMinor", limits, "updatedAt") VALUES
  (gen_random_uuid(), 'starter', 9900, '{"maxActiveProducts": 25,  "storefrontBranding": false}'::jsonb, NOW()),
  (gen_random_uuid(), 'growth',  29900,'{"maxActiveProducts": 200, "storefrontBranding": true}'::jsonb, NOW()),
  (gen_random_uuid(), 'pro',     99900,'{"maxActiveProducts": null,"storefrontBranding": true}'::jsonb, NOW())
ON CONFLICT (name) DO NOTHING;

INSERT INTO commission_rules (id, scope, "rateBasisPoints") VALUES
  (gen_random_uuid(), 'platform', 500)
ON CONFLICT DO NOTHING;

INSERT INTO shipping_fee_rules (governorate, "weightBandKg", "feeMinor", "updatedAt") VALUES
  ('Cairo',      '0-1', 5000,  NOW()),
  ('Cairo',      '1-3', 7500,  NOW()),
  ('Cairo',      '3+',  10000, NOW()),
  ('Giza',       '0-1', 5000,  NOW()),
  ('Giza',       '1-3', 7500,  NOW()),
  ('Giza',       '3+',  10000, NOW()),
  ('Alexandria', '0-1', 7500,  NOW()),
  ('Alexandria', '1-3', 10000, NOW()),
  ('Alexandria', '3+',  12500, NOW()),
  ('default',    '0-1', 10000, NOW()),
  ('default',    '1-3', 12500, NOW()),
  ('default',    '3+',  15000, NOW())
ON CONFLICT DO NOTHING;
SQL
```

### Run dev

```bash
# Terminal 1 — API
pnpm --filter '@souqnazr/api' dev
# → http://localhost:3000 (Swagger at /docs)

# Terminal 2 — Web
pnpm --filter '@souqnazr/web' dev
# → http://localhost:3001 (redirects / → /ar)
```

### End-to-end smoke test

```bash
# 1. Register a seller
curl -s -c /tmp/jar -X POST http://localhost:3001/ar/api/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"seller@shop.eg","password":"supersecret1234"}'

# 2. Pick a tier and subscribe
TIER_ID=$(curl -s http://localhost:3000/subscription-tiers | jq -r '.items[0].id')
curl -s -b /tmp/jar -X POST http://localhost:3001/ar/api/seller/subscription \
  -H 'content-type: application/json' -d "{\"tierId\":\"$TIER_ID\"}"

# 3. Create a product
curl -s -b /tmp/jar -X POST http://localhost:3001/ar/api/seller/products \
  -H 'content-type: application/json' \
  -d '{"name":{"ar":"نظارة","en":"Sunglasses"},"description":{"ar":"وصف","en":"desc"},"frame":{"brand":"Ray-Ban","shape":"aviator","material":"metal","color":"gold","gender":"unisex"},"priceMinor":150000,"stock":5}'

# Newly created products enter `pending_moderation`. Either approve via Prisma
# (for dev) or wire your own moderator flow:
docker exec souqnazr-postgres psql -U souqnazr -d souqnazr_dev \
  -c "UPDATE products SET status='active' WHERE status='pending_moderation';"

# 4. Browse as a guest in a fresh cookie jar, checkout COD
rm -f /tmp/buyer
curl -s -c /tmp/buyer http://localhost:3001/ar/cart > /dev/null   # seed guest cookie
PID=$(curl -s http://localhost:3000/products | jq -r '.items[0].id')
curl -s -b /tmp/buyer -c /tmp/buyer -X POST http://localhost:3001/ar/api/cart/items \
  -H 'content-type: application/json' -d "{\"productId\":\"$PID\",\"quantity\":1}"
curl -s -b /tmp/buyer -c /tmp/buyer -X POST http://localhost:3001/ar/api/checkout \
  -H 'content-type: application/json' \
  -d '{"paymentMethod":"cod","shippingAddress":{"governorate":"Cairo"}}'
```

You should see an `orderId`, the notifications outbox fills (log channels write
to the API's stdout), and the seller can walk the order to delivered through
`POST /orders/:id/ready-to-ship` → `POST /webhooks/shipping/bosta-stub`.

## Testing

```bash
pnpm --filter '@souqnazr/api' test                 # 39 unit tests (no DB)
pnpm --filter '@souqnazr/api' test:integration     # 17 integration tests (Postgres + Redis)
pnpm depcruise                                     # hexagonal boundary check
pnpm typecheck && pnpm lint && pnpm format:check
```

## Repo layout

```
apps/
  api/                       NestJS API
    prisma/                  schema + migrations
    src/
      domain/<context>/      pure domain (no framework)
      application/<context>/ use cases, ports, in-memory fakes
      adapters/in/           http controllers, middleware, guards
      adapters/out/          postgres/redis/crypto/shipping/payments/...
      composition/           Nest modules that wire ports → adapters
      shared/                config, i18n formatters + error bundles
    test/integration/        supertest + real Postgres + real Redis
  web/                       Next.js App Router PWA
    src/
      app/[locale]/          locale-prefixed pages
      app/[locale]/api/      route handlers proxying the API
      components/            server + client components
      lib/                   apiFetch, locale messages, types
      middleware.ts          redirects / → /ar
    public/                  manifest.webmanifest, sw.js
docker/                      docker-compose.dev.yml
docs/
  prd/                       product requirements
  adr/                       architecture decisions (0001–0009)
  plans/                     implementation plans (0001–0010)
```

## Status

- All 9 ADRs planned, implemented, tested, and committed (plans 0001–0009).
- Frontend PWA (plan 0010) ships buyer + seller MVP end-to-end.
- External providers are stubbed in dev; real adapters slot in behind the same
  ports without touching domain or application code.

## License

Proprietary — all rights reserved. Re-licensing is a business decision that
hasn't been made yet.
