# AXES BUILDER — CANONICAL DATA MODEL

**Schema Version:** `1`  
**Renderer Version:** `1.0.0`  
**Persistence Table:** `public.builder_pages` (extended in `supabase/migrations/031_axes_builder_pages.sql`)

---

## 1. Canonical Document (`AxesPageDocument`)

All editor operations mutate a validated, structured JSON document tree (`src/lib/axes-builder/types/document.ts` & `src/lib/axes-builder/schema/document.schema.ts`):

- `schemaVersion`: Integer (`1`).
- `rendererVersion`: String (`"1.0.0"`).
- `pageId`: UUID or client page identifier resolved server-side on insert.
- `storeId`: UUID resolved strictly from authenticated server context (`getStoreAndClient()`).
- `title`: Page display name (`1..200` chars).
- `slug`: Lowercase alphanumeric/hyphen slug (`^[a-z0-9-]+$`).
- `root`: Ordered array of top-level `AxesBlockNode` items.
- `settings`: `{ widthMode: "standard" | "wide" | "full", background, textColor, accentColor, fontFamily }`.
- `metadata`: `{ createdAt, updatedAt, publishedAt, legacySource }`.

---

## 2. Block Node (`AxesBlockNode`)

- `id`: Unique node identifier (`^[a-zA-Z0-9_-]+$`), enforced unique across the document tree.
- `type`: Registered block identifier (`hero-cover`, `banner-strip`, `columns-grid`, `column-item`, `text-image`, `text-section`, `product-showcase`, `faq-accordion`, `contact-cta`, `heading`, `paragraph`, `button`, `image`, `video-embed`, `badge`, `alert-banner`, `divider`, `spacer`) or `"unknown"`.
- `version`: Integer (`1`).
- `props`: Type-specific validated properties.
- `styles`: Allowlisted style object (`backgroundColor`, `color`, `backgroundImage`, `paddingTop/Bottom/Left/Right`, `marginTop/Bottom`, `borderRadius`, `borderWidth`, `borderColor`, `textAlign`, `maxWidth`, `minHeight`, `gap`).
- `responsive`: `{ hideOnDesktop, hideOnTablet, hideOnMobile, colSpanDesktop, colSpanTablet, colSpanMobile }`.
- `children`: Nested `AxesBlockNode[]` subject to `allowedParents` / `allowedChildren` and max depth (`8`) / max node count (`250`).

---

## 3. Database Mapping (`public.builder_pages`)

| Column | Purpose |
|---|---|
| `id`, `store_id`, `page_slug` | Primary key & tenant-scoped unique route `(store_id, page_slug)`. |
| `draft_document_json` | Latest saved draft `AxesPageDocument`. |
| `published_document_json` | Currently published `AxesPageDocument`. |
| `draft_compiled_html`, `draft_compiled_css` | Server-rendered safe HTML/CSS for draft. |
| `compiled_html`, `compiled_css` | Server-rendered safe HTML/CSS for published storefront delivery. |
| `revision` | Optimistic concurrency integer checked on every save and publish. |
| `is_published`, `published_at` | Controls public storefront visibility and RLS read access. |
| `html`, `css`, `components_json`, `styles_json` | Legacy GrapesJS columns kept intact for safe one-time migration (`migrateLegacyBuilderPage`). |
