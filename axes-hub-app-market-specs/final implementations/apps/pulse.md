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

## 10. Report screens and metric definitions

- **Report explorer:** choose a fixed catalogue of supported metrics and dimensions. Show the metric definition in a compact popover or documentation link, not a paragraph on the dashboard.
- **Product performance:** units, gross sales, discounts, refunds, returns and net sales. Margin is unavailable unless cost records are present and current. Do not infer missing costs.
- **Customer value:** repeat purchase rate, time to second order and LTV. Show method, observation window and eligible customer definition beside each metric.
- **Funnel:** view, add-to-cart, checkout-start and paid-order steps. Display event coverage and the number of missing/blocked events. Do not calculate a conversion rate from unmatched denominators.
- **Attribution:** show first-touch/last-touch or other explicitly selected model, lookback window and unassigned share. Label this as attribution, not proof of causality.
- **Saved reports/export:** share permissions, bounded date range, export generation state and expiring download link.

## 11. Data and aggregation rules

Metric definitions are versioned and never silently changed for historical reports. All order metrics use canonical order snapshots and a consistent refund/return policy. Currency totals remain separated unless a supported FX source with rate timestamp is configured. Session attribution is pseudonymous and retention-limited. Aggregates are rebuildable; raw event retention and deletion rules are explicit. Query execution is bounded by allowed date range, dimension count, result size and runtime budget. Large backfills are background jobs.

## 12. Permission and operation contract

Register `pulse.view`, `pulse.report.create`, `pulse.report.edit`, `pulse.report.share`, `pulse.export`, `pulse.metric.manage` and `pulse.rebuild`. Query requests accept only registered metric/dimension keys, approved filters, date bounds and currency selection. Never expose arbitrary SQL, raw event tables or individual customer journey data to ordinary report users.

## 13. Failure and acceptance cases

Test partial refunds, returns, timezone cutoffs, DST, multiple currencies, missing cost data, duplicate order event, late-arriving event, deleted customer, consent-restricted tracking, segment threshold suppression, large date range, interrupted aggregation job and export expiry. Verify each metric against hand-calculated fixtures and show stale/incomplete data rather than silently presenting a plausible number.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `analytics_event`: store, event ID/type/version, UTC event time, received time, anonymous/session identifier, optional canonical customer/order/product references and minimum permitted properties.
- `metric_definition`: stable metric key, definition version, numerator/denominator, attribution window, currency and timezone semantics.
- `aggregate_bucket`: metric key/version, time bucket, dimensions, integer/count/minor-unit values and source watermark.
- `saved_report`: owner, filters, date range preset and chart/table layout. `attribution_touch`: permitted source/medium/campaign reference, first/last touch and consent state. Never make aggregates the source of truth for financial records.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Report APIs: query approved metric registry with bounded date range, dimensions and cursor; return metric values, definition, currency, timezone, freshness/watermark and incomplete-data flag.
- Admin APIs: save/share report under permissions; export bounded datasets; inspect ingestion health; configure allowed attribution windows and retention.
- Ingestion accepts only typed allowlisted events with strict payload size/property limits. Order revenue must reconcile to canonical Orders/Payments net of the explicitly defined refunds/cancellations; do not trust browser-declared revenue.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Core modules emit canonical outbox events. Ingestion deduplicates and validates events, stores only permitted fields and advances a source watermark.
2. Bounded workers aggregate incremental buckets. Late events update affected buckets; a full rebuild runs by generation and switches only after validation.
3. Reports apply exact date/timezone/currency/refund rules and disclose attribution model and data freshness. Customer-level LTV is computed only from permitted identifiable order history and access scopes.
4. Export is asynchronous, permission-checked, time-limited and audited. Data deletion/privacy requests propagate to raw identifiable records and permitted derived data.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test duplicate/late/out-of-order events, timezone/DST boundaries, currency conversion policy, refunds/partial refunds, cancelled orders, missing cost data and attribution window edge cases.
- Reconcile gross sales, net sales, order count and refunds to core systems across a known fixture set; label unavailable profitability inputs instead of estimating silently.
- Test tenant separation, high-cardinality dimensions, query timeouts, export limits, retention and privacy deletion. Never fabricate data or present incomplete aggregates as final.
