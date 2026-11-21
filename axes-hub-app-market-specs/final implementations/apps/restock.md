# Restock — App Specification

**Slug:** `restock`  
**Category:** Retention  
**App Market description:** Back-in-stock and variant waitlists.  
**Target capability class:** Swym and Vitals restock notifications

## 1. Purpose and boundary

Capture demand for unavailable variants and notify opted-in customers when stock actually becomes available.

## 2. Required product capabilities

- Waitlist signup at product/variant level with consent text and notification channel preference.
- Available quantity threshold, notification batch size, cooldown and restock event handling.
- One notification per qualifying restock cycle and per subscriber/variant; prevent duplicate delivery on repeated inventory events.
- Waitlist dashboard with demand counts, age, product/variant, status and export.
- Optional reservation/hold can be added only if core inventory supports atomic reservations; default notifications do not reserve stock.
- Unsubscribe, deletion and notification history.

## 3. Data model

restock_subscription, restock_cycle, restock_notification, restock_delivery_attempt, restock_consent. Unique keys prevent duplicate active subscription for store/customer/variant/channel.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Consume inventory.changed and product.variant_restocked; use Flow/email/push adapters for delivery. Read variant data from Products.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Storefront signup, confirmation state, merchant waitlist list and delivery status. Tell the shopper that a notification does not reserve the item.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Build natively; no third-party carrier or inventory service is required. Notification delivery still needs a configured email/push channel and external push service/browser support.

Do not copy a project until its exact files, nested licenses, dependencies and compatibility have been reviewed. See `OPEN_SOURCE_AND_LICENSE_REVIEW.md`.

## 7. Installation behavior

- App is listed in App Market but is not active for any store by default.
- Install is tenant-scoped, idempotent and permission-checked.
- Only after installation may the app register its route, navigation item, settings, events, jobs or storefront assets for that store.
- If the app is uninstalled, stop its work and remove its active UI/placements. Preserve app data by default; destructive data deletion is a separate confirmed action.
- The app must not make another Axes Hub module unusable when absent.

## 8. Security, reliability and performance

- Validate all inputs server-side and authorize every request against store, actor and record ownership.
- Apply rate limits, CSRF protection where applicable, safe output encoding, secure upload handling and secret redaction.
- Use idempotency and unique constraints for event-driven actions. Use bounded background jobs with retries and visible failure state.
- Store money in integer minor units and never trust browser-calculated pricing.
- Do not expose private app data in public storefront responses, caches, URLs or logs.
- Lazy-load app code and storefront assets only when installed and enabled. Do not affect core storefront LCP/CLS when disabled.

## 9. Definition of done

A restock cycle produces at most one delivery per active subscription; unavailable variants cannot trigger a false alert; unsubscribe is respected immediately; stock is not reserved unless an explicit inventory feature is implemented.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Merchant and storefront screens

- **Demand overview:** active subscribers by exact variant, subscriptions nearing expiry, delivery batches and provider failures. Separate demand from guaranteed sales.
- **Waitlist:** variant, contact channel, customer reference, subscribed time, consent state, status and notification result. Mask contact details unless user has permission.
- **Rules:** stock threshold, notification batch size, ordering policy, cooldown, expiry and retry limit. Explain “notification does not reserve stock” in one short hint.
- **Batch detail:** stock event, target quantity, selected subscribers, sent/failed/suppressed states and retry eligibility.
- **Storefront form:** shown only for selected unavailable variant; verify contact and record explicit channel consent. A variant change must update the target variant before submission.

## 11. Waitlist and restock cycle

Subscription states: `pending_verification`, `active`, `queued`, `sent`, `failed`, `unsubscribed`, `expired`, `suppressed`. Each restock cycle has a unique inventory event/threshold identity. A subscriber can receive one notification per configured cycle. Notification does not reserve stock or guarantee availability at click time. FIFO/batch selection must be deterministic and recheck inventory immediately before dispatch. If stock drops below the configured threshold, unsent recipients remain queued or are returned to active according to policy; do not report them as notified.

## 12. Permission and operation contract

Register `restock.view`, `restock.rules.manage`, `restock.subscribers.view`, `restock.subscribers.export`, `restock.batch.manage` and `restock.data.delete`. Public actions include subscribe, verify, unsubscribe and fetch the current variant-level notify state. Merchant actions include list subscribers, change policy, pause/resume batch and retry failed delivery. Contact fields and consent evidence are never exposed to public storefront responses.

## 13. Failure and acceptance cases

Test variant mismatch, stock threshold oscillation, duplicate inventory events, stock depletion during batch, subscriber unsubscription while queued, repeated restock cycles, invalid contact, failed verification, provider rate limit, retry exhaustion, deleted variant and customer privacy deletion. Verify one subscriber is not sent duplicate messages for the same cycle and a notification never reserves/decrements inventory.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `waitlist_entry`: store, product/variant reference, customer reference or verified contact reference, requested channel preference, consent reference, status, created/updated timestamps and unique active key.
- `restock_batch`: store, variant reference, inventory event/version, target quantity threshold, status, batch size, cursor and processed count.
- `restock_delivery`: entry, channel adapter, idempotency key, scheduled/sent/failed/suppressed status, provider message reference and attempt count.
- `restock_event`: opt-in, cancellation, notified, converted and expiry audit. Do not duplicate stock quantity; query Inventory service for current availability.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Storefront APIs: check variant eligibility; create/cancel waitlist entry; verify contact through configured method; retrieve only current user's waitlist status.
- Merchant APIs: view demand by product/variant, filter active entries, configure notification threshold, pause a batch, inspect provider failures and export permitted records.
- Channel delivery uses an adapter such as configured email or installed Signal. Restock owns who is waiting and the notification batch; it does not own general campaign sending or browser push subscriptions.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Customer joins for one variant; verify contact and required channel consent. Deduplicate one active entry per store/variant/customer-or-contact/channel policy.
2. Inventory event schedules a batch. Recheck available-to-sell quantity at batch time and apply a configurable threshold to avoid sending for one unit when demand is larger.
3. Claim a bounded set of entries atomically and deliver idempotently. Mark each sent/suppressed/failed; retry transient adapter failures without duplicating successful messages.
4. Notification does not reserve stock or guarantee availability. Customer must re-enter the storefront and use normal cart/checkout; expired entries and contact changes follow retention rules.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test variant-specific demand, duplicate signup, unverified contact, consent withdrawal, inventory event replay, stock falling before send, concurrency across batches and provider retry.
- Verify one customer is not notified twice for the same restock cycle, waitlist never reserves inventory, archived/deleted variants are suppressed and notification copy does not promise guaranteed stock.
- Test batch size/runtime quotas, pause/uninstall behavior and deletion of personal contact data.
