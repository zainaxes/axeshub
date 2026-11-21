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
