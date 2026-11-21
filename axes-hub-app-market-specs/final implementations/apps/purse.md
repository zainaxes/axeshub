# Purse — App Specification

**Slug:** `purse`  
**Category:** Payments and credit  
**App Market description:** Gift cards and store-credit balances.  
**Target capability class:** Gift-card and store-credit apps; parts of loyalty suites

## 1. Purpose and boundary

Manage monetary customer liabilities separately from discounts and loyalty points, including partial redemption and auditable balances.

## 2. Required product capabilities

- Issue gift cards with unique high-entropy codes, fixed value, currency, optional recipient, message and expiry policy where legally permitted.
- Issue store credit for support adjustments, approved returns, goodwill and manual merchant actions with permission checks.
- Partial redemption across multiple orders, remaining balance, balance inquiry and clear payment/checkout allocation.
- Ledger entries for issuance, redemption, refund, expiry, void and adjustment. No direct balance edits.
- Bulk issue/import with collision checks, export, low-balance and liability reports.
- Fraud controls: code hashing at rest, rate limits, failed lookup throttling and single-use/admin recovery controls.

## 3. Data model

credit_account, credit_instrument, credit_ledger, gift_card, gift_card_delivery, credit_redemption, credit_adjustment. Use integer minor currency units and currency code; do not use floating-point monetary values.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Integrate with checkout as a tender/credit allocation, Orders for immutable redemption snapshots and Returns for approved refund-to-credit. A payment gateway is still required for external cash refunds.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Issue/revoke card, credit adjustment, customer balance timeline, redemption history and liability reporting. Mask gift-card codes after creation; reveal only through a deliberate secure action.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Build natively on the current payment/order model. Do not treat a GPL commerce plugin as reusable without a licensing review. A third-party payment gateway does not become free because this app exists.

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

All balances reconcile from immutable ledger entries; two simultaneous redemptions cannot overspend; currency mismatch is rejected; returned payments and credit issuance are distinguishable; plaintext gift-card secrets are not logged.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Instrument and ledger screens

- **Overview:** outstanding liability, issued, redeemed, expired and reversed amounts grouped by currency and source. Each figure links to a reconciled ledger report.
- **Issue instrument:** choose gift card or customer store credit, currency, value, source, optional customer/recipient, activation and expiry policy. Show the full gift-card code only once after successful issuance, with a deliberate copy action.
- **Instrument detail:** masked code, customer/source, currency, current derived balance, status, linked orders and immutable ledger. Available actions are permission-gated.
- **Redemption history:** reservation, commit, release and refund references with provider/core order status.
- **Import/export:** validate currency, amount, recipient, duplicate code and issue source in a dry run before applying.

## 11. Ledger state and accounting safeguards

Instrument states: `scheduled`, `active`, `suspended`, `expired`, `revoked`, `depleted`. Redemption states: `reserved`, `committed`, `released`, `reversed`. `available_minor` is derived from committed ledger entries and active reservations; it is not a browser-editable field. Every amount is tied to one currency. A checkout reservation has an expiry and is released when checkout fails or times out. A refund-to-credit entry is created only after the authoritative Payments/Returns operation succeeds. Promotional and purchased gift value must be classified separately for reports.

## 12. Permission and operation contract

Register `purse.view`, `purse.issue_gift_card`, `purse.issue_credit`, `purse.adjust`, `purse.suspend`, `purse.revoke`, `purse.reconcile` and `purse.export`. Issuance, manual adjustment and revocation require reason, actor audit and optional second-person approval if the current role system supports it. Public validation must be rate-limited and return generic failures that do not reveal whether a code exists.

## 13. Failure and acceptance cases

Test random-code collision, brute-force lookups, concurrent double spend, stale reservation, checkout cancellation, currency mismatch, expiry race, revoked card, partial redemption, partial refund, provider delivery failure and duplicate reward issuance. Reconcile ledger-derived balance against reservations and core order tender records. A payment/refund failure must never mint or restore credit.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `stored_value_instrument`: store, public code prefix, secret verifier/hash, type (`gift_card` or `store_credit`), currency, initial amount, expiry, status, recipient reference and issuance source.
- `stored_value_account`: instrument/customer scope, currency and derived available balance.
- `stored_value_ledger`: immutable signed amount in minor units, currency, entry type, order/refund/source reference, idempotency key, actor, timestamp and optional reversal reference.
- `redemption_reservation`: checkout/cart reference, amount, expiry, state and committed order reference. Enforce one currency per instrument and unique idempotency keys. Never store redeemable secrets in plaintext after creation.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Customer APIs: display eligible masked instrument details, retrieve balance after verification and apply a code to an authenticated or guest checkout session through the core Checkout contract.
- Merchant APIs: issue/import in controlled batches; deactivate; resend reveal only through a secure one-time process; view ledger; perform reason-coded adjustment; export; handle privacy/legal status.
- Checkout-facing APIs: validate instrument, reserve amount, commit after order succeeds, release on cancellation/expiry and create reversal entries for refund policy. Only Payments/Checkout computes final tender and executes refunds; Purse does not initiate payouts.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Issue creates a high-entropy redeemable code; persist only a verifier/hash and show the code once through a protected response. Do not log it or put it in analytics.
2. At checkout, authenticate/verify the instrument, validate currency/status/expiry and atomically reserve the requested amount against available balance.
3. On successful order placement, commit the reservation and write a debit ledger entry. On abandoned/failed checkout, release it; expired reservations are reclaimed idempotently.
4. Refund policy creates a credit or restores original value through a compensating ledger entry, with the destination instrument and remaining validity clearly defined. All manual changes require a reason and audit event.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test concurrent checkout attempts against one balance, duplicate webhooks, reservation timeout, invalid code enumeration, brute-force rate limits, currency mismatch, expired/deactivated instruments and partial redemption.
- Test refund/partial refund policy, voided orders, gift-card reissue, negative balance prevention, precision and ledger reconciliation.
- Verify codes never appear in logs, exports or ordinary admin lists; customer-facing pages show masked details and staff cannot silently alter a balance.
