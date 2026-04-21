# Implementation Plan — ADR 0003 (Authentication & Identity)

**Status**: Ready to execute
**Date**: 2026-04-21
**Depends on**: ADR 0001 (hexagonal), ADR 0002 (stack), Plan 0001 (hexagonal scaffold — shipped)
**Goal**: Stand up the Identity bounded context end-to-end: guest sessions, social OAuth (Google first), email/password for sellers/admins, role-based authorization, and guest→user merge. All behind ports so providers and session stores are swappable.

The prior plan proved the hexagonal pattern with Catalog. This plan applies the same template to a much richer context: multiple driving surfaces (HTTP, OAuth callback), multiple driven ports (`IdentityProvider`, `SessionStore`, `PasswordHasher`, `TokenSigner`), and real security constraints.

---

## Definition of done

- A buyer can sign in with Google from the API and land back with access + refresh cookies set.
- A seller can sign up and sign in with email + password.
- A guest session cookie is issued automatically on any unauthenticated request that needs one and is merged into the user account on sign-in.
- `/auth/me` returns the current principal (guest or authenticated user with role).
- `/auth/refresh` rotates the refresh token atomically; reusing an old refresh token revokes the family.
- Role-based guard blocks a buyer from calling a seller-only endpoint with a stable `403`.
- Self-service data export (`GET /me/export`) and account deletion request (`DELETE /me`) endpoints exist.
- Zero `@nestjs/*` imports in `domain/identity`, zero `@prisma/*` imports in `application/identity`, enforced by the existing dep-cruiser rules.
- Unit tests for domain and application layers; integration tests for HTTP + Postgres + Redis.
- All secrets live in env; nothing hardcoded.

---

## Milestones

| #   | Milestone                                                               | Gates next? |
| --- | ----------------------------------------------------------------------- | ----------- |
| M1  | Redis infra wiring (client, health, graceful shutdown)                  | Yes         |
| M2  | Identity domain: User, Identity, Session, GuestSession, Role, events    | Yes         |
| M3  | Identity application: ports + use cases (register, sign-in, refresh, …) | Yes         |
| M4  | Password hashing (Argon2id) + JWT signer adapters                       | Yes         |
| M5  | Prisma migration for identity tables + Postgres adapters                | Yes         |
| M6  | Redis-backed SessionStore and GuestSessionStore adapters                | Yes         |
| M7  | Guest session middleware + cookie plumbing + CSRF double-submit         | Yes         |
| M8  | Email/password endpoints (register + login) for sellers/admins          | Yes         |
| M9  | Google OAuth 2.0 + PKCE adapter + `/auth/google/{start,callback}`       | Yes         |
| M10 | Guest → user merge on sign-in (transactional, idempotent)               | Yes         |
| M11 | Role guard, `/auth/me`, `/auth/logout`, rate limiting on auth endpoints | Yes         |
| M12 | PDPL endpoints: `GET /me/export`, `DELETE /me` (30-day purge workflow)  | Yes         |
| M13 | Integration tests end-to-end (supertest + real Postgres + real Redis)   | Yes         |
| M14 | Wire into existing routes: protect `POST /products` with seller role    | No (demo)   |

M14 demonstrates authorization against the Catalog context but is explicitly narrow — real seller onboarding, KYC gating, and moderator approval are their own plans.

---

## Prerequisites

- Plan 0001 shipped (it is).
- Google Cloud OAuth client (test credentials) — or we stub the `IdentityProvider` port with a fake for dev until real creds are provisioned.
- `.env` additions (example values committed to `.env.example`):
  - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — 32-byte random
  - `JWT_ACCESS_TTL=900` (seconds), `JWT_REFRESH_TTL=604800`
  - `COOKIE_DOMAIN`, `COOKIE_SECURE=true` (dev can be false)
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
  - `CSRF_SECRET`
  - `ARGON2_MEMORY_KIB=65536`, `ARGON2_ITERATIONS=3`, `ARGON2_PARALLELISM=1`

---

## M1 — Redis client infra

**Output**: `RedisClient` provider available via DI, used by downstream adapters.

Steps:

1. Add `ioredis` to `apps/api`.
2. `adapters/out/redis/redis.client.ts` — creates the client from `REDIS_URL`, wires `OnModuleInit` (ping) and `OnModuleDestroy` (quit).
3. Register in `InfrastructureModule`. Export by `REDIS_CLIENT` symbol token and by class.
4. `GET /health` enriched: report `{ db: 'up', redis: 'up' }`.

**Success**: `/health` returns both subsystems up; kill the Redis container and it returns `redis: 'down'` with a `503`.

---

## M2 — Identity domain

**Output**: `domain/identity/` with pure types and invariants, unit-tested.

Aggregates and value objects:

- `UserId`, `SellerProfileId` — UUID VOs.
- `Email` — validates RFC-ish shape, lowercases for storage key.
- `Role` = `'buyer' | 'seller' | 'moderator' | 'admin'`.
- `User` aggregate: id, primaryEmail (optional for social-only accounts), primaryRole, createdAt, deletedAt.
  - Mutators: `linkIdentity`, `unlinkIdentity`, `upgradeToSeller`, `markForDeletion`, `purge`.
  - Invariants: at least one `Identity` must exist; email is unique; role transitions gated (buyer→seller allowed, any→admin forbidden via this aggregate — admins are provisioned differently).
- `Identity` entity (child of User): `provider` (`password | google | apple | facebook`), `externalId`, `emailAtLink?`.
- `PasswordCredential` VO: opaque hash string + algorithm tag. Domain never sees the plaintext.
- `SellerProfile` aggregate: id, userId, storeName, storeSlug, status (`active | suspended`), createdAt.

Domain events:

- `UserRegistered`, `IdentityLinked`, `UserUpgradedToSeller`, `UserMarkedForDeletion`, `UserPurged`.

Tests: invariants for email format, role transitions, identity uniqueness per provider+externalId, idempotent deletion marking.

---

## M3 — Identity application

**Output**: `application/identity/` with use cases and ports.

Ports (owned by application):

- `UserRepository`, `SellerProfileRepository`
- `IdentityProvider` (OAuth) — `startAuthorize(returnUrl): { redirectUrl, state, pkceVerifier }` and `completeAuthorize({ code, pkceVerifier }): ExternalIdentity`
- `SessionStore` — `issue({ userId }): SessionPair`, `rotate(oldRefreshToken): SessionPair`, `revoke(refreshToken)`, `revokeFamily(userId)`
- `GuestSessionStore` — `issue(): guestId`, `get(guestId): GuestSnapshot | null`, `markConsumed(guestId)`
- `PasswordHasher` — `hash(plaintext): Promise<PasswordCredential>`, `verify(plaintext, credential): Promise<boolean>`
- `TokenSigner` — encapsulated inside `SessionStore` (implementation detail). Exposed only if other contexts need to verify tokens.

Use cases:

- `RegisterWithEmail` (seller/admin flow)
- `SignInWithEmail`
- `StartSocialSignIn` / `CompleteSocialSignIn`
- `RefreshSession`
- `SignOut`
- `MergeGuestSession` (called internally by the two sign-in flows)
- `UpgradeToSeller`
- `RequestAccountDeletion` / `ExportMyData` (PDPL)

Tests: each use case with in-memory fakes for every port. Security-critical cases covered: wrong password, replayed refresh token, already-consumed guest, duplicate-email register.

---

## M4 — Cryptography adapters

**Output**: `PasswordHasher` and `SessionStore` implementations.

- `Argon2PasswordHasher` using `@node-rs/argon2` (pre-built, fast, no native toolchain required). Parameters read from config.
- `JwtTokenSigner` using `jose` (not `jsonwebtoken` — `jose` has better types, native EdDSA support).
  - Access token: HS256 short-lived, no session id needed for verification (stateless).
  - Refresh token: opaque random 32 bytes, stored in Redis keyed by hash; never a JWT.
- `RedisSessionStore` holds refresh tokens with `(userId, familyId, expiresAt)` value; rotation swaps atomically with `LUA WATCH/MULTI` to prevent replay.
- Refresh token families: a reused old token invalidates the entire family (defense against theft).

**Success**: unit tests simulate replay-attack detection; verify rotation invariants.

---

## M5 — Prisma schema for identity

**Output**: new migration adding identity tables.

Tables:

- `users`: id (uuid), primary_email (nullable, citext-equivalent), primary_role, deleted_at (nullable), created_at, updated_at.
- `identities`: id, user_id, provider, external_id, email_at_link (nullable), created_at; unique on `(provider, external_id)`.
- `password_credentials`: user_id (pk), algo, hash, updated_at.
- `seller_profiles`: id, user_id, store_name, store_slug (unique), status, created_at.
- `account_deletion_requests`: user_id (pk), requested_at, purge_after (requested_at + 30d), status.

Indexes: `users(primary_email) WHERE deleted_at IS NULL`, `identities(user_id)`.

Mappers and Postgres repos mirror the Catalog pattern.

---

## M6 — Session + guest-session Redis stores

**Output**: both stores implemented behind their ports.

- `RedisSessionStore`: keys `session:refresh:{tokenHash}` → `{ userId, familyId, exp }`, `session:family:{familyId}` → set of live tokens. TTL matches `JWT_REFRESH_TTL`.
- `RedisGuestSessionStore`: keys `guest:{id}` → `{ createdAt, consumed: false }`, TTL 30 days.
- Dedicated Lua script for rotation:
  1. check token exists and is current
  2. rotate → issue new, mark old consumed
  3. if old was already consumed → `revokeFamily` and fail

---

## M7 — Cookie + guest-session middleware

**Output**: every request carries a resolved `Principal`.

- Cookie parsing via `cookie-parser`. Cookies: `sq_access`, `sq_refresh`, `sq_guest`.
- Attributes: `HttpOnly; Secure (env-driven); SameSite=Lax; Path=/; Domain=<env>`.
- Global middleware resolves in order: verify access JWT → fall back to refresh flow hint for 401s → else issue/resume guest cookie.
- Attach `req.principal: { kind: 'user' | 'guest', id, role? }`.
- CSRF double-submit cookie for mutating requests from browsers (skip for server-to-server and webhooks — those have their own auth).

---

## M8 — Email + password endpoints

**Output**: `POST /auth/register`, `POST /auth/login`.

- Register body: `{ email, password, intendedRole: 'seller' | 'admin-invite' }`. Admins invite-only in v1 (invite token required for admin registration).
- Login body: `{ email, password }`.
- Response sets `sq_access` + `sq_refresh` cookies and returns `{ user: { id, role } }` — no tokens in body.
- Rate limit: 5 attempts / 15 min / IP, 10 / hour / email.

---

## M9 — Google OAuth adapter

**Output**: `GET /auth/google/start`, `GET /auth/google/callback`.

- `GoogleIdentityProvider` adapter uses Google's OIDC discovery doc to fetch keys; validates ID token with `jose`.
- State parameter signed with `CSRF_SECRET`; PKCE verifier stored in Redis keyed by state (TTL 10 min).
- Upsert-by-social: if `(provider=google, externalId)` exists → sign in; else if an account with the Google email exists → link identity; else create new User with role `buyer`.
- After sign-in: merge guest (M10) and redirect to the stored returnUrl.

**Fallback for dev**: `DevIdentityProvider` activated when `NODE_ENV=development` and Google creds absent — accepts a mocked `code` and returns a deterministic external identity. Keeps local dev unblocked.

---

## M10 — Guest → user merge

**Output**: sign-in atomically attaches guest-owned data to the user.

- Pure domain function in `application/identity/use-cases/merge-guest-session.ts`:
  ```ts
  input:  { guestId, userId }
  output: void
  effects:
    - for each context with guest-addressable data (Catalog events, Cart once it exists, Wishlist once it exists):
        repository.reassignOwner(guestId, userId)
    - GuestSessionStore.markConsumed(guestId)
  ```
- In v1 only `product_events` (from Catalog) has guest-owned data. Interface `GuestDataOwner` with `reassignOwner(guestId, userId, tx)` method — Catalog implements it, future contexts will too.
- All steps run inside one Prisma transaction plus the Redis mark-consumed call afterward. If the transaction commits but the Redis call fails, next sign-in's merge is a no-op because the DB was already reassigned — idempotent.
- Cookie rotation: after merge, replace `sq_guest` with a fresh guest id set to empty (so the authenticated session has a clean slate if the user signs out).

---

## M11 — Authorization

**Output**: role guard, `/auth/me`, `/auth/logout`.

- `RolesGuard` Nest guard reads `req.principal` and a `@Roles('seller', 'admin')` decorator to allow/deny.
- Fine-grained policy objects live per context — the guard only covers the coarse role check.
- `GET /auth/me` returns principal + basic user info.
- `POST /auth/logout` revokes the current refresh token and clears cookies. Does not revoke the family — only this device.

---

## M12 — PDPL endpoints (Egypt Law 151/2020)

**Output**: `GET /me/export`, `DELETE /me`.

- `GET /me/export` streams a JSON document with: user profile, linked identities (without externalIds of deleted accounts), orders (when that context lands — for now return empty list), product views, wishlist.
- `DELETE /me` creates an `AccountDeletionRequest` row with `purge_after = now + 30 days`. Immediate effects: soft-delete (`deleted_at = now`), revoke all sessions, invalidate identities. A scheduled job (out of scope here; stub it with a CLI command `api-cli purge-deleted`) hard-deletes PII after the grace window.
- Sellers with active orders cannot delete until orders complete — returns `409` with the count of blocking orders.

---

## M13 — Integration tests

**Output**: real Postgres + real Redis tests that exercise end-to-end flows.

- Supertest against a Nest `TestingModule` with real Prisma + real Redis connections (reuse the Docker Compose services).
- Fixtures per test: `beforeEach` truncates identity tables and flushes only the test's Redis keyspace prefix.
- Coverage:
  - guest → login → merge: assert the guest's `product_events` rows are re-keyed to the user.
  - refresh rotation: call `/auth/refresh` twice with the same token; expect `401` and full-family revocation.
  - wrong password rate limit: 6th bad attempt gets `429`.
  - Google OAuth happy path via `DevIdentityProvider`.

---

## M14 — Apply guard to Catalog

**Output**: `POST /products` requires seller role; `GET /products/:id` stays public.

- Add `@UseGuards(AuthGuard, RolesGuard)` + `@Roles('seller')` to the create endpoint.
- Use-case already accepts `sellerId` — update the HTTP adapter to read it from `req.principal` instead of request body; reject body-supplied `sellerId` with `400`.

This is a minimum demonstration. Full seller onboarding (store profile creation, moderator first-listing gate) is covered in a later plan.

---

## Work ordering

Recommended commit sequence:

1. `feat(infra): redis client + health reporting`
2. `feat(identity): domain layer (user, identity, session, role)`
3. `feat(identity): application layer — ports, use cases, fakes`
4. `feat(identity): argon2 + jose + redis session store adapters`
5. `feat(identity): prisma schema + postgres repositories`
6. `feat(identity): cookie + guest-session middleware`
7. `feat(identity): email/password register + login endpoints`
8. `feat(identity): google oauth + dev fallback provider`
9. `feat(identity): guest-to-user merge with transactional reassign`
10. `feat(identity): roles guard + /auth/me + /auth/logout`
11. `feat(identity): pdpl export and soft-delete endpoints`
12. `test(identity): integration tests against real postgres and redis`
13. `feat(catalog): enforce seller role on product creation`

Each commit should independently typecheck, lint, and pass its own tests. Integration tests gate the final ci step.

---

## Risks and mitigations

| Risk                                                | Mitigation                                                                                                                         |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Refresh-token replay compromise                     | Families + Lua-atomic rotation + family revocation on reuse detection                                                              |
| Cookie CSRF on same-site requests                   | SameSite=Lax by default; double-submit cookie for cross-site mutating flows                                                        |
| Apple Sign-In email relay bites later               | Not in v1 (Google first); when added, store what Apple gives once and never depend on subsequent responses to include email/name   |
| pnpm-resolved Node packages break dep-cruiser rules | Existing rules match on `/@nestjs/` substring — same strategy extends to new packages                                              |
| Guest merge partial failure                         | Single Prisma transaction plus idempotent Redis mark-consumed; verified by integration test                                        |
| Env-missing OAuth creds block local dev             | `DevIdentityProvider` auto-activates in development; composition root picks the right adapter via `FeatureFlags` / `ConfigService` |
| Rate-limit state stored where                       | Redis (reuse existing client); sliding-window counter keyed by IP and email                                                        |

---

## Non-goals (to be honest about scope)

- **Apple + Facebook OAuth** — plan is structured so adding them later is a single adapter plus one config block, not a rewrite.
- **Phone OTP sign-in** — Phase 2 per ADR 0003 open questions.
- **Admin 2FA** — schema-ready (identity row for `totp`), implementation later.
- **Password reset** — flows out through Notifications (ADR 0006) which has its own plan; stub the endpoint as a 501 for now.
- **Seller onboarding / KYC** — own plan (after the notification adapter lands so we can email decisions).
- **Moderator / admin role provisioning flows** — admins are env-seeded for now; invites added when the admin dashboard work starts.

---

## Open questions (before M1 starts)

- [ ] Are we OK with `@node-rs/argon2` (native, pre-built) vs pure-JS fallback? Default: yes, it ships binaries for common targets and CI.
- [ ] Are we OK mixing symmetric-key JWT (HS256) with opaque refresh tokens for v1? Default: yes. Switch to EdDSA + JWKS when we split services.
- [ ] Should `/auth/me` include the user's linked identity providers, or only the principal minimum? Default: minimum now, add providers when the settings UI needs them.
- [ ] Do we support multiple concurrent sessions per user? Default: yes, each sign-in opens a new family.
      EOF
