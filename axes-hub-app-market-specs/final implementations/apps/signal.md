# Signal — App Specification

**Slug:** `signal`  
**Category:** Marketing  
**App Market description:** Browser push subscriptions and notifications.  
**Target capability class:** Browser push notification apps

## 1. Purpose and boundary

Manage opt-in browser push subscriptions and campaign delivery. It does not provide email or SMS and cannot guarantee delivery across every browser/device.

## 2. Required product capabilities

- Permission onboarding initiated only by a clear user action, with purpose-specific consent and a non-intrusive explanation.
- VAPID key management, subscription registration, endpoint rotation/expiry and unsubscribe handling.
- Audience selection from Cohort, campaign scheduling, template preview and test-send workflow.
- Event-triggered notifications for order/shipping/restock/price/marketing events where lawful and consented.
- Delivery attempt, expired endpoint, provider response, click and conversion reporting.
- Frequency caps, quiet hours, per-customer preferences, campaign pause and endpoint deletion.

## 3. Data model

push_application, push_subscription, push_consent, push_campaign, push_message, push_delivery_attempt, push_event. Encrypt sensitive endpoint/auth material at rest and redact it from logs.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Browser Push API, VAPID sender, Flow, Cohort, Restock, Trace and core Customers. Verify sender compatibility with Cloudflare Workers before choosing a dependency.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Subscription diagnostics, audience builder, campaign composer, delivery logs and consent settings. Storefront permission prompt is never automatic on page load.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

The web-push Node library is MPL-2.0, not MIT; preserve notices and comply with source-file terms if modifying covered files. A Workers-native implementation must be validated against the Web Push RFCs and runtime crypto support. Browser push uses browser/vendor push services, so code alone does not eliminate external delivery infrastructure.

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

No subscription without user action/consent; expired endpoints are removed; campaigns are deduplicated; rate/frequency limits work; secret keys never reach the browser; unsupported browsers receive a clear fallback.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Push management screens

- **Setup:** VAPID subject/public key, private key secret state, allowed origins, service-worker scope and test status. Never render the private key after it has been saved.
- **Subscribers:** state, browser family at coarse granularity, subscription date and linked customer where known. Endpoint and cryptographic keys remain masked.
- **Campaign editor:** short title/body, destination URL, audience, schedule, quiet hours and preview. Validate title/body length against browser/vendor payload constraints.
- **Delivery monitor:** queued/sending/sent/partial/failed/cancelled counts, per-batch retries and terminal endpoint failures.
- **Customer preference:** clear opt-in state, unsubscribe and browser permission status. A revoked browser permission must not be shown as an active deliverable subscription.

## 11. Subscription and campaign states

Subscription states: `active`, `expired`, `unsubscribed`, `invalid`, `suppressed`. Campaign states: `draft`, `scheduled`, `queued`, `sending`, `sent`, `partial`, `failed`, `cancelled`. Before send, re-check app installation, subscription state, consent, campaign status, URL origin, quiet hours, store quota and dedupe key. Provider 404/410 invalidates the endpoint. Retry only transient errors, with bounded attempts and backoff. A provider acceptance is not proof that a person saw the notification.

## 12. Permission and operation contract

Register `signal.settings.manage`, `signal.subscribers.view`, `signal.campaign.create`, `signal.campaign.publish`, `signal.campaign.cancel`, `signal.delivery.view`, `signal.export` and `signal.data.delete`. Public routes allow subscription registration/removal and unsubscribe only. Merchant APIs cover key setup, test send, campaign CRUD/schedule/cancel and result retrieval. Secret references are handled only server-side.

## 13. Failure and acceptance cases

Test denied browser permission, unsupported browser, duplicate subscription, same endpoint across stores, endpoint rotation, key rotation, invalid VAPID key, expired endpoint, temporary provider failure, consent withdrawal mid-queue, campaign cancellation, invalid destination URL, quiet-hour timezone boundary, duplicate job and uninstall during send. Confirm stale subscriptions are removed and no push is dispatched without a currently valid subscription and consent record.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `push_subscription`: store, opaque endpoint hash, encrypted endpoint payload, public key/auth secrets encrypted, browser/device metadata, customer reference if authenticated, consent reference, state and timestamps.
- `push_campaign`: store, name, status, audience mode (`all_consented` or Cohort reference), payload template, schedule and creator.
- `push_delivery`: campaign/subscription, idempotency key, result/status, provider response code, attempt count and timestamp.
- `push_suppression`: endpoint/customer reason and expiry. Keep endpoint and keys encrypted; never emit them to analytics or ordinary logs.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Storefront APIs: request permission only after a clear user action; create/update subscription; revoke subscription; record consent and browser capability. Never prompt on first page load.
- Merchant APIs: create/preview/schedule/pause/cancel campaign; choose an authorised Cohort segment if installed; inspect aggregate delivery/failure; remove invalid subscriptions; export no raw endpoints.
- Delivery uses the supported web-push implementation/runtime and merchant-owned configuration if required. Flow may call Signal, but Signal must send one-off campaigns without Flow.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. User explicitly opts in, browser grants permission and subscription is persisted encrypted with consent source/time/policy version. If unsupported/blocked, show a neutral unavailable state.
2. Merchant builds concise payload, previews desktop/mobile, selects consented audience and schedules. Consent/suppression is rechecked at send time.
3. Scheduler claims small batches and sends with idempotency/rate control. Invalid endpoint responses mark a subscription expired; transient failures retry with backoff.
4. User can unsubscribe from browser settings or storefront control. Campaign pause cancels unclaimed work and records already-sent deliveries.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test unsupported browsers, permission denied/default, duplicate subscription, permission revocation, key rotation, expired endpoint, invalid payload sizes and provider outage.
- Verify user consent precedes subscription, suppression is checked immediately before send, no raw endpoint is logged, and retries do not duplicate a delivery.
- Test quotas and batch limits on the deployed runtime; clearly report that browser delivery is best-effort and cannot guarantee a notification is displayed.
