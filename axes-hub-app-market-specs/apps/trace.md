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
