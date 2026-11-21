# Proof — App Specification

**Slug:** `proof`  
**Category:** Customer experience  
**App Market description:** Verified product reviews and testimonials.  
**Target capability class:** Loox, Judge.me and entry-level Yotpo review workflows

## 1. Purpose and boundary

Give each store a complete first-party review system: request, collect, verify, moderate, publish and report reviews without renting a review SaaS.

## 2. Required product capabilities

- Product and store reviews with star ratings, written comments, review titles and optional customer-uploaded photos. Video uploads are a later gated capability because they add storage and moderation cost.
- Verified-purchase status derived only from a matching completed/paid order line. Never let a customer self-assign the verified badge.
- Per-product review pages, compact rating summaries, review galleries, sorting, filtering, pagination and merchant-selected featured reviews.
- Moderation queue with approve, reject, hide, report, spam flag, internal note and audit history. Support replies are clearly marked as merchant responses.
- Configurable post-purchase request timing, frequency caps, opt-out, review request templates and event-driven requests. Delivery requires the merchant email channel or a configured provider.
- Import/export with CSV validation, duplicate detection, source metadata and clear attribution for imported reviews.

## 3. Data model

review, review_media, review_reply, review_vote, review_moderation_event, review_request, review_widget_config. Every record must include store_id; media references use the existing asset-storage adapter, never public raw bucket paths.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read products, variants, customers and order lines from core services. Subscribe to order.paid / order.completed. Publish review.created, review.approved and review.updated for Flow, Pulse and storefront widgets.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

One compact overview, moderation inbox, requests, widgets, settings and import/export. The storefront widget must inherit store theme tokens and expose accessible keyboard-operable controls. No fake review counts or seeded customer reviews in production.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No suitable drop-in TypeScript review system was confirmed as a safe fit. Build the domain and moderation logic natively. Do not transplant a WooCommerce PHP review plugin into this Next.js system; inspect its GPL obligations before reusing any code.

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

A paid order can produce one verified review eligibility per eligible line; repeated webhook delivery cannot duplicate requests; unapproved reviews never render publicly; store A cannot read or modify store B data; widget works without blocking product-page rendering; deletion/export and consent rules are tested.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Screen-level behavior

- **Overview:** show pending moderation, approved reviews, average rating and requests due. Each number is a real store-scoped query with a date scope; selecting it opens the matching filtered list.
- **Moderation queue:** columns for product, rating, verified state, submission date and moderation state. Detail view exposes content, private customer/order reference, media preview, internal notes and audit history. Actions are Approve, Reject, Flag, Hide and Request edit; destructive/bulk actions require confirmation.
- **Review request settings:** select eligible order states, delay, maximum attempts, suppression window and template. Preview the exact message and destination. Delivery is unavailable until an actual provider/Flow adapter is configured.
- **Storefront display:** configure review list, rating summary, gallery, sort and pagination through existing theme slots. The widget must not inject its own global CSS reset or override theme typography.

## 11. State and rules

Review states: `pending`, `approved`, `rejected`, `flagged`, `archived`. Request states: `scheduled`, `queued`, `sent`, `failed`, `suppressed`, `cancelled`. A request is eligible only once per order line and policy window. A signed request token is single-purpose, expires, and is bound to store, order line and intended customer/contact. Moderation actions require actor, timestamp and reason where relevant. Public edits to rating/body may return the review to `pending` based on merchant policy. Never alter historical verification evidence after an order is deleted; preserve a minimal non-PII verification reference if lawful.

## 12. Permission and operation contract

Register `proof.view`, `proof.moderate`, `proof.reply`, `proof.settings.manage`, `proof.requests.manage`, `proof.import`, `proof.export` and `proof.data.delete`. Public endpoints allow only signed submissions and approved review projections. Merchant operations cover queue retrieval, approve/reject/flag, reply, bulk moderation, request creation/cancellation and import dry-run/apply. Public list responses must omit customer IDs, order IDs, moderation notes, email, private media keys and internal flags.

## 13. Failure and acceptance cases

Test forged order IDs, unfulfilled/unpaid orders, duplicate request webhooks, expired/reused tokens, two moderators acting on the same review, malicious HTML, oversized/mislabelled media, failed image processing, deleted products, customer privacy requests and a failed notification provider. Verify unapproved or rejected content never appears in public output and aggregates recalculate after moderation. Test media access before/after approval and uninstall.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `review`: `id`, `store_id`, `product_id`, nullable `variant_id`, nullable `customer_id`, nullable `order_line_id`, `rating` (bounded integer), `title`, `body`, `display_name`, `verification_status`, `moderation_status`, `published_at`, `created_at`, `updated_at`, and nullable `deleted_at`.
- `review_media`: `id`, `store_id`, `review_id`, private `asset_id`, `alt_text`, `sort_order`, `processing_status`.
- `review_reply`: `id`, `store_id`, `review_id`, `staff_actor_id`, `body`, `visibility`, timestamps.
- `review_request`: `id`, `store_id`, `order_line_id`, recipient reference, opaque token hash, `scheduled_at`, `sent_at`, `status`, `attempt_count`, `provider_message_id`, and suppression reason.
- `moderation_action`: append-only actor, action, reason, previous/new state and timestamp. Enforce one eligible request per order line and policy window; unique media order per review; index public approved reviews by `(store_id, product_id, published_at, id)`. Store only a hashed request token.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: list/filter reviews; read detail; approve/reject/flag/archive; edit merchant reply; manage request policy; preview eligible order lines; create/cancel requests; import with dry-run then apply; export authorised records; request deletion/anonymisation.
- Storefront APIs: paginated approved reviews, rating summary, approved media gallery and signed submission endpoint. Never expose moderation metadata or customer/order identifiers.
- Review submission accepts only permitted fields, validates rating/body/media, verifies the one-time signed token and writes as `pending` unless explicit policy permits immediate publication. Public responses are cacheable only by store/product/review version; submissions and customer-specific request checks are not cacheable.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. On a qualifying order event, evaluate the store's request policy, consent/suppression state, prior request and contact availability. Persist a due request; do not send inside the order transaction.
2. The shared scheduler claims due rows idempotently and invokes the configured delivery adapter. Record provider response, retry transient failures with backoff, and stop after the policy attempt limit.
3. Customer opens a signed, expiring, single-use link, submits rating/content/media; the server records evidence and queues moderation. A moderator action writes an immutable audit record and updates the public projection.
4. Product deletion, privacy requests, media removal and uninstall follow retention rules. Rating aggregates are recomputed or transactionally maintained from approved non-deleted reviews only.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Verify paid/fulfilled eligibility rules, duplicate order events, multiple lines, partial fulfilment, expired/replayed/wrong-store tokens, request suppression and provider retry.
- Verify pending/rejected reviews never enter public APIs, malicious markup is escaped, media is private before approval, aggregates exclude hidden reviews, and concurrent moderators cannot overwrite a newer decision silently.
- Verify privacy deletion removes/anonymises personal data without falsifying aggregate history, and uninstall removes public placements/jobs while following the documented data-retention choice.
