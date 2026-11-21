# Trace — App Specification

**Slug:** `trace`  
**Category:** Orders  
**App Market description:** Branded shipment tracking and delivery updates.  
**Target capability class:** Basic Parcel Panel tracking portal

## 1. Purpose and boundary

Give shoppers a branded shipment timeline and give merchants one place to manage tracking references. It is not a universal courier integration service.

## 2. Required product capabilities

- Branded tracking page by order plus parcel/tracking number, with status timeline and delivery details.
- Multiple shipments per order, partial fulfillment, carrier name, tracking URL, estimated delivery window and delivered timestamp.
- Manual status management and a carrier adapter interface for providers whose APIs/credentials are available.
- Signed inbound webhook handling, deduplication, status normalization and retry-safe updates.
- Customer notification event hooks for shipped, out-for-delivery, exception and delivered states.
- Exception queue for failed tracking numbers, unsupported carriers and stale updates.

## 3. Data model

shipment, shipment_item, tracking_event, carrier, carrier_connection, tracking_webhook_event, tracking_notification_state. Keep carrier event payloads with retention limits and sanitized logs.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read Orders and fulfillment records. Consume fulfillment.created/updated. Publish shipment.in_transit, shipment.exception and shipment.delivered for Flow, Desk and Pulse.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Shipment list, tracking detail, carrier connection setup, manual update path and customer-facing timeline. Clearly show whether a state is carrier-confirmed or merchant-entered.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Build an adapter-based internal tracking layer. Carrier APIs and aggregation services can have paid plans, terms and rate limits; no open-source library can provide universal live carrier data by itself.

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

Multiple parcels per order work; duplicate/out-of-order webhooks do not rewind status; customer pages reveal only their order; carrier-sourced data is distinguished from manual data; unsupported carrier states degrade safely.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Merchant and customer screens

- **Shipment list:** order reference, parcel count, carrier, current status, last source update and exception flag. Allow filtering by untracked, in transit, exception, delivered and stale.
- **Shipment detail:** linked fulfilment and item quantities, tracking reference, normalized timeline, raw carrier status (sanitized), source type and last successful sync.
- **Carrier connections:** list only implemented adapters. Show credential status, webhook endpoint, test result, last success and last error. Do not display a carrier as connected before a successful test.
- **Manual update:** state, event time, note and source label. Require correction reason when changing a previously delivered/exception status.
- **Customer page:** order-scoped parcels and timeline, no full address or unrelated customer/order information. ETA is shown only when supplied by a trustworthy carrier adapter.

## 11. Shipment lifecycle

Normalized states: `label_created`, `accepted`, `in_transit`, `out_for_delivery`, `delivered`, `exception`, `returned_to_sender`, `unknown`. Keep source state and normalized state separate. A state transition records source, occurred time, received time and provider ID. Duplicate events are ignored. An older event cannot overwrite a newer authoritative state; an explicit correction requires a privileged manual action and audit. A single order can have multiple parcels and partial fulfilments. Shipment line quantities must reconcile to fulfilment lines.

## 12. Permission and operation contract

Register `trace.shipment.view`, `trace.tracking.manage`, `trace.manual_update`, `trace.carrier.manage`, `trace.webhook.manage` and `trace.export`. Public endpoints accept only random tracking tokens or verified order access. Carrier webhook endpoints authenticate provider signatures/secrets and enforce replay windows. Staff can create/update tracking references only for fulfilments in the same store.

## 13. Failure and acceptance cases

Test multiple parcels, partial quantities, deleted carrier, unsupported carrier, tracking number typo, stale ETA, duplicate webhook, invalid signature, replay attack, out-of-order statuses, delivered-state correction, webhook timeout, customer guessing of tracking URLs and order cancellation. Manual events must remain visibly marked as merchant-entered. No carrier API or live ETA is claimed when none is configured.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `shipment_tracking`: store, canonical fulfilment reference, carrier code/name, tracking number encrypted or access-controlled, tracking URL policy, public token hash, current normalized status and last sync time.
- `tracking_event`: shipment, provider event ID, normalized status, raw status code, event time, location, customer-safe description and source (`carrier` or `manual`).
- `carrier_adapter_config`: supported carrier and credential reference; `tracking_sync_job`: due time, attempts, last error and idempotency key.
- Uniquely constrain provider event IDs per shipment. Keep raw carrier payload minimal and redact personal data/credentials.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: link tracking to an existing fulfilment; select supported carrier or manual mode; request sync; correct a manual status with reason; view event history and delivery exception.
- Customer API: resolve a high-entropy, limited tracking token to a safe shipment projection and ordered timeline. It must not reveal customer email, full address, internal order notes or other fulfilments.
- Carrier polling/webhooks use registered adapters. If no live adapter/credential is configured, show tracking as manually updated and label the source; do not invent real-time status.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant links a carrier/tracking reference to an existing core fulfilment. Validate format and permitted tracking URL host; create a signed public tracking reference.
2. A configured carrier adapter polls or receives webhooks. Normalize provider states into a fixed taxonomy; deduplicate events and retain event time separately from received time.
3. Out-of-order updates do not regress a terminal delivered state without a correction event. Exceptions create a visible merchant alert, not an automatic refund/return.
4. Customer page displays only safe normalized events. Manual updates are visibly marked as manual and audited.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test malformed tracking number/URL, SSRF attempts, token guessing, carrier duplicate/out-of-order events, delayed webhook, invalid signature, carrier outage and manual correction.
- Verify deleted fulfilment, multiple packages/partial shipment, timezone display, status mapping and no personal data in public output.
- Confirm that no external tracking accuracy is claimed without a configured adapter and that Trace never creates labels or fulfilments.
