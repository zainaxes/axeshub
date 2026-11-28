# Polaris Mobile Audit — Existing Axes Hub vs Mobile Architecture

## Summary
- **Web App Architecture:** Next.js 16 App Router with cookie-based `@supabase/ssr` Server Actions across `/dashboard/*`, plus public storefront routes under `/s/[storeSlug]/*` and `/api/public/[store]/*`.
- **Gap Identified for Native Mobile:** Cookie-only Server Actions cannot be invoked directly from a standalone React Native client without fragile cookie scraping.
- **Resolution:** Introduce a dedicated, thin, Bearer-authenticated mobile API layer (`/api/mobile/v1/*`) using a shared `resolveMobileStoreContext(req)` helper that verifies Supabase JWTs via `supabase.auth.getUser(token)`, supports `profiles`, `store_staff`, and Super Admin `x-store-id` switching, enforces `enforcePermission()` RBAC, and reuses existing backend services (`CourierLogisticsService`, `AppMarketService`, `BackupEngine`, `adjustProductStockAtomic`, `createServerAgentRuntime`).
- **Desktop-Only Feature Boundary:** Full visual theme/page editing (`AxesBuilder` / `GrapesJS` / `Puck`) requires desktop pointer precision; mobile provides Storefront Theme summary, live storefront preview link, and clear handoff to desktop for visual canvas editing (or scoped authenticated web view when explicitly opened).
