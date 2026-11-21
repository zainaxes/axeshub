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
