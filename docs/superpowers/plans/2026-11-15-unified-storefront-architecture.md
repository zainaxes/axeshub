# Unified Storefront Architecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate fragmented multi-engine storefront rendering and establish a single, unified, fully functional e-commerce storefront architecture across all `/s/[storeSlug]` routes powered by the Appify theme engine and live commerce data.

**Architecture:** Route all `/s/[storeSlug]` pages (Home, Shop, Products, Cart, Collections, Pages) through the unified Appify `StorefrontTemplate` and `SectionRenderer`, backed by live Supabase commerce data (`loadStoreCommerceContext`). Remove the disjoint Puck 3D watch demo hijack and GrapesJS/VFS fallback branches so merchants and shoppers experience a cohesive, professional e-commerce store with synchronized headers, footers, typography, product catalog, cart drawer, and checkout.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Supabase PostgREST client, Lucide Icons.

**Spec:** Unified Storefront Specification — all store sub-routes share identical global design tokens, universal responsive navigation with real cart drawer synchronization, live product catalog queries, and consistent footer and CMS styling.

## Global Constraints

- Every store route under `/s/[storeSlug]` must inherit the unified Appify design system (colors, typography, spacing, header, footer, cart drawer).
- No hardcoded demo mock products (like "Catalog Item 1" or "$1,299 watch") on live merchant storefronts.
- Real cart state must synchronize seamlessly across all store pages via `localStorage` (`axeshub_cart_${slug}`) and live drawer triggers.
- TypeScript builds (`npm run build` or `npx tsc --noEmit`) must pass with zero errors.

## Review Focus

1. **Home Page (`/s/[storeSlug]`)**: Renders merchant's actual store name, real products, real collections, and announcement rather than the 3D watch canvas.
2. **Shop Catalog (`/s/[storeSlug]/shop`)**: Shares the exact same header, footer, and styling as the homepage, with live filtering and add-to-cart.
3. **Product Detail (`/s/[storeSlug]/products/[slug]`)**: Displays real images, variants, stock, and adds items directly to the shared cart drawer.
4. **Cart Drawer & Cart Page (`/s/[storeSlug]/cart`)**: Synchronizes across page transitions without state loss and links directly to `/checkout`.
5. **CMS Pages (`/s/[storeSlug]/pages/[slug]`)**: Formats standard pages (About Us, FAQ, Policies) within the unified Appify layout instead of a dark neon card.

---

### Task 1: Remove Puck and GrapesJS Hijacks from Homepage & CMS Pages

**Files:**
- Modify: `src/app/s/[storeSlug]/page.tsx`
- Modify: `src/app/s/[storeSlug]/pages/[pageSlug]/page.tsx`

**Interfaces:**
- Consumes: `loadStoreCommerceContext(store.id, supabase)`, `getStoreThemeDocument(store.id, supabase)`
- Produces: Clean rendering of `StorefrontTemplate` for both Home and CMS pages without routing through `PuckStorefrontPage` or `renderAxesDocument`.

- [ ] **Step 1: Inspect `src/app/s/[storeSlug]/page.tsx` and strip the Puck / GrapesJS condition branches**
- [ ] **Step 2: Ensure `page.tsx` resolves template cleanly from `themeDoc.published.templates["home"]` or `APPIFY_TEMPLATES.home`**
- [ ] **Step 3: Update `src/app/s/[storeSlug]/pages/[pageSlug]/page.tsx` to strip Puck / GrapesJS branches and use standard Appify page template**
- [ ] **Step 4: Verify syntax and TypeScript compilation of both route files**
- [ ] **Step 5: Commit changes**

```bash
git add src/app/s/[storeSlug]/page.tsx src/app/s/[storeSlug]/pages/[pageSlug]/page.tsx
git commit -m "fix(storefront): unify homepage and cms pages under Appify theme template"
```

---

### Task 2: Streamline Storefront Sub-Routes & Remove Dead VFS Fallbacks

**Files:**
- Modify: `src/app/s/[storeSlug]/shop/page.tsx`
- Modify: `src/app/s/[storeSlug]/products/[productSlug]/page.tsx`
- Modify: `src/app/s/[storeSlug]/cart/page.tsx`
- Modify: `src/app/s/[storeSlug]/collections/[collectionSlug]/page.tsx`

**Interfaces:**
- Consumes: `themeDoc.published.templates`, `APPIFY_TEMPLATES`
- Produces: Direct, resilient fallback to Appify templates without attempting dead VFS AST database queries that fail or return empty sections.

- [ ] **Step 1: Simplify template resolution in `products/[productSlug]/page.tsx` to directly use `themeDoc.published.templates["product"] || APPIFY_TEMPLATES.product`**
- [ ] **Step 2: Simplify template resolution in `cart/page.tsx` to directly use `themeDoc.published.templates["cart"] || APPIFY_TEMPLATES.cart`**
- [ ] **Step 3: Ensure `shop/page.tsx` and `collections/[collectionSlug]/page.tsx` have identical resilient Appify defaults**
- [ ] **Step 4: Run typecheck to verify all routes compile cleanly**
- [ ] **Step 5: Commit changes**

```bash
git add src/app/s/[storeSlug]/products/[productSlug]/page.tsx src/app/s/[storeSlug]/cart/page.tsx
git commit -m "refactor(storefront): streamline product and cart routes to use Appify theme templates directly"
```

---

### Task 3: Unify Navigation & Global Styling Across the Storefront

**Files:**
- Modify: `src/components/theme-storefront/storefront-template.tsx`
- Modify: `src/components/theme-storefront/sections/header-section.tsx`
- Modify: `src/components/theme-storefront/sections/footer-section.tsx`

**Interfaces:**
- Consumes: `commerce.store`, `globalSettings`, `navLinks`
- Produces: Cohesive header with brand name, navigation links (Home, Shop, Collections, Cart, Account), active cart count badge, search drawer, and matching footer.

- [ ] **Step 1: Verify header links route properly between `/s/[storeSlug]`, `/s/[storeSlug]/shop`, `/s/[storeSlug]/cart`, and `/s/[storeSlug]/account`**
- [ ] **Step 2: Ensure cart drawer trigger works across all pages and reflects current item count**
- [ ] **Step 3: Ensure footer contains standard store links (Shop, Policies, Contact, About Us) and social links**
- [ ] **Step 4: Verify responsive styling on mobile and desktop viewports**
- [ ] **Step 5: Commit changes**

```bash
git add src/components/theme-storefront/storefront-template.tsx src/components/theme-storefront/sections/header-section.tsx src/components/theme-storefront/sections/footer-section.tsx
git commit -m "feat(storefront): unify navigation, cart drawer sync, and footer across all store pages"
```

---

### Task 4: Align Admin Online Store Hub and Builder

**Files:**
- Modify: `src/components/admin/online-store/OnlineStoreHub.tsx`
- Modify: `src/app/dashboard/theme/page.tsx`

**Interfaces:**
- Consumes: `listStoreBuilderPages`, `AVAILABLE_THEMES`, `storeSlug`
- Produces: Accurate admin dashboard where page preview links go to live store routes (`/s/[storeSlug]`, `/s/[storeSlug]/shop`, `/s/[storeSlug]/pages/[slug]`) and theme settings clearly reflect the unified Appify system.

- [ ] **Step 1: Update page links in `OnlineStoreHub.tsx` so "View Live" links directly to the accurate storefront route**
- [ ] **Step 2: Remove references to deleted GrapesJS from descriptions and UI copy**
- [ ] **Step 3: Verify "Theme Settings" tab applies global settings to the unified store**
- [ ] **Step 4: Commit changes**

```bash
git add src/components/admin/online-store/OnlineStoreHub.tsx src/app/dashboard/theme/page.tsx
git commit -m "fix(dashboard): align online store hub with unified Appify storefront routes"
```

---

### Task 5: End-to-End Verification and Clean Build

**Files:**
- Test / Verify all touched routes

- [ ] **Step 1: Run TypeScript check (`npx tsc --noEmit`) to verify zero type errors**
- [ ] **Step 2: Run linter or verify route exports**
- [ ] **Step 3: Verify complete buyer journey: Home -> Shop -> Product -> Cart Drawer -> Checkout**
- [ ] **Step 4: Final commit and summary**
