# Axes Hub App Market — Final System Specification

**Purpose:** A first-party catalogue of 23 optional apps included in the Axes Hub product release. It is not a public third-party marketplace and does not install separate deployments.

Read `GLOBAL_AGENT_PROMPT.md` and `APP_BOUNDARIES_AND_CONTRACTS.md` before implementation.

## 1. Product behavior

- App Market is a dedicated destination in the existing Axes Hub admin navigation.
- All 23 apps appear in the catalogue. None are installed for a new store by default.
- Each app has one original, minimal vector mark, short name, one-line description and category.
- Selecting a card opens the app detail view. It must not install automatically.
- Detail view shows purpose, actual capabilities, real preview images, permissions, data accessed, storefront impact, dependencies, provider requirements, quotas/limits, compatibility, version and changelog.
- The primary action changes by state: `Install app`, `Open app`, `Update app` or `Uninstall app`.
- Search matches name, description and category. Filters include category and installation state.
- Do not show fabricated ratings, install counts, reviews, testimonials, popularity rankings or usage statistics.
- Installed apps are marked clearly but ordinary status must remain visually quiet.
- Do not add 23 app cards to the main dashboard. An app adds only its own navigation item and relevant context actions after installation.

## 2. Catalogue and registry

The code-owned registry defines: `slug`, `name`, `short_description`, `long_description`, `category`, `icon_component`, `version`, `minimum_platform_version`, `permissions`, `required_core_capabilities`, `optional_app_dependencies`, `storefront_surfaces`, `provider_requirements`, `quota_notes`, `routes`, `navigation`, `lifecycle_handler`, `changelog` and `documentation_path`.

Registry data is code-owned, not user-editable database content. Do not download executable code from the market. App code ships with Axes Hub; installation activates it for a specific store.

## 3. Installation state model

`not_installed -> installing -> installed -> updating -> installed`

Failure states: `install_failed`, `update_failed`, `uninstall_failed`. Removal path: `installed -> uninstalling -> not_installed`.

State transitions are server-authoritative. The UI polls or subscribes to lifecycle status; it must not assume that clicking a button means the operation succeeded.

### Install sequence

1. Authenticate the actor and resolve the active `store_id` server-side.
2. Require store-owner or app-install permission.
3. Verify compatibility and hard dependencies. Optional dependencies do not block installation.
4. Show a concise permission and data-use confirmation before activation.
5. Create/lock the installation row using a transaction and idempotency key.
6. Run safe per-store initialisation only: defaults, settings version and required initial records. Schema migrations are deployed centrally, not per store.
7. Register app routes, permissions, event consumers, storefront placements and scheduled tasks through central registries.
8. Verify activation health and only then mark `installed`.
9. Record actor, app version, timestamp and outcome in append-only audit history.
10. On failure, rollback incomplete activation safely, retain diagnostics and expose `Retry` without duplicate records.

### Update sequence

- Compare installed and available versions; show the changelog and any data-migration/permission change.
- Run backwards-compatible data migration in bounded batches where needed.
- Preserve in-flight jobs and historical records; pause only work required for a safe migration.
- Activate new routes/assets only after compatibility checks pass.
- Roll back app activation if migration fails; never drop data automatically.

### Uninstall sequence

- Require explicit confirmation and explain whether data will be retained.
- Disable the app's APIs, routes, navigation, storefront scripts, widgets, event consumers and future scheduled jobs for that store.
- Cancel or safely finish in-flight jobs; revoke app-specific provider credentials/tokens where appropriate.
- Preserve app data by default for a documented retention/recovery period. Historical order/refund/fulfilment snapshots remain readable through core modules.
- Provide a separate `Delete app data` action only where supported, with export, irreversible warning and owner-level permission.
- Make install/uninstall repeat-safe. Never delete core products, customers, orders, payments, inventory or pages.

## 4. Data model

Adapt to existing schema conventions. Minimum logical records:

- `store_app_installation`: `id`, `store_id`, `app_slug`, `status`, `installed_version`, `settings_version`, `installed_by`, `installed_at`, `updated_at`, `last_error_code`, `lifecycle_lock_version`. Unique `(store_id, app_slug)`.
- `store_app_settings`: `store_id`, `app_slug`, `settings_version`, validated `settings_json`, `updated_by`, `updated_at`. Unique `(store_id, app_slug)`.
- `store_app_audit_event`: `id`, `store_id`, `app_slug`, `actor_id`, `action`, `from_state`, `to_state`, `version`, `metadata_sanitized`, `created_at`.
- App permissions use the existing staff permission/role system. Do not create an app-specific staff identity table.
- Static app metadata remains code-owned in the registry.

Use a database constraint to prevent duplicate installation rows. Use transactional updates or a lock/version check for lifecycle transitions.

## 5. Runtime gating

- Every app API checks current installation state and actor permission server-side.
- Every storefront endpoint confirms active installation, enabled placement, store domain and allowed origin.
- The navigation resolver returns only installed apps visible to the actor.
- Client bundles are lazy-loaded only when the app route is visited. Storefront assets load only when a configured placement is active on that page.
- Event consumers check installation state at dispatch and before any external side effect.
- Jobs check installation state, store quotas and provider configuration before executing.
- An uninstall/disable race must prevent new events/jobs while safely finalising or cancelling already claimed work.

## 6. Permission model

Register granular scopes using the existing role system. Examples: `app.install`, `app.uninstall`, `app.settings.manage`, `app.data.export`, `app.data.delete`, and app-specific actions such as `proof.moderate`, `purse.issue_credit`, `flow.publish`, `desk.reply`, `rank.manage_redirects`.

- Store owner manages installation and role grants according to platform policy.
- Staff permissions are least-privilege and checked on every server action.
- Read-only staff must not see destructive actions.
- High-risk actions require confirmation and audit entry.

## 7. Navigation and interaction

- Add `App Market` to the existing platform navigation.
- After installation, place each app in a sensible existing navigation group. Avoid a second oversized sidebar or 23-item wall if the current admin supports grouped navigation.
- App detail remains reachable from App Market after installation.
- App cards, detail pages and navigation use the same mark, name and short description.
- Define loading, empty, no-results, install-in-progress, failure and permission-denied states.

## 8. Visual and copy requirements

Warm off-white: `#F7F5EE`; elevated surface: `#FFFEFA`; dull-black text: `#292923`; secondary text: `#68665D`; border: `#E7E3D8`. Follow the existing Axes Hub design tokens where equivalent.

- Compact cards with a small vector mark, name, one-sentence purpose and category.
- No gradients, emojis, bright generic tiles, excessive shadows, fake metrics or marketing copy.
- Detail pages are structured and scannable. Use short labels and direct feature descriptions.
- Real screenshots are captured from the working app. Do not create fake previews for unimplemented features.
- WCAG 2.2 AA and responsive behavior are required.

## 9. Cost and provider disclosure

Core app functionality should not require a paid third-party SaaS by default. This is not a guarantee of free unlimited hosting or delivery. App detail pages disclose any account, API key, quota, browser/vendor support, carrier API, SMTP, SMS or storage requirement.

Use existing Axes Hub hosting/database/storage and one central scheduler. Recheck published free-plan limits at implementation and launch. Free-plan quotas can change; design with usage caps and graceful degradation.

## 10. App Market acceptance tests

- New store has zero installed apps and exactly 23 catalogue entries.
- Installing an app activates only that store's features and does not affect other stores.
- Repeated install/update/uninstall requests are idempotent.
- Uninstalled app APIs, placements, navigation, events and scheduled tasks are inactive.
- App permissions are enforced server-side, including direct API calls.
- Core modules work when all optional apps are uninstalled.
- Failed lifecycle actions show an honest failure state and safe retry.
- Existing app data and canonical commerce data are not silently deleted.
- App Market is responsive, keyboard accessible and contains no fabricated statistics.
