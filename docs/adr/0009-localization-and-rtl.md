# 0009 — Localization and RTL

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- Arabic and English across every surface (buyer, seller, moderator, admin).
- **True RTL**, not a mirrored LTR hack.
- EGP currency, Egyptian number / date / time formatting.
- Content that sellers enter (product names, descriptions, store bios) is per-locale content — we should not machine-translate it; sellers provide their own translations.
- Notifications (email, SMS, WhatsApp templates) are localized (covered in ADR 0006).

---

## Decision

### Frontend (Next.js)

- **`next-intl`** for routing, messages, and formatters. Locale-prefixed routes (`/ar/...`, `/en/...`). Default locale **`ar`**. Middleware detects Accept-Language and redirects first-time visitors; subsequent visits honor the explicit URL.
- **Layout direction** driven by locale: `<html dir="rtl" lang="ar">` / `<html dir="ltr" lang="en">`. Set in the root layout based on the active locale.
- **CSS uses logical properties only**: `margin-inline-start`, `padding-inline-end`, `inset-inline`, `border-start-start-radius`, etc. No `margin-left` / `margin-right` anywhere. Tailwind configured with logical-property utilities.
- **Icons and imagery** direction-aware: icons that imply direction (arrows, chevrons, back buttons) flip in RTL. Decorative images do not. Bidirectional text (names mixed with Latin chars) uses `dir="auto"` on the relevant elements.
- **Typography**: separate AR and EN font stacks loaded per locale. AR font chosen for on-screen readability at small sizes (common Android devices).
- **Translation messages** live in `packages/shared/i18n/{locale}/{feature}.json`. Feature-scoped files, not one mega-bundle. Type-safe message keys generated at build time.

### Backend (NestJS)

- **`@nestjs/i18n`** for server-rendered strings (emails, API error messages, PDF invoices later).
- Every request carries a resolved locale — from authenticated user profile, from `Accept-Language`, or from an explicit locale param on the order.
- Translations for backend-owned strings (errors, system messages) mirror the frontend's per-feature JSON layout.

### Seller-entered content

- `LocalizedText` embedded value object: `{ ar: string, en: string }` with a fallback policy (`ar` required, `en` optional at creation; missing side falls back to the present side when rendering).
- Applied to: product name, description, store name, store description, category name, policy text.
- **No machine translation** in v1. Phase 2 may offer seller-facing "suggest translation" (human-in-the-loop) powered by an LLM adapter.

### Formatting

- **Numbers**: `Intl.NumberFormat` with locale `ar-EG` or `en-EG`. Optionally render Arabic-Indic digits (`٠١٢٣`) in AR locale; controlled by a single toggle (default: use Arabic-Indic in AR).
- **Currency**: EGP only. Symbol placement follows locale (`١٢٣٫٤٥ ج.م` in AR, `EGP 123.45` in EN). Central formatter owns this.
- **Dates / times**: `Intl.DateTimeFormat` with `ar-EG` / `en-EG`. Calendar = Gregorian in v1 (no Hijri). 24-hour clock for AR, 12-hour for EN.

### Locale switcher

- Always visible in the header. Switching preserves the current URL (swaps the prefix) and persists the choice on the user profile for logged-in users.

### Accessibility

- `lang` attribute always matches content language, including nested switches (e.g. an English brand name inside Arabic copy).
- RTL-safe focus order, RTL-safe keyboard nav in menus.

---

## Architecture Overview

### Shared package

```
/packages/shared/i18n
  /ar/{feature}.json
  /en/{feature}.json
  types.ts   (generated message-key types)
  formatters.ts   (money, number, date — single source of truth)
```

### LocalizedText domain primitive

```ts
type LocalizedText = { ar: string; en?: string };

function render(lt: LocalizedText, locale: Locale): string {
  return lt[locale] ?? lt.ar;
}
```

### Directory sketch (frontend)

```
/apps/web
  /app
    /[locale]
      /(buyer)/...
      /(seller)/...
      /(admin)/...
    layout.tsx    (sets dir + lang)
  /middleware.ts  (locale detection & redirect)
```

### Guard rails

- ESLint rule bans `margin-left`, `margin-right`, `text-align: left/right` in styles. Use logical equivalents.
- CI check: for every translation key in `en`, there must be a matching key in `ar` (and vice versa). Build fails otherwise.
- Visual regression snapshots render key pages in both `ar` and `en` to catch RTL layout breakage.

---

## Alternatives Considered

| Alternative                                                | Pros                 | Cons                                                                               | Why Not                                         |
| ---------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------- |
| Subdomain per locale (`ar.souqnazr.at` / `en.souqnazr.at`) | Clean separation     | Cookie/session fragmentation, extra TLS certs, harder deploys                      | Path prefix is simpler                          |
| Accept-Language only, no URL prefix                        | Less URL noise       | Not shareable, breaks SEO per locale, buyer cannot force a language from a link    | URL prefix is the marketplace norm for a reason |
| Separate `rtl.css` sheet                                   | Familiar old pattern | Double the CSS, drift between sheets                                               | Logical properties are the modern answer        |
| Single field for product names (no per-locale)             | Simpler schema       | Terrible UX for non-matching audiences                                             | `LocalizedText` is cheap and obviously correct  |
| Machine-translate seller content automatically             | Coverage             | Translation quality for eyewear-specific terms is bad; sellers look unprofessional | Let sellers opt in later with review            |
| i18next instead of next-intl                               | Mature, flexible     | Heavier runtime, weaker App Router integration                                     | next-intl is purpose-built for Next App Router  |

---

## Consequences

### Positive

- RTL is correct by construction, not by patching.
- Seller content respects reality: Arabic-primary with optional English, never auto-translated.
- Formatters live in one place; no stray `toFixed(2)` calls.
- CI guards against translation drift.

### Negative

- Every new feature has two JSON entries and must be tested in both directions.
- Egyptian typography (Arabic font selection, line-height, digit style) is opinionated and adds review overhead.

### Risks

- **Mixed-direction bugs** (English brand names inside Arabic copy) misaligning. Mitigation: `dir="auto"` on text fields; visual regression tests.
- **Font loading jank** on first paint in AR. Mitigation: self-host critical Arabic font, `font-display: swap`, subset to common glyphs.
- **Digit style mismatch** (Arabic-Indic vs Latin digits) feels inconsistent. Mitigation: one config flag, apply uniformly through the formatter.

---

## Implementation Plan

1. `next-intl` setup, locale routing, default = `ar`, middleware.
2. Tailwind configured with logical properties; ESLint rule to forbid physical ones.
3. Shared `packages/shared/i18n` with per-feature JSONs and a generated type for keys.
4. Central formatters (money, number, date) in shared package.
5. `LocalizedText` primitive and migration for all seller-entered content fields.
6. Backend `@nestjs/i18n` wiring, per-request locale resolution.
7. Locale switcher component, persisted on user profile.
8. CI check for key parity and visual regression in both locales.

---

## Open Questions

- [ ] Arabic-Indic digits on or off by default? Proposal: on for AR locale, off for EN locale, with a user preference toggle in account settings.
- [ ] Hijri calendar anywhere? Not in v1. Revisit if a concrete user need appears.
- [ ] Which Arabic font — open-source (e.g. IBM Plex Sans Arabic, Noto Sans Arabic) vs licensed? Default to an open-source font to keep things simple; revisit for brand identity later.
- [ ] Do we allow sellers to enter only English (no Arabic)? Default: no — `ar` is required. Admin can override for specific internationally branded products.
