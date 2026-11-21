# Cohort — App Specification

**Slug:** `cohort`  
**Category:** Customers  
**App Market description:** Dynamic customer segments and audience rules.  
**Target capability class:** Klaviyo and Omnisend segmentation features

## 1. Purpose and boundary

Create reusable, query-backed customer groups for reporting and app targeting. Cohort defines who qualifies; it does not send campaigns or replace the Customers module.

## 2. Required product capabilities

- Rule builder with AND/OR groups across order count, net spend, last order date, average order value, product/category purchased, tags, location at coarse permitted granularity and consent status.
- Live segments and scheduled snapshots with visible last-calculated time, size and refresh state.
- RFM-style recency/frequency/monetary segments and saved templates.
- Preview member sample, include/exclude segments, suppression rules and export subject to permission.
- Segment version history and explain-why-this-customer-matches trace for support/debugging.
- Privacy guardrails: no sensitive-trait inference, no arbitrary SQL editor for store operators and no exposing individual segment membership publicly.

## 3. Data model

customer_segment, segment_rule_tree, segment_snapshot, segment_membership, segment_run, segment_version. Do not copy customer profiles; store rules and computed IDs/versions only.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read Customers and Orders through scoped query services. Publish segment.entered/segment.exited to Flow and Capture. Pulse may consume aggregated cohort IDs.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Saved segment list, builder, preview, member count, refresh state and audit history. Clearly indicate whether a segment is real-time or snapshot-based.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Build on the existing PostgreSQL database and customer query layer. Do not introduce an external CDP or make a full marketing automation product a dependency.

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

Rules are parameterized; queries enforce store_id and permissions; large segments run in bounded batches; snapshots are versioned; counts reconcile with the query; sensitive fields are excluded from targeting.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
