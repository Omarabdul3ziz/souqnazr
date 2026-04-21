# souqnazr.at — Product Requirements

**Status**: Draft
**Date**: 2026-04-20
**Author**: Omar Abdulaziz

---

## Problem Statement

Small and mid-size independent optical shops in Egypt do not have an easy way to sell online. Building and maintaining their own ecommerce site is too expensive and technical for them, and generic marketplaces (Amazon, Jumia, Noon) do not serve eyewear-specific needs — frame metadata, face-fit filters, prescription flows, or try-on experiences.

Buyers in Egypt looking for glasses face the opposite problem: fragmented inventory, inconsistent product information, no way to compare frames across shops, no try-on, and no personalized discovery.

souqnazr.at is a vertical marketplace that connects Egyptian eyewear merchants with buyers, starting with frames, sunglasses, and accessories, with a clear path toward prescription glasses, contact lenses, and AR try-on.

---

## Goals

- Give Egyptian optical shops a zero-build path to sell eyewear online through a shared marketplace.
- Give buyers a single destination to browse, discover, and purchase eyewear with rich product information and recommendations.
- Build on a hexagonal architecture so payment providers, shipping carriers, recommendation engines, and notification channels can be swapped without touching core domain logic.
- Ship a bilingual (Arabic / English) experience with first-class RTL support.
- Keep the revenue model flexible — every monetization mechanism (subscription, commission, promoted listings) must be independently toggleable.
- Lay groundwork in v1 for Phase 2 (prescription glasses, collaborative filtering, seller KYC, promoted listings) and Phase 3 (AR try-on, contact lenses, native apps) without requiring a rewrite.

### Non-Goals

- **International expansion in v1.** Egypt only, EGP only, Arabic + English only.
- **Installment payment providers** (Valu, Sympl, Contact) — not planned at all for now.
- **Prescription glasses, lens customization, PD measurement, optician review** — Phase 2.
- **Contact lenses** — Phase 3.
- **AR try-on** — Phase 3.
- **Native mobile apps** — deferred. PWA must be good enough on mobile.
- **Seller KYC, trade license verification** — Phase 2. v1 is self-serve with moderator gating on first listing.
- **Platform-operated logistics / pickup hubs** — we integrate with Bosta; no own fleet.
- **Platform-enforced return policy** — each seller defines their own.
- **In-house payment processing** — we integrate Stripe / Paymob; we do not store card data.
- **B2B / wholesale flows** — consumer marketplace only.
- **Auctions, bidding, negotiation** — fixed-price only.

---

## Personas

### Seller — "Independent Optical Shop Owner"

Small-to-mid eyewear retailer in Egypt. Runs one to a few physical stores. Wants online presence without hiring developers or paying for a custom site. Comfortable with a smartphone; not a power user. Needs onboarding in Arabic with minimal friction.

### Buyer — "Eyewear Shopper"

Egyptian consumer looking for frames or sunglasses. Browses casually, often on mobile, often in Arabic. Expects cash on delivery as an option, expects WhatsApp / SMS order updates, may not want to create an account just to buy.

### Moderator

Platform staff who approves new sellers' first listing, reviews reported listings, and handles disputes. Needs a focused dashboard, not a full admin console.

### Admin

Platform operator. Manages sellers, moderators, catalog taxonomy, feature flags (revenue toggles, payment providers, shipping adapters), and platform-wide settings.

---

## Requirements

### Must Have (v1 / MVP)

**Identity & accounts**

- [ ] Guest checkout as the primary buyer flow — no account required to purchase.
- [ ] Social OAuth (Google, Apple, Facebook) as default sign-in for buyers who do create accounts and for sellers.
- [ ] Email + password fallback for sellers and admins.
- [ ] Four roles: buyer, seller, moderator, admin.

**Seller experience**

- [ ] Self-serve seller signup. No KYC in v1. First listing per new seller requires moderator approval before going live.
- [ ] Seller storefront page (`/store/<seller-slug>`) — **simple**: store details (logo, banner, name, description, contact info, return policy) and a grid of that seller's products. No per-store categories, collections, or featured products in v1.
- [ ] Default product display shows seller name linking to the storefront — the storefront page is the secondary surface, not the primary product display.
- [ ] Product CRUD with eyewear-specific metadata (see Catalog below).
- [ ] Order management: view, accept, mark shipped, track, handle returns per the seller's own policy.
- [ ] Each seller defines their own return policy, shown on product pages.
- [ ] Seller analytics: views, add-to-carts, orders, revenue, top products.

**Catalog**

- [ ] Categories: frames, sunglasses, accessories (cases, cleaners, chains, etc.).
- [ ] Eyewear metadata per product: brand, model, frame shape, frame material, frame color, lens color, size (small/medium/large with bridge/temple/lens width), gender (men/women/unisex/kids), style, weight, country of origin, warranty.
- [ ] Multiple product images per listing. **No special format required in v1** — any normal product photos are accepted. A stricter image standard (for Phase 3 AR auto-generation) will be introduced later, not imposed on sellers now.
- [ ] Stock / inventory per product (seller-managed).
- [ ] Taxonomy managed by admins.

**Buyer experience**

- [ ] Browse and search with filters (brand, price, frame shape, material, color, gender, style, size).
- [ ] Product detail page with full metadata, seller info, reviews, shipping estimate, return policy.
- [ ] Wishlist / favorites (for logged-in users; guest wishlist persisted via local storage).
- [ ] Cart with persistence (local for guests, server-side for logged-in).
- [ ] Product comparison (side by side).
- [ ] Ratings and reviews for products and sellers — **verified purchase only** (buyer must have a completed order of that product / from that seller).
- [ ] Order tracking with status updates.

**Checkout & payments**

- [ ] Guest checkout end-to-end.
- [ ] Cash on delivery (COD).
- [ ] Online payment via Stripe and Paymob, each behind a toggle, at most one active at a time per platform configuration (admins can switch).
- [ ] Payment provider integration isolated behind a port/adapter so it can be replaced without touching checkout logic.
- [ ] Order confirmation to buyer and seller.

**Shipping**

- [ ] Bosta integration for shipping label creation, pickup request, and tracking.
- [ ] Shipping provider isolated behind a port/adapter so Bosta can be replaced or complemented.
- [ ] EGP-only pricing and shipping.

**Recommendations (v1)**

- [ ] "Similar products" — content-based, using eyewear metadata.
- [ ] "Frequently bought together" — co-occurrence in carts and purchases.
- [ ] Recently viewed.
- [ ] Recommendation engine isolated behind a port/adapter so the v1 content-based engine can be replaced by the Phase 2 collaborative-filtering engine without rewriting callers.

**Moderation & admin**

- [ ] Moderator dashboard: review first-listing submissions, review reported listings / reviews / sellers, view disputes.
- [ ] Admin dashboard: user management, seller management, taxonomy management, feature flags (subscription on/off, commission on/off, promoted listings on/off), payment provider selection, shipping provider selection.

**Notifications**

- [ ] Email for transactional events (order placed, paid, shipped, delivered, cancelled, refunded; seller new order; moderation decisions).
- [ ] SMS for order lifecycle (placed, shipped, out for delivery).
- [ ] WhatsApp for order lifecycle as a user-selectable preference.
- [ ] Notification channels isolated behind a port/adapter.

**Monetization (v1)**

- [ ] **Tiered** monthly seller subscription as the v1 active mechanism, with a feature flag to disable. Multiple tiers with different limits (e.g. product count, storefront customization, analytics depth) — exact tier definitions deferred to a business decision before launch.
- [ ] Commission-per-sale logic scaffolded but disabled by default — must be toggleable without code change.
- [ ] Promoted listings scaffolded as a feature flag, UI and placement logic reserved, activated in Phase 2.

**Localization**

- [ ] Arabic and English across buyer, seller, moderator, admin surfaces.
- [ ] First-class RTL layout for Arabic — not just a mirrored LTR.
- [ ] Currency: EGP only.
- [ ] Units, date formats, and number formats follow locale.

**Platform foundations**

- [ ] Hexagonal architecture: domain core isolated from infrastructure via ports/adapters for payment, shipping, notifications, recommendation, search, storage, authentication.
- [ ] Headless: separate API server + PWA frontend.
- [ ] Fully responsive, mobile-first, installable as a PWA.
- [ ] Compliance baseline: Egypt Personal Data Protection Law (Law 151 of 2020) — user consent on signup, data export, data deletion on request.
- [ ] Seller agreement and platform terms presented at signup.

### Should Have (v1 if time permits; otherwise early Phase 2)

- [ ] Abandoned cart email for logged-in buyers.
- [ ] Seller bulk product upload (CSV).
- [ ] Coupon / discount codes (per seller).
- [ ] Saved addresses for logged-in buyers.
- [ ] Dispute resolution workflow (buyer opens case → seller responds → moderator decides).

### Phase 2 (planned, not in v1)

- [ ] Collaborative-filtering recommendations (using views, cart adds, purchases, similar users).
- [ ] Cold-start onboarding quiz for new buyers (style preferences, face shape).
- [ ] Seller KYC (trade license, tax ID).
- [ ] Promoted listings — activation, bidding, placement, billing.
- [ ] Commission-per-sale — activation and payout engine.

### Phase 3 (planned, not in v1)

- [ ] AR try-on.
  - Live camera preferred, photo upload as fallback.
  - In-house implementation (cost-optimized).
  - 3D frame assets auto-generated from product photos.
- [ ] Prescription glasses: Rx upload, lens type selection, PD measurement, optician review workflow, regulatory handling.
- [ ] Contact lenses.
- [ ] Native mobile apps (if PWA proves insufficient).

---

## User Stories / Use Cases

### UC-1: Seller onboards and lists a product

**Actor**: Seller
**Flow**:

1. Seller signs up via Google OAuth.
2. Seller accepts platform T&Cs and seller agreement, selects a store name and slug.
3. Seller fills storefront profile (logo, banner, description).
4. Seller creates first product with full eyewear metadata and images.
5. Listing enters "pending moderation" state.
6. Moderator approves; product goes live.
7. Subsequent products from the same seller go live immediately.

### UC-2: Guest buyer browses and purchases with COD

**Actor**: Buyer (guest)
**Flow**:

1. Buyer lands on homepage in Arabic, RTL layout.
2. Buyer filters sunglasses by frame shape (aviator) and gender (women).
3. Buyer opens a product, views metadata, reads reviews, sees seller return policy.
4. Buyer adds to cart, proceeds to checkout as guest.
5. Buyer enters address and phone, picks COD.
6. Order is created; seller is notified by email, buyer is notified by WhatsApp and email.
7. Seller accepts, Bosta shipping label is generated, tracking code is attached.
8. Buyer gets SMS on shipment and delivery.

### UC-3: Buyer discovers similar products

**Actor**: Buyer
**Flow**:

1. Buyer views a rectangular acetate frame.
2. Product page shows "Similar products" (content-based) and "Frequently bought together" (co-occurrence).
3. Buyer clicks a similar product, continues browsing without friction.

### UC-4: Seller handles a return

**Actor**: Seller
**Flow**:

1. Buyer initiates a return from order history, within the seller's stated window.
2. Seller receives notification, reviews, approves or rejects per their policy.
3. If approved, refund is initiated through the originally used payment adapter, or arranged offline for COD.
4. Status updates flow to the buyer across their chosen channels.

### UC-5: Admin switches payment provider

**Actor**: Admin
**Flow**:

1. Admin opens platform settings.
2. Admin toggles active payment provider from Paymob to Stripe.
3. All new checkouts route to Stripe; in-flight orders are unaffected.
4. No code deployment required.

### UC-6: Moderator reviews a reported listing

**Actor**: Moderator
**Flow**:

1. Moderator opens the moderation queue.
2. Moderator sees a reported listing with reporter reason and listing details.
3. Moderator takes action: dismiss, warn seller, hide listing, or escalate to admin.
4. Seller is notified of the decision.

---

## Technical Considerations

_Detailed technical decisions go in follow-up ADRs. This section captures only PRD-level constraints._

- **Architecture**: hexagonal (ports and adapters). Domain core must be independent of frameworks, databases, and external services.
- **Swappable adapters required** for: payment (Stripe, Paymob), shipping (Bosta), notifications (email, SMS, WhatsApp), recommendation engine, search, storage, authentication providers.
- **Delivery model**: headless — independent API server and PWA frontend.
- **Mobile**: PWA must be installable, work offline for basic browsing, and perform well on low-end Android devices common in Egypt.
- **Localization**: bilingual AR / EN with true RTL. Translations managed as first-class data, not hardcoded.
- **Compliance**: Egypt PDP Law 151/2020 — consent capture, data export, right to deletion.
- **Security**: OWASP baseline, no card data stored, secrets out of source, signed webhooks from payment and shipping providers.
- **Observability**: structured logs, per-request tracing, metrics for orders, payment success rate, recommendation CTR.
- **Feature flags**: monetization toggles (subscription, commission, promoted listings), payment provider selection, shipping provider selection.
- **Solo developer constraint**: choose stack and infrastructure that minimize ops burden. Favor boring, well-documented tools over cutting-edge.

---

## Success Criteria

### Launch (v1)

- Platform is live and accepting orders in Egypt with at least one active payment provider, Bosta shipping, AR + EN / RTL, all four roles functional.
- A new seller can go from signup to first live listing within one day (including moderator approval turnaround).
- A new buyer can complete a purchase as a guest with COD in under 3 minutes on mobile.
- Core hexagonal boundaries exist: swapping Paymob ↔ Stripe does not touch domain code.

### 6 months post-launch (illustrative — confirm with real business targets later)

- Active seller count and active buyer count trending up month-over-month.
- Monthly GMV trending up.
- Payment success rate above 95% on online payments.
- Recommendation click-through rate measured and baselined for Phase 2 comparison.
- No P1 incidents caused by coupling between domain and adapters.

---

## Open Questions

- [ ] **Moderator approval scope beyond first listing** — default is first-listing-only, but should admins be able to flag a seller as "risky" so all their listings require approval? Policy to be defined before launch.
- [ ] **Abandoned cart emails** — cart itself is Must Have (done); abandoned-cart reminder emails currently sit in Should Have. Confirm whether to pull into v1.
- [ ] **Coupons / discount codes** — currently in Should Have; confirm whether to pull into v1.
- [ ] **Subscription tier definitions** — number of tiers, pricing per tier, and what each tier unlocks (product count cap, storefront customization options, analytics depth, promoted-listing credits, etc.). Business decision needed before launch.
- [ ] **WhatsApp provider** — Meta Cloud API vs Twilio vs local aggregator. Defer to adapter ADR.
- [ ] **SMS provider in Egypt** — defer to adapter ADR.
- [ ] **Specific success metrics and targets** — GMV, active sellers, active buyers — to be set with business stakeholders before launch.
