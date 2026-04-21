# 0006 — Notification Port and Adapters

**Status**: Proposed
**Date**: 2026-04-20

---

## Context

PRD requirements:

- Three channels: **Email**, **SMS**, **WhatsApp**.
- Transactional events across the order lifecycle (placed, paid, shipped, out for delivery, delivered, cancelled, refunded), seller events (new order, moderation decision), buyer events (order updates).
- Bilingual content (AR / EN) with RTL-aware layouts for email.
- Channels must be swappable (different Egyptian SMS aggregators, Meta WhatsApp Cloud vs. Twilio, SES vs. Resend vs. Postmark).
- Reliable delivery — user-visible correctness depends on these messages (especially COD confirmations).

---

## Decision

Introduce a `NotificationChannel` port with one implementation per channel type, plus a `NotificationService` that maps domain events to templated messages on the right channels.

- **Event-driven**: the Notifications context subscribes to domain events (`OrderPlaced`, `ShipmentPickedUp`, etc.) via the internal event bus (ADR 0001). No domain code calls a notifier directly.
- **Transactional outbox**: notification intents are written in the same DB transaction as the domain state change. A worker picks them up and dispatches via the relevant channel adapter. This guarantees at-least-once delivery and prevents "order committed but no email sent" races.
- **Template model**: templates are data, not code. Keyed by `event × channel × locale`. Reviewed per locale. Variables typed in the shared package.
- **User preferences**: per-event opt-in/out per channel, stored on the user profile. Some channels (e.g. order-paid email) are mandatory transactional and cannot be disabled.
- **Locale**: picked from the user's profile; for guests, from the order's chosen checkout locale.
- **Rate limits & dedupe**: one `(event_id, user_id, channel)` tuple produces one send. Re-tries on adapter failure do not create duplicates.

---

## Architecture Overview

### Port

```ts
interface NotificationChannel {
  readonly id: 'email' | 'sms' | 'whatsapp';
  send(msg: OutgoingMessage): Promise<SendResult>;
  applyWebhook?(raw: RawWebhook): Promise<DeliveryReceipt | null>;
}

type OutgoingMessage = {
  to: Recipient; // email address / phone
  locale: 'ar' | 'en';
  subject?: string; // email only
  body: RenderedBody; // html+text or plain text / whatsapp template payload
  contextId: string; // for dedupe + audit
};
```

### Channel adapters (provider choices — each is its own sub-decision, documented here as leanings)

| Channel     | Leaning                              | Alternatives                                                    |
| ----------- | ------------------------------------ | --------------------------------------------------------------- |
| Email       | **Resend** for DX                    | SES (cheaper at scale), Postmark (best deliverability)          |
| SMS (Egypt) | **SMSMisr**                          | Vodafone Egypt Bulk SMS, Twilio (international, more expensive) |
| WhatsApp    | **Meta WhatsApp Cloud API** (direct) | Twilio (simpler but pricier), 360dialog                         |

Final provider picks deferred to adapter-level sub-decisions; the port is the contract.

### Event → channel mapping (v1 defaults)

| Event                                        | Buyer                                | Seller           |
| -------------------------------------------- | ------------------------------------ | ---------------- |
| Order placed                                 | Email + SMS + WhatsApp (if opted in) | Email + WhatsApp |
| Payment succeeded (online)                   | Email                                | Email            |
| COD collected (= shipment delivered for COD) | —                                    | Email            |
| Shipment picked up                           | SMS + WhatsApp                       | —                |
| Out for delivery                             | SMS + WhatsApp                       | —                |
| Delivered                                    | Email + SMS                          | Email            |
| Cancelled                                    | Email + SMS                          | Email            |
| Refunded                                     | Email + SMS                          | Email            |
| Moderation decision                          | —                                    | Email            |
| New order ready to ship                      | —                                    | Email + WhatsApp |

### Outbox flow

```
Application service:
  tx:
    persist domain state
    insert into notification_outbox(event_id, recipients[], channels[], template_key, vars, locale)
  commit
Outbox worker:
  claim next batch (SKIP LOCKED)
  for each row:
    render template (template_key, vars, locale)
    channel.send(...)
    on success → mark sent
    on retryable failure → backoff
    on permanent failure → mark failed, alert ops
```

### Templates

- Stored as files per feature, versioned in the repo: `notifications/templates/{event}/{channel}/{locale}.{ext}`.
- Email uses MJML → HTML so AR/RTL layouts render consistently across clients.
- WhatsApp uses pre-approved Meta templates (required by Meta policy).
- SMS is plain text with a strict length budget.

### Locale handling

- RTL-aware email layouts. Arabic email body is direction-aware (attribute on root, logical alignment).
- Phone numbers stored in E.164. Egyptian format `+20...`.

---

## Alternatives Considered

| Alternative                                                             | Pros                    | Cons                                                               | Why Not                                                  |
| ----------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------ | -------------------------------------------------------- |
| Send directly from application services (no outbox)                     | Simpler                 | Risk of lost or duplicate notifications on partial failure         | Outbox is cheap and correct                              |
| One mega-provider (e.g. Twilio for SMS + WhatsApp + email via SendGrid) | Single vendor           | Locked in, often worse pricing for Egypt-specific SMS              | Per-channel adapters let us optimize each                |
| Push notifications via FCM in v1                                        | Re-engagement           | PWA push story on iOS is still weak; extra complexity for solo dev | Add post-MVP when native apps are on the table           |
| In-app inbox only                                                       | No provider cost        | Users do not open the PWA frequently enough for transactional flow | Need external channels                                   |
| Allow sellers to opt out of transactional emails                        | "Respecting preference" | Breaks operational flow                                            | Mandatory transactional emails for order-critical events |

---

## Consequences

### Positive

- At-least-once delivery with dedupe.
- Each channel can be swapped without touching domain or other channels.
- Translations, templates, and preferences are data — editable without deploys for content, and localizable per feature.

### Negative

- Outbox adds a table, a worker, and one more place to watch for backlog.
- WhatsApp template pre-approval is slow — we must seed templates during onboarding, not at feature ship.

### Risks

- **Backlog on the outbox** during provider outages. Mitigation: backoff with cap, ops alert when the queue crosses a threshold.
- **Template drift across locales** (English updated, Arabic forgotten). Mitigation: CI check fails if a template exists in one locale but not the other.
- **Phone normalization bugs** (missing `+20`, leading zero). Mitigation: strict E.164 parsing on input; never store raw.

---

## Implementation Plan

1. `NotificationChannel` port, outbox table, worker with SKIP LOCKED.
2. Email adapter (Resend as first provider; SES kept as fallback).
3. SMS adapter with a chosen Egyptian aggregator.
4. WhatsApp Cloud API adapter; seed required templates.
5. Template registry + MJML compilation for email.
6. Event subscribers → outbox writes.
7. User preference UI (seller + buyer).
8. Provider-side delivery-receipt webhooks for visibility.

---

## Open Questions

- [ ] Final SMS provider for Egypt — cost/coverage comparison between SMSMisr and Vodafone Egypt Bulk. Adapter-level decision.
- [ ] WhatsApp opt-in UX — do we require explicit opt-in on first checkout, or default opt-in with easy opt-out? Leaning explicit opt-in to stay on Meta's good side.
- [ ] Email "from" domain and DMARC policy — set up at hosting time.
- [ ] Do we send notifications to the buyer's Apple-relayed email? Yes, but surface that limitation to sellers (they cannot reply directly).
