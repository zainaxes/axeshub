# UI & Design System Rules (Shopify Polaris Standard)

1. **NO RAW STYLING:** Never use ad-hoc Tailwind color utilities (e.g., `bg-slate-100`, `bg-blue-500`, `shadow-md`, `rounded-2xl`) or custom gradients. Always use our CSS variables and the standard shells from `/src/components/polaris/` and `/src/components/ui/`.
2. **NO BENTO GRIDS OR NESTED CARDS:** Never put a card inside a card. Use horizontal dividers (`border-b border-[var(--border-default)]`) to separate items inside a single `<SectionCard>`.
3. **STRICT MONOCHROME:** 95% of every screen must be `#F1F1F1`, `#FFFFFF`, and `#1A1A1A`. Color is ONLY permitted inside `<StatusBadge>` components and subtle form validation errors.
4. **ZERO FLUFF COPY:** Never generate marketing taglines, explanatory paragraphs under page titles, or empty-state essays. Keep all labels 1–3 words.
5. **DENSITY & SPACING:** Use `16px` (`gap-4`) between cards and `20px` (`p-5`) inside cards. Body text is `14px`, table text is `13px`, section titles are `15px` font-semibold.

## Domain Separation
- **Admin Dashboard (#1–#76)**: Governed by Polaris standard shells (`DataTableShell`, `SplitLayoutShell`, `SettingsStackShell`, `MetricLedgerShell`, `DirectoryIndexShell`).
- **Studio Editors (#77–#80)**: Full-bleed 100vh viewport (`StudioShell`).
- **Auth & Onboarding (#81–#82)**: Centered flat white container on #F1F1F1 (`AuthShell`).
- **Public Storefront (#83–#100)**: Clean, editorial Dawn-style layout (`StorefrontShell`).
