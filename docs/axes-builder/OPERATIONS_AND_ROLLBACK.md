# AXES BUILDER — OPERATIONS AND ROLLBACK

## 1. Deployment Steps

1. Apply Supabase migration `supabase/migrations/031_axes_builder_pages.sql` to extend `public.builder_pages` with canonical Axes columns (`draft_document_json`, `published_document_json`, `compiled_html`, `compiled_css`, `revision`, `is_published`, etc.).
2. Deploy the Next.js application (`npm run build`).
3. Store administrators access Axes Builder via **Dashboard -> Online Store** (`/dashboard/theme`) or `/builder`.

---

## 2. Operational Behavior

- **Draft vs. Live:** Saving a draft increments `revision` and writes `draft_document_json` without altering `is_published` or `published_document_json`.
- **Optimistic Concurrency:** Concurrent edits with stale `revision` return HTTP `409 Conflict` with the latest server document so the editor preserves local unsaved work and offers `Reload Latest` or `Keep Mine & Save`.
- **Storefront Delivery:** Published pages render deterministically at `/s/[storeSlug]/pages/[pageSlug]` (and `/s/[storeSlug]` when a `"home"` page is published in `builder_pages`). Stores without a published Axes Builder `"home"` page continue using `StorefrontTemplate` / `VfsEngine` unchanged.

---

## 3. Rollback Procedure

1. **Application Rollback:** Revert to the baseline Git commit (`5eaf8ba`) or restore `src/app/dashboard/theme/page.tsx` and `src/app/s/[storeSlug]/page.tsx`.
2. **Database Safety:** Migration `031_axes_builder_pages.sql` only adds nullable/defaulted columns and indexes. Legacy `html`, `css`, `components_json`, and `styles_json` columns remain untouched, so reverting application code requires no destructive database downgrade.
