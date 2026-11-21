# Pocket — App Specification

**Slug:** `pocket`  
**Category:** Storefront experience  
**App Market description:** Installable, app-like storefront experience.  
**Target capability class:** Basic PWA storefront apps

## 1. Purpose and boundary

Make a store installable from supported browsers and provide a safe app-like launch experience. This is a Progressive Web App, not a native iOS/Android app-store listing.

## 2. Required product capabilities

- Per-store web app manifest, name, short name, theme color, background color and validated icon set.
- Installability checks and browser-appropriate install guidance; never fake a native install prompt where the browser controls it.
- Service worker for static shell/assets and explicitly safe public content caching.
- Offline fallback page and optional read-only cached public product pages where privacy and freshness rules permit.
- Cache versioning, stale asset cleanup and an admin preview/validation screen.
- No caching of checkout, payment, customer account, personalized cart, admin, private API or sensitive responses.

## 3. Data model

store_pwa_config, pwa_asset, pwa_cache_version, pwa_event. Cache manifests are per store and versioned; no private customer data in service-worker caches.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read theme/storefront configuration. Signal is a separate app for browser push and is not required for installability. AxesBuilder controls storefront routes and components.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

PWA setup, icon validation, install preview, diagnostics and clear explanation of supported browser behavior. Avoid calling it a native app.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Use browser standards and the existing Next.js/Worker deployment. A service-worker library can be considered only after verifying its current license and compatibility with the actual Cloudflare build. Keep offline behavior narrow and testable.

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

Manifest validates; service worker updates safely; private routes are network-only; logout clears any user-scoped caches; offline page works; Lighthouse/PWA checks are run on the real deployed storefront.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. PWA configuration screens

- **Identity:** app name, short name, theme/background colors, display mode and start URL. Validate length, allowed characters and scope.
- **Icons:** use store-owned Assets; generate required sizes/variants through the existing image pipeline. Show dimensions, maskable readiness and preview. Do not silently crop the merchant logo in a way that changes brand identity.
- **Installability:** show actual manifest/service-worker/domain requirements and browser support state. Trigger install UI only in response to the browser's supported install event and user action.
- **Offline policy:** allow only explicitly supported public routes/assets. Show the allowlist and cache version, not a generic “works offline” promise.
- **Release status:** current worker/manifest version, last publish and update state. Rollback uses a previous known-good version.

## 11. Cache and service-worker rules

PWA release states: `draft`, `published`, `superseded`, `failed`. Cache static fingerprinted assets by immutable URL. Any HTML/catalogue cache must be public, store-scoped and safely invalidated. Explicitly deny account, admin, cart, checkout, payment, personalised API, response with private/no-store directives, and any authenticated `Set-Cookie` response. Never queue offline purchase actions. Service worker activation must use a safe update strategy, avoid breaking an in-progress checkout and clean only cache namespaces owned by this store/app version. Browser storage eviction is expected and must not corrupt the site.

## 12. Permission and operation contract

Register `pocket.view`, `pocket.settings.manage`, `pocket.icons.manage`, `pocket.publish`, `pocket.rollback` and `pocket.cache_policy.manage`. Public resources are limited to the current store's manifest, worker and allowlisted assets. No customer account or order data is available through Pocket.

## 13. Failure and acceptance cases

Test unsupported browser, invalid manifest, missing icon size, domain/scope mismatch, worker install failure, offline product page, stale cache, store theme change, app uninstall, cache storage eviction, private response accidentally marked cacheable and an update during checkout. Verify no authenticated/private endpoint enters any cache under all tested navigation paths.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `pwa_config`: store, enabled state, app name, short name, theme/background colors, start URL, display mode, icon asset refs and version.
- `pwa_asset`: verified icon sizes/type/hash and publication state.
- `service_worker_release`: build version, cache schema version, activated timestamp and rollback status. Do not persist customer/order data in app-owned caches or database snapshots.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: validate manifest fields/icons, preview install prompt appearance, publish config, view compatibility/cache diagnostics and roll back prior config.
- Public assets: serve a versioned manifest and generated service worker with strict scope. Caching uses an explicit allowlist of public static assets and public pages; authenticated/admin/cart/checkout/payment/account responses are network-only and must never enter Cache Storage.
- No push subscription or notification campaign API belongs here; Signal is separate.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant configures app identity and supplies approved icon assets; server validates MIME, dimensions and safe object references.
2. Publish emits a versioned manifest/service worker with narrow scope. The service worker precaches only a minimal static shell and uses safe runtime caching for approved public assets.
3. On activation, old cache generations are retired after the new worker is healthy. Offline mode displays a truthful offline fallback; it never claims checkout is available offline.
4. Rollback changes the worker/config version and prompts clients to update without serving stale authenticated data.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test manifest validation, icon formats, service-worker scope/upgrade, stale cache cleanup, offline navigation and multiple store origins.
- Prove no authenticated/API/admin/cart/checkout/payment/account responses enter caches and no service worker intercepts sensitive POST requests.
- Measure installability and performance on real mobile browsers; test worker rollback and app disable/uninstall without breaking normal storefront access.
