# Pulse — App Specification

**Slug:** `pulse`  
**Category:** Analytics  
**App Market description:** Advanced store performance and customer analytics.  
**Target capability class:** Entry-level Triple Whale and analytics app capabilities

## 1. Purpose and boundary

Add advanced, decision-focused analytics while the existing Analytics module remains the default store overview and core reporting surface.

## 2. Required product capabilities

- Canonical event funnel: product view, search, add-to-cart, checkout started, order paid, refund and repeat purchase.
- Gross sales, discounts, taxes, shipping, refunds, net sales and contribution/profit estimates with clearly stated cost-data assumptions.
- Product/variant performance, conversion, refund rate, repeat purchase, customer lifetime value and cohort retention.
- Attribution by UTM/source/referrer and first/last-touch model, with a visible “modelled attribution” label and no claim of perfect cross-device tracking.
- Funnel, cohort, retention, RFM and campaign reports with date range and export.
- Privacy-safe event collection, bot filtering, consent-aware behavior and retention controls.

## 3. Data model

analytics_event, analytics_session, analytics_identity_link, analytics_daily_product, analytics_daily_store, attribution_touch, cost_record, report_definition. Separate raw event retention from aggregated facts.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Consume server-side order/payment/refund events and storefront events. Read product/customer data through scoped services. Existing Analytics can deep-link into Pulse and consume aggregate metric contracts rather than duplicating its cards.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Report explorer, saved reports, filters, definitions glossary and data freshness indicators. Every metric needs a calculation definition; profitability must be marked estimated unless merchant costs are configured.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Umami is MIT and can be studied or reused with its required notice, but its full product has its own data model and runtime. Reuse the collection/aggregation patterns selectively; do not install a second analytics server by default. GrowthBook is a separate experiment engine, not this analytics source of truth.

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

Order revenue reconciles against core order records; refunds reduce net sales; event ingestion is idempotent; duplicate identities are not silently merged; attribution is labelled as a model; tenant filters are mandatory; large reports run asynchronously in bounded batches.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
