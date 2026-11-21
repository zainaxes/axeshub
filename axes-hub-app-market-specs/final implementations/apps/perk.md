# Perk — App Specification

**Slug:** `perk`  
**Category:** Retention  
**App Market description:** Points, referrals and customer reward tiers.  
**Target capability class:** Smile.io and basic Yotpo Loyalty features

## 1. Purpose and boundary

A configurable loyalty ledger with points, earning rules, redemption, referral tracking and VIP tiers. Points are not money and must never be confused with store credit.

## 2. Required product capabilities

- Points for eligible paid purchases, account creation, birthday (optional), reviews, referrals and merchant-defined events.
- Points earning rules with exclusions, caps, expiry, maximum points per order and refund reversal policies.
- Fixed VIP tiers based on rolling or lifetime spend/points with clear qualification and downgrade rules.
- Redemption into single-use discount entitlements through the core discount engine; prevent redemption from exceeding available points.
- Referral links/codes with attribution, self-referral detection, delayed reward until qualifying order and abuse controls.
- Customer ledger, tier progress, reward history, expiry reminders and aggregate loyalty reports.

## 3. Data model

loyalty_account, points_ledger (append-only), earning_rule, reward_definition, reward_redemption, referral, referral_conversion, vip_tier. Store ledger entries with reason, source event, idempotency key and reversal link.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Consume order.paid, order.refunded, customer.created, review.approved and referral.conversion. Issue discount entitlements through the core discount service. Publish loyalty.points_earned, points_expiring and tier.changed.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Merchant rules editor, program overview, customer ledger, referral reports and customer-facing points wallet. Never display a spendable points balance without reconciling ledger entries.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

No drop-in codebase is recommended. Build an append-only ledger and rule engine. Reuse core discount functionality rather than implementing a competing coupon system.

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

Refunds reverse only the qualifying earned amount; repeated payment webhooks do not award duplicate points; redemptions are atomic; ledger history cannot be edited in place; referral rewards cannot be earned by self-referral or repeated fake identities.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Program screens and customer experience

- **Program setup:** define earn events, calculation basis, exclusions, pending period, expiry, redemption value, minimum/maximum redemption and tier qualification. Validate circular or contradictory rules before publish.
- **Points ledger:** searchable customer entries with type, source event, points delta, pending/available/expired/reversed state and linked order. Manual adjustment requires a reason and elevated permission.
- **Tier manager:** list tiers in order, qualification metric, threshold, benefits and evaluation policy. Preview a customer against the current rules before publishing a new version.
- **Referral manager:** show code, attribution state, qualifying order, fraud/suppression reason and reward status. Mask private customer data unless authorised.
- **Customer view:** show current points, pending points, next expiry, current tier and ledger. Do not display a monetary equivalent unless the redemption conversion is fixed and clearly labelled.

## 11. Ledger and state transitions

Points entries are append-only and use states `pending`, `available`, `expired`, `redeemed`, `reversed`. Redemptions use `reserved`, `committed`, `released`, `reversed`. Order earn is calculated from the eligible immutable net-merchandise snapshot, not current catalogue price. A cancellation/refund/return creates a compensating negative entry proportionate to the eligible returned amount. Tier evaluations use the published rule version and a defined rolling/lifetime window. Referral reward is pending until the referred customer completes the qualifying order and the configured refund/fraud window passes.

## 12. Permission and operation contract

Register `perk.program.manage`, `perk.points.view`, `perk.points.adjust`, `perk.redemption.manage`, `perk.tiers.manage`, `perk.referrals.view` and `perk.export`. Operations include rule simulation, publish version, customer ledger lookup, manual adjustment, redemption reserve/commit/release, tier evaluation and referral qualification. Customer APIs expose only the authenticated customer's own points/tier/referral state.

## 13. Failure and acceptance cases

Test duplicate order events, partial refund math, cancelled orders, multi-currency orders, point expiry boundaries, redemption race across two checkouts, rule edits while points are pending, self-referral, same-device referral abuse, reward reversal and Purse unavailable. Verify that Perk never creates a monetary balance and that a manual adjustment cannot erase ledger history.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `loyalty_program`: store, status, earning/redemption policy version, currency basis, expiry policy and tier configuration.
- `points_account`: store/customer, available and pending totals as a derived balance, version and status.
- `points_ledger`: immutable entry ID, account, signed integer points, entry type, source event/reference, policy version, expiry batch reference, idempotency key and timestamp.
- `referral`: referrer/referee customer references, opaque code hash, state, qualifying event, reward ledger references and fraud review state.
- `tier_history`: customer, tier, effective interval and calculation snapshot. Unique ledger idempotency key and append-only accounting history; points never use currency minor units.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Customer APIs: view points balance/history, tier and available reward options; validate a redemption quote; confirm redemption through Checkout; view referral status.
- Merchant APIs: configure earning rules and tiers; inspect ledger; issue/reverse an audited adjustment; pause program; view liability and activity report; export ledger.
- Earning events are processed idempotently from canonical order/refund events. Redemption returns a server-generated eligibility token/quote; Checkout applies the approved reward under its discount contract. Optional monetary rewards call Purse rather than converting points into a local cash balance.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Program rules are versioned. A qualifying event creates a pending or available points entry from the order snapshot and the applicable policy; delayed availability may follow the return window.
2. Refund, cancellation and partial return events create compensating ledger entries; never edit the original earn row. Expiry creates an explicit debit/expiry entry, not a hidden balance reset.
3. Tier recalculation runs on a bounded schedule and records the qualifying metric and effective interval. Tier changes must not retroactively rewrite prior rewards.
4. Referral qualification requires configured anti-abuse checks and a completed qualifying order; self-referral and duplicate identities are rejected according to policy.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Race-test double order webhooks, duplicated refund events, concurrent redemptions, expiry during redemption and adjustments by two staff members.
- Test negative balance prevention, points integer bounds, policy-version changes, returns after points were spent, referral self-use, fraudulent loops and account deletion.
- Verify no endpoint can treat points as money, bypass Checkout, or write directly into Purse. Reconcile account derived balances against the ledger.
