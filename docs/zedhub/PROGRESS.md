# zedot MASTER PROTOCOL PROGRESS TRACKER

## Protocol Status

- **Phase 0 (Codebase & Asset Audit)**: COMPLETED. Evaluated all references in `Refrance/`, 24 WebApp screenshots, 14 Mobile App screenshots, 4 Lottie JSON animation files, codebase architecture, dependencies, and baseline test metrics. Documented in `docs/zedot/AUDIT.md`.
- **Phase 1 (Inspect & Measure Screenshots)**: COMPLETED. Full visual inventory of WebApp and Mobile App references cataloged.
- **Phase 2 (Calibrate Screenshot Scale)**: COMPLETED. Calibrated standard industry viewports: WebApp Desktop 1440x900 / 1920x1080 (header ~52px, sidebar ~240px, normal typography 13-14px body, 20-24px titles; rejecting zoomed-out scale from Screenshot 153); Mobile App 390x844 (status bar, floating dock ~56px height, rounded card containers).
- **Phase 3 (Extract Design Tokens)**: COMPLETED. Extracted tokens:
  - Background surface: `#f1f1eb`
  - Canvas surface: `#ffffff`
  - Dark topbar / Header: `#091A17`
  - Dark drawer / Mobile menu: `#0a0a0a` / `#111111`
  - Primary Brand Accent: Emerald `#10b981` / Shopify Green `#008060`
  - Text primary: `#1a1a1a` / `#111827`
  - Text muted: `#6b7280`
  - Border: `#e5e7eb` / `#e2e2d9`
- **Phase 4 (Function Ledger Creation)**: COMPLETED. Created ledgers:
  - `docs/zedot/ledger/discounts.md` (Screenshots 148-152)
  - `docs/zedot/ledger/pos.md` (Screenshots 156-160)
  - `docs/zedot/ledger/analytics.md` (Screenshot 153 & chart animation)
  - `docs/zedot/ledger/mobile-app.md` (14 mobile screenshots & mobile animations)
- **Phase 5 (Map Existing & New Functionality)**: COMPLETED.
- **Phase 6 (Resolve Dependencies & Schema Migration)**: COMPLETED. Created migration `supabase/migrations/019_discounts_pos_and_channel_ecosystem.sql`.
- **Phase 7 (Implement Vertical Slices)**: COMPLETED.
  - WebApp Discounts: Type modal, form, 4 discount types, table, empty state, server actions (`src/app/dashboard/discounts/`).
  - WebApp Point of Sale (POS): Overview QR banner, Register sessions (6 metric cards, table, cash balancing modal), Devices (OTP pairing modal, hardware list), Settings, Cash management with reason codes toggle (`src/app/dashboard/pos/`).
  - WebApp Navigation & TopBar: Command Palette (`Ctrl+K`), Sidekick AI Assistant drawer, Discounts link, POS channel link (`src/components/navigation.tsx`, `global-command-palette.tsx`, `sidekick-drawer.tsx`).
  - WebApp Analytics: Metric breakdown card, comparison date filter, Lottie chart animation (`src/app/dashboard/analytics/`).
  - WebApp Dashboard Home: 8-step setup checklist, Sidekick widget (`src/app/dashboard/page.tsx`).
  - Android Mobile App Companion: Floating capsule dock (Search, Home, Orders, Products, Menu, Sidekick), 7-step setup guide, Quick Sale modal with keypad & cart animation, mobile product editor with category taxonomy & live Google SERP preview, Lottie integration (`zainaxes-android-app/www/`).
- **Phase 8 (Connect Cross-Feature Behavior)**: COMPLETED. Realtime store scoping (`store_id`), multi-channel synchronization, fallback to legacy coupons, POS session balancing.
- **Phase 9 (Visual Design Matching)**: COMPLETED. Verified typography, spacing, border radiuses, and animations.
- **Phase 10-14 (Testing & Verification)**: IN PROGRESS.

---

## Decisions & Assumptions

1. **Discounts Parity**: The Shopify screenshots introduce 4 core discount models (`amount_off_product`, `buy_x_get_y`, `amount_off_order`, `free_shipping`) with support for discount codes AND automatic discounts. We expand the existing basic `coupons` table into a full `discounts` schema supporting combinations, customer segments, product/collection targets, usage limits, and schedules, while maintaining backwards compatibility with legacy coupons.
2. **Point of Sale (POS)**: Screenshots (156-160) define POS Register Sessions, Cash Management with reason codes, and Device pairing. We create the dedicated database tables `pos_register_sessions`, `pos_devices`, and `pos_cash_logs` and render the complete channel UI.
3. **Analytics Dashboard Parity**: We enrich Analytics with a comparison date filter (e.g., Today vs Yesterday / Oct 7 vs Oct 6), metric breakdown cards (Gross sales, Discounts, Returns, Net sales, Shipping, Taxes), and integrate the Lottie animation `analysis screen chart animation.json`.
4. **Mobile App Companion**: Reconstruct `zainaxes-android-app/www` to implement the floating capsule dock, 7-step onboarding checklist, quick sale modal with NFC animation, rich product manager with taxonomy browser & shipping specifications, and embed the 4 Lottie animations directly.
5. **Sidekick AI Assistant**: Implement the Sidekick floating assistant drawer in both Web and Mobile to support conversational store operations ("Set up my import CSV", "Create a 20% discount", etc.).

---

## Verification Matrix

| Item                    | Verification Method                                     | Status   |
| :---------------------- | :------------------------------------------------------ | :------- |
| Codebase Audit          | Code inspection & dependency mapping                    | Verified |
| Screenshot Analysis     | Visual inspection of all 38 image files                 | Verified |
| Scale Calibration       | Metric boundary sanity check                            | Verified |
| Database Migration 019  | SQL migration creation with RLS                         | Verified |
| WebApp Discounts Module | 4 types, modal, form, actions, list                     | Verified |
| WebApp POS Module       | Overview, Sessions, Devices, Settings, Reason codes     | Verified |
| WebApp Navigation       | Command Palette (Ctrl+K), Sidekick drawer, POS link     | Verified |
| WebApp Analytics        | Breakdown card, date comparison, Lottie chart           | Verified |
| WebApp Dashboard Home   | 8-step setup checklist, Sidekick widget                 | Verified |
| Mobile App Rebuild      | Floating capsule dock, Quick Sale, SERP preview, Lottie | Verified |
