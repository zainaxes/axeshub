# Axes Hub App Market — System Specification

## Goal

Create a first-party App Market inside the existing Axes Hub admin. It contains optional apps that are already part of the Axes Hub codebase but are **not enabled for every store by default**. A merchant can browse an app, open its detail screen, understand its purpose and permissions, and install it. Once installed, the app becomes available in that store's navigation and activates only its own features.

This is not an external marketplace of third-party vendors and not a collection of separate SaaS deployments. It is a modular capability system inside the existing platform.

## App catalogue

| App | One-line purpose |
|---|---|
| **Proof** | Reviews, verified purchases and testimonials |
| **Stack** | Bundles, BOGO and quantity offers |
| **Keeps** | Wishlists and saved items |
| **Find** | Storefront search and filters |
| **Perk** | Loyalty points, referrals and tiers |
| **Purse** | Gift cards and store credit |
| **Capture** | Forms and popup placements |
| **Cohort** | Dynamic customer segments |
| **Flow** | Event-driven marketing workflows |
| **Desk** | Support tickets and customer support inbox |
| **Ping** | Storefront live chat |
| **Return** | Returns, exchanges and warranty requests |
| **Trace** | Branded shipment tracking |
| **Pulse** | Advanced store analytics |
| **Split** | A/B testing and experiments |
| **Rank** | Technical SEO tools |
| **Match** | Product recommendations |
| **Restock** | Back-in-stock waitlists |
| **Nudge** | Conversion widgets and merchandising cues |
| **Account** | Customer account and order portal |
| **Pocket** | Installable PWA storefront |
| **Signal** | Browser push management |
| **Blocks** | Reusable page sections and templates |

Names are provisional product names. Check trademark, domain and app-store conflicts before public release. Do not add “Axes” before or after these names.

## App Market UI

### Market listing

- A clean page titled **App Market** with search, category filters and a simple installed/not-installed filter.
- Each app appears as one compact card containing its original vector mark, app name, one short sentence and a small category label. Do not show fabricated ratings, install counts, reviews or usage statistics.
- The card is a navigation surface. Clicking it opens the app's detail screen; it must not immediately install the app.
- The market remains available regardless of how many apps are installed.

### App detail screen

Show:

1. Original app mark, name and one-sentence description.
2. The problem it solves and the actual features available.
3. Screenshots or real interface previews from the implementation, never mock UI that differs from the shipped app.
4. Data and permissions used, storefront impact, required configuration and any external credentials/services.
5. Dependencies on other Axes Hub modules or optional apps.
6. Version, compatibility and changelog.
7. One primary action: **Install app**, **Open app**, **Update app** or **Uninstall app**, according to state.

Never describe a third-party service as included for free when the merchant must supply its own account or credentials.

### After installation

- Add the app's route/navigation item only for the store where it is active.
- Add relevant settings/placement surfaces only after installation.
- Do not add a permanent dashboard card for every available app. The dashboard should remain focused on commerce operations.
- An app can expose small context actions in an existing module only when it is installed and the user has permission.

## Installation lifecycle

Use a central registry with app metadata and typed lifecycle handlers. Recommended state model:

`not_installed -> installing -> installed -> updating -> installed`

Failure state: `install_failed`, with safe retry and a recorded reason. Uninstall transitions through `uninstalling` to `not_installed`.

Install procedure:

1. Authenticate and confirm the current store context.
2. Check app compatibility, required dependencies and owner/admin permission.
3. Show any required permission/credential disclosure before install.
4. Create/update the store installation record using an idempotent transaction.
5. Run only safe per-store activation tasks or seed configuration. Structural database migrations belong to deployment/release migrations, not a custom SQL schema operation per shop.
6. Register the app's capabilities, navigation, event subscriptions and storefront placements.
7. Verify health and mark installation active only after success.
8. Record actor, timestamp, app version and lifecycle outcome.

Uninstall procedure:

- Stop app event consumers, scheduled work, storefront injections and dashboard routes for that store.
- Revoke app-specific tokens/credentials and remove cached derived state.
- Preserve app data by default for a documented recovery window. Provide an explicit separate “delete app data” action with a clear irreversible warning and export option where appropriate.
- Never delete canonical core records such as products, customers, orders or payments because an app is uninstalled.
- Make repeated install/uninstall operations safe and idempotent.

## Recommended architecture

### Registry versus installation state

- `app_registry`: static, code-owned metadata: slug, name, description, category, icon component, app version, required Axes Hub version, dependencies, permissions and route definitions.
- `store_app_installations`: one row per store/app with status, installed version, settings version, install actor, timestamps and error state.
- `store_app_settings`: validated app configuration, scoped by store and app.
- `app_audit_events`: append-only install, update, uninstall and permission events.
- App-owned domain tables: shared multi-tenant tables with mandatory `store_id`, or an equivalent row-level security model.

Do not create 23 databases or 23 deployed Workers. Do not use dynamic runtime code downloaded from the marketplace. The code ships with the Axes Hub release; installation enables a capability for one store.

### Runtime gating

- Server APIs check installation state and user permission on every request. Hiding a menu item is not authorization.
- A storefront app endpoint returns no app content/config when the app is not installed or its placement is disabled.
- The app registry drives navigation; inactive apps must not load their client bundles.
- Event subscriptions are registered centrally and dispatch only to stores with an active install.
- Background jobs must carry `store_id`, `app_slug`, an idempotency key and an execution deadline/attempt limit.
- App-owned tables should be empty for stores that never installed the app; avoid periodic scans of all stores for inactive features.

### Shared contracts

All apps use the same core service contracts for Products, Variants, Inventory, Customers, Orders, Carts, Discounts, Payments, Storefront, Assets and Events. App code must not directly mutate another module's tables when a service API exists.

Use versioned events such as `order.paid.v1`, `inventory.changed.v1` and `customer.created.v1`. Event payloads include store scope, event ID, occurred-at timestamp and source. Consumers must be idempotent.

## UX design standard

- Warm off-white base `#F7F5EE`, elevated surface `#FFFEFA`, dull-black primary text `#292923`, secondary text `#68665D`, border `#E7E3D8`.
- Original individual SVG marks, no emoji logos, no generic colorful app tiles and no gradients.
- Consistent app header, compact tabs, tables with real operational data, explicit empty/loading/error states and clear danger confirmations.
- No over-explaining, generic AI copy, invented metrics, fake activity or fake testimonials.
- Responsive layout and WCAG 2.2 AA baseline.

## No monthly service bill: actual boundary

The implementation should not require a paid third-party SaaS to operate its core data features. That does **not** make every capability costless or unlimited:

- Hosting, database storage, database compute, object storage, logs, request volume and background execution consume quotas and may become chargeable as stores grow.
- Email and SMS delivery require a merchant-owned service/provider or a separately priced Axes service. A workflow engine cannot deliver email for free simply because code exists.
- Browser push uses browser/vendor push infrastructure and requires valid permission, endpoint and VAPID handling.
- Live carrier updates require carrier APIs, webhooks or a tracking aggregator; an internal tracking page does not create universal carrier access.
- Live chat, analytics ingestion and workflow scheduling can create significant request/event volume.
- Open-source code eliminates some license/service costs; it does not eliminate hosting, operations, security maintenance or network delivery costs.

Design every app with quota controls, usage visibility, bounded jobs, retention rules and graceful degradation. Do not promise unlimited usage or a permanent zero-cost operating model.

### Current Cloudflare Workers Free constraints to design around

As checked on 15 November 2026, Cloudflare documents the Workers Free plan with 100,000 requests per day, 10 ms CPU time per HTTP request, 128 MB memory and a maximum of five Cron Triggers per account. Cron Trigger CPU time on the Free plan is also documented as 10 ms per invocation. Treat these as current published limits, not a permanent guarantee; recheck them before launch.

Consequences: do not create one Cron Trigger per app; use a central scheduler, indexed due-job selection, very small bounded work units and a measured job runner. Do not perform email campaigns, mass analytics aggregation, large reindexing or long-running workflow steps inside a single Free Cron invocation. Run load tests with realistic store counts and event volumes. If the business needs exceed the free limits, either constrain usage, move heavy work to merchant-configured infrastructure, or budget for the required compute.

Source: [Cloudflare Workers platform limits](https://developers.cloudflare.com/workers/platform/limits/) and [Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/).

## Implementation order

1. App Market registry, install state, permissions, audit events and navigation gating.
2. Low-external-dependency apps: Keeps, Match, Restock, Rank, Nudge, Proof, Stack.
3. Customer retention and data apps: Perk, Purse, Cohort, Pulse, Split.
4. Support and post-purchase apps: Desk, Ping, Return, Trace, Account.
5. Marketing and distribution apps: Capture, Flow, Signal, Pocket.
6. AxesBuilder integration: Blocks.

This is an implementation sequence, not a requirement to release all at once. Ship one app fully, test it on real store data, then move to the next.
