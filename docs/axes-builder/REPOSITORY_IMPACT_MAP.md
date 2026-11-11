# AXES BUILDER — REPOSITORY IMPACT MAP (PHASE 0)

**Generated:** 2026-11-11  
**Baseline Commit:** `5eaf8ba` (`main`)  
**Next.js Version:** `16.3.4` (App Router + Turbopack)  
**React Version:** `19.2.8`  
**TypeScript Version:** `^5` (`strict: true`)

---

## 1. Baseline Verification Results

| Check | Command | Outcome | Notes |
|---|---|---|---|
| Typecheck | `npx tsc --noEmit` | **PASS** (Exit 0) | Clean TypeScript compilation at baseline. |
| Production Build | `npm run build` | **PASS** (Exit 0) | `next build` compiled cleanly in ~17s; all app routes built. |
| ESLint | `npm run lint` | **FAIL** (Exit 1) | Pre-existing baseline: 923 errors, 5009 warnings (mostly `@typescript-eslint/no-explicit-any` in unrelated `src/lib/zed/` and `.kilo/worktrees/`). Do not modify unrelated files. |
| Theme Engine Script | `npx tsx scripts/verify/test-theme-engine.ts` | **98/99 PASS** (Exit 1) | Pre-existing assertion expects `5` themes while `AVAILABLE_THEMES` contains `7`. |

---

## 2. Existing Builder Entry Points & Dependency Graph

Two separate visual builder implementations currently exist in the repository alongside unused legacy drafts:

### A. Legacy GrapesJS Page Builder (`/builder`)
- `src/app/builder/page.tsx` — Client component initializing `grapesjs` (`^0.23.6`) with hardcoded `storeId: '3c46e300-8cb4-49c0-9fde-0c30a8c2f1f4'` and hardcoded `storeSlug: 'fashionest'`, plus inline `<script>` inside the `product-grid` block.
- `src/app/builder/layout.tsx` — Fullscreen dark wrapper.
- `src/app/api/builder/save/route.ts` — Unauthenticated `POST` handler using `createAdminClient()` directly to upsert into `public.builder_pages`.
- `src/app/api/public/[store]/page/route.ts` — Public `GET` fetching `html, css` from `public.builder_pages` for `page_slug = 'home'`.
- `package.json` dependency: `"grapesjs": "^0.23.6"` (used *only* by `src/app/builder/page.tsx`).

### B. Theme Customizer Engine (`/dashboard/theme`)
- `src/app/dashboard/theme/page.tsx` — Server Component entry point linked from `src/components/navigation.tsx` ("Online Store"), `src/app/dashboard/page.tsx` (Setup Guide), and `src/components/settings/checkout-settings-form.tsx`.
- `src/components/shopify-core-upgrade/customizer/ThemeCustomizerEngine.tsx` — Currently mounted at `/dashboard/theme`. Edits `StoreThemeDocument` (`activeDraft` / `published` in `stores.theme_config`) and sends `postMessage` updates to `/s/[storeSlug]?preview=true` via `CustomizerEventBus`.
- `src/app/dashboard/theme/theme-studio.tsx` — Unused legacy 1310-line Theme Studio (imported in `theme/page.tsx` line 2, never rendered).
- `src/app/dashboard/theme/theme-customizer.tsx` — Unused legacy 609-line Visual Customizer calling `saveThemeData`.
- `src/components/upgraded/storefront-customizer.tsx` — Unused stub customizer exported via `src/components/upgraded/index.ts`.

---

## 3. Shared Application Infrastructure & Storefront Renderer (PRESERVE)

The following files MUST remain intact (narrow integration only where required for Axes Builder rendering):

- **Authentication & Multi-Tenancy**:
  - `src/lib/current-store.ts` (`getCurrentStoreContext`, `getScopedClient`, `getStoreAndClient`)
  - `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/admin.ts`
  - `src/proxy.ts` (Next.js 16 proxy/middleware handling tenant subdomain/custom-domain rewrites and route guards for `/dashboard`, `/builder`, `/login`, `/create-store`)
- **Admin Dashboard Shell**:
  - `src/app/dashboard/layout.tsx`, `src/components/navigation.tsx`, `src/app/globals.css`
  - `src/components/shopify-core-upgrade/tokens.css`, `tokens.ts`, `products/*`, `feedback/*`, `checkout/*`, `icons/*`
- **Customer-Facing Storefront Renderer**:
  - `src/app/s/[storeSlug]/page.tsx` (Home), `pages/[pageSlug]/page.tsx` (CMS pages), `products/`, `collections/`, `cart/`, `checkout/`, `contact/`, `new-drops/`, `search/`, `shop/`, `account/`
  - `src/components/theme-storefront/` (`StorefrontTemplate`, `SectionRenderer`, `sections/*`, `cart-drawer.tsx`, `product-card.tsx`, `LivePreviewListener.tsx`)
  - `src/lib/theme-engine/` (`storage.ts`, `bindings.ts`, `themes.ts`, `registry.ts`, `types.ts`, `vfs-engine.ts`, `compiler.ts`, `schema-validator.ts`, `utils.ts`, `customizer-protocol.ts`)
  - `src/app/dashboard/theme/actions.ts` (server actions for `stores.theme_config` reads/writes/publish/rollback)
- **Media & Storage**:
  - `src/lib/storage/index.ts` & `src/lib/storage/r2.ts` (Dual Cloudflare R2 + Supabase `product-images` bucket)

---

## 4. Supabase Schema & RLS Inventory

| Table / Bucket | Key Columns | Tenant Isolation / RLS | Notes |
|---|---|---|---|
| `public.stores` | `id (uuid PK)`, `name`, `slug (unique)`, `theme_config (jsonb)`, `created_at`, `updated_at` | `SELECT` / `UPDATE` where `id = get_user_store_id()` | Stores `activeDraft`, `published`, `history` alongside `general_settings`, `checkout_config`, `policies`. |
| `public.profiles` | `id (uuid PK)`, `user_id (uuid FK auth.users)`, `store_id (uuid FK stores)` | `SELECT` where `user_id = auth.uid()` | Maps authenticated user to `store_id`. Super Admin cookie `zainaxes_managed_store_id` handled in `current-store.ts`. |
| `public.builder_pages` | `id (uuid PK)`, `store_id (uuid FK stores)`, `page_name`, `page_slug`, `html`, `css`, `components_json`, `styles_json`, `is_published`, `created_at`, `updated_at` | Migration `012`: `SELECT` public if `is_published = true`; `ALL` where `store_id = get_user_store_id()`. | **Note:** `is_published` column referenced in Migration 012 RLS must be explicitly guaranteed in new migration alongside Axes canonical columns (`draft_document_json`, `published_document_json`, `revision`, `schema_version`, `renderer_version`, `compiled_html`, `compiled_css`, `draft_compiled_html`, `draft_compiled_css`). |
| `public.pages` | `id`, `store_id`, `title`, `slug`, `body_html`, `is_published` | Store-scoped RLS | Created in Migration `020`; currently unused in `src/`. |
| `public.theme_files` | `id`, `store_id`, `theme_id`, `path`, `content_type`, `raw_content`, `draft_content`, `is_modified`, `version` | `SELECT` public; `ALL` service role | Shopify VFS storage used by `VfsEngine` in `s/[storeSlug]/page.tsx`. |
| `storage.objects` (`product-images`) | Bucket `product-images` (public read) | `INSERT`/`UPDATE`/`DELETE` restricted to `(storage.foldername(name))[1] = get_user_store_id()::text` | Existing asset bucket + optional Cloudflare R2 via `uploadOptimizedImage`. |

---

## 5. Planned Deletions & Modifications (Executed in Phase 6 after Axes Builder is live)

### Planned Deletions (Phase 6)
1. `src/app/builder/page.tsx` (GrapesJS editor)
2. `src/app/builder/layout.tsx` (replaced or removed when `/builder` routes to Axes Builder)
3. `src/app/api/builder/save/route.ts` (unauthenticated GrapesJS save endpoint — replaced by authenticated Axes Builder API/actions)
4. `src/app/dashboard/theme/theme-studio.tsx` (unused legacy editor)
5. `src/app/dashboard/theme/theme-customizer.tsx` (unused legacy editor)
6. `src/components/shopify-core-upgrade/customizer/ThemeCustomizerEngine.tsx` (replaced by Axes Builder)
7. `src/components/upgraded/storefront-customizer.tsx` (unused stub editor)
8. `package.json` dependency: `grapesjs` (after removing `src/app/builder/page.tsx`)

### Planned Modifications
1. `src/app/dashboard/theme/page.tsx` — Mount Axes Builder shell (`AxesBuilder`) instead of `ThemeCustomizerEngine`.
2. `src/app/builder/page.tsx` (or redirect to `/dashboard/theme` / authenticated Axes Builder mount).
3. `src/components/shopify-core-upgrade/index.ts` & `src/components/upgraded/index.ts` — Remove exports of deleted customizer components.
4. `src/app/s/[storeSlug]/pages/[pageSlug]/page.tsx` & `src/app/s/[storeSlug]/page.tsx` — Support rendering published Axes Builder pages from `builder_pages` seamlessly alongside existing storefront templates without regressing existing theme-engine pages.
5. `src/app/api/public/[store]/page/route.ts` — Serve safe published compiled HTML/CSS from Axes Builder pages if queried.

---

## 6. Risks & Rollback Procedure

- **Risks**:
  1. Breaking `/s/[storeSlug]` live storefront rendering for stores using `theme_config` / `VfsEngine`. **Mitigation**: Keep `StorefrontTemplate`, `SectionRenderer`, `theme-engine/*`, and `stores.theme_config` intact; integrate Axes Builder page rendering cleanly for custom pages and optional home override.
  2. Global CSS conflicts between OWL/Axes editor styles and Tailwind v4 / `tokens.css`. **Mitigation**: Scope all editor CSS under `.axes-builder-root` and keep storefront renderer CSS strictly isolated.
  3. Unauthenticated writes or cross-tenant IDOR. **Mitigation**: Never use `createAdminClient()` without first resolving `getCurrentStoreContext()` and verifying `storeId` ownership/membership.
- **Rollback Procedure**:
  1. Revert modified route mounts (`src/app/dashboard/theme/page.tsx`, `src/app/s/[storeSlug]/pages/[pageSlug]/page.tsx`) via Git to commit `5eaf8ba`.
  2. `builder_pages` additive columns (`draft_document_json`, etc.) are backward-compatible and non-destructive to existing `html`/`css`/`components_json` rows.
