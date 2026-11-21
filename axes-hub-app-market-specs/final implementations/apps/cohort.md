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

## 10. Rule-builder and segment screens

- **Segment list:** name, dynamic/snapshot mode, last evaluation, current member count, owner and state. Clearly distinguish stale snapshots from current evaluations.
- **Rule builder:** typed fields, operators and value inputs; nested AND/OR groups; include/exclude segment references only if recursion is prevented. Show a compact natural-language rule summary, not a long generated paragraph.
- **Preview:** run a bounded count query first. A sample table is masked by default and requires a permission to reveal personal fields.
- **Membership:** paginated, filterable customer references with “why included” explanation based on rule evaluation trace. Export is permission-gated.
- **History:** immutable published rule versions, evaluation runs, failures and count deltas.

## 11. Rule and evaluation lifecycle

Segment states: `draft`, `active`, `paused`, `archived`; evaluation states: `queued`, `running`, `completed`, `failed`, `stale`. Persist a typed AST with field/operator/value schema version. Validate field types, allowed operators, group depth and dependency loops. Dynamic segments resolve current eligibility through a bounded query or cached membership; snapshots update via event-driven dirty marking and scheduled reconciliation. A rule edit creates a new version. Historical executions reference the version they used. A segment membership is not consent: campaigns re-check current consent and suppression at send time.

## 12. Permission and operation contract

Register `cohort.segment.view`, `cohort.segment.create`, `cohort.segment.edit`, `cohort.segment.publish`, `cohort.members.view`, `cohort.members.export` and `cohort.evaluate`. Operations include validate AST, count preview, publish version, evaluate, list members, explain membership and archive. Public storefront APIs must not expose segment IDs or membership. Internal consumers receive only the minimum eligibility answer needed.

## 13. Failure and acceptance cases

Test invalid field/operator pair, recursive segment reference, deep nested groups, null fields, timezone transitions, currency mismatch, stale snapshot, evaluation interruption, missed source event, consent revoked after snapshot, staff permission removed mid-export and customer deletion. Verify the evaluator cannot execute arbitrary SQL and that a large segment resumes using a durable cursor.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `segment`: store, name, description, status, rule AST/schema version, evaluation mode, last evaluation time, current version and creator.
- `segment_version`: immutable rule snapshot, published timestamp and change actor.
- `segment_membership`: segment version, customer reference, membership state, entered/exited timestamps and evaluated event/watermark. Unique `(store_id, segment_version, customer_id)`.
- `segment_evaluation_run`: run ID, status, cursor/watermark, counts, error summary, start/end and retry metadata. Index membership by segment/customer; never duplicate customer profile attributes.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: build/validate a segment rule AST; preview estimated count with freshness label; publish new version; query membership for downstream authorised consumers; pause/archive; inspect evaluation status; export only with permission.
- Consumer contract: `isMember` or paginated member projection by store/segment/version, never an unscoped customer dump. Flow and Signal must pass a segment reference and receive only the minimum audience projection required for a permitted send.
- Allowed rule fields/operators are an explicit registry of canonical customer/order events. Reject arbitrary SQL, arbitrary property paths, unbounded nested logic and unknown event versions.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant assembles conditions using allowed fields and groups (AND/OR), chooses dynamic or snapshot evaluation and previews an approximate count.
2. Validation checks types, operator compatibility, range bounds, event availability and estimated evaluation cost. Publish stores an immutable version.
3. Evaluator processes recent event deltas or a bounded full scan, persists progress/watermarks and updates membership idempotently. A segment is marked stale while a rebuild is incomplete; consumers receive freshness state.
4. Downstream campaign/workflow execution rechecks consent and current suppression immediately before sending. Cohort membership is audience logic, not permission to contact.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test nested AND/OR logic, empty groups, nulls, timezone boundaries, currency comparisons, deleted customers, late/out-of-order events and re-evaluation after rule edits.
- Test cross-tenant IDs, arbitrary filter injection, huge rule trees, expensive unbounded scans, stale-state handling and interrupted rebuild recovery.
- Verify membership count and member pages agree for a version and consumers cannot send to stale/unconsented contacts without a final Consent check.
