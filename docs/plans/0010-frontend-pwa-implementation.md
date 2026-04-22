# Implementation Plan — Next.js PWA Frontend (ADR 0002 + 0009 frontend scope)

**Status**: Ready to execute
**Date**: 2026-04-22
**Depends on**: All API plans (0001–0009) shipped
**Goal**: A buyer + seller PWA at `apps/web` using Next.js App Router that talks to the existing API via cookies. Bilingual (`/ar` default, `/en`) with true RTL via logical CSS. Buyer can browse, add to cart, check out. Seller can subscribe, list products, ship orders. Installable as a PWA.

---

## Definition of done

- `pnpm --filter '@souqnazr/web' dev` serves a working UI at `http://localhost:3001`.
- Unauthenticated user can: see home page (AR default, toggle EN), browse products, add to cart as guest, register, continue checkout with COD, land on a confirmation page.
- Seller can: subscribe to a tier, create a product, list their products, see their orders, mark an order ready-to-ship.
- Locale toggle persists the preference when signed in and swaps `<html dir>` + `lang`.
- PWA installable: `manifest.webmanifest` + a basic service worker for offline shell.
- No direct DB access from the frontend — every call goes through the API with cookie credentials forwarded in SSR.

---

## Milestones

| #   | Milestone                                                                                                           | Gates next? |
| --- | ------------------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Scaffold `apps/web`: Next 15 App Router, TypeScript, Tailwind 3 with logical-property utilities, ESLint inheritance | Yes         |
| M2  | API client helper (`apiFetch`) that forwards cookies in RSC and sets them in Route Handlers                         | Yes         |
| M3  | Locale routing: `[locale]` segment, root layout sets `dir`/`lang`, middleware redirects `/` → `/ar`                 | Yes         |
| M4  | Shared UI: header with locale toggle, cart link, principal state, footer                                            | Yes         |
| M5  | Buyer pages: home (featured products), listing, detail with similar/FBT, cart, checkout, order confirmation         | Yes         |
| M6  | Auth pages: register, login, logout action, `/me` profile                                                           | Yes         |
| M7  | Seller pages: subscribe, create product, products list, orders list with ready-to-ship action                       | Yes         |
| M8  | PWA: manifest, service worker (network-first for API, cache-first for shell), install metadata                      | Yes         |
| M9  | Root tsconfig workspace alignment + lint/format integration                                                         | Yes         |

---

## Notes

- **Server components first**, client components only for forms and interactive bits.
- **Tailwind** with `logical` utilities (custom plugin aliases `ms-`, `me-`, `ps-`, `pe-` → `margin-inline-start` etc.). No `margin-left` / `right` in the codebase.
- **API calls**: in server components use `cookies()` from `next/headers` to read the inbound cookies and forward them via `Cookie` header. In Route Handlers (form actions) re-issue `Set-Cookie` headers from the API response.
- **Routing**: pages live under `app/[locale]/...`. Middleware negotiates locale only on the root segment.
- **Guest cart**: the API issues `sq_guest` cookies automatically on first hit; the frontend just has to forward them.
- **No server functions magic** — keep it to Route Handlers + `<form action>` to the same route. This stays simple and predictable.
- **Styling**: minimal, readable, no component library. Raw Tailwind.
- **Ports**: frontend on 3001, API on 3000. Env: `NEXT_PUBLIC_API_URL=http://localhost:3000`.
  EOF
