# Axes Hub — Existing Core Module Enhancements

**Status:** Separate specification for the existing Axes Hub areas. This file improves core modules without absorbing optional-app functionality. Follow `APP_BOUNDARIES_AND_CONTRACTS.md`.

## Global rule

Core modules must remain useful when all 23 optional apps are uninstalled. They own canonical commerce and editing records. Optional apps extend core screens only through installed, authorised integration points.

## 1. AxesBuilder — core page editor

**Enhance:** reliable drag/drop and keyboard component arrangement using the current document model; responsive desktop/tablet/mobile preview; theme-token integration for typography, spacing, colors, buttons, borders and responsive defaults; built-in section insertion; undo/redo; autosave status; draft/published versions; safe restore; page-level SEO title/description and social preview; component validation; draft preview; publish confirmation and conflict handling.

**Do not add here:** advanced reusable template library or saved block packs (**Blocks**), experiment creation/statistics (**Split**), marketing forms/popups (**Capture**) or recommendation placements (**Match**). Core AxesBuilder remains the editor and publisher.

## 2. Products — canonical catalogue and inventory entry

**Enhance:** product/variant CRUD; bulk edit; import/export validation; duplicate SKU handling; media management; attributes/options; product status; channel/market visibility; collection assignment; inventory quantities and adjustment history through the Inventory service; supported cost fields; SKU/barcode validation; product completeness checks and audit history. Show low-stock information in the admin but do not send customer alerts.

**Do not add here:** bundle offer builder (**Stack**), wishlists (**Keeps**), recommendations (**Match**), customer-facing badges/size-chart widgets (**Nudge**) or restock waitlists/notifications (**Restock**). Products remains the source of product and variant truth.

## 3. Orders — canonical order operations

**Enhance:** accurate order list/detail and filters; payment/fulfilment states; immutable line snapshots; tax/shipping/discount breakdown; internal notes; safe manual status operations; fulfilment creation; shipment reference entry where core order operations already support it; invoice/packing documents where supported; audit history; refund requests through Payments; partial refund/fulfilment state; customer/order timeline with links to installed app features.

**Do not add here:** RMA workflow (**Return**) or branded tracking portal/normalized carrier events (**Trace**). Orders remains the source for orders and fulfilments.

## 4. Customers — canonical customer records

**Enhance:** single customer profile; verified contact fields; addresses; core tags/notes; consent/privacy state; order history; basic value totals; duplicate detection and safe audited merge; search/filter/export permissions; data-access and deletion/anonymisation workflow; timeline of core commerce events and links to installed support/loyalty/account apps.

**Do not add here:** segment rules (**Cohort**), loyalty points (**Perk**), monetary credit/gift cards (**Purse**), storefront portal (**Account**) or wishlists (**Keeps**). Customers owns identity and profile data.

## 5. Analytics — essential business overview

**Enhance:** core sales, order count, average order value, top products, basic customer/order summaries, operational trends, gross/net definitions, currency/timezone selection, refund treatment, data freshness, lightweight date comparison and export.

**Do not add here:** advanced funnels/LTV/attribution exploration (**Pulse**) or experiment statistics (**Split**). Core Analytics remains the default dashboard and canonical reporting baseline.

## 6. Marketing — campaign administration

**Enhance:** campaign list/lifecycle; draft/ready/scheduled/sent/failed states; naming and UTM conventions; template selection; delivery status; shared provider/channel connection settings for supported channels; consent/suppression preview; campaign history and provider error details.

**Do not add here:** form/popup editor (**Capture**), segment builder (**Cohort**), visual workflow engine (**Flow**) or browser push subscription/campaign management (**Signal**). Marketing links to the owner app instead of duplicating its settings.

## 7. Shared core improvements

Implement once, centrally: typed service contracts for Products, Inventory, Customers, Orders, Carts, Discounts, Payments, Fulfilments, Pages, Themes, Assets and Consent; staff permission registry; versioned event envelope and outbox/deduplication; bounded central job scheduler; unified audit trail; shared UI primitives/design tokens; standard error codes; notification-provider adapter interface; and object-storage access controls.

## 8. Core acceptance criteria

- Each core area remains usable with all optional apps disabled.
- No duplicate product, inventory, customer, order, payment, page or campaign source of truth is introduced.
- App-specific navigation/context panels appear only when installed and authorised.
- Core migrations are backwards-compatible and do not delete store data.
- No optional app is required for browse, cart, checkout, order placement or canonical order access.
