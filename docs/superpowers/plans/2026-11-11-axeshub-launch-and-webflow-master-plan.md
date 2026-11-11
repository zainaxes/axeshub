# Axes Hub — Real-World Launch & Webflow Restoration Master Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` (or `superpowers:subagent-driven-development`) to execute strictly **one phase at a time**, running every verification check at the end of each phase before moving to the next.

**Goal:** Bring **Axes Hub** (`axeshub.zainaxes.com`) to real-world production readiness while restoring the Webflow marketing template from `../axes hub website` and converting 100% of its copy, data, projects, blog articles, pricing (`Free with Early Access`), branding (`Axes Hub`), and visual/video assets into real Axes Hub platform content—with **zero** broken animations, layouts, fonts, or styling.

**Tech Stack:** Next.js 16.3.4 (App Router), React 19, TypeScript, Tailwind CSS v4, Supabase SSR/Admin, Cloudflare R2, Playwright + Sharp, GSAP 3.15.0 (ScrollTrigger, SplitText, Flip, etc.), Lenis 1.0.42, Webflow IX3/Runtime (`ciddledigital.webflow.shared.e1f0f01f0.css`).

## Global Constraints

1. **Brand Name Everywhere:** Strictly **Axes Hub** (never `zainos`, `zedot`, `zainaxes.studio`, `ciddledigital`, or `11Eleven Store`).
2. **Primary Application Domain:** `axeshub.zainaxes.com` (`https://axeshub.zainaxes.com`). Note: Cloudflare tenant DNS automation stays deferred until requested, **but** `src/proxy.ts` must recognize `axeshub.zainaxes.com` cleanly as a root platform host so visiting it never rewrites to `/s/axeshub`.
3. **Pricing Rule:** Every plan tier is **Free with Early Access** (`$0 / Free — Early Access`) across both the public marketing website and the dashboard billing/plan selector.
4. **Webflow Source of Truth:** Use the newer Webflow export in `c:\Users\HP\Downloads\zainaxes\axes hub website` (`6a87100cd3bf9465a3223ab3`), **NOT** the older template (`6995302bd78651f6cf0f7066` in `git HEAD`) and **NOT** the `Unslop` redesign in `src/app/page.tsx`, `about`, `features`, `architecture`, `pricing`, `contact`, `blog`.
5. **Zero Layout / Animation / Font / Style Breakage:** Never rename Webflow CSS classes, alter GSAP/ScrollTrigger/SplitText/Lenis scripts, strip `data-wf-*` / `data-para-appear` / `data-opacity-scroll` / `data-opacity-view` / `data-animation-type`, or alter layout grid proportions in `ciddledigital.webflow.shared.e1f0f01f0.css`.
6. **100% Owned Media & Local Dependencies:** Replace all external `cdn.prod.website-files.com` images/videos/placeholders and third-party `validation-worker.createsomething.workers.dev` scripts with verified local assets under `public/` captured/generated from Axes Hub systems at matching aspect ratios and formats.
7. **Always Work Phase-by-Phase:** Complete, verify (`npx tsc --noEmit`, route/security checks, Playwright checks), and confirm each phase before beginning the next.

## Review Focus (High-Risk Failure Modes to Guard With Tests/Checks)

1. Visiting `https://axeshub.zainaxes.com/` on edge middleware (`src/proxy.ts`) could mistakenly treat `axeshub` as a store slug (`/s/axeshub`) instead of the main platform host.
2. Rewriting clean marketing URLs (`/features`, `/pricing`, etc.) to `public/*.html` could break relative Webflow JS/CSS/font/image paths unless paths inside HTML are normalized to root-relative `/...`.
3. Replacing `<video>` or `<img>` tags without preserving `srcset`, poster, Webflow wrapper classes, or `data-object-fit` rules could freeze ScrollTrigger / Lenis scroll height (`lenis.resize()`).
4. Checkout/Order API could accept arbitrary payment method strings and mark unpaid orders `paymentStatus = "paid"`.
5. Product editor saving `status: "active"` while storefront queries `status: "published"` hides newly created products from live catalogs.

---

## Phase 1 — P0 Security Locks, Tenant Isolation & Platform Domain (`axeshub.zainaxes.com`)

**Objective:** Close all critical security holes, cross-tenant leaks, and domain-routing bugs so the running backend is safe.

### Tasks
- [ ] **1.1 Lock Down Owner Sync API** (`src/app/api/admin/owner/sync/route.ts`)
  - Remove hardcoded `"zainaxes-owner-2026-mobile"` / `"Jugmug@12"` checks and the unconditional `return true;` bypass in `isAuthorized`.
  - Enforce valid Supabase authenticated superadmin verification on **both** `GET` and `POST`.
  - Remove hardcoded `PROTECTED_STORE_ID` bypasses unless explicit verified admin policy requires protection by config.
- [ ] **1.2 Fix Public Order Payment Verification & Notification Scoping** (`src/app/api/public/[store]/orders/route.ts`, `src/components/order-sound-alert.tsx`)
  - Ensure orders placed via online gateways start with `paymentStatus = "pending"` (never `"paid"`) and transition to `"paid"` **only** upon verified gateway payment callback/webhook. Keep `initialFulfillment = "unfulfilled"` unless an explicit verified paid state + merchant setting allows it.
  - Format order notification amounts using the store's dynamic currency (not hardcoded `$`).
  - Isolate Supabase Realtime channels per store (`store-${storeId}` / filter by `store_id`) in both `orders/route.ts` and `order-sound-alert.tsx` instead of global `"zainaxes-owner-live"`.
- [ ] **1.3 Remove Unauthenticated Admin Fallbacks in Server Actions** (`src/app/dashboard/zed/actions.ts`, `src/app/dashboard/theme/actions.ts`)
  - Require an authenticated Supabase user session before resolving the active store; verify ownership / RBAC membership; remove the `createAdminClient()` + `isSuperAdmin: true` + `"system@axeshub.com"` unauthenticated fallback and arbitrary `.limit(1).single()` access.
- [ ] **1.4 Close Image Proxy SSRF & OTP Notification Exposure**
  - Lock down `src/app/api/try-on/proxy-image/route.ts` with strict `https:` validation, hostname/IP range checks blocking localhost/private/link-local/metadata IPs, content-type verification (`image/*`), and byte size cap.
  - Remove plaintext 6-digit OTP insertion into `store_notifications` inside `src/lib/customer-accounts/service.ts`.
- [ ] **1.5 Configure `axeshub.zainaxes.com` & Platform Metadata (`src/proxy.ts` + App Metadata)**
  - Add `"axeshub.zainaxes.com"` and `"www.axeshub.zainaxes.com"` to `rootHosts` in `src/proxy.ts` (before subdomain detection so `axeshub.zainaxes.com` never routes to `/s/axeshub`), update `configuredBaseDomain` defaults cleanly (`zainaxes.com` for merchant stores vs `axeshub.zainaxes.com` for platform host), and scrub `zainaxes.studio` residue across `src/proxy.ts`, `src/app/layout.tsx`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/current-store.ts`, `src/app/dashboard/admin/stores/actions.ts`, `src/lib/settings/rbac.ts`, `src/components/settings-form.tsx`, `src/lib/commerce/webhooks.ts`, `src/app/api/webhooks/checkout/route.ts`, and `src/app/api/public/[store]/privacy/route.ts`.

### Verification Gate (Phase 1)
- `npx tsc --noEmit --pretty false` -> Exit 0.
- Unauthenticated `GET /api/admin/owner/sync` returns `401`/`403`.
- Proxy request tests verify `Host: axeshub.zainaxes.com` serves platform root (NOT `/s/axeshub`), while `Host: mystore.zainaxes.com` resolves to `/s/mystore`.
- `POST /api/public/[store]/orders` with a non-COD method does **not** return `paymentStatus = "paid"` or auto-fulfill without gateway confirmation.
- `GET /api/try-on/proxy-image?url=http://127.0.0.1` returns `400`/`403`.

---

## Phase 2 — Core Commerce Pipeline & Free Early Access Billing Alignment

**Objective:** Make creating products, browsing storefronts, persisting carts, applying coupons, checking out, and managing store plans work end-to-end with zero fake demo state.

### Tasks
- [ ] **2.1 Fix Product Publishing & Editor Fields**
  - Align `ProductControlPane.tsx` status values with `constants.ts` / `bindings.ts` / `products/page.tsx` (`"published" | "draft"`, defaulting to `"published"` or adding full support consistently everywhere).
  - Bind real inputs for `salePrice`, `barcode`, `weight`, collections/categories, dynamic store currency label (replacing `"Base Price ($)"`), clear hardcoded `'29.00'` fallback confusion, and fix UTF-8 mojibake `"âœ“"` + `store.zainaxes.studio` preview URL in `src/components/product-form.tsx`.
- [ ] **2.2 Real Persistent Cart Across Storefront Routes**
  - Persist `cartItems` per store (`axeshub_cart_<storeSlug>`) via shared store context + `localStorage` across `storefront-template.tsx`, `cart-drawer.tsx`, `s/[storeSlug]/cart`, and `s/[storeSlug]/checkout`.
  - Update `cart-page-section.tsx` to validate coupons against `/api/public/[store]/coupons/validate` (stop granting 10% off for any arbitrary string) and use store currency & configured shipping thresholds.
- [ ] **2.3 Replace Demo Checkout Funnel With Live Storefront Checkout** (`src/components/shopify-core-upgrade/checkout/CheckoutFunnel.tsx`, `src/app/s/[storeSlug]/checkout/page.tsx`)
  - Pass real store settings, configured manual payment methods, store currency, shipping methods, and persisted cart items into `CheckoutFunnel`.
  - Remove hardcoded fake demo defaults (`Alex Vance`, `customer@example.com`, `742 Evergreen Terrace`, `03001234567`, fake USD clothing items, `'POLARIS20'` promo, fake pre-filled `4242` Visa form that secretly sent `cod`, `"STORE CHECKOUT"`, and `"Restart Checkout Demo"`).
- [ ] **2.4 Early Access Free Pricing Inside Merchant Dashboard**
  - Update `src/components/settings/plan-selector.tsx`, `src/app/dashboard/settings/plan/page.tsx`, `src/app/dashboard/settings/actions.ts` (`updateStorePlan`), and `src/lib/settings/entitlements.ts` so every tier reflects **$0 / Free with Early Access**, removing hardcoded `PKR_RATE = 280` paid conversion UX and making plan selection honest Early Access activation.
- [ ] **2.5 Clean Store Registration, Catalog Sorting & Settings Payments**
  - Remove fake sample reviews (`"Zain A."`, `"Sarah K."`) and `#00e575` default seeding in `src/app/api/stores/register/route.ts`.
  - Fix `"newest"` sorting in `src/components/theme-storefront/sections/catalog-section.tsx` to sort by creation date instead of reverse-alphabetical `name`.
  - Remove fake IBAN `"zainaxes Commerce, IBAN: PK36MEZN0000000000000000"` in `payment-settings-view.tsx` / `checkout-actions.ts`; clearly badge unimplemented payment gateways & Apple Wallet certificate requirements as upcoming/disabled until real provider keys are configured.
  - Ensure published Axes Builder pages (`s/[storeSlug]` & `s/[storeSlug]/pages/[pageSlug]`) include optional store chrome/cart navigation rather than dead-ending shoppers inside an isolated HTML fragment.

### Verification Gate (Phase 2)
- `npx tsc --noEmit --pretty false` -> Exit 0.
- Creating a product in `/dashboard/products/new` renders immediately on `/s/[store]/shop`.
- Adding an item on `/s/[store]` persists through `/s/[store]/cart` and `/s/[store]/checkout` with accurate subtotal/currency/coupon validation.
- `/dashboard/settings/plan` shows Free Early Access pricing consistently.

---

## Phase 3 — Axes Hub Visual & Video Asset Production (Real Platform Media)

**Objective:** Produce local, authentic Axes Hub screenshots, bespoke editorial artwork, responsive `.webp` sets (`-p-500`, `-p-800`, `-p-1080`, `-p-1600`, `-p-2000`), and `.mp4`/`.webm` showcase reels matching every image & video slot in `axes hub website`.

### Tasks
- [ ] **3.1 Inventory & Aspect-Ratio Mapping**
  - Map all unique visual slots in `c:\Users\HP\Downloads\zainaxes\axes hub website` (82 image refs, hero gallery cards, system diagrams, showcase previews, studio/feature panels, UI badges, OG preview `tambb`, favicons, and 2 video slots `0821` & `0828`).
- [ ] **3.2 Capture Real Axes Hub App Screenshots via Playwright + Sharp**
  - Run local dev server and capture clean high-resolution screenshots of:
    - Merchant Dashboard Overview & Analytics
    - Order Dispatch & Inventory Control (`ProductControlPane` / Variant Matrix)
    - Axes Visual Builder (`AxesBuilder` canvas)
    - Zed AI Studio & Theme Switcher
    - Storefront 3D Product Viewer & Virtual Try-On
    - POS Terminal & Register Management
  - Process with `sharp` into crisp `.webp`/`.png` files and matching `-p-500` / `-p-800` / `-p-1080` / `-p-1600` / `-p-2000` responsive variants in `public/assets/axeshub/`.
- [ ] **3.3 Bespoke Graphics & Video Reels**
  - Generate bespoke high-craft dark geometric/editorial visuals via `image-generator` (and reuse/brand real product mockups) for non-UI conceptual slots (replacing Webflow stock/team/agency photos).
  - Produce real Axes Hub motion reels (`.webm`/`.mp4` + matching poster frames) for the 2 hero/showcase `<video>` slots using Playwright screen recording / compositing so Webflow autoplay/pause/play video containers function seamlessly.
- [ ] **3.4 Localize Icons & Controls**
  - Save clean local copies of video play/pause SVGs, Webflow arrow/UI icons, and branded favicons/OG images inside `public/assets/axeshub/` (removing external `cdn.prod.website-files.com` dependency).

### Verification Gate (Phase 3)
- Every planned asset slot has local files + matching aspect ratios verified on disk with zero `0`-byte or missing responsive variants.

---

## Phase 4 — Restore & Convert Webflow Website (`axes hub website` -> Live Marketing Site)

**Objective:** Restore `"c:\Users\HP\Downloads\zainaxes\axes hub website"` as the live Axes Hub website, wire clean Next.js routing away from `Unslop`, preserve **100% of animations/layouts/fonts/styling**, and replace every text, demo stat, portfolio item, image, video, link, and pricing plan cleanly.

### Tasks
- [ ] **4.1 Restore Clean Webflow Base & Route Clean URLs**
  - Copy clean baseline HTML, CSS, GSAP, Lenis, Webflow chunks, and scripts from `c:\Users\HP\Downloads\zainaxes\axes hub website` into `public/`.
  - Update `next.config.ts` (remove `Unslop` redirects pointing `.html` to React pages; add clean `rewrites()` mapping `/`, `/features`, `/architecture`, `/pricing`, `/about`, `/contact`, `/blog`, `/work/:slug`, `/blog/:slug` to converted `public/*.html` files!).
  - Remove conflicting `Unslop` React marketing pages (`src/app/page.tsx` + `about`, `features`, `architecture`, `pricing`, `contact`, `blog`, keeping `login`, `create-store`, `dashboard`, `builder`, `s/[storeSlug]`, `api/*` untouched).
  - Convert all internal asset `<link>`, `<script>`, `<img>`, `<video>` paths in HTML to **root-relative `/...`** so clean URLs (`/features`, `/work/storefront-engine`, `/blog/...`) resolve every script, stylesheet, and asset identically to `.html` URLs!
- [ ] **4.2 Strict Animation/Style/Font Verification Before & During Edits**
  - Never alter `ciddledigital.webflow.shared.e1f0f01f0.css`, `gsap/3.15.0/*`, `npm/@studio-freight/lenis@1.0.42/*`, `webflow.*.js`, `data-wf-*`, `data-para-appear`, `data-opacity-scroll`, `data-opacity-view`, `data-animation-type`, layout container classes, or Google WebFont setup.
  - Handle Webflow `wf-rive-placeholder` slots carefully: verify whether interactive Rive animations are decorative UI indicators (`8` slots in `index.html`) vs portfolio placeholders; preserve all animation hooks without breaking IX3 timelines.
- [ ] **4.3 Complete Copy, Data, Pricing, Domain & Media Conversion Across All HTML Files**
  - **Global Chrome, SEO & JSON-LD (All Pages):**
    - Brand: **Axes Hub** everywhere; canonical URL `https://axeshub.zainaxes.com`; consistent `@axeshub` social links (fix `@zainaxes` mismatch & remove `veuo-labs/zainaxes-engine` GitHub link unless real); remove personal WhatsApp `+923215925249` / replace with official Axes Hub contact channels; remove external Webflow `validation-worker.createsomething.workers.dev` review snippet and Webflow Turnstile sitekey `0x4AAAAAAAQTptj2So4dx43e`.
    - Replace copyright `©2017—2026` with `©2026 Axes Hub`.
  - **`index.html` (and alias `index.htm`) & `instructions.html`:**
    - Rewrite hero, platform metrics (replace `120+ Brand and web projects`, `$2.4M Revenue`, `"lowest zero platform taxes"`), showcase cards, testimonials, service/capability summaries, CTA buttons (`/create-store` / `/login`), pricing teaser (**Free with Early Access**), and footer links to use real Axes Hub features & clean routes. Swap all CDN images/videos/posters with Phase 3 local assets.
  - **`pricing.html` & `product.html`:**
    - Convert from `"Portfolio 23-26©"` / `"€4k"` / `"Flowgrid"` / `"Uxora"` / `"Studio Luner"` agency tiers into Axes Hub's Early Access tiers—**all plans $0 / Free with Early Access** (`Starter`, `Growth`, `Enterprise` / Early Access Unlimited)—with clear Early Access feature matrix and working `/create-store` / `/login` CTAs.
  - **`features.html` & `project.html`:**
    - Convert every card (fixing broken `"Studio Luner is a modular JS library..."` inside `"Automated Courier Dispatch"`) into accurate Axes Hub capabilities (Edge Storefronts, Axes Visual Builder, Live Inventory Locks, POS Register & Cash Management, Automated Courier Dispatch, AI Virtual Try-On & 3D Viewer, Zed Studio).
  - **`architecture.html` & `service.html`:**
    - Convert into authentic Axes Hub system architecture & infrastructure specs (`Next.js + Supabase + R2 + Edge Routing`), keeping all Webflow scroll animations and diagrams swapped to real Axes Hub assets.
  - **`about.html`:**
    - Fix mangled `"Axes Hub (pronounced Axes Hub...)"` intro; replace fake Webflow team (`Emma Brown`, `Liam Johnson`, `Noah Davis`), duplicate `"(Lead Product Designer)"` roles, fake `"Remote, part-time"` `#` job links, and stale `2019`/`2021` `CSS DESIGN AWARDS` / `Local Excellence Awards` with authentic Axes Hub mission, platform milestones, architecture principles, and live route links (zero `href="#"`).
  - **`contact.html`:**
    - Fix typo `"AVILABLE FOR WORK NOW"`, `"#CREATIVE SQUAD"`, `"EEST 13:41 / BST 16:41"`, `"Motia Design Award"`, mismatched FAQ Q&As, and third-party Formspree action. Wire form submission to a real internal `/api/marketing/contact` endpoint with clear success/error feedback inside the Webflow form container.
  - **`work/*.html` (`flowgrid.html`, `uxora.html`, `e-m-dsgn.html` + clean aliases):**
    - Convert the 3 portfolio case studies completely from crypto/aerospace agency templates (`StockGate`, `Arounda`, `Arrows`, `"No items found"`, `"Verified"` `#` links) into 3 deep-dive Axes Hub Platform Showcases (1. Edge Storefront Engine & Multi-Tenant Architecture, 2. Axes Visual Builder, 3D Viewer & AI Virtual Try-On, 3. Unified POS, Inventory Locks & Order Dispatch) using real Axes Hub screenshots and specs.
  - **`blog.html` & 3 `blog/*.html` Articles:**
    - Remove `"AVILABLE FOR WORK NOW"`, `"#CREATIVE SQUAD"`, `"Kane Willamson — UI Designer"`, `"We develop the site in Webflow"`, and bottom leftover titles. Publish 3 complete, useful Axes Hub guides (e.g., Multi-Tenant Edge Commerce Architecture, Launching an Early-Access Storefront with Visual Builder & 3D, Unified POS & COD Logistics Workflows) with matching dates, imagery, and working navigation across all 3 articles + `blog.html`.
  - **`login.html` / `/login` Integration:**
    - Keep `src/proxy.ts` redirecting `/login.html` -> `/login` (or cleanly sync link targets across navbar/CTA buttons to `/login` & `/create-store`).

### Verification Gate (Phase 4)
- Automated Playwright Chromium verification across ALL routes (`/`, `/features`, `/architecture`, `/pricing`, `/about`, `/contact`, `/blog`, all 3 `/work/*` pages, all 3 `/blog/*` articles) at `1440x900` & `390x844`:
  - `0` console errors, `0` HTTP 4xx/5xx network responses, `0` requests to `cdn.prod.website-files.com` or `validation-worker.createsomething.workers.dev`.
  - Brand scan confirms `0` occurrences of `zainos`, `zedot`, `zainaxes.studio`, `ciddledigital`, `Studio Luner`, `StockGate`, `Arounda`, `Emma Brown`, `Liam Johnson`, `Noah Davis`, `Kane Willamson`, `€4k`, `AVILABLE`.
  - Visual & scroll animation check confirms GSAP `ScrollTrigger`, `SplitText`, `Lenis`, fonts loaded, videos playing, and zero horizontal scroll overflow (`scrollWidth <= innerWidth`).

---

## Phase 5 — Real External Integrations & Production Backend Wiring

**Objective:** Eliminate stubbed workflows across email, couriers, onboarding, support/newsletter forms, AI models, POS pairing, and dashboard telemetry. *(Note: requires user `.env.local` keys for external providers when ready to activate live credentials.)*

### Tasks
- [ ] **5.1 Transactional Emails, Onboarding & Forms**
  - Configure real email delivery (`SMTP`/`Resend` in `.env.local` + `otp-mailer.ts` + `order-notifier.ts` using branded `Axes Hub <noreply@axeshub.zainaxes.com>` or configured sender, failing honestly when transport isn't configured instead of claiming `"sent"`).
  - Replace hardcoded `"Assalam-o-Alaikum"` / `"Rs."` in `order-notifier.ts` with neutral merchant-configurable greeting + store currency.
  - Replace external Formspree (`https://formspree.io/f/myezqyew`) in `src/app/login/page.tsx` with direct onboarding state passing into `/create-store` + Supabase account creation.
  - Implement real endpoints & DB storage for `/api/marketing/contact`, `/api/public/[store]/contact` (`contact-page-section.tsx` -> `support_tickets`), and newsletter subscriptions (`content-section.tsx`), replacing `setTimeout` / no-op handlers.
  - Fix `inviteStaffUser` (`src/app/dashboard/settings/actions.ts`) to create a real Supabase Auth invite / send real onboarding invite email.
- [ ] **5.2 Honest Courier Booking & Shipping** (`src/lib/couriers/courier-service.ts`, `orders/[id]/order-detail-view.tsx`)
  - Remove silent `success: true` with fabricated `TRX-`/`PEX-`/`LEO-`/`TCS-` tracking IDs when API keys are missing/failing. Implement explicit error reporting when credentials aren't configured + support clean Manual Tracking / AWB assignment for unsupported carriers (Leopards/TCS) until official API adapters are added.
- [ ] **5.3 AI Model & Virtual Try-On Fixes** (`src/lib/zed/provider/adapter.ts`, `zed-settings-form.tsx`, `dashboard/settings/zed/actions.ts`, `api/try-on/ai-generate/route.ts`, `live-try-on-modal.tsx`)
  - Replace invalid `"gemini-3.8-flash"` model ID with supported valid Gemini models.
  - Fix `api/try-on/ai-generate/route.ts` image-editing pipeline so user & garment photos are actually passed into multimodal generation/try-on (instead of text-only Imagen prompt), and rename `zedot_tryon_*` keys to `axeshub_tryon_*`.
- [ ] **5.4 Dashboard, POS & Account Functionality Gaps**
  - Make Setup Guide in `src/app/dashboard/page.tsx` compute real DB completion state for all 8 steps.
  - Compute real `totalRefundsAmount` and `taxesAmount` in `src/app/dashboard/analytics/page.tsx`.
  - Wire `"Export"` CSV button in `discounts-client.tsx` and interactive Store Switcher (or single-store display) in `navigation.tsx`.
  - Replace fake CSS QR box in `src/app/dashboard/pos/page.tsx` with a real scannable SVG QR generator linking to a verified Axes Hub POS endpoint (removing `zedot-manager.apk`); persist POS pairing OTPs server-side in DB (`devices-client.tsx`); wire or remove static POS session filter chips & missing Locations settings UI.
  - Implement database-backed wishlist (`saved_items`) for `s/[storeSlug]/account/saved-items` or remove/hide stub route cleanly until wired.

### Verification Gate (Phase 5)
- Contact, newsletter, staff invite, OTP request, and order email flows succeed with verified DB rows/emails (or fail cleanly with explicit non-misleading configuration error if env keys are intentionally omitted).
- Booking courier without credentials fails explicitly rather than inventing fake tracking numbers.

---

## Phase 6 — Full Dashboard, Settings & Storefront UI, Contrast & Popup Polish

**Objective:** Eliminate every native browser popup, unreadable dark-mode contrast defect, leftover demo copy, and dead dev route across the entire app.

### Tasks
- [ ] **6.1 Replace All 19+ Native `alert()` / `confirm()` / `prompt()` Popups**
  - Replace with design-system confirmation dialogs / toasts across:
    `AxesOwlWorkspace.ts`, `order-detail-view.tsx`, `PolarisProductIndexTable.tsx`, `discounts-client.tsx`, `coupon-manager.tsx`, `bundle-manager.tsx`, `upsell-manager.tsx`, `marketing-manager.tsx`, `review-manager.tsx`, `support-manager.tsx`, `return-manager.tsx`, `error-console.tsx`, `push-notifications-view.tsx`, `role-editor-form.tsx`, `security-overview-view.tsx`, `users-manager.tsx`, `policy-rule-modal.tsx`, `payment-settings-view.tsx`, `addresses-client.tsx`, `profile-client.tsx`, `zed-pro-engine.tsx`.
- [ ] **6.2 Fix All Dark-Surface & Dark-Mode Contrast Bugs + CSS Typos**
  - Fix invisible `text-neutral-700`/`600` & `text-zinc-700` on dark surfaces in: `pos/page.tsx`, `pos/settings/page.tsx`, `footer-section.tsx`, `store-policy-modal.tsx`, `store-cookie-banner.tsx`, `editorial-section.tsx`, `catalog-section.tsx`, `cms-page-section.tsx`.
  - Fix inverted dark-mode buttons (`dark:bg-neutral-100 ... text-white`) in `activity-logs-view.tsx` and `zed-settings-form.tsx`.
  - Fix `dark:text-neutral-700` / `bg-[#e9e9e0]0` across `checkout-settings-form`, `customer-accounts-view`, `general-settings-form`, `notifications-view`, `payment-settings-view`, `policies-view`, `policy-editor-modal`, `policy-rule-modal`, `privacy-view`, `push-notifications-view`, `role-editor-form`, `security-overview-view`, `users-manager`, `cart-page-section`, `contact-page-section`, `search-page-section`, `shop-section`, and align `builder/layout.tsx` + `builder/page.tsx` dark/light wrapper mismatch.
- [ ] **6.3 Final Scrub of Residual Demo Copy, Personal Phones, External Stock URLs & Dead Routes**
  - Remove `"11Eleven Store"` / `"500gsm Portugal"` from `zed-pro-engine.tsx` & `themes.ts`.
  - Remove personal WhatsApp `+923215925249` fallbacks across all 6 storefront section/cart files and `help.zyd@gmail.com` in `CustomerAuthExperience.tsx`.
  - Neutralize hardcoded regional defaults (`Lahore`/`Punjab`/`Pakistan`, `"Atelier"`, `"garments"`) in `addresses-client.tsx`, `cms-page-section.tsx`, `content-section.tsx` so merchants in any category/country see clean adaptable defaults.
  - Replace hardcoded `images.unsplash.com` URLs across themes/sections with local/R2 images (or configure explicitly only where user imagery belongs).
  - Remove or gate unlinked showcase routes `src/app/dashboard/polaris-upgrade/page.tsx` and `src/app/shopify-preview/page.tsx`.
  - Rename `package.json` `"name"` from `"zedot"` to `"axes-hub"`.

### Verification Gate (Phase 6)
- `Select-String` across `src/` & `public/` shows **0** unintended `alert(`, `confirm(`, `prompt(`, `dark:text-neutral-700`, `zainos`, `zedot`, `zainaxes.studio`, `ciddledigital`, `11Eleven`, `help.zyd`, `923215925249`, `PK36MEZN0000000000000000`, `gemini-3.8-flash`.
- `npx tsc --noEmit --pretty false` -> Exit 0.
- `npm run lint` -> Clean.
- `npm run build` -> Production build passes.
- Full Playwright desktop & mobile E2E sweep across marketing site, login/onboarding, dashboard, builder, settings, and live storefront passes with zero console/page errors.
