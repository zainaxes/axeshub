# Axes Hub Mobile — Architecture Document

## 1. Overview
Axes Hub Mobile (`com.zainaxes.axeshub`) is a standalone, cross-platform **React Native + Expo** merchant administration app (targeting Android APK first, structured for seamless iOS release later) that connects directly to the live Axes Hub Next.js + Supabase + Cloudflare Workers backend (`https://axeshub.zainaxes.com`).

## 2. Repository Structure (`mobile/`)
```
mobile/
  app.config.ts              # Expo config: com.zainaxes.axeshub, EAS/OTA runtimeVersion, Firebase & permissions
  eas.json                   # Build profiles (development, preview -> Firebase App Distribution, production -> APK)
  package.json               # Expo SDK + React Native + TanStack Query + Zod + RHF + Lucide + SecureStore + SQLite
  src/
    app/                     # Expo Router file-based navigation ((auth), (tabs), modals/detail screens)
    api/                     # Typed Bearer-authenticated API client + Supabase auth + token refresh
    design/                  # Polaris 2.0-inspired monochrome tokens + reusable UI primitives
    features/                # Domain hooks & screens (dashboard, orders, products, customers, analytics, apps, agent, settings)
    storage/                 # expo-secure-store (tokens) + expo-sqlite (read-only offline snapshot cache)
    notifications/           # Expo Notifications + FCM device token registration + deep links
    config/                  # Environment config + Cloudflare R2 /api/mobile/config remote config + Expo Updates
```

## 3. Authentication & Security Flow
1. **Merchant Auth:** Native Supabase Auth (`@supabase/supabase-js` configured with `expo-secure-store` storage adapter, auto-refresh tokens, `persistSession: true`).
2. **Backend API Bridge (`/api/mobile/v1/*`):**
   - Existing Next.js dashboard pages use cookie-based SSR Server Actions.
   - To preserve 100% of server-side business rules, RBAC (`enforcePermission`), and tenant isolation without duplicating logic on the client, `/api/mobile/v1/*` routes verify the incoming `Authorization: Bearer <supabase-jwt>` token via `resolveMobileStoreContext(req)`, enforce `store_id` ownership (`profiles` + `store_staff` + Super Admin `x-store-id`), and execute the exact shared domain services (`src/lib/*`).
3. **Zero Secrets in APK:** Only public `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_ANON_KEY` are bundled. Service-role keys, vault secrets, and signing credentials never enter the client bundle.

## 4. Real-Time Sync & Offline Resilience
- **Server State:** `@tanstack/react-query` manages caching, optimistic feedback after verification, pull-to-refresh, request cancellation, and cache invalidation after mutations.
- **Realtime:** Supabase Realtime subscriptions on `orders` and `products` (scoped by `store_id`) invalidate React Query keys when changes occur from the web dashboard or storefront.
- **Offline Read Cache:** `expo-sqlite` caches last-known summary, orders, and products locally with explicit `cachedAt` timestamps and an offline status banner—never silently pretending stale cache is live data or blindly queuing destructive mutations.

## 5. Remote Config, OTA Updates & Firebase App Testing
- **Remote Config (`/api/mobile/config`):** Controls navigation module visibility (`disabledFeatures`), custom menu items (`customNavItems`), announcement/maintenance banners, and APK update notices without rebuilding the APK.
- **OTA Updates (`expo-updates`):** Runtime-compatible JS/UI updates can be delivered via Expo Updates / Cloudflare R2 channels; native code/permission changes require a new signed APK build.
- **Firebase App Distribution:** Configured via `android/app/google-services.json` (when present) and `scripts/distribute-firebase.sh` for distributing test APKs to QA testers.
