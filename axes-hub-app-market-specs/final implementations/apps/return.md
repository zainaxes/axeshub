# Return — App Specification

**Slug:** `return`  
**Category:** Orders  
**App Market description:** Returns, exchanges and warranty cases.  
**Target capability class:** AfterShip Returns and self-service return apps

## 1. Purpose and boundary

Manage the post-purchase return lifecycle while Orders remains the canonical record of the original order and payment.

## 2. Required product capabilities

- Self-service return portal using authenticated customer access or secure, expiring order lookup links.
- Eligibility rules by product, variant, order age, fulfillment state, tags, final-sale flag, quantity and return reason.
- Return, exchange, replacement and warranty request workflows with configurable approval stages.
- Photo evidence, item condition, reason codes, shipping instructions, RMA number and merchant notes.
- Refund-to-original-payment, store-credit or exchange outcomes; only mark a refund complete after the payment gateway confirms it.
- Restock disposition, return analytics, fraud flags, SLA queues and full decision audit.

## 3. Data model

return_case, return_line, return_policy, return_event, return_evidence, return_shipment, return_resolution, exchange_order_link. Store a snapshot of the applicable policy at request time.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read Orders, Products, Customers and inventory. Call payment gateway adapters for cash refunds and Purse for approved store-credit refunds. Publish return.requested, return.approved, return.received, return.refunded and return.closed.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Merchant returns inbox, policy editor, case detail with order context, customer self-service portal and resolution timeline. Make pending external refund status explicit.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No suitable direct Next.js returns engine is recommended. Medusa is MIT for core commerce modules but wholesale adoption would duplicate Axes Hub core. Build a return state machine around the existing order schema.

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

Eligibility checks run server-side; return quantity cannot exceed purchased/remaining quantity; partial refunds reconcile; no case can change another store order; payment refund errors never show success; inventory restock is an explicit audited action.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Return portal and merchant case screens

- **Policy editor:** return window, eligible order states, product/collection exclusions, final-sale flag, allowed outcomes, reason list and customer-facing policy text. Show a concise rule summary and preview against a real order.
- **Case queue:** return number, order number, customer reference, requested date, reason, line count, state and age. Filters include state, resolution, reason and overdue.
- **Case detail:** original order snapshot, requested versus approved quantities, evidence, inspection results, customer-visible timeline, internal notes and action controls.
- **Customer portal:** secure order verification, eligible lines, quantity selector, reason, comments and status timeline. Never allow a customer to select more than the unreturned quantity.
- **Resolution panel:** refund-to-original-tender request, exchange, replacement or Purse credit only when allowed and configured. Clearly distinguish requested, processing and completed outcomes.

## 11. Case lifecycle and transactional rules

Case states: `requested`, `awaiting_information`, `approved`, `rejected`, `in_transit`, `received`, `inspecting`, `resolved`, `cancelled`. Resolution states are separate: `not_started`, `requested`, `processing`, `completed`, `failed`. A case can include multiple order lines but the total approved quantity must never exceed purchased quantity minus previously approved/received returns. A refund request is not a successful refund. Exchange price differences must go through checkout/Payments, and inventory is reserved through Inventory. Customer and internal notes use distinct visibility fields.

## 12. Permission and operation contract

Register `return.policy.manage`, `return.case.view`, `return.case.approve`, `return.case.reject`, `return.case.inspect`, `return.case.resolve`, `return.refund.request`, `return.exchange.create`, `return.export` and `return.data.delete`. Public endpoints verify customer/order ownership or a short-lived order access token and expose only customer-visible fields. Every case transition includes actor, time and reason.

## 13. Failure and acceptance cases

Test request outside return window, final-sale item, partial quantities, duplicate case, already-returned line, concurrent case creation, customer cancellation, missing item evidence, exchange stock unavailable, price difference due, payment refund failure, Purse not installed, provider label failure and app uninstall during a case. Ensure original Orders records remain immutable and a failed refund never closes a case as resolved.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `return_case`: store, public case number, canonical order reference, customer reference, state, reason, resolution type, requested/approved amounts, policy version, opened/closed timestamps and assigned actor.
- `return_line`: case, canonical order-line reference, requested/approved/received quantities, item condition and disposition.
- `return_event`: append-only transition/action log; `return_attachment`: private evidence reference; `return_policy_version`: immutable eligibility, window, excluded products and allowed resolutions.
- Optional `exchange_link`: source line, replacement product/variant reference and core order/checkout result. Never create a second order, refund ledger or inventory balance.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Customer APIs: list eligible order lines from canonical Orders; submit request with reason/quantities/evidence; view case status; add permitted message/evidence; accept/reject offered resolution.
- Merchant APIs: configure policy; list/assign/review cases; approve/reject/partially approve; record receipt/inspection; propose exchange/store credit/refund; close case; export. Refunds call Payments, replacement orders call core Orders/Checkout, stock changes call Inventory.
- Eligibility API is read-only until the customer submits. Every mutation uses a case version/ETag or equivalent concurrency token.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Customer verifies access to the order using the canonical account/session or a signed limited order-access token. Server evaluates policy against order date, line, quantity, prior return and jurisdiction/store settings.
2. Submission creates a pending case with a snapshot of the policy decision and requested line quantities. Merchant approves, rejects or requests more information with a reason code.
3. Receipt/inspection is recorded separately from approval. On final resolution, the app invokes Payments, Checkout or Inventory service and stores the returned external operation ID/status.
4. Case closes only after the dependent operation reaches its required terminal state or a documented manual exception is recorded. Partial returns reduce remaining eligible quantity transactionally.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test expired return window, mixed eligible/ineligible lines, partial quantities, duplicate submissions, customer/order ownership, two agents changing one case and policy edit after case creation.
- Test refund adapter failure, refund already issued, exchange stock change, replacement order failure, item receipt not matching expected quantity and duplicate carrier/inspection events.
- Verify Return cannot mutate paid order lines, issue direct refunds, set inventory quantities or pretend an external refund completed before Payments confirms it.
