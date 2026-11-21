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
