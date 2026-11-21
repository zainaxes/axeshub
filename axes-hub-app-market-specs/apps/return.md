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
