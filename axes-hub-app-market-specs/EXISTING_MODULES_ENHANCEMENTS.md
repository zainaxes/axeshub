# Existing Axes Hub Modules — Enhancement Specification

## Rule: strengthen the core; do not duplicate optional apps

This document applies only to the existing Axes Hub areas. Their purpose is to remain the canonical operational layer. Optional apps provide specialised interfaces and workflows on top of them. Do not move core records into apps or build duplicate editors, catalogues, customer records, orders or reports.

## AxesBuilder — core page editing

**Enhance:**
- Stable page/section schema with explicit schema versions and safe migrations.
- Responsive editing for desktop/tablet/mobile, with clear viewport preview and no unexpected layout shifts.
- Theme-token integration for color, typography, spacing, radius, border and container widths.
- Reusable native components and saved page sections through a documented extension API.
- Conversion-oriented editing controls: CTA destinations, product/collection bindings, announcement placements and section visibility.
- Draft/published versions, undo/redo, revision history, preview links and safe rollback.
- Real storefront rendering parity; editor-only components must never leak into production.
- A/B test integration point for **Split**, not a second A/B engine.

**Boundary:** AxesBuilder owns page documents, layout, rendering and publishing. **Blocks** adds optional templates and reusable section packs. **Nudge** provides optional storefront widgets. **Split** runs experiments. **Rank** provides SEO metadata. Do not rebuild these app features inside AxesBuilder.

## Products — canonical catalogue and inventory

**Enhance:**
- Product/variant bulk editing, import validation, media ordering, SKU/barcode validation and product status management.
- Inventory by location where supported, low-stock thresholds, inventory history and safe adjustment audit.
- Product options/variants with validation, archive/restore and stable IDs.
- Product data quality checks: missing images, alt text, SKU conflicts, incomplete variants and invalid prices.
- Product-level reporting links and extension slots for installed apps.

**Boundary:** Products owns products, variants, media references and stock truth. **Stack** owns offer/bundle definitions; **Match** owns recommendation rules; **Proof** owns review records; **Restock** owns waitlist subscriptions; **Nudge** owns conversion widgets; **Find** owns search ranking/rules. An app must call product/inventory services and cannot maintain an alternative product catalogue or inventory count.

## Orders — canonical transaction lifecycle

**Enhance:**
- Clear order timeline with payment, fulfillment, status changes, notes and actor/source attribution.
- Partial fulfillments, multiple tracking references, partial refunds, payment reconciliation and immutable order snapshots.
- Safe bulk actions with preview, permission checks, idempotency and per-row error results.
- Order search by ID, customer, email, SKU, payment reference and tracking number with scoped access.
- Webhook/event reliability and reconciliation tools for stuck payment/fulfillment states.

**Boundary:** Orders owns the order and its financial/fulfillment truth. **Return** owns return cases and exchange requests; **Trace** owns the customer-facing tracking experience and carrier-event normalization; **Desk** and **Ping** may link to orders but cannot create competing order histories. Refund completion must come from a gateway confirmation or an explicit audited manual flow.

## Customers — canonical customer identity and profile

**Enhance:**
- Deduplicated customer identity based on verified signals, with a safe merge workflow and audit history.
- Complete purchase timeline, addresses, tags, consent status, notes and source attribution.
- Data export, deletion request and consent withdrawal workflows.
- Better search, filters, bulk tagging and import validation.
- Clear separation between internal support notes and customer-visible data.

**Boundary:** Customers owns profiles, identity and consent. **Cohort** defines dynamic segments but does not duplicate customer records. **Perk** owns loyalty ledger; **Purse** owns monetary credit/gift-card balances; **Keeps** owns saved lists; **Account** is the customer portal. Apps reference customer IDs through scoped APIs.

## Analytics — default operational reporting

**Enhance:**
- Reliable date-range sales overview with gross sales, discounts, refunds, net sales, taxes and shipping clearly separated.
- Product and order snapshots with consistent metric definitions.
- Revenue reconciliation against Orders and Payments.
- Repeat-purchase and returning-customer overview using canonical customer/order data.
- Data freshness labels, timezone/currency handling, exports and query-performance controls.

**Boundary:** Analytics remains the built-in overview and essential business reporting surface. **Pulse** adds deeper exploration, funnels, cohorts, attribution and saved reports. **Split** owns experiment evaluation. Installed apps can publish metrics through a documented metric contract; they must not silently redefine core revenue.

## Marketing — core campaign administration

**Enhance:**
- Campaign list, draft/active/paused states, audience selection, campaign naming and UTM conventions.
- Central consent/suppression controls and clear campaign delivery status.
- Shared template tokens, preview, scheduling and campaign audit history.
- Integration settings for merchant-owned channels/providers.

**Boundary:** Marketing owns campaign records and shared channel settings. **Capture** collects leads/forms; **Cohort** builds audiences; **Flow** executes automated journeys; **Signal** manages browser push. Do not embed a second workflow canvas, segmentation engine or push subscription database into Marketing.

## Cross-module contracts

- All extensions use stable service interfaces and versioned events, not direct cross-module table writes.
- A core module must still work when every optional app is uninstalled.
- Optional apps may add tabs, panels or context actions only when installed and authorised.
- Core module screens must not show empty controls for uninstalled apps.
- Changes to core schemas require backwards-compatible migrations and updates to dependent app contracts.

## Acceptance

Each existing module remains independently usable with all 23 apps disabled. There is one source of truth for every product, customer, order, payment, inventory record, page document and consent record. App install/uninstall must not corrupt or delete core data.
