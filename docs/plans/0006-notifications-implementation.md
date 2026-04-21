# Implementation Plan — ADR 0006 (Notifications)

**Status**: Ready to execute
**Date**: 2026-04-21
**Depends on**: Plans 0003, 0004, 0005
**Goal**: A `NotificationChannel` port with email/SMS/WhatsApp log-backed dev adapters, a transactional outbox, a polling worker, and subscriptions that turn the domain events from Identity/Orders/Shipping into messages.

---

## Definition of done

- Every order-lifecycle domain event writes one or more rows into `notification_outbox` in the same transaction the event is emitted from (for v1 this is in-process — the subscriber does the insert).
- A background worker polls the outbox every few seconds and dispatches via the chosen channel adapter.
- `LogEmailChannel`, `LogSmsChannel`, `LogWhatsappChannel` print structured lines to the logger for dev. Real SES/SMSMisr/Meta Cloud adapters plug in behind the same port.
- Templates live in `packages/notifications` or under `apps/api/src/notifications/templates` as JSON keyed by `event × channel × locale`.
- Integration test checks that a COD order delivery sends 2+ notifications (buyer + seller), marked as `sent` in the outbox.

---

## Milestones

| #   | Milestone                                                                                               | Gates next? |
| --- | ------------------------------------------------------------------------------------------------------- | ----------- |
| M1  | Notifications domain (simple): OutboxEntry value type                                                   | Yes         |
| M2  | Ports: `NotificationChannel`, `TemplateRegistry`, `OutboxRepository`                                    | Yes         |
| M3  | Prisma `notification_outbox` migration                                                                  | Yes         |
| M4  | Template registry (JSON-backed) with AR/EN templates for order.placed + shipment.delivered              | Yes         |
| M5  | Channel adapters: LogEmailChannel, LogSmsChannel, LogWhatsappChannel                                    | Yes         |
| M6  | Outbox worker (`@nestjs/schedule`-free — simple setInterval in a Nest service) that claims + dispatches | Yes         |
| M7  | Subscribers: map OrderPlaced, ShipmentDelivered, PaymentSucceeded into outbox rows                      | Yes         |
| M8  | Integration test — place order → outbox sent to buyer+seller                                            | Yes         |

---

## Notes

- Channels keyed by `email | sms | whatsapp`. For v1 all three log to console.
- Recipient lookup: buyer email from `User`, seller email likewise. Phone field deferred until we add it to the User; for v1 the SMS/WhatsApp adapters accept `phone: null` and skip.
- Template registry is an in-memory map keyed by `${eventName}.${channel}.${locale}`.
- Worker uses `SELECT ... FOR UPDATE SKIP LOCKED LIMIT N` via a raw query to claim rows atomically.
  EOF
