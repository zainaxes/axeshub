# Nudge — App Specification

**Slug:** `nudge`  
**Category:** Conversion  
**App Market description:** Storefront conversion widgets and merchandising cues.  
**Target capability class:** Conversion features bundled into Vitals and similar apps

## 1. Purpose and boundary

A controlled library of storefront components that increase clarity and reduce purchase friction, without inventing scarcity or duplicating AxesBuilder.

## 2. Required product capabilities

- Sticky add-to-cart, cart progress indicator, shipping threshold message, product badges and announcement strips.
- Size/fit guide and custom information tabs with variant- or product-specific content.
- Trust/information sections, delivery/returns messaging and payment-method display driven by real store configuration.
- Low-stock or availability messaging placements driven by actual Inventory data; recently viewed and product recommendation lists belong to Match, while back-in-stock notifications belong to Restock.
- Per-device visibility, page targeting, schedule and theme-token settings.
- Basic impression/click metrics with performance budget and accessibility checks.

## 3. Data model

conversion_widget, widget_instance, widget_rule, widget_event, size_guide, product_size_guide_link. Reuse AxesBuilder content records and design tokens where appropriate.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Use core inventory, shipping configuration, product and cart APIs. Blocks/AxesBuilder provide placement slots. Pulse consumes widget events.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Widget library, configuration drawer, preview and active placements. This is not a second page editor; use the existing builder for page structure.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No external application is necessary. Use native React components and the platform’s existing theme/design-token system.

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

No false stock/scarcity statements; widgets are keyboard accessible; cart totals stay server authoritative; no widget blocks checkout; disabled/uninstalled widgets send no storefront code.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Widget screens and storefront behavior

- **Widget list:** widget type, name, placement, targeted resources, schedule and status. A preview link opens the matching preview, not a second editor.
- **Widget editor:** only fields relevant to that widget type. Use short labels and compact controls; avoid a general-purpose visual page builder.
- **Sticky add-to-cart:** follows the existing product form's selected variant and quantity. It must not maintain a competing variant selector or cart state.
- **Badge manager:** select controlled display text/style and product/collection targeting. Dynamic low-stock label requires a configured threshold and authoritative inventory.
- **Size chart:** define accessible row/column table or select an image with alt text, unit labels and product mapping.
- **Announcement/cart progress:** schedule, placement and threshold. Progress calculation reads the exact subtotal definition used by core cart service.

## 11. Widget lifecycle and rules

Widget states: `draft`, `published`, `paused`, `scheduled`, `ended`. Publish only after placement and targeting validate. Multiple widgets at the same placement require defined priority; avoid stacking duplicate bars or overlapping sticky controls. Sticky add-to-cart disables while variant is invalid, unavailable or request pending. A cart progress threshold may display an incentive message but cannot grant or calculate a discount. Merchant-authored trust copy is clearly merchant content; no fake security/guarantee badge. Widget configs are versioned so a bad publication can roll back.

## 12. Permission and operation contract

Register `nudge.view`, `nudge.widgets.manage`, `nudge.publish`, `nudge.size_charts.manage`, `nudge.analytics.view` and `nudge.export`. Public API returns only active, page-eligible widget config and current canonical product/cart state. Merchant operations include CRUD, preview, validate, publish, schedule, pause, rollback and size-chart mapping. Nudge cannot write Products, Inventory, Discounts or Carts.

## 13. Failure and acceptance cases

Test variant changes after sticky bar loads, quantity update, stock reaches zero, cart update from another tab, discount changes subtotal, overlapping widget placements, hidden mobile controls, long merchant badge text, missing size chart, delayed API, theme token changes and uninstall. Verify zero duplicate add-to-cart submissions, no fake scarcity, no discount mutation and no visible layout shift from widget loading.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `widget`: store, type (`sticky_cart`, `badge`, `size_chart`, `announcement`, `progress`, `stock_message`), status, placement, visibility conditions, schedule and version.
- `widget_config`: type-specific validated settings with schema version; references approved assets or canonical product attributes.
- `widget_event`: view/click/dismiss, slot, page, anonymous session and timestamp with deduplication/retention limits.
- `size_chart`: product/collection scope, unit system, ordered measurement rows and version. No independent product badge truth or discount/recommendation records.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: create/edit/preview/publish/pause widget; define responsive placement; set display conditions; manage size-chart data; inspect lightweight engagement.
- Public renderer: resolve installed widget configuration for current route/product; validate product context; return minimal presentation config. Sticky cart action calls existing Cart service; progress is display-only and derives from server cart state.
- Announcement bars are presentation-only. Popups/forms are Capture. Product recommendations are Match. Reviews are Proof. Discount/offer application is Stack/core Checkout.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant chooses a widget type and only sees fields relevant to that type, then selects placement and visibility conditions.
2. Preview renders against current theme breakpoints and actual product/cart data. Publishing creates an immutable config version and schedules cache invalidation.
3. Storefront lazy-loads the widget only when its page and conditions match. Each action calls the relevant core service; a failed widget fails closed without blocking page/cart/checkout.
4. Engagement events are sampled/bounded where needed and do not contain unnecessary customer data. Pause/uninstall removes rendering and queued work.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test theme conflicts, keyboard access, small screens, sticky overlap with mobile browser controls, safe-area insets, reduced motion, long product titles and missing size-chart data.
- Verify a progress widget never calculates or changes discounts, sticky cart never duplicates cart lines, badges reflect canonical conditions and announcement text cannot inject HTML.
- Test lazy loading, layout stability, config invalidation, no display when app disabled and no interference with Capture/Match/Proof/Stack.
