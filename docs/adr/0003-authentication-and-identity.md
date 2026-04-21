# 0003 — Authentication & Identity

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- Guest checkout is the primary buyer flow.
- Social OAuth (Google, Apple, Facebook) is the default sign-in.
- Email + password is a fallback for sellers and admins.
- Four roles: buyer, seller, moderator, admin.
- Egypt PDP (Law 151/2020) — consent capture, data export, deletion.
- Hexagonal (ADR 0001): identity providers and session store must live behind ports.

---

## Decision

- **Session model**: stateless JWT access tokens (15 min) + rotating refresh tokens (7 days) stored server-side (Redis) for revocation. HttpOnly, Secure, SameSite=Lax cookies. No localStorage tokens.
- **Guest sessions**: opaque UUID in an HttpOnly cookie. No account, no PII. Used to own a server-side cart, wishlist, and viewed-products history. On sign-in, the guest session is **merged** into the user account (cart items deduplicated, wishlist union, view history appended).
- **Social OAuth** via `IdentityProvider` port. Adapters: Google, Apple, Facebook. OAuth handshake happens on the API (Authorization Code + PKCE); frontend never touches provider SDKs.
- **Email/password** for sellers and admins. Argon2id for hashing. Optional TOTP 2FA for admins (not Phase 1 must-have, but schema-ready).
- **Role model**: single primary role per user at a time (`buyer | seller | moderator | admin`). A user can upgrade from buyer to seller by completing seller signup — this adds a seller profile to the same user but keeps the buyer role available. Represented as a set of `grants` with one primary.
- **Authorization**: role claim inside JWT. Fine-grained actions checked in application services (e.g. a seller can only edit their own products). Policy objects per context, not decorators scattered everywhere.
- **Guest → account conversion**: on first sign-in or account creation, any data tied to the guest cookie id is re-keyed to the user id in a single transaction, then the cookie is rotated.
- **Password reset** via signed, single-use, short-TTL token sent over email. Rate-limited.
- **Account deletion / export** (PDPL Law 151/2020): self-service data export and account-deletion request that triggers a 30-day purge workflow. Hard-delete PII, retain order records with a pseudonymized user reference for bookkeeping.

---

## Architecture Overview

### Ports

- `IdentityProvider` — `startAuthorize(returnUrl) → redirect`, `completeAuthorize(code) → { providerId, externalId, email?, name? }`.
- `SessionStore` — issue, rotate, revoke refresh tokens.
- `UserRepository`, `SellerProfileRepository`, `GuestSessionRepository`.
- `PasswordHasher`, `TokenSigner` (JWT), `Clock`.

### Adapters

- `GoogleIdentityAdapter`, `AppleIdentityAdapter`, `FacebookIdentityAdapter`.
- `RedisSessionStore`.
- `PostgresUserRepository`, etc.

### Flows

**Social sign-in**

```
web → GET /auth/{provider}/start
  → API issues state + PKCE, redirects to provider
provider → redirect back to /auth/{provider}/callback?code=...
  → API: IdentityProvider.completeAuthorize(code)
  → UserService.upsertBySocial(providerId, externalId, email?)
  → merge guest session if present
  → issue access + refresh tokens (cookies)
  → redirect to return URL
```

**Email/password (seller, admin)**

```
POST /auth/password/login  { email, password }
  → verify hash
  → issue tokens
```

**Refresh**

```
POST /auth/refresh  (refresh cookie)
  → rotate refresh, new access, new refresh
  → invalidate old refresh in Redis
```

**Guest merge**

```
on sign-in success:
  if guest cookie present:
    tx:
      move cart items, wishlist, view history from guest_id → user_id
      mark guest session consumed
    rotate guest cookie to a fresh authenticated session
```

---

## Alternatives Considered

| Alternative                        | Pros                                             | Cons                                                                                                               | Why Not                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth0 / Clerk / Supabase Auth      | Fast to set up, MFA, social providers out of box | Vendor lock-in for the most identity-sensitive path; extra cost per MAU; harder to customize guest-session merging | For a marketplace with guest-first flow and four roles + merging, a hosted auth product adds friction we'd have to fight. We'd still need server-side user + seller profile anyway. |
| Full session cookies only (no JWT) | Simpler, easy revocation                         | Harder to scale horizontally; API clients want bearer tokens                                                       | Keep access JWTs for API, refresh in Redis                                                                                                                                          |
| Magic links only                   | Passwordless simplicity                          | Poor fit for sellers and admins logging in repeatedly on desktop                                                   | Keep as optional, not primary                                                                                                                                                       |
| OAuth on the frontend (implicit)   | Easier initial wiring                            | Tokens leak to the browser, worse CSRF story                                                                       | Backend-led Auth Code + PKCE is standard                                                                                                                                            |
| Multi-role per user (not primary)  | Flexible                                         | UX confusion ("am I shopping or selling right now?")                                                               | One primary role at a time, seller profile attached to buyer account                                                                                                                |

---

## Consequences

### Positive

- Guest-first is real, not a hack.
- Providers are swappable (one port).
- Revocation works (refresh in Redis).
- Role explosion is avoided.

### Negative

- More moving parts than a hosted auth product.
- Guest merge logic is a subtle correctness target (must be transactional and idempotent).

### Risks

- Session fixation on guest → user merge. Mitigation: always rotate the cookie after merge.
- Apple Sign-In has annoyances (hidden email relay, one-time name on first login). Mitigation: store whatever Apple gives us on first login and never expect it again.
- Token replay. Mitigation: rotating refresh with single-use enforcement.

---

## Implementation Plan

1. Schema: `users`, `identities` (provider, external_id, user_id), `seller_profiles`, `sessions`, `guest_sessions`.
2. Ports and Redis-backed session store.
3. Google adapter first (biggest coverage), then Apple, then Facebook.
4. Email/password for seller/admin.
5. Guest session middleware on every request.
6. Guest → user merge on sign-in.
7. Password reset, rate-limit middleware.
8. Account deletion + data export endpoints.

---

## Open Questions

- [ ] Phone OTP sign-in — common in Egypt; add in Phase 2 via a new `IdentityProvider` adapter? Leaning yes post-MVP.
- [ ] Where does Apple-relayed email get surfaced to sellers trying to contact a buyer? Probably never — buyer contact goes through platform messaging.
- [ ] Should admin 2FA be required (not optional) at launch? Leaning required.
