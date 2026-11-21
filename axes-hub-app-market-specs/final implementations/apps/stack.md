# Stack — App Specification

**Slug:** `stack`  
**Category:** Merchandising  
**App Market description:** Bundles, volume offers and cart incentives.  
**Target capability class:** Kaching and similar bundle / quantity-discount apps

## 1. Purpose and boundary

A server-authoritative offer engine for bundles, BOGO, quantity pricing, gifts and explicitly incentivised add-ons. This app owns offer definitions; core Products and Checkout remain authoritative for inventory and final payable totals.

## 2. Required product capabilities

- Fixed bundles, mix-and-match bundles, quantity breaks, volume pricing, BOGO and buy-X-get-Y rules.
- Optional gift products and offer-backed cart add-ons/post-add-to-cart placements. Non-discounted related or frequently-bought-together recommendations belong to Match.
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

Medusa can be reviewed for commerce domain patterns, but do not assume every package, path or extension has identical licensing. Verify the pinned repository/package license before reuse. Adopting its commerce framework would duplicate Axes Hub core; use the native offer model and existing Discounts/Checkout services.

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

## 10. Offer editor and merchant screens

- **Offer list:** show name, offer type, status, active window, priority and redemptions. Filters cover status/type/date. No invented revenue or conversion numbers.
- **Offer builder:** type-specific steps for eligible products/variants, components, quantity thresholds, reward, schedule, customer eligibility and limits. Hide irrelevant controls for the selected offer type.
- **Price simulation:** merchant selects real products/variants and a sample cart. Show base subtotal, eligible units, applied offer, other discount interactions, tax/shipping treatment and final estimate. Label simulation as a preview, not an order quote.
- **Placement editor:** configure where the offer is presented. Preview at current theme breakpoints and ensure the offer widget only shows when server eligibility says it is valid.

## 11. Offer states and calculation rules

Offer states: `draft`, `scheduled`, `active`, `paused`, `ended`, `archived`. Redemption states: `reserved`, `committed`, `released`, `reversed`. A published offer version is immutable; editing creates a new version. Define a stable priority, exclusivity and stacking matrix. Quantity tiers must specify whether quantity is calculated per variant, product, eligible group or cart. BOGO must explicitly state whether the cheapest eligible item is discounted and how multiple qualifying groups are paired. Mix-and-match bundles must have deterministic component selection. A reservation expires if checkout does not complete; only the checkout service commits it.

## 12. Permission and operation contract

Register `stack.view`, `stack.offer.create`, `stack.offer.publish`, `stack.offer.pause`, `stack.offer.archive`, `stack.offer.analytics` and `stack.offer.export`. Operations include CRUD draft, validate, simulate, publish, schedule, pause, archive, resolve public eligibility, reserve redemption, commit/release redemption and read performance. Only Checkout may decide the final payable amount; Stack must call the central promotion contract and store its returned calculation snapshot. Stack may display an add-on only when it is part of a configured offer; generic product recommendation slots belong to Match.

## 13. Failure and acceptance cases

Test discount stacking permutations, same-priority conflicts, currency mismatch, rounding, cart edits after quote, changed stock, expired schedules, usage caps under concurrent checkout, customer limit race, partial refund, cancelled checkout and replayed webhook. Verify no client can submit a custom price or free-gift entitlement. Ensure an app outage fails closed for offer discounts but does not break normal cart/checkout. Test migration of active offers and preservation of committed order snapshots.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `offer`: `id`, `store_id`, `name`, `type`, `status`, `priority`, `starts_at`, `ends_at`, `timezone`, `currency_policy`, `combinability_group`, `exclusive`, `published_version`, `created_by`, timestamps.
- `offer_version`: immutable version number, rule JSON/schema version, published snapshot and `published_at`.
- `offer_item`: offer/version, eligible product/variant/collection reference, quantity bounds, component role and reward target.
- `offer_redemption`: offer/version, cart reference, customer reference where available, reservation token hash, state, expiry, committed order reference and reversal reason.
- `offer_usage`: scoped counters for global/customer limits with unique idempotency key. Index active schedules and eligibility lookups. Do not persist an independent stock quantity or final order price.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: create/update draft; validate rule graph; simulate a real sample cart; preview placement; publish immutable version; schedule/pause/archive; inspect redemption and performance; export offers.
- Checkout-facing service: evaluate eligible offers for a server-owned cart snapshot; request a redemption reservation; commit or release it from checkout outcome; calculate refund/partial-return attribution. Return a typed explanation containing eligible items, discount proposal, conflict reason and expiry—not an authoritative client price.
- `Stack` must call core Discounts/Checkout for final totals. Only offer-specific incentive rules are stored here. A recommendation without a defined financial incentive belongs to Match.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant creates a draft, selects one offer type, defines included/excluded variants, qualifying quantity, reward, schedule, limits and stacking policy. Validation blocks impossible combinations.
2. Publish creates immutable version N. A change to a published offer creates N+1; historic carts/orders keep their version snapshot.
3. Checkout requests evaluation against current cart, stock and customer eligibility. Stack reserves a limited redemption with expiry; Checkout performs the authoritative price calculation and commits usage only on successful order placement.
4. Cart changes, stock changes, payment failure, timeout or cancellation trigger re-evaluation or release. Refund events reverse attribution/usage only under the configured policy; they never rewrite historic order lines.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test every offer type including cheapest-item BOGO rules, mix-and-match grouping, per-variant versus group quantity, rounding, multiple currencies, overlapping priorities and stacking matrices.
- Race-test global/customer caps, reservation expiry, two checkouts claiming the final eligible redemption, stock changes, duplicate commit/release and refund reversal.
- Prove the browser cannot alter reward amount, qualifying products, payable total or redemption identity. With Stack unavailable, normal core checkout must still succeed without the offer.
