# Match — App Specification

**Slug:** `match`  
**Category:** Merchandising  
**App Market description:** Relevant product recommendations and cross-sells.  
**Target capability class:** Product recommendation apps and frequently-bought-together widgets

## 1. Purpose and boundary

Recommend available, relevant products using the store’s own catalogue and order data, with curated fallback and no mandatory AI API.

## 2. Required product capabilities

- Related products by category, tags, vendor, product attributes and merchant selection.
- Frequently bought together using co-purchase counts calculated from paid orders with minimum-support thresholds.
- Recently viewed and complementary-product placements, with customer-consent-aware browser storage.
- Inventory, publication, region and current-product exclusion rules.
- Merchant controls for pin, exclude, ranking weight, fallback collection and placement limits.
- Recommendation impressions, clicks, add-to-cart and paid-order attribution.

## 3. Data model

recommendation_rule, recommendation_placement, co_purchase_pair, product_view_event, recommendation_event, recommendation_cache. Use bounded caches with invalidation on product/stock changes.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read Products, Orders and inventory; publish recommendation.impression/click/added. Blocks can render placements; Pulse measures outcomes.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Placement editor, product preview, rule configuration, fallback state and performance report. Do not label a random product list as “AI recommendations”.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Build the first version with SQL co-occurrence and rule-based ranking. Avoid hosted vector/search services and AI APIs. If a compatible MIT recommendation library is considered later, benchmark it against the real store catalogue first.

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

Unavailable/unpublished products never appear; co-purchase calculations exclude cancelled/refunded orders according to policy; recommendations are tenant-scoped; cached results invalidate; empty-data stores receive a merchant-selected fallback.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Recommendation slot editor

- **Slot list:** name, placement, strategy, page context, item limit and active state. Preview with actual catalogue items.
- **Strategy settings:** related by collection/tags, frequently bought together, recent views, category popularity or curated list. The merchant selects an explicit fallback.
- **Rules:** pin, exclude, eligible collection, price range and stock policy. Validate every reference against canonical Products/Inventory.
- **Storefront slot:** responsive product strip/grid that inherits theme tokens. Product title, price and URL are resolved from current Products service rather than stored snapshots.
- **Performance:** impressions, clicks, add-to-cart and attributed orders by slot/strategy with attribution window.

## 11. Ranking and cold-start behavior

Filter by store, publication, market and current availability before ranking. Strategy order and tie-breakers must be deterministic. Exclude current product and duplicate variants unless explicitly configured. Frequently-bought-together affinity is derived only from eligible paid order lines and has a minimum order-count threshold. Recent views use first-party bounded storage and expire. Cold-start stores show curated suggestions only when configured; otherwise return no slot content. “Popular” labels require an actual defined popularity metric and minimum sample.

## 12. Permission and operation contract

Register `match.slot.view`, `match.slot.manage`, `match.rule.manage`, `match.analytics.view` and `match.export`. Operations include CRUD slots/rules, preview, public recommendation query, impression/click event ingestion and bounded affinity rebuild. Public query input may include only a validated page/product/collection context; it must not accept arbitrary product IDs from another store.

## 13. Failure and acceptance cases

Test no purchase history, too few affinity records, current product exclusion, out-of-stock variant, product unpublication, collection deletion, pin/exclude conflict, duplicate impression, stale cache, recently-viewed expiry and API outage. Verify no discount is shown or applied by Match and recommendation failure never blocks product or cart rendering.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `recommendation_slot`: store, placement key, page type, max items, fallback policy, status and display config.
- `recommendation_rule`: slot, strategy (`manual`, `related`, `bought_together`, `recently_viewed`, `co_purchase`), filters, exclusions, ranking config and version.
- `recommendation_item`: manual product reference, sort order, effective dates and editor actor.
- `recommendation_event`: impression, click, add-to-cart and order attribution with pseudonymous session/canonical order reference where allowed. Product, price, stock and publication remain canonical service reads.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: create/manage slots; select strategy; preview with real catalogue; configure exclusions and fallback; view slot health/performance; reorder manual entries.
- Public API: return a bounded list of currently published, channel-visible, in-stock-if-required product references for a slot; accept impression/click events with deduplication.
- No discount, BOGO, bundle, loyalty reward or coupon creation belongs here. Offer-driven add-on mechanics belong to Stack; Match only suggests items without defining a financial incentive.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant configures a placement and strategy with explicit eligible product/collection boundaries and fallback behavior.
2. Request loads canonical product projection, removes current item/cart items where configured, applies filters, ranks candidates and returns a small result set.
3. When a strategy requires purchase history, use only permitted aggregated/co-purchase inputs; cold-start uses related attributes or merchant picks. Do not send raw customer identity to a third-party model.
4. Impression is recorded only when the slot is visible; click/add/order attribution uses bounded event IDs and defined attribution window. Product unpublishing or inventory changes take effect without stale recommendation cache.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test empty catalogue, new products with no history, deleted/unpublished candidates, no-stock filtering, duplicate recommendations, malicious slot keys and cache invalidation.
- Verify deterministic fallback, response limits, no leakage of hidden products across sales channels, no invented personalisation and no tracking before required consent.
- Confirm Match never writes price/discount/cart state and storefront failure leaves the page and checkout functional.
