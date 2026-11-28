# Axes Hub Mobile — Complete Feature Inventory & 86-Screen Reconciliation

**Source of Truth:** Axes Hub Next.js web application (`/home/zain/projects/axeshub/src/`)  
**Target Package:** `com.zainaxes.axeshub` (React Native + Expo)

## Disposition Legend
- **Existing & Implementable**: Backend tables/logic exist in Axes Hub; mobile screen & `/api/mobile/v1/*` bridge implemented.
- **Existing — Desktop-Only Builder**: Requires large desktop viewport (e.g. GrapesJS / Puck visual page editor); handled cleanly with desktop handoff / mobile-appropriate preview or scoped WebView.
- **Not Applicable / Requires Unavailable Integration**: Outside Axes Hub's standalone merchant SaaS model (e.g. marketplace seller KYC, buyer-seller marketplace chat, live Stripe/JazzCash/Easypaisa gateway processing which are config-only stubs).

---

## Core Axes Hub Web Modules

| Module | Web Source | Backend Tables / Services | Permissions | Mobile Disposition |
|---|---|---|---|---|
| Merchant Auth & Onboarding | `src/app/login/page.tsx`, `src/app/create-store/page.tsx`, `/api/stores/register` | Supabase Auth, `stores`, `profiles`, `store_staff` | Public / Auth | **Implemented natively** (Login, Sign Up, Forgot Password, 4-step Create Store wizard) |
| Home Dashboard & Store Health | `src/app/dashboard/page.tsx` | `products`, `categories`, `discounts`, `orders`, `stores`, `pos_devices` | Authenticated store access | **Implemented natively** (Live KPIs, setup checklist, low/out-of-stock alerts, quick actions) |
| Orders & Fulfillment | `src/app/dashboard/orders/page.tsx`, `actions.ts`, `/api/admin/orders/[id]/dispatch` | `orders`, `order_items`, `order_events`, `CourierLogisticsService` | `orders.fulfill_orders`, `orders.cancel`, `orders.manage_all_locations` | **Implemented natively** (Filterable list, detail timeline, fulfill/courier dispatch, payment status, cancel & restock, admin notes) |
| Products & Inventory | `src/app/dashboard/products/page.tsx`, `actions.ts`, `src/lib/inventory.ts` | `products`, `product_variants`, `product_images`, `categories`, `adjustProductStockAtomic` | Authenticated store access | **Implemented natively** (Catalog search/filter, create/edit product, variants & stock updates, image upload, delete) |
| Collections / Categories | `src/app/dashboard/categories/actions.ts` | `categories` | Authenticated store access | **Implemented natively** (List, create, rename, delete collections) |
| Customers Directory | `src/app/dashboard/customers/page.tsx`, `[id]/page.tsx` | `customer_profiles`, `orders` | `customers.view` | **Implemented natively** (Directory, search, order spend history, WhatsApp cart recovery link) |
| Analytics & Reports | `src/app/dashboard/analytics/page.tsx` | `orders`, `order_items`, `products`, `stores` | Authenticated store access | **Implemented natively** (Gross/Net sales, AOV, discounts, refunds, 14-day chart, top products) |
| Discounts & Coupons | `src/app/dashboard/discounts/actions.ts`, `coupons/actions.ts` | `discounts`, `coupons` | Authenticated store access | **Implemented natively** (List, create, toggle, delete discounts & promo codes) |
| Returns, Reviews & Support | `src/app/dashboard/returns/`, `reviews/`, `support/` | `order_returns`, `store_reviews`, `support_tickets` | Authenticated store access | **Implemented natively** (Approve/reject returns, moderate/reply to reviews, manage support tickets) |
| Marketing, Loyalty, Bundles, Upsells | `src/app/dashboard/marketing/`, `loyalty/`, `bundles/`, `upsells/` | `stores.theme_config`, `quantity_breaks`, `loyalty_transactions` | Authenticated store access | **Implemented natively** via Unified Operations screens |
| Point of Sale (POS) | `src/app/dashboard/pos/actions.ts` | `pos_register_sessions`, `pos_devices`, `orders` | `checkout.*`, `orders.*` | **Implemented natively** (Open/close cash register, quick POS sale, device overview) |
| App Market (23 Apps) | `src/app/dashboard/apps/actions.ts`, `src/lib/apps/registry.ts` | `store_app_installations`, `app_audit_events` | Authenticated store access | **Implemented natively** (Browse all 23 apps, install/uninstall, configure settings, audit log) |
| Axes Agent AI | `src/app/api/axes-agent/chat/route.ts`, `src/lib/agent/` | `agent_conversations`, `agent_messages`, `agent_provider_credentials` | Authenticated store access | **Implemented natively** (Conversation list, chat, BYOK provider status, live tool steps) |
| Settings, Staff RBAC, Plan, Backups | `src/app/dashboard/settings/*` | `stores`, `store_staff`, `store_roles`, `store_connectors`, `store_backups` | `settings.*` | **Implemented natively** (General store settings, COD & manual bank methods, shipping, staff & roles, B2/Koofr backup trigger, self-service account deletion) |
| Visual Page & Theme Builder | `src/app/builder/page.tsx`, `src/app/dashboard/theme/` | `theme_revisions`, `pages` | Authenticated store access | **Desktop-oriented / Scoped Handoff** (Theme preset & metadata native; full GrapesJS/Puck canvas opens authenticated responsive WebView or desktop notice) |

---

## 86-Screen Mandatory Merchant Matrix Disposition

| # | Matrix Item | Status | Notes / Source |
|---|---|---|---|
| 1 | Splash Screen | Existing & Implementable | Native Expo SplashScreen + `#161518` Axes Hub mark |
| 2 | Seller Onboarding Walkthrough | Existing & Implementable | Clean minimal welcome/get-started flow -> `/create-store` |
| 3 | Merchant Sign Up / Registration | Existing & Implementable | `/api/stores/register` + Supabase Auth |
| 4 | OTP / Email Verification | Existing & Implementable | `/api/auth/email-otp/request` & `/verify` |
| 5 | Log In | Existing & Implementable | Supabase `signInWithPassword` + OAuth |
| 6 | Forgot / Reset Password | Existing & Implementable | Supabase `resetPasswordForEmail` |
| 7 | Store Profile Creation (Name, Logo, Bio) | Existing & Implementable | `/create-store` Step 1 + Settings General |
| 8 | Business Category & Niche Selection | Existing & Implementable | `/create-store` Step 1 `category` |
| 9 | KYC / Identity Verification (ID, Selfie) | **Not Applicable** | Axes Hub is a standalone SaaS store builder, not a multi-vendor marketplace with seller KYC |
| 10 | Business Documents & Tax Info | Existing & Implementable | Stored in store tax/policy settings (`stores.theme_config`) |
| 11 | Bank Account / Payout Setup | Existing & Implementable | `/create-store` Step 3 + Manual Bank/Raast/IBFT methods |
| 12 | Pickup & Return Warehouse Address | Existing & Implementable | Store general address & courier pickup settings |
| 13 | Store Verification Pending / Approved | **Not Applicable** | Stores go live immediately on creation; domain status shown in Domains/Home |
| 14 | Merchant Home Dashboard | Existing & Implementable | Live KPIs from `orders`, `products`, `customers` |
| 15 | Store Switcher Modal | Existing & Implementable | For Super Admins (`axeshub_managed_store_id`) & multi-membership staff |
| 16 | Quick Actions Menu | Existing & Implementable | Add Product, POS Sale, Create Discount, Axes Agent |
| 17 | Action Required / Urgent Tasks Feed | Existing & Implementable | Pending orders, unmoderated reviews, open returns, low stock |
| 18 | Store Health & Performance Score | Existing & Implementable | Setup completion checklist + stock health indicators |
| 19 | Orders List (Status Tabs) | Existing & Implementable | All / Unfulfilled / Shipped / Delivered / Cancelled |
| 20 | Order Search & Filter Modal | Existing & Implementable | Search by code/name/phone + payment/fulfillment filters |
| 21 | Order Details Screen | Existing & Implementable | Items, customer info, payment receipt, timeline, admin notes |
| 22 | Accept / Reject Order Confirmation | Existing & Implementable | Fulfill / Cancel & Restock confirmation modal |
| 23 | Pack Order / Shipping Label | Existing & Implementable | Fulfillment status + Courier AWB dispatch (`/api/admin/orders/[id]/dispatch`) |
| 24 | Print / Share Invoice & Packing Slip | Existing & Implementable | Native share sheet / formatted order summary |
| 25 | Courier / Rider Assignment | Existing & Implementable | Trax / PostEx / TCS / Leopards manual or API AWB dispatch |
| 26 | Live Shipment & Rider Tracking | Existing & Implementable | Tracking URL + Trace app status |
| 27 | Mark as Delivered / Proof | Existing & Implementable | Fulfillment status -> `delivered` + payment -> `paid` |
| 28 | Bulk Order Actions | Existing & Implementable | Multi-select status update in Orders list |
| 29–33 | Returns, Refunds & Disputes | Existing & Implementable (except automated card refund) | `order_returns` approve/reject/resolve (`returns/actions.ts`); automated payment gateway refunds require unavailable gateway SDK |
| 34–44 | Products, Media, Pricing, Variants, SEO, Shipping, Bulk, Collections | Existing & Implementable | Full CRUD against `products`, `product_variants`, `product_images`, `categories` |
| 45–48 | Inventory Alerts, Stock Adjustments, Barcode/SKU Lookup, History | Existing & Implementable | `adjustProductStockAtomic` + SKU/barcode search; camera barcode scan via `expo-camera` / input |
| 49 | Multi-Warehouse Stock Transfer | **Not Applicable / Limited** | Single-store inventory model (`products.stock_quantity`, `product_variants.stock_quantity`) |
| 50–55 | Finance, Payouts, Withdrawal, Ledger, Tax, Monthly Statements | **Partially Applicable** | Axes Hub records order revenue/discounts/shipping/taxes/COD (`analytics`), **not** a marketplace escrow wallet/payout processor; online gateways are config-only stubs |
| 56–60 | Analytics (Sales, Date Range, Funnel, Top Products, Customer Insights) | Existing & Implementable | Live calculations from `orders`, `order_items`, `customer_profiles` |
| 61–67 | Marketing, Coupons, Automatic Discounts, Abandoned Cart | Existing & Implementable | `discounts`, `coupons`, abandoned checkouts; marketplace Ad/Sponsored boosts **Not Applicable** |
| 68–74 | Customers, Order History, Reviews, Reply to Review | Existing & Implementable | `customer_profiles`, `store_reviews`, `support_tickets`; direct real-time buyer chat uses Ping app if installed |
| 75–86 | Store Settings, Shipping, Couriers, Payments/COD, Staff/Roles, Notifications, Policies, Support, Plan | Existing & Implementable | Full settings APIs, RBAC `store_staff`/`store_roles`, `deleteOwnAccount`, Free Early Access plan selector |
