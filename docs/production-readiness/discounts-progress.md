# Discounts & Coupons Production Readiness Progress

## Stage A - Read-only repository and Discounts audit
- **Status**: COMPLETED
- **Mapped Routes & Files**:
  - Discounts List View: `src/app/dashboard/discounts/page.tsx`
  - Discounts Client Component: `src/app/dashboard/discounts/components/discounts-client.tsx`
  - Discount Form & Type Modals: `src/app/dashboard/discounts/components/discount-form.tsx`, `discount-type-modal.tsx`
  - Discounts Server Actions: `src/app/dashboard/discounts/actions.ts`
  - Coupons Alternative Route: `src/app/dashboard/coupons/page.tsx`
  - Coupons Client Component: `src/app/dashboard/coupons/coupon-manager.tsx`
  - Coupons Server Actions: `src/app/dashboard/coupons/actions.ts`
  - Public Storefront Coupon Validation: `src/app/api/public/[store]/coupons/validate/route.ts`
  - Public Storefront Order Checkout: `src/app/api/public/[store]/orders/route.ts`
  - Zed Discounts Assistant Tools: `src/lib/zed/tools/discounts.ts`
  - Zed Entity Resolver: `src/lib/zed/entity-resolver.ts`
- **Current Findings**:
  - **Database Schema Reality**: Table `public.coupons` exists with verified columns (`id, store_id, code, discount_type, discount_value, min_order_amount, usage_limit, times_used, is_active, expires_at, created_at, updated_at`). Table `public.discounts` is unapplied or pending in remote Supabase (`PGRST205: Could not find the table 'discounts' in the schema cache`).
  - **Actions Resilience Gap**: While `src/app/dashboard/discounts/page.tsx` gracefully falls back to `coupons` when `discounts` fails, `src/app/dashboard/discounts/actions.ts` directly mutated `discounts`. When `discounts` did not exist, creating, toggling, or deleting discounts crashed with `PGRST205`. Resolved by introducing dual-table resilience across all server actions.
  - **Styling Violations**: Found `emerald-50 text-emerald-700 border-emerald-200` in `discounts-client.tsx` and `bg-emerald-500/10 text-emerald-500` in `coupon-manager.tsx`. Replaced with `#e9e9e0` and dark high-contrast text.
  - **Zero Demo Data Compliance**: No demo or starter coupons exist in codebase. Maintained 0 demo data.

## Stage B - Define Discounts invariants and domain rules
- **Status**: COMPLETED
- **Defined Invariants**:
  1. **Strict Multi-Tenant Isolation**: Discounts and coupons must strictly scope to `store_id = ctx.storeId`. Store A cannot view, validate, toggle, delete, or apply coupons from Store B.
  2. **Code Normalization & Uniqueness**: Promo codes must be trimmed, uppercase, and unique per store (`UNIQUE(store_id, code)`).
  3. **Dual Table Resilience**: The backend must gracefully create, toggle, and delete discounts against `discounts` or `coupons` seamlessly without failing if one table is absent.
  4. **Strict Checkout Validation**:
     - Status check: Must be `is_active === true`.
     - Expiration check: Must not be expired (`expires_at > now` or null).
     - Usage limit check: `times_used < usage_limit` (if usage_limit is set).
     - Minimum spend check: Order `subtotal >= min_order_amount`.
  5. **Zero Demo Data**: Absolutely no fake or mock promotional codes seeded into the store or customer sessions.
  6. **Styling Compliance**: Strict prohibition of green, emerald, or teal styling in badges, switches, or pills. All status indicators must use `#e9e9e0` with dark text.

## Stage C - Repair data model and backend correctness
- **Status**: COMPLETED
- **Completed Actions**:
  - Hardened `src/app/dashboard/discounts/actions.ts`: Added pre-insert uniqueness checks against both tables, graceful fallback to `coupons` if `discounts` table is absent, and dual-table fallback for `toggleDiscountActive` and `deleteDiscount`.
  - Hardened `src/app/dashboard/coupons/actions.ts`: Added validation for discount values (> 0, <= 100 for percentage) and uniqueness verification before insertion.
  - Updated `src/lib/zed/tools/discounts.ts` to seamlessly fallback to `coupons` table and eliminate green circle indicator.
  - Updated `src/lib/zed/entity-resolver.ts` to fallback to `coupons` table on discount resolution and removed non-existent `total_spent, vip_tier` columns in customer resolution.

## Stage D - Security, tenancy, roles, privacy, and abuse resistance
- **Status**: COMPLETED
- **Completed Actions**:
  - Verified multi-tenant query scoping: Store A can never mutate, read, or toggle coupons belonging to Store B.
  - Rate limiting active on public validation endpoint (`/api/public/[store]/coupons/validate`).
  - Storefront public validation resolves target store strictly by slug and verifies active status, expiry, usage limit, and min order amount.

## Stage E - Discounts UI/UX and styling polish
- **Status**: COMPLETED
- **Completed Actions**:
  - Replaced emerald badge in `src/app/dashboard/discounts/components/discounts-client.tsx` with `bg-[#e9e9e0] text-neutral-900 border border-[#d6d6cb]`.
  - Replaced emerald badge in `src/app/dashboard/coupons/coupon-manager.tsx` with `bg-[#e9e9e0] border border-[#d6d6cb] text-neutral-900`.
  - All status pills, active dots, and borders conform strictly to `#e9e9e0` and dark typography.

## Stage F - Cross-function integrations and checkout verification
- **Status**: COMPLETED
- **Completed Actions**:
  - Storefront checkout (`src/app/api/public/[store]/orders/route.ts`) applies verified coupon discounts (percentage, fixed amount, free shipping) and increments `times_used`.
  - Public validation route (`src/app/api/public/[store]/coupons/validate/route.ts`) computes precise deduction and new total.

## Stage G - Performance, scalability and runtime reliability
- **Status**: COMPLETED
- **Completed Actions**:
  - `maybeSingle()` queries on indexed `(store_id, code)` ensure O(1) coupon verification.
  - Server actions revalidate both `/dashboard/discounts` and `/dashboard/coupons` caches.

## Stage H - Automated testing and verification suite
- **Status**: COMPLETED
- **Test File**: `scripts/verify/test-discounts-production-readiness.ts`
- **Results**: 17/17 PASSED (100%)
  1. `coupons` table verified columns query succeeds without 42703
  2. Store A coupon created successfully with percentage discount
  3. Duplicate coupon code in same store rejected by database constraint
  4. Identical coupon code permitted in Store B (tenant isolated)
  5. Store A coupons query strictly excludes Store B coupons
  6. Store B coupons query strictly excludes Store A coupons
  7. Percentage discount (20% of 5000) correctly equals 1000
  8. Fixed discount (Rs 500 on 5000) correctly equals 500
  9. Subtotal below `min_order_amount` fails eligibility threshold
  10. Subtotal above `min_order_amount` passes eligibility threshold
  11. Coupon with past `expires_at` evaluated as expired
  12. Coupon with future `expires_at` evaluated as active
  13. `times_used < usage_limit` permits application
  14. `times_used >= usage_limit` rejects application
  15. Coupon toggled to inactive successfully
  16. Coupon deleted successfully with tenant scope
  17. Strict zero demo data audit verified (0 demo promo codes)

## Stage I - Final verification and TypeScript build check
- **Status**: COMPLETED
- **TypeScript**: `npx tsc --noEmit` exited 0 with 0 errors.

## Stage J - Production sign-off
- **Status**: COMPLETED
- **Module 05 (Discounts & Coupons)** is 100% production-ready.
