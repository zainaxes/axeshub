# Stack — App Specification

**Slug:** `stack`  
**Category:** Merchandising  
**App Market description:** Bundles, volume offers and cart incentives.  
**Target capability class:** Kaching and similar bundle / quantity-discount apps

## 1. Purpose and boundary

A server-authoritative offer engine for bundles, BOGO, quantity pricing, gifts, add-ons and cart upsells. This app owns offer definitions; core Products and Checkout remain authoritative for inventory and final payable totals.

## 2. Required product capabilities

- Fixed bundles, mix-and-match bundles, quantity breaks, volume pricing, BOGO and buy-X-get-Y rules.
- Optional gift products, cart add-ons, frequently-bought-together placements and post-add-to-cart upsell placements.
- Schedule windows, product/collection/customer eligibility, minimum cart value, usage limits, per-customer limits and code-based or automatic offers.
- Explicit discount priority and combinability rules. Resolve conflicts deterministically; show customers the actual applied discount before payment.
- Inventory-aware eligibility. A bundle cannot promise an unavailable variant; bundle components reserve/decrement inventory only through the core checkout/order transaction.
- Offer performance: impressions, adds, conversions, gross discount, net revenue and refund-adjusted results.

## 3. Data model

offer, offer_rule, offer_item, offer_schedule, offer_redemption, offer_usage_counter, offer_event. Store offer snapshots on cart/order lines so edits to a live offer never rewrite historical orders.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Use core product, pricing, inventory, cart and checkout services. Publish offer.impression, offer.added, offer.applied and offer.redeemed. Consume order.refunded to reverse usage/attribution where policy allows.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Offer list with status, type, start/end date and performance; a rule editor with a readable summary; live preview using real store products; conflict warnings; and an audit log. Do not put a second product catalogue or checkout in this app.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Medusa commerce modules are MIT-licensed and can be studied for commerce primitives, but adopting its entire commerce framework would duplicate Axes Hub core. Use only an independently reviewed compatible utility or pattern; do not copy enterprise-licensed Medusa paths.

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

All discount calculations are repeated and validated on the server; clients cannot alter a discount amount; conflicting offers resolve consistently; currency precision is correct; refunds and partial returns are reflected; inventory cannot oversell because of bundle UI.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
