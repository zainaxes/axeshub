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
