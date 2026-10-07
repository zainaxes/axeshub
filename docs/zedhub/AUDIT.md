# ZEDHUB CODEBASE AUDIT (PHASE 0)
*Generated according to Master Screenshot-to-Production Protocol*
*Date: 2026-10-07*

---

## 1. Executive Summary & Architecture Stack

Zedhub (`zedwix-engine`) is a multi-tenant e-commerce and store-management operating system engineered as a high-performance alternative to Shopify. It is accompanied by a mobile companion client (`zedwix-android-app`), a Capacitor Android project wrapping real-time mobile store management.

### Stack Details
- **Framework**: Next.js 16.3.4 (App Router) with React 19.2.8 & React DOM 19.2.8
- **Language**: TypeScript 5 with strict compiler options
- **Styling**: Tailwind CSS v4 (`@tailwindcss/postcss` 4.x), Vanilla CSS design tokens
- **Persistence & Auth**: Supabase PostgreSQL (`@supabase/supabase-js` 2.116.0, `@supabase/ssr` 0.12.7) with Row Level Security (RLS) and multi-tenant schema partitioning (`store_id`)
- **Storage**: AWS S3 (`@aws-sdk/client-s3` 3.1133.0) and Supabase Storage with image optimization via `sharp` (0.35.4)
- **E-Commerce Headless Core**: Medusa JS SDK (`@medusajs/js-sdk` 2.21.2) integration layer
- **Visual Builder**: GrapesJS (0.23.6)
- **Testing**: Playwright (1.63.0)
- **Mobile Companion**: Capacitor 8.5.2 (`@capacitor/android`, `@capacitor/core`, `@capacitor/cli`) with live WebSocket real-time Supabase integration

---

## 2. Existing Modules & Feature State Analysis

| Module / Route | Current Codebase Status | Protocol & Screenshot Requirement | Action Plan |
| :--- | :--- | :--- | :--- |
| **Top Navigation & Header** (`/dashboard`) | Partially built: Basic store switcher, Ctrl+K stub, alert chime | Requires exact Shopify-parity header: Global search (Ctrl+K) with live search dialog for orders/products/customers, Sidekick AI assistant trigger, notification drawer, store switcher with status pill, trial banner ("Get 3 months for $1/month"), App picker | Elevate to full pixel-parity + functional search dialog & Sidekick drawer |
| **Dashboard Home** (`/dashboard`) | Partial: basic greeting, product counts, initial setup list | Screenshot (147, 161) shows: Welcome hero with AI prompt input ("Set up my import CSV" + Sidekick integration), 8 visual setup cards (Product catalog import, Digital products, Supplier discovery, Theme design, Payments, Shipping rates, Digital delivery, Migration wizard), Dropshipping video card | Upgrade into complete setup center with functional action modals and deep links |
| **Discounts** (`/dashboard/discounts` & `/dashboard/coupons`) | Partial: basic coupons table with code/percentage/fixed only | Screenshots (148-152) require complete Shopify Discounts system: 4 discount types (Amount off products, Buy X get Y, Amount off order, Free shipping), discount code vs automatic discount, collection/product targets, customer eligibility, min requirements, usage limits, combinations, schedule, sidebar live preview | Implement complete Discounts engine (`/dashboard/discounts`), migrations, database schema, calculations, and checkout application |
| **Point of Sale (POS)** (`/dashboard/pos`) | Missing: No dedicated POS sales channel | Screenshots (156-160) show: POS Channel overview with QR download, Register sessions with cash tracking, Devices management, POS settings (Staff, locations, customer display, printed receipts), Cash management with reason codes toggle | Create complete POS module (`/dashboard/pos`), register sessions, cash ledger, devices manager, settings |
| **Analytics** (`/dashboard/analytics`) | Basic server-rendered stats and 7-day SVG polyline | Screenshots (153, 083651) require: Top control bar (Date range picker, comparison date picker, currency selector, "Try targets", "New exploration"), 4 metric cards (Gross sales, Returning customer rate, Orders fulfilled, Orders), Total sales over time comparison chart with Lottie animation (`analysis screen chart animation.json`), Total sales breakdown card, Channel & product breakdowns | Upgrade to full Shopify-grade analytics dashboard with comparison date engine, breakdown metrics, and Lottie animation |
| **Online Store Themes** (`/dashboard/theme`) | Basic theme customization | Screenshot (154) requires: Current live theme card (Horizon) with "Edit theme" / "Preview store" / "Private" status, "Design your store in seconds" AI generator bar, Theme library grid (Horizon, Tinker, Savor, etc.) | Upgrade theme manager with theme catalog, live preview drawer, and builder launcher |
| **App Store / Picked for You** (`/dashboard/apps`) | Missing | Screenshot (161, 083959) requires modal "Picked for you" app drawer with categories (Sourcing, customization, marketing, Made by Shopify) | Implement Apps modal and integration hub |
| **Mobile App (Android / Capacitor)** (`e:\Projects\Apps\zedwix-android-app`) | Partial order manager | Screenshots (1-14) require: 1) Bottom floating dock with Search, Home, Orders, Products, Menu drawer, Sidekick; 2) 7-step "Get ready to sell" checklist; 3) Quick Sale modal with NFC/contactless chime & Lottie (`cart order.json`); 4) Mobile Product editor with categories taxonomy, shipping dimensions, HS code, tags, and live SERP SEO preview; 5) File manager sheet; 6) Lottie transitions (`products listing screen opening animation.json`, `loading success.json`) | Rebuild mobile UI to match screenshots 1:1 with real Supabase synchronization |

---

## 3. Baseline Audit Results

1. **Lint Baseline**: 524 errors, 6283 warnings detected on legacy code (mainly unescaped quotes in legacy pages, `SiteNavbar.tsx` rules-of-hooks, and explicit `any` types).
2. **TypeScript Compilation Baseline**: Next.js route type validator synchronization in `.next/dev/types/validator.ts`. Must clean build cache to regenerate valid route definitions.
3. **Database Migrations Baseline**: 18 migrations currently present in `supabase/migrations/` up to `018_returns_custom_options_wishlist.sql`.
4. **Git Branch Baseline**: On `main`, 2 commits ahead of remote. Clean separation for new protocol migrations.
