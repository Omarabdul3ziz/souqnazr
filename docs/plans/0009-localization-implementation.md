# Implementation Plan — ADR 0009 (Localization, backend-only)

**Status**: Ready to execute
**Date**: 2026-04-22
**Depends on**: Plans 0001, 0003, 0006
**Goal**: Backend-side locale resolution, an `Intl`-based currency/number formatter in `shared/`, localized API error messages, and plug locale into Notifications so the outbox picks templates per recipient. Frontend pieces in ADR 0009 stay deferred until the PWA lands.

---

## Definition of done

- Every request carries a `req.locale: 'ar' | 'en'` (from `?locale=`, `Accept-Language`, user profile in that order).
- `LocaleFormatters` (money, number, date) live in a shared module and are used in notification templates.
- A new `locale` field on `User` remembers the user's last-selected locale, updated on sign-in + a `PATCH /auth/me/locale`.
- Notifications subscribers look up the recipient's locale when enqueueing outbox rows (AR default for unknown).
- Error responses include a `locale`-aware `messageAr` / `messageEn` for ValidationError + NotFoundError.

---

## Milestones

| #   | Milestone                                                                               | Gates next? |
| --- | --------------------------------------------------------------------------------------- | ----------- |
| M1  | Prisma: add `locale` column on `users` (default `'ar'`) + migration                     | Yes         |
| M2  | Locale types + middleware that sets req.locale                                          | Yes         |
| M3  | Shared formatters (money EGP, number, date) in `shared/i18n/`                           | Yes         |
| M4  | Localized error messages (map code → AR/EN string), AppErrorFilter renders both sides   | Yes         |
| M5  | `PATCH /auth/me/locale` + update User on successful sign-in flows                       | Yes         |
| M6  | Notifications subscribers use recipient.locale (AR default when null)                   | Yes         |
| M7  | Integration test: logged-in user sets `locale=en`, places order, outbox row locale='en' | Yes         |

---

## Notes

- Locale resolution order: `?locale=` query > user's stored locale (when authenticated) > `Accept-Language` parsed first tag > `'ar'`.
- Money formatter uses Arabic-Indic digits for AR and Latin for EN; shared formatter handles both.
- Error messages stay English-first in domain errors; the filter looks up a tiny AR translation for the handful of common codes.
  EOF
