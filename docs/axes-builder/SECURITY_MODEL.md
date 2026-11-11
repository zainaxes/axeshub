# AXES BUILDER — SECURITY MODEL

## 1. Authentication, Tenant Isolation & Authorization

- **Zero Trust on Client Input:** Client requests to `/api/axes-builder/*` never determine `storeId` or `userId`. All routes resolve authenticated identity via `getStoreAndClient()` (`src/lib/current-store.ts`).
- **RLS Enforcement:** Store owners operate with their authenticated Supabase session enforcing `store_id = public.get_user_store_id()` on `public.builder_pages`. Super Admins managing a client store require explicit `isSuperAdmin && isManagingStore` context.
- **Public Visibility Boundary:** Unauthenticated storefront queries (`createStorefrontClient()`) can only read rows where `is_published = true`. Draft documents (`draft_document_json`) are never exposed publicly.
- **Service Role Isolation:** `SUPABASE_SERVICE_ROLE_KEY` is never imported or bundled into any client component or OWL runtime module.

---

## 2. Input Validation & Payload Bounds

- Enforced in `src/lib/axes-builder/schema/validation.ts` and `block.schema.ts`:
  - **Tree Depth Limit:** Maximum `8` nesting levels.
  - **Total Node Limit:** Maximum `250` nodes per page document.
  - **Unique Node IDs:** Duplicate block IDs are rejected.
  - **Strict Zod Schemas:** Unknown style/responsive keys are rejected (`.strict()`).

---

## 3. HTML, URL, Embed & CSS Sanitization Policy

1. **HTML (`src/lib/axes-builder/serialization/sanitize-html.ts` via `sanitize-html@2.18.1`)**:
   - Allowlisted tags only: `p`, `h1`-`h6`, `strong`, `b`, `em`, `i`, `u`, `s`, `a`, `ul`, `ol`, `li`, `blockquote`, `br`, `span`.
   - Strips `<script>`, `<style>`, `<svg>`, `<iframe>`, and all inline event attributes (`on*`).
   - Enforces `rel="noopener noreferrer"` when `target="_blank"`.
2. **URLs (`isSafeUrl` / `sanitizeUrl`)**:
   - Permits `https:`, safe relative paths (`/path`, `#anchor`), and `mailto:`/`tel:` on links where enabled.
   - Rejects `javascript:`, `vbscript:`, `data:`, `file:`, and protocol-relative `//` URLs.
3. **Iframe Embeds (`normalizeEmbedUrl`)**:
   - Strictly restricted to `https://www.youtube.com/embed/`, `https://www.youtube-nocookie.com/embed/`, and `https://player.vimeo.com/video/`.
4. **CSS (`src/lib/axes-builder/serialization/sanitize-css.ts`)**:
   - Allowlisted numeric dimensions, safe color literals (hex, `rgb()`, `rgba()`, `transparent`), and validated `backgroundImage` URLs.
   - Rejects `@import`, `expression()`, `javascript:`, `-moz-binding`, `behavior:`, braces, and semicolons.

---

## 4. Media Upload Security (`/api/axes-builder/assets/upload`)

- Authenticated store context required (`401`/`403` otherwise).
- Enforces `5 MB` maximum file size.
- Verifies both MIME type (`image/png`, `image/jpeg`, `image/webp`, `image/gif`) AND file magic bytes (`PNG`, `JPEG`, `WEBP`, `GIF`) before uploading.
- Generates server-controlled object paths scoped to `${storeId}/axes-builder/...` via `uploadOptimizedImage`.
