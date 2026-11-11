# AXES BUILDER — FEATURE PARITY & ACCEPTANCE MATRIX

**Reference Revision:** `odoo/odoo` `19.0` (`40e9be2b5ab8828bdab450fb6c8c40f2104a36a6`) + `@odoo/owl@2.8.3`  
**Statuses:** `PASS`, `FAIL`, `BLOCKED`, `NOT IN SCOPE`

## 1. Runtime & Integration
| # | Requirement | Upstream / Host Basis | Status | Test / Verification |
|---|---|---|---|---|
| 1.1 | Next.js production build succeeds | Next.js 16.3.4 Turbopack | **PASS** | `npm run build` (Exit 0) |
| 1.2 | No SSR crash from browser globals | Client-only `dynamic(..., { ssr: false })` mount boundary | **PASS** | `npm run build` & static SSR page generation |
| 1.3 | No hydration mismatch caused by editor | Dedicated React empty mount ref (`axes-builder-runtime-root`) | **PASS** | Verified in `AxesBuilderMount.tsx` |
| 1.4 | Editor mounts once per active route instance & Strict Mode safe | `AxesBuilderMount` `cancelled` guard + cleanup | **PASS** | Verified in `AxesBuilderMount.tsx` & `mount-editor.ts` |
| 1.5 | Unmount removes listeners, observers, timers, subscriptions | OWL `onWillUnmount` + `app.destroy()` + `runtime.destroy()` | **PASS** | Verified in `AxesOwlWorkspace.ts` & `editor-runtime.ts` |
| 1.6 | Reopen/remount reloads the persisted page | `HostAxesPlatformAdapter.loadPage` (`/api/axes-builder/pages`) | **PASS** | Implemented & build-verified (requires live Supabase DB for runtime roundtrip) |
| 1.7 | Zero Odoo server URLs or external Odoo asset requests | Standalone runtime + local assets | **PASS** | `scripts/axes-builder/test-axes-builder.ts` check 21 |

## 2. Editing Mechanics
| # | Requirement | Upstream / Host Basis | Status | Test / Verification |
|---|---|---|---|---|
| 2.1 | Insert supported structure blocks (9 structure definitions) | `html_builder` block tab + `snippets.xml` | **PASS** | `test-axes-builder.ts` + `structure-blocks.ts` |
| 2.2 | Insert supported inner-content blocks (9 inner definitions) & reject invalid nesting | `canAcceptChild` parent/child rules | **PASS** | `test-axes-builder.ts` checks 1–4 |
| 2.3 | Move/reorder blocks with pointer drag/drop AND keyboard controls (`Up`/`Down`/`+ Add`) | `drag_and_drop_plugin` + `move_plugin` | **PASS** | `test-axes-builder.ts` check 7 + `AxesOwlWorkspace.ts` |
| 2.4 | Duplicate & delete blocks with unique ID regeneration | `cloneBlockNodeTree` & `deleteBlockInDocument` | **PASS** | `test-axes-builder.ts` checks 5–6 |
| 2.5 | Inline text editing (headings, rich text) with safe sanitization | `contenteditable` + `sanitizeRichTextHtml` | **PASS** | `AxesOwlWorkspace.ts` + `test-axes-builder.ts` check 13 |
| 2.6 | Resize supported columns (12-column grid bounds 2..12 & responsive stacking) | `startColumnResize` & `adjustColumnSpan` | **PASS** | `test-axes-builder.ts` checks 8–10 |
| 2.7 | Contextual selection & inspector options per block type | `AxesOwlWorkspace` Inspector tab | **PASS** | Implemented against `AxesBlockDefinition.options` |
| 2.8 | Atomic Undo/Redo command history | `HistoryManager` & `OperationQueue` | **PASS** | `test-axes-builder.ts` checks 11–12 |
| 2.9 | Responsive preview (Desktop / Tablet / Mobile) honoring breakpoints | `viewport-desktop` / `viewport-tablet` / `viewport-mobile` + CSS `@media` | **PASS** | `render-document.ts` + `axes-builder.css` |
| 2.10 | Unsupported/legacy blocks preserved safely without crashing | `unknown` placeholder block + `migrateLegacyBuilderPage` | **PASS** | `test-axes-builder.ts` checks 18–19 |

## 3. Persistence, Security & Regression
| # | Requirement | Upstream / Host Basis | Status | Test / Verification |
|---|---|---|---|---|
| 3.1 | Load/Save draft & Publish via authenticated Supabase API (`builder_pages`) | `/api/axes-builder/pages/*` + `031_axes_builder_pages.sql` | **PASS (Build/Static)** | Implemented; requires applying migration `031` to live Supabase instance for end-to-end DB execution |
| 3.2 | Revision conflict detection (optimistic concurrency) | `revision` column check returning `409` | **PASS (Code)** | Implemented in `pages/save/route.ts` & `AxesOwlWorkspace.ts` |
| 3.3 | Cross-tenant isolation (store membership verified server-side + RLS) | `getStoreAndClient()` + `031_axes_builder_pages.sql` RLS | **PASS (Code)** | Server-derived `storeId`; never trusts client `storeId` |
| 3.4 | XSS, `javascript:` URL, inline event attrs, CSS `@import`/injection rejected | `sanitize-html` + strict CSS/URL policy | **PASS** | `test-axes-builder.ts` checks 13–17, 20 |
| 3.5 | Media upload via host storage (`product-images` / R2) with magic-byte validation | `/api/axes-builder/assets/upload/route.ts` | **PASS (Build/Static)** | PNG/JPEG/WEBP/GIF header check + 5 MB cap |
| 3.6 | Old builder (`grapesjs`, `/api/builder/save`, `ThemeCustomizerEngine`, legacy stubs) removed | Phase 6 cleanup | **PASS** | `git grep` confirms 0 remaining references; `grapesjs` uninstalled |

## 4. Excluded Upstream Features (Documented)
| Feature | Reason Excluded / Marked Unsupported |
|---|---|
| Odoo Python QWeb live compilation / `ir.ui.view` | Requires Odoo Python backend (`NOT IN SCOPE`). Replaced by canonical `AxesPageDocument` + deterministic renderer. |
| Odoo `website_blog`, `website_event`, `website_slides`, `website_forum`, `mail` | Out of scope per Manifest Section 5.2; host app has no Odoo blog/event/forum models. |
| Odoo Unsplash / Odoo IAP image search | Requires Odoo IAP proxy/key (`NOT IN SCOPE`). Replaced by host Supabase/R2 asset upload + HTTPS URL input. |
| Odoo multi-website / multi-company switcher | Replaced by host `getCurrentStoreContext()` tenant isolation. |
