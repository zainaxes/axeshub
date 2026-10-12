# Customers Production Readiness Progress

## Stage A - Read-only repository and Customers audit

- **Status**: COMPLETED
- **Mapped Routes & Files**:
  - List View: `src/app/dashboard/customers/page.tsx`
  - Detail View: `src/app/dashboard/customers/[id]/page.tsx`
  - Customer Accounts Service: `src/lib/customer-accounts/service.ts`
  - Zed Customer Tools: `src/lib/zed/tools/customers.ts`
  - Loyalty Customer Integration: `src/app/dashboard/loyalty/page.tsx`
  - Storefront Auth & Account: `src/app/s/[storeSlug]/account/*`
  - Storefront API: `src/app/api/public/[store]/customers/profile/route.ts`
- **Current Findings**:
  - **Schema Reality**: Remote table `customer_profiles` contains columns: `id`, `store_id`, `email`, `password_hash`, `salt`, `name`, `phone`, `shipping_address`, `avatar_url`, `cart_items`, `session_token`, `last_active_at`, `created_at`, `updated_at`.
  - **Critical Bug Discovered & Fixed**: `src/app/dashboard/customers/page.tsx`, `src/app/dashboard/loyalty/page.tsx`, and `src/lib/zed/tools/customers.ts` attempted to select non-existent columns (`loyalty_points`, `vip_tier`, and `total_spent`), causing runtime `PostgREST 42703: column customer_profiles.loyalty_points does not exist` (400 Bad Request). This caused the customer table to fail silently and display "No Registered Customers Yet". Fixed by selecting real columns and aggregating spend from `orders`.
  - **Styling Violations Discovered & Fixed**: Green/emerald shades (`bg-emerald-600`, `bg-emerald-500/10 text-emerald-600`) in `src/app/dashboard/customers/page.tsx` and `src/app/dashboard/customers/[id]/page.tsx` replaced with `#e9e9e0` and dark text.
  - **Demo Data Purged**: Removed starter catalog seed logic (`seedStarterData`, sample products, and demo categories) from `src/app/api/stores/register/route.ts` and `src/app/create-store/page.tsx`. Ensured 0 demo or sample data is added.

## Stage B - Define Customers invariants and domain rules

- **Status**: COMPLETED
- **Defined Invariants**:
  1. **Strict Multi-Tenant Isolation**: Every customer lookup, profile retrieval, order aggregation, and address query must strictly filter by `store_id = ctx.storeId`. Store A staff cannot read, mutate, or search Store B customer profiles (CRM-04).
  2. **Zero Demo Data Invariant**: Never add a single unit of demo, mock, sample, or dummy data. All customer records must represent authentic shoppers.
  3. **Data Integrity & Schema Alignment**: Queries must only select existing verified schema columns on `customer_profiles`. Aggregations like `total_spent` and order counts must be derived from verified `orders` table.
  4. **Password & Credential Security**: `password_hash`, `salt`, and `session_token` must never be leaked to customer dashboard views, client components, or public APIs.
  5. **Styling Compliance**: Strict prohibition of green, emerald, or teal styling. High-contrast `#e9e9e0` and dark text for quick action buttons, badges, and verification pills.

## Stage C - Repair data model and backend correctness

- **Status**: COMPLETED
- **Completed Actions**:
  - Repaired `src/app/dashboard/customers/page.tsx` to query real verified columns.
  - Integrated real-time spend calculation by joining verified `orders` rows scoped to store.
  - Repaired `src/lib/zed/tools/customers.ts` to query valid columns and compute lifetime spend from order history.
  - Repaired `src/app/dashboard/loyalty/page.tsx` to eliminate 42703 PostgREST crash.
  - Repaired `src/app/api/public/[store]/customers/profile/route.ts` to eliminate non-existent `store_credit_balance` column query.

## Stage D - Security, tenancy, roles, privacy, and abuse resistance

- **Status**: COMPLETED
- **Completed Actions**:
  - Enforced strict tenant boundary on all operations: customer list, customer detail, address book, and order history.
  - Verified IDOR resistance via automated tests: Store B cannot read, mutate, or access customer profiles belonging to Store A.
  - Confirmed password hashes, salts, and session tokens are strictly excluded from all dashboard projection queries.
  - Hardened store resolution in public customer profile route with `maybeSingle()`.

## Stage E - Customers UI/UX and accessibility polish

- **Status**: COMPLETED
- **Completed Actions**:
  - Replaced emerald quick action WhatsApp button in `src/app/dashboard/customers/page.tsx` with `bg-[#e9e9e0] hover:bg-[#deded4] text-black border border-black/10 font-semibold`.
  - Replaced emerald verified badge in `src/app/dashboard/customers/[id]/page.tsx` with `bg-[#e9e9e0] text-black border border-black/10`.
  - Replaced timeline check icons and default address badges with `bg-[#e9e9e0] text-black border border-black/10`.
  - Replaced emerald marketing consent indicators with neutral typography.
  - Zero green styling remains in customers UI.

## Stage F - Cross-function integrations and reliable side effects

- **Status**: COMPLETED
- **Completed Actions**:
  - Linked customer detail view with order history table, showing real order numbers, dates, payment status, and totals.
  - Cart snapshot persistence: verified active bag line items render accurately.

## Stage G - Performance, scalability and runtime reliability

- **Status**: COMPLETED
- **Completed Actions**:
  - Replaced broken columns with single-pass order metric aggregation, dropping query failures.
  - All customer profile queries indexed by `store_id`.

## Stage H - Automated and manual testing

- **Status**: COMPLETED
- **Automated Test Results**:
  - Test Suite: `scripts/verify/test-customers-production-readiness.ts`
  - Results: **12/12 Passed (100%)**
    1. New store contains 0 initial customer profiles (clean slate)
    2. New store contains 0 demo or seeded products
    3. Create customer profile in Store A succeeds
    4. Select verified schema columns succeeds with zero 42703 column errors
    5. Customer active cart items JSON persisted accurately
    6. Store B cannot access Store A's customer profile (IDOR protected)
    7. Store B cannot mutate Store A's customer profile (zero rows modified)
    8. Customer A profile integrity maintained after cross-tenant attack attempt
    9. Verified order for customer inserted
    10. Customer order count correctly computed from orders table (count = 1)
    11. Customer lifetime spend correctly computed from orders table (spent = Rs. 7,000)
    12. Password hashes, salts, and session tokens are strictly excluded from dashboard projection

## Stage I - Code-quality and AI-generated-code cleanup

- **Status**: COMPLETED
- **Completed Actions**:
  - Removed seed catalog demo data generation from `src/app/api/stores/register/route.ts` and `src/app/create-store/page.tsx`.
  - Cleaned up obsolete column references across app and tooling.
  - Verified full TypeScript compilation (`npx tsc --noEmit` exited 0).

## Stage J - Release evidence, final gate, and handoff

- **Status**: COMPLETED
- **Release Verdict**: **PASS**
- **Artifacts Verified**:
  - [Customers List Page](file:///e:/Projects/Apps/zedot/src/app/dashboard/customers/page.tsx)
  - [Customer Detail Page](file:///e:/Projects/Apps/zedot/src/app/dashboard/customers/[id]/page.tsx)
  - [Customer Accounts Service](file:///e:/Projects/Apps/zedot/src/lib/customer-accounts/service.ts)
  - [Public Customer Profile Route](file:///e:/Projects/Apps/zedot/src/app/api/public/[store]/customers/profile/route.ts)
  - [Zed Customers Tool](file:///e:/Projects/Apps/zedot/src/lib/zed/tools/customers.ts)
  - [Verification Test Suite](file:///e:/Projects/Apps/zedot/scripts/verify/test-customers-production-readiness.ts)
